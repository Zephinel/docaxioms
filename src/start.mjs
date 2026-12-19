import { toString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";
import { findBase } from "./baseline.mjs";
import { lineCount, openItems, projectFiles } from "./check.mjs";
import { toLf } from "./eol.mjs";
import { commitOf, git, inGitRepo, uncommitted } from "./git.mjs";
import { impactWithChanges } from "./impact.mjs";
import { profileProblems, usableProfile } from "./profile.mjs";

const notLookedAt = "Only the current working tree in this project folder was checked. Stashes, other work trees and branches were not inspected. docaxioms check was not run.";

function readCard(files, card) {
  const { file, maxLines = 45, maxChars = 4000 } = card;
  const raw = files.read(file);
  const lf = toLf(raw);
  let end = lf.length;
  if (lineCount(lf) > maxLines) end = lf.split("\n", maxLines).join("\n").length + 1;
  end = Math.min(end, maxChars);
  // Count a CRLF as one character, but print it as written.
  if (end === lf.length) return { text: raw, truncated: false };
  let offset = 0;
  for (let i = 0; i < end; i++) offset += raw.startsWith("\r\n", offset) ? 2 : 1;
  return { text: raw.slice(0, offset), truncated: true };
}

function readPlan(files, research) {
  const md = files.markdown(research.items);
  const { lastOpenLine, reason } = openItems(md, research);
  if (reason) return { reason: `cannot tell which items are open: ${reason}` };
  const items = { paused: [], delivered: [] };
  visit(md.tree, ["paragraph", "heading"], (node) => {
    const { line } = node.position.start;
    if (line > lastOpenLine) return;
    const text = toString(node, { includeHtml: false }).trim();
    const mark = /\((paused|delivered) \d{4}-\d{2}-\d{2}\)\s*[.!?。！？]?$/.exec(text);
    if (mark) items[mark[1]].push({ line, text });
  });
  return items;
}

function background(root, profile, header) {
  if (!inGitRepo(root)) return { reason: "not in a git work tree" };
  const branch = git(root, ["symbolic-ref", "--short", "-q", "HEAD"], [0, 1]).out.trim() || "detached";
  const head = header ? header.head : commitOf(root, "HEAD") ?? null;
  const title = head ? git(root, ["show", "-s", "--no-show-signature", "--format=%s", head]).out.trimEnd() : null;
  const { ref, base, degraded } = header?.comparison ?? findBase(root, profile.history?.base);
  const commits = base ? Number(git(root, ["rev-list", "--count", `${base}..${head}`]).out) : null;
  return { branch, head, title, ref, base, commits, reason: base ? null : degraded };
}

function part(empty, read) {
  try { return { ...empty, ...read() }; }
  catch (error) { return { ...empty, reason: error.message }; }
}

export function start(root, profile) {
  const files = projectFiles(root);
  const settings = usableProfile(profile);
  if (!settings) throw new Error("docaxioms.json: the profile must be a JSON object");
  const { card, research } = settings;
  const changes = part({ checked: false, items: [] }, () => uncommitted(root));
  // The impact command refuses a profile with a mistake in it: a setting left out would look like nothing found.
  const impact = part({}, () => {
    const problems = profileProblems(profile);
    if (problems.length) throw new Error(problems.join("; "));
    return impactWithChanges(root, profile, changes);
  });
  return {
    changes,
    background: part({}, () => background(root, settings, impact.header)),
    card: part({ file: card?.file ?? null, reason: null, text: "", truncated: false },
      () => card ? readCard(files, card) : { reason: "card.file is not set, or not valid" }),
    plan: part({ file: research?.items ?? null, reason: null, paused: [], delivered: [] },
      () => research ? readPlan(files, research) : { reason: "research.items is not set, or not valid" }),
    impact,
    notLookedAt,
  };
}

function impactLines({ header, renames, pins, decisions, mappings, unregistered, maintenance, reason }) {
  if (reason) return [`Impact unavailable: ${reason}`, "See docaxioms impact."];
  const lines = ["Impact"];
  const locations = (name, items) => {
    const places = items.slice(0, 5).map(({ file, line }) => `${file}:${line}`);
    lines.push([`${name}: ${items.length}`, ...places].join(" "));
  };
  locations("Settle first", pins.filter((one) => one.action));
  locations("Review now", pins.filter((one) => one.review));
  const skipped = new Map();
  const skip = (name, why) => {
    if (!skipped.has(why)) skipped.set(why, new Set());
    skipped.get(why).add(name);
  };
  const count = (name, n) => { if (n) lines.push(`${name}: ${n}`); };
  if (!renames.compared) skip("Heading renames", renames.reason);
  for (const [name, column] of [["Decision changes", decisions], ["Changed code without a registered dependency", unregistered],
    ["Pins or links changed without a change in prose", maintenance]]) {
    if (column.compared) count(name, column.items.length);
    else skip(name, column.reason);
  }
  count("Waiting upstream", pins.filter((one) => one.waits.length).length);
  count("Mapped code changed", mappings.findings.length);
  for (const one of header.mappingBases) if (!one.base) skip(`codeToDocs[${one.index}]`, one.degraded);
  const { degraded, notes, decisionNotes } = header.comparison;
  for (const [why, names] of skipped) lines.push(`${[...names].join(", ")} not compared: ${why}`);
  for (const note of new Set([degraded, ...notes, ...decisionNotes, ...mappings.notes])) {
    if (note && !skipped.has(note)) lines.push(note);
  }
  lines.push("See docaxioms impact.");
  return lines;
}

const pathText = (path) => /[\x00-\x1f]/.test(path) ? JSON.stringify(path) : path;

export function formatStart({ changes, background, card, plan, impact, notLookedAt }) {
  const lines = [];
  if (changes.items.length) {
    lines.push(`Check uncommitted changes first: ${changes.items.length}`);
    if (!changes.checked) lines.push(`The list may not be complete: ${changes.reason}`);
    const n = plan.paused.length;
    if (plan.reason) lines.push(`Paused items unknown: ${plan.reason}`);
    else if (n) lines.push(`${n} paused ${n === 1 ? "item" : "items"} in the plan. This may not account for these changes.`);
    else lines.push("No paused items in the plan.");
    for (const { path, status, from } of changes.items.slice(0, 20)) {
      lines.push(`${status} ${from ? pathText(from) + " -> " : ""}${pathText(path)}`);
    }
    lines.push('See "Before work" in GUIDE.md.');
  } else lines.push(`Uncommitted changes: ${changes.checked ? "none" : "could not check: " + changes.reason}`);

  const { branch, head, title, base, ref, commits, reason } = background;
  lines.push("", "Background");
  if (branch) lines.push(`${branch}, HEAD ${head ? head + " " + title : "not yet committed"}`);
  if (base) lines.push(`Comparison base (${ref}): ${base}, ${commits} ${commits === 1 ? "commit" : "commits"} since (comparison range only)`);
  if (reason) lines.push(reason);

  lines.push("", `Stage card${card.file ? ": " + card.file : ""}${card.truncated ? " (truncated)" : ""}`, card.reason ?? card.text);
  lines.push("", `Plan${plan.file ? ": " + plan.file : ""}`);
  if (plan.reason) lines.push(plan.reason);
  else for (const [name, items] of [["Paused", plan.paused], ["Delivered, awaiting owner acceptance", plan.delivered]]) {
    lines.push(`${name}:${items.length ? "" : " none"}`);
    for (const { line, text } of items) lines.push(`${plan.file}:${line} ${text}`);
  }
  return [...lines, "", ...impactLines(impact), "", notLookedAt].join("\n");
}
