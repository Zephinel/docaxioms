import { posix } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { visit } from "unist-util-visit";
import { readBaseline } from "./baseline.mjs";
import { baseDocuments, mappedChanges, mappedDocs, mappingOutcome, pathsInCode, project, projectPath } from "./project.mjs";
import { citations, decisionRows, pairs } from "./decisions.mjs";
import { commitOf, inGitRepo, uncommitted } from "./git.mjs";
import { parseMarkdown } from "./markdown.mjs";
import { passages } from "./passages.mjs";
import { location, ownerOf, pinGraph } from "./pin-graph.mjs";
import { inspectPins, parsePinComment, resolvePinPath } from "./pins.mjs";
import { refuseInvalid } from "./profile.mjs";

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
  try {
    if (!settings || !p.isFile(settings.file)) return skipped("no current decisions file");
  } catch (error) { return skipped(error.message); }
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

/** The files that the code pins among `pins`, as { file, pin }, name: whatever range or hash each has. */
const codeTargets = (pins) => new Set(pins.filter(({ pin }) => pin && !pin.malformed && !pin.anchor)
  .map(({ file, pin }) => resolvePinPath(file, pin.rawPath).path).filter((path) => path !== undefined));

/**
 * The files that a code pin named in a current document of the base and none names now, wherever the pin was and
 * whether or not the prose changed with it. `exists` is null when the file could not be looked at. A path that is no file
 * now and was none at the base is left out: that pin was broken, and no code lost it.
 */
function lastPinRemoved(p, records, files, base) {
  if (!files) return skipped(base.degraded);
  const current = new Set(p.currentDocs);
  // As in check's retirement gate, a current document that a sparse checkout leaves out is not read from the index:
  // while one is not in the working tree, whether a file lost its last code pin cannot be told from the working tree (A6).
  const unseen = baseDocuments([...p.skipped].filter((file) => !current.has(file)), p.profile).sort();
  if (unseen.length) {
    const sample = unseen.slice(0, 3).join(", ") + (unseen.length > 3 ? ` (+${unseen.length - 3})` : "");
    return skipped(`${sample} not checked out (skip-worktree)`);
  }
  const all = base.files();
  const documents = baseDocuments(all, base.profile ?? p.profile);
  const pinsOf = (list) => list.flatMap((file) => parseMarkdown(base.readListed(file)).htmlComments.map((comment) => ({ file, pin: parsePinComment(comment) })));
  const now = codeTargets(records);
  // A document that is as it was and still in the working tree has its pins in `records`, so only the others are read from the base.
  const was = codeTargets(pinsOf(documents.filter((file) => files.has(file) || !current.has(file))));
  const there = new Set(all);
  return compared([...was].filter((file) => !now.has(file)).sort()
    .map((file) => ({ file, exists: p.seen(p.isFile, file) ?? null })).filter(({ file, exists }) => exists !== false || there.has(file)));
}

/**
 * Computes the dependency-ordered review report for `root`, comparing against `override` or the profile's default base.
 * Throws if `profile` is invalid or `override` does not resolve.
 */
export function impact(root, profile, { base: override } = {}) {
  refuseInvalid(profile);
  return impactWithChanges(project(root, profile), uncommitted(root), override);
}

