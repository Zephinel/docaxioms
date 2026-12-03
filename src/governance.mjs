// The governance report: what this batch changed in the files that govern the checks, against the baseline. It is
// read only: it never fails, it is not a docaxioms-allow block and is not copied into one. It is for the owner to see.
import { readBaseline } from "./baseline.mjs";
import { makeMatcher, measures } from "./check.mjs";
import { decisionRows } from "./decisions.mjs";
import { git } from "./git.mjs";
import { baseline as templateOf, canonical, differences } from "./relaxations.mjs";

const list = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]);
const NO_BASELINE = "there is no baseline, so what this batch changed cannot be told";
const EMPTY = { lines: [], core: [], decisions: [], sameBatch: [] };

/** A line of the report: the setting, the value compared with as `from` and the current one as `now`. */
function reported({ template, ...line }, against) {
  const scalar = ["pathExempt", "codeDocExempt", "decisions.citeExempt", "decisions.landedSection"];
  const before = scalar.includes(line.set) ? line.set.split(".").reduce((one, key) => one?.[key], against) : undefined;
  const { now, ...rest } = line;
  return { ...rest, from: template !== undefined ? template : before ?? null, now };
}

/**
 * Which of `files` (paths of the base tree) a line lets through, read as the check reads its setting. Where a setting
 * reaches further than one rule can say (a role, the decision id prefix), every file it may reach is named: naming
 * one too many is better than leaving one out.
 */
function affected(line, files, against, now) {
  const under = (folder) => (file) => typeof folder === "string" && folder !== ""
    && (file === folder.replace(/\/$/, "") || file.startsWith(folder.replace(/\/?$/, "/")));
  const glob = (patterns) => makeMatcher(list(patterns).filter((one) => typeof one === "string"));
  // A budget measures a file by its name and by the agent file name it stands for, as the budget check does.
  const budget = (patterns) => {
    const files = glob(patterns);
    return (file) => measures({ files, exempt: () => false }, file);
  };
  const regex = (pattern) => {
    try { return typeof pattern === "string" ? (file) => new RegExp(pattern).test(file) : () => false; } catch { return () => false; }
  };
  const either = (...tests) => (file) => tests.some((test) => test(file));
  const named = (...values) => either(...values.flatMap((value) => (value && typeof value === "object" ? Object.values(value) : [value])).map(under));
  const [key] = line.set.split(".");
  const role = (name) => [against?.[name], now[name], line.from, line.now];
  const tests = {
    // An entry leaves out every file that has it as a name on the way, or as the path up to there.
    ignore: () => (file) => file.split("/").some((part, index, parts) => part === line.now || parts.slice(0, index + 1).join("/") === line.now),
    // A path listed as gone is exempt from the same-batch rule.
    gonePaths: () => () => false,
    codeExtensions: () => (file) => typeof line.from === "string" && file.endsWith(line.from),
    "garden.exempt": () => glob(line.now),
    "budgets.exempt": () => budget(line.now),
    budgets: () => budget(line.files),
    pathExempt: () => regex(line.now),
    codeDocExempt: () => regex(line.now),
    "decisions.citeExempt": () => regex(line.now),
    // A decision is cited anywhere, so another prefix or table reaches every file.
    "decisions.id": () => () => true,
    entries: () => named(line.from, line.now),
    pathPrefixes: () => (file) => file.endsWith(".md"),
    reachable: () => (file) => file.endsWith(".md") && regex(line.from)(file) !== regex(line.now)(file),
    log: () => either(glob(line.from), glob(line.now)),
    // Each other setting of a role reads the files and folders of that role, before and after.
    decisions: () => named(...role("decisions").map((one) => one?.file ?? one)),
    research: () => named(...role("research").flatMap((one) => (one && typeof one === "object" ? [one.dir, one.items] : [one]))),
    history: () => named(...role("history").map((one) => one?.dir ?? one)),
    card: () => named(...role("card").map((one) => one?.file ?? one)),
  };
  const test = tests[line.set]?.() ?? tests[key]?.() ?? named(line.from, line.now);
  return files.filter(test);
}

/** The rows of the base's decision table that this batch changed or removed, as their cells read; new rows are not. */
function changedRows(before, after) {
  const waiting = new Map();
  for (const row of after) waiting.set(row.name, [...(waiting.get(row.name) ?? []), row]);
  const shown = (row) => row.cells.join(" | ");
  return before.flatMap((row) => {
    const now = waiting.get(row.name)?.shift();
    if (now && canonical(row.cells) === canonical(now.cells)) return [];
    return [{ set: "decisions", row: row.name, from: shown(row), now: now ? shown(now) : null }];
  });
}

