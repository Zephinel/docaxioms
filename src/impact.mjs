import { isDeepStrictEqual } from "node:util";
import { visit } from "unist-util-visit";
import { readBaseline } from "./baseline.mjs";
import { changedFiles, mappingOutcome, project } from "./check.mjs";
import { decisionRows, pairs } from "./decisions.mjs";
import { commitOf, inGitRepo, uncommitted } from "./git.mjs";
import { passages } from "./passages.mjs";
import { location, ownerOf, pinGraph } from "./pin-graph.mjs";
import { inspectPins, parsePinComment, resolvePinPath } from "./pins.mjs";

const summary = ({ ref, base, degraded, notes, decisionNotes }) => ({ ref, base, degraded, notes, decisionNotes });
const skipped = (reason) => ({ compared: false, reason, items: [] });
const compared = (items) => ({ compared: true, items });
const position = (a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line;
const order = (a, b) => a.level - b.level || position(a, b);
const reviewable = ({ status }) => status === "changed" || status === "unpinned";

function pinReport(p, records) {
  const { component } = pinGraph(p, records);
  return records.map((one) => {
    const { file, pin, status, detail, movedTo } = one;
    const md = p.markdown(file);
    const section = ownerOf(md, pin.line);
    const passage = {
      anchor: section?.anchor ?? null,
      first: (section?.start ?? 0) + 1,
      last: Math.min(section?.end ?? md.sections[0]?.start ?? md.lines.length, md.lines.length - Number(md.text.endsWith("\n"))),
    };
    const group = component.get(one);
    const cycle = group.cycle ? group.members.map(location).sort() : null;
    const value = pin.body.trim().slice(4).trim();
    const target = pin.malformed ? pin.raw.trim() : pin.hash ? value.slice(0, value.lastIndexOf("@")) : value;
    const action = status === "moved" ? "relocate" : status === "ok" || reviewable(one) ? null : "manual";
    const review = !group.waits.length && group.members.some(reviewable);
    return { file, line: pin.line, target, status, passage, level: group.level, cycle, waits: group.waits, action, detail, movedTo, review };
  }).sort(order);
}

function decisions(p, base) {
  if (!base.base) return skipped(base.degraded);
  if (base.decisionNotes.length) return skipped(base.decisionNotes.join(" "));
  if (!base.profile?.decisions) return skipped("no decisions in the baseline profile");
  const settings = p.profile.decisions;
  if (!settings || !p.isFile(settings.file)) return skipped("no current decisions file");
  const rows = decisionRows(p);
  const paired = pairs(base.decisionRows(), rows);
  const items = [];
  for (const row of rows) {
    const old = paired.get(row);
    if (old && [1, 2].every((i) => (old.bare[i] ?? "") === (row.bare[i] ?? "")) && old.statusText === row.statusText) continue;
    items.push({ id: row.name, line: row.line, change: old ? "changed" : "added", landing: row.landing ?? null, targets: row.landingTargets ?? [] });
  }
  return compared(items);
}

function unregistered(p, records, files, base) {
  if (!files) return skipped(base.degraded);
  const extensions = p.profile.codeExtensions;
  if (!extensions?.length) return skipped("codeExtensions is not set");
  const pinned = new Set(records.filter(({ pin }) => pin.rawPath).map(({ file, pin }) => resolvePinPath(file, pin.rawPath).path));
  const mapped = (p.profile.codeToDocs ?? []).map(({ code }) => p.match(code));
  return compared([...files].filter((file) => extensions.some((ext) => file.endsWith(ext))
    && !p.inCore(file) && !p.inHistory(file) && !p.ignoredPath(file)
    && !pinned.has(file) && !mapped.some((matches) => matches(file))).sort());
}

// Resolve references before taking ranges. Keep every occurrence in source
// order, including repeated targets. A shift alone changes no code target.
function sections(text) {
  const { md, between } = passages(text, parsePinComment);
  const sites = [];
  for (const comment of md.htmlComments) {
    const pin = parsePinComment(comment);
    if (pin && !pin.malformed) sites.push({ at: pin.start, line: pin.line, target: ["pin", pin.rawPath, pin.anchor], hash: pin.hash });
  }
  visit(md.tree, ["link", "image", "linkReference", "imageReference"], (node) => {
    sites.push({ at: node.position.start.offset, line: node.position.start.line, target: ["link", node.url ?? md.definitions.get(node.identifier.toLowerCase())] });
  });
  sites.sort((a, b) => a.at - b.at);
  // A heading in a quote or a list item ends with it, and the section around it
  // goes on. So cut at every start and end, and give each piece to its owner.
  const headings = new Map(md.sections.map((one) => [one.start, one.node.position.end.line]));
  const cuts = [...new Set([0, md.lines.length, ...md.sections.flatMap((one) => [one.start, headings.get(one.start), one.end])])].sort((a, b) => a - b);
  const result = new Map([null, ...md.sections].map((one) => [one?.anchor ?? null, { line: (one?.start ?? 0) + 1, prose: [], targets: [], hashes: [] }]));
  for (const [index, start] of cuts.slice(0, -1).entries()) {
    if (headings.has(start)) continue;
    const end = cuts[index + 1];
    const own = result.get(ownerOf(md, start + 1)?.anchor ?? null);
    const full = between(start, end);
    if (full) own.prose.push(full);
    for (const { line, target, hash } of sites) {
      if (line <= start || line > end) continue;
      own.targets.push(target);
      own.hashes.push(hash);
    }
  }
  return result;
}

function maintenance(p, files, base) {
  if (!files) return skipped(base.degraded);
  const items = [];
  for (const file of p.currentDocs.filter((name) => files.has(name)).sort()) {
    const source = base.read(file);
    if (source === undefined) continue;
    const before = sections(source);
    for (const [anchor, now] of sections(p.read(file))) {
      const old = before.get(anchor);
      if (!old || !isDeepStrictEqual(old.prose, now.prose)) continue;
      const targets = !isDeepStrictEqual(old.targets, now.targets);
      if (targets || !isDeepStrictEqual(old.hashes, now.hashes)) {
        items.push({ file, anchor, line: now.line, change: targets ? "target" : "hash" });
      }
    }
  }
  return compared(items);
}

export function impact(root, profile, { base: override } = {}) {
  return impactWithChanges(root, profile, uncommitted(root), override);
}

export function impactWithChanges(root, profile, changes, override) {
  const p = project(root, profile);
  const defaults = p.baseline();
  const base = override === undefined ? defaults : readBaseline(root, p.profile, p.baseCommit(override));
  if (override !== undefined && !base.base) throw new Error(base.degraded);
  const head = changes.checked || inGitRepo(root) ? commitOf(root, "HEAD") ?? null : null;
  const dirty = changes.items.length > 0 || (changes.checked ? false : null);
  const mappingBases = (p.profile.codeToDocs ?? []).map((mapping, index) => ({
    index, ...p.baseCommit(override ?? mapping.base ?? p.baseRef()),
  }));
  const { files } = changedFiles(root, base);
  const records = inspectPins(p, undefined, undefined, true);
  const { findings, notes } = mappingOutcome(p, override);
  return {
    header: { workingTree: true, head, dirty, defaultBase: summary(defaults), comparison: summary(base), mappingBases },
    renames: { compared: Boolean(defaults.base), reason: defaults.degraded },
    pins: pinReport(p, records),
    decisions: decisions(p, base),
    mappings: { compared: mappingBases.every((one) => one.base), findings, notes },
    unregistered: unregistered(p, records, files, base),
    maintenance: maintenance(p, files, base),
  };
}

const where = (one) => `${one.file}:${one.line}`;
const passageOf = (one) => one.passage.anchor === null ? one.file : `${one.file}#${one.passage.anchor}`;

function grouped(pins, cycles) {
  const groups = Map.groupBy(pins, (one) => cycles && one.cycle ? JSON.stringify(one.cycle) : passageOf(one));
  return [...groups.values()].map((members) => {
    const level = Math.max(...members.map((one) => one.level));
    members.sort(position);
    return { level, file: members[0].file, line: members[0].line, members };
  }).sort(order);
}

export function formatImpact({ header, renames, pins, decisions, mappings, unregistered, maintenance }) {
  const { head, dirty, defaultBase, comparison, mappingBases } = header;
  const lines = [`Working tree, HEAD ${head ?? "unknown"}, uncommitted changes: ${dirty === null ? "unknown" : dirty ? "yes" : "no"}`];
  const showBase = (name, one) => {
    lines.push(`${name} (${one.ref}): ${one.base ?? "not compared"}`);
    lines.push(...[one.degraded, ...(one.notes ?? []), ...(one.decisionNotes ?? [])].filter(Boolean));
  };
  showBase("Default base (heading renames, as pin --relocate uses it)", defaultBase);
  if (comparison.ref !== defaultBase.ref) showBase("Comparison", comparison);
  for (const one of mappingBases) if (one.ref !== defaultBase.ref) showBase(`codeToDocs[${one.index}]`, one);

  const column = (title, items) => lines.push("", title, ...(items.length ? items : ["none"]));
  const list = (result, render) => result.compared ? result.items.map(render) : [`not compared: ${result.reason}`];
  const first = [];
  if (!renames.compared) first.push(`Heading renames not compared: ${renames.reason}`);
  for (const action of ["relocate", "manual"]) {
    const items = pins.filter((one) => one.action === action);
    if (!items.length) continue;
    first.push(action === "manual" ? "By hand" : "docaxioms pin --relocate");
    for (const one of items) {
      const to = Array.isArray(one.movedTo) ? one.movedTo.map((line) => `L${line}`).join("-") : one.movedTo;
      first.push(`  ${where(one)} ${one.detail ?? (to ? `${one.target} -> #${to}` : `${one.target} ${one.status}`)}`);
    }
  }
  column("1. Settle first", first);
  column("2. Decision changes", list(decisions, (one) => `${one.id} ${one.change} ${one.landing ?? "-"}`));
  const review = [];
  for (const { members } of grouped(pins.filter((one) => one.review), true)) {
    review.push(members[0].cycle ? "Review cycle together" : passageOf(members[0]));
    for (const one of members) review.push(`  ${where(one)} ${one.target} (${one.status === "ok" ? "review with group" : one.status})`);
  }
  column("3. Review now", review);
  const waiting = [];
  const roots = new Set(pins.flatMap((one) => one.waits));
  for (const one of pins) {
    if (!roots.has(where(one))) continue;
    const names = (one.cycle ?? [where(one)]).filter((name) => roots.delete(name));
    const groups = grouped(pins.filter((item) => item.waits.includes(where(one))), false);
    waiting.push(`${groups.length} waiting for ${names.join(", ")}`,
      groups.map(({ members }) => passageOf(members[0]) + (members.some((one) => one.status === "changed") ? " (changed)" : "")).join(", "));
  }
  column("4. Waiting upstream", waiting);
  column("5. Mapped code changed", [...mappings.findings.map((one) => one.message), ...mappings.notes]);
  column("6. Changed code without a registered dependency", [unregistered.compared ? String(unregistered.items.length) : `not compared: ${unregistered.reason}`]);
  column("7. Pins or links changed without a change in prose", list(maintenance, (one) =>
    `${where(one)} ${one.anchor === null ? "file root" : "#" + one.anchor}: ${one.change === "hash" ? "hash only" : "target changed"}`));
  return lines.join("\n");
}