export function impactWithChanges(p, changes, override) {
  const { root } = p;
  const defaults = p.baseline();
  const base = override === undefined ? defaults : readBaseline(root, p.profile, p.baseCommit(override));
  if (override !== undefined && !base.base) throw new Error(base.degraded);
  const head = changes.checked || inGitRepo(root) ? commitOf(root, "HEAD") ?? null : null;
  const dirty = changes.items.length > 0 || (changes.checked ? false : null);
  const mappingBases = (p.profile.codeToDocs ?? []).map((mapping, index) => ({
    index, ...p.baseCommit(override ?? mapping.base ?? p.baseRef()),
  }));
  const records = inspectPins(p, undefined, undefined, true);
  const { files, missed } = p.changedSince(base);
  // With a folder left unread, what a column found stands, and what it did not find is not known.
  const whole = (column) => (missed && column.compared ? { ...column, compared: false, reason: missed } : column);
  const { findings, notes, reason, baseOnly } = override === undefined ? mappedChanges(p) : mappingOutcome(p, override);
  return {
    header: { workingTree: true, head, dirty, dirtyReason: changes.checked ? null : changes.reason, missed, defaultBase: summary(defaults), comparison: summary(base), mappingBases },
    renames: { compared: Boolean(defaults.base), reason: defaults.degraded },
    pins: pinReport(p, records),
    decisions: decisions(p, base),
    mappings: { compared: reason === null, ...(reason && { reason, baseOnly }), findings, notes },
    unregistered: whole(unregistered(p, records, files, base)),
    maintenance: whole(maintenance(p, files, base)),
    // Unlike what was found in read files, "none names it now" cannot be proved while a folder was not read (A6).
    lastPinRemoved: missed ? skipped(missed) : lastPinRemoved(p, records, files, base),
  };
}

/**
 * What describes each file of `paths`, before a change to it: the pins and codeToDocs mappings that name it, and apart
 * from these registered ties, the decision numbers and document paths written in the file. Needs no change and no base.
 * Throws if `profile` is invalid or a path is no file of the project.
 */
export function lookup(root, profile, paths) {
  refuseInvalid(profile);
  const p = project(root, profile);
  const files = new Set(paths.map((path) => {
    const file = projectPath(path);
    if (!file || !p.isFile(file)) throw new Error(`--path ${path}: no such file in the project (give its path from the project's root)`);
    return file;
  }));
  const records = inspectPins(p).filter(({ pin }) => !pin.malformed);
  // `./` and `../` start at the folder of the file that names the document.
  const folderFrom = (file) => (folder) => /^\.\.?(\/|$)/.test(folder) ? posix.join(posix.dirname(file), folder) : folder;
  const settings = p.profile.decisions;
  // Without the table, whether a number has a row is not known.
  const rows = settings && p.isFile(settings.file) ? decisionRows(p) : null;
  return {
    missed: p.missed,
    decisionsFile: settings?.file ?? null,
    files: [...files].map((file) => ({
      file,
      pins: pinReport(p, records.filter((one) => resolvePinPath(one.file, one.pin.rawPath).path === file))
        .map(({ file, line, target, status, passage }) => ({ file, line, target, status, passage })).sort(position),
      mappings: (p.profile.codeToDocs ?? []).flatMap((mapping, index) => p.match(mapping.code)(file) ? [{ index, docs: mappedDocs(mapping) }] : []),
      mentions: {
        decisions: [...Map.groupBy(settings ? citations(p, file) : [], (one) => one.name)].map(([id, all]) => {
          const row = rows?.find((one) => one.name === id);
          return { id, lines: [...new Set(all.map((one) => one.line))], row: rows && Boolean(row), status: row?.statusText || null, landing: row?.landing || null };
        }),
        documents: [...Map.groupBy(pathsInCode(p, folderFrom(file), [file]), (one) => one.path)]
          .map(([path, all]) => ({ path, lines: [...new Set(all.map((one) => one.line))] })),
      },
    })),
  };
}