/** The base's regular files this batch changed or deleted: committed, staged, or in the work tree. */
function touchedFiles(p, base) {
  const changed = new Set();
  const diff = (...args) => git(p.root, ["diff", "--name-only", "--no-renames", "--relative", "-z", ...args, "--", "."]).out;
  for (const out of [diff("--cached", base.base), diff()]) for (const file of out.split("\0")) if (file) changed.add(file);
  return base.files().filter((file) => changed.has(file));
}

/** The governance report when there is a baseline; see `governanceReport`. */
function made(p, base, invalid) {
  const notes = [...base.notes];
  const current = p.profile;
  if (base.state === "first") notes.push("the base has no docaxioms.json, a first onboarding: compared with the template");
  if (base.state === "unusable") notes.push("the base has no usable docaxioms.json, so what this batch loosened in it cannot be told");
  if (invalid.length) notes.push(`docaxioms.json has an invalid setting (${invalid.join(", ")}), so what this batch loosened cannot be told`);
  // What a setting the base did not set stands for, as the checks take it.
  const effective = (profile) => ({ ...profile, reachable: profile.reachable ?? "^docs/", log: profile.log ?? [] });
  const against = invalid.length ? undefined
    : base.state === "profile" ? effective(base.profile) : base.state === "first" ? templateOf(p).template : undefined;
  const lines = against ? differences(against, current).map((line) => reported(line, against)) : [];
  if (against && base.state === "profile") {
    for (const one of list(base.profile.codeExtensions).filter((ext) => !list(current.codeExtensions).includes(ext))) {
      lines.push({ set: "codeExtensions", from: one, now: null });
    }
  }
  // The core is listed, not judged against the base: update changes its hashes as a matter of course.
  const core = [];
  if (against && base.state === "profile") {
    const was = base.profile.core ?? {};
    const is = current.core ?? {};
    for (const key of ["dir", "source", "version", "commit"]) {
      if (canonical(was[key] ?? null) !== canonical(is[key] ?? null)) core.push({ set: `core.${key}`, from: was[key] ?? null, now: is[key] ?? null });
    }
    for (const name of [...new Set([...Object.keys(was.files ?? {}), ...Object.keys(is.files ?? {})])].sort()) {
      if (was.files?.[name] !== is.files?.[name]) core.push({ set: "core.files", files: name, from: was.files?.[name] ?? null, now: is.files?.[name] ?? null });
    }
  }
  // Rows are compared only where they can be told apart by the same table and prefix; else one note says why.
  const was = base.profile?.decisions ?? current.decisions;
  const is = current.decisions;
  let decisions = [];
  if (invalid.some((one) => one.startsWith("decisions"))) notes.push("the decisions setting is not valid, so the old decision rows were not compared");
  else if (was && is && (was.file !== is.file || was.id !== is.id)) notes.push("the decisions file or its id prefix changed, so the old decision rows were not compared here");
  else if (was && (!is || !p.isFile(is.file))) notes.push("there is no decisions file now, so the old decision rows were not compared here");
  else if (is) decisions = changedRows(base.decisionRows(), decisionRows(p));
  const touched = touchedFiles(p, base);
  const sameBatch = lines.flatMap((line) => {
    const paths = affected(line, touched, against, current);
    return paths.length ? [{ set: line.set, ...(line.files !== undefined && { files: line.files }), from: line.from, now: line.now, paths }] : [];
  });
  return { baseline: base.state, lines, core, decisions, sameBatch, notes };
}

/**
 * { baseline, lines, core, decisions, sameBatch, notes } for project `p`; `invalid` names the settings of the profile
 * that are not valid. `lines` are the settings looser than what they are compared with (the base's profile, or the
 * template in a first onboarding), with `from`; a code extension the base had and this batch removed is one too.
 * `core` lists the core's changes, not judged; `decisions` the old rows changed or removed; `sameBatch` the base's
 * files each line lets through that this batch changed or deleted. It never throws: what it could not tell is a note.
 */
export function governanceReport(p, invalid = []) {
  try {
    const base = readBaseline(p.root, p.profile);
    if (base.state === "none") return { baseline: "none", ...EMPTY, notes: [NO_BASELINE] };
    return made(p, base, invalid);
  } catch (error) {
    return { baseline: "unread", ...EMPTY, notes: [`the governance report could not be made: ${error.message}`] };
  }
}