export function formatLookup({ missed, decisionsFile, files }) {
  const lines = missed ? [`Not everything was read: ${missed}`, ""] : [];
  for (const { file, pins, mappings, mentions } of files) {
    lines.push(file, "Registered");
    for (const one of pins) lines.push(`  ${where(one)} ${passageOf(one)} pins ${one.target} (${one.status})`);
    for (const { index, docs } of mappings) lines.push(`  ${docs.join(", ")} by codeToDocs[${index}]`);
    if (!pins.length && !mappings.length) lines.push(`  no pin and no codeToDocs mapping names this file${missed ? ", as far as could be read" : ""}`);
    lines.push("Only mentioned in the file");
    for (const { id, lines: at, row, status, landing } of mentions.decisions) {
      const said = row === null ? `not looked up: ${decisionsFile} does not exist` : row ? `${status ?? "no status"}, ${landing ?? "no landing"}` : "has no row";
      lines.push(`  ${id} (${at.map((line) => `L${line}`).join(", ")}) ${said}`);
    }
    for (const { path, lines: at } of mentions.documents) lines.push(`  ${path} (${at.map((line) => `L${line}`).join(", ")})`);
    if (!mentions.decisions.length && !mentions.documents.length) lines.push(`  none${missed ? ", as far as could be read" : ""}`);
    lines.push("");
  }
  return lines.join("\n").trimEnd();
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

export function formatImpact({ header, renames, pins, decisions, mappings, unregistered, maintenance, lastPinRemoved }) {
  const { head, dirty, dirtyReason, defaultBase, comparison, mappingBases } = header;
  const lines = [`Working tree, HEAD ${head ?? "unknown"}, uncommitted changes: ${dirty === null ? "unknown" : dirty ? "yes" : "no"}${dirtyReason ? ` (${dirtyReason})` : ""}`];
  if (header.missed) lines.push(`Not everything was read: ${header.missed}`);
  const showBase = (name, one) => {
    lines.push(`${name} (${one.ref}): ${one.base ?? "not compared"}`);
    lines.push(...[one.degraded, ...(one.notes ?? []), ...(one.decisionNotes ?? [])].filter(Boolean));
  };
  showBase("Default base (heading renames, as pin --relocate uses it)", defaultBase);
  if (comparison.ref !== defaultBase.ref) showBase("Comparison", comparison);
  for (const one of mappingBases) if (one.ref !== defaultBase.ref) showBase(`codeToDocs[${one.index}]`, one);

  // With a reason, what is listed is not all there may be, and nothing listed is not "none".
  const column = (title, items, reason = null) => lines.push("", title, ...items,
    ...(reason ? [`not compared${items.length ? " in full" : ""}: ${reason}`] : items.length ? [] : ["none"]));
  const list = (title, { compared, reason, items }, render) => column(title, items.map(render), compared ? null : reason);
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
  column("1. Settle first", first, header.missed);
  list("2. Decision changes", decisions, (one) => `${one.id} ${one.change} ${one.landing ?? "-"}`);
  const review = [];
  for (const { members } of grouped(pins.filter((one) => one.review), true)) {
    review.push(members[0].cycle ? "Review cycle together" : passageOf(members[0]));
    for (const one of members) review.push(`  ${where(one)} ${one.target} (${one.status === "ok" ? "review with group" : one.status})`);
  }
  column("3. Review now", review, header.missed);
  const waiting = [];
  const roots = new Set(pins.flatMap((one) => one.waits));
  for (const one of pins) {
    if (!roots.has(where(one))) continue;
    const names = (one.cycle ?? [where(one)]).filter((name) => roots.delete(name));
    const groups = grouped(pins.filter((item) => item.waits.includes(where(one))), false);
    waiting.push(`${groups.length} waiting for ${names.join(", ")}`,
      groups.map(({ members }) => passageOf(members[0]) + (members.some((one) => one.status === "changed") ? " (changed)" : "")).join(", "));
  }
  column("4. Waiting upstream", waiting, header.missed);
  const reason = mappings.baseOnly ? null : mappings.reason;
  const mapped = [...mappings.findings.map((one) => one.message), ...mappings.notes.filter((one) => one !== reason)];
  column("5. Mapped code changed", mapped, reason);
  column("6. Changed code without a registered dependency", unregistered.compared || unregistered.items.length ? [String(unregistered.items.length)] : [],
    unregistered.compared ? null : unregistered.reason);
  list("7. Pins or links changed without a change in prose", maintenance, (one) =>
    `${where(one)} ${one.anchor === null ? "file root" : "#" + one.anchor}: ${one.change === "hash" ? "hash only" : "target changed"}`);
  list("8. Last code pin removed", lastPinRemoved, ({ file, exists }) =>
    `${file}${exists ? "" : exists === null ? " (could not be looked at)" : " (not in the working tree)"}`);
  return lines.join("\n");
}
