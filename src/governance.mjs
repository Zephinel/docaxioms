// The governance report: what this batch changed in the files that govern the checks, against the baseline. It is
// read only: it never fails, it is not a docaxioms-allow block and is not copied into one. It is for the owner to see.
import { readBaseline } from "./baseline.mjs";
import { makeMatcher, measures } from "./check.mjs";
import { decisionRows } from "./decisions.mjs";
import { git } from "./git.mjs";
import { baseline as templateOf, canonical, differences } from "./relaxations.mjs";

const list = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]);
const NO_BASELINE = "there is no baseline, so what this batch changed cannot be told";
const EMPTY = { lines: [], core: [], decisions: [], sameBatch: [], complete: false };
const PROFILE = "docaxioms.json";
// Settings compared in sections of their own, or exactly: the core is listed, a code extension added only adds checks.
const OWN = (path) => path === "core" || path.startsWith("core.") || path === "codeExtensions";

/** Each setting of a profile as [path, value]: a plain object is opened, anything else is one value. */
const leaves = (value, path = []) => (value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length
  ? Object.entries(value).flatMap(([key, one]) => leaves(one, [...path, key]))
  : path.length ? [[path.join("."), value]] : []);

/** What a setting not set stands for, as the checks take it. */
const effective = (profile) => ({
  ...profile,
  reachable: profile.reachable ?? "^docs/",
  log: profile.log ?? [],
  ...(profile.history && { history: { ...profile.history, base: profile.history.base ?? "origin/main" } }),
});

/** A line of the report: the setting, the value compared with as `from` and the current one as `now`. */
function reported({ template, ...line }, against) {
  const scalar = ["pathExempt", "codeDocExempt", "decisions.citeExempt", "decisions.landedSection"];
  const before = scalar.includes(line.set) ? line.set.split(".").reduce((one, key) => one?.[key], against) : undefined;
  const { now, ...rest } = line;
  return { ...rest, from: template !== undefined ? template : before ?? null, now };
}

/**
 * Which of `files` (paths of the base tree) a line lets through. A setting that names the files it lets through (an
 * exemption, an ignored path, a budget, a code extension) is read as its check reads it; any other change can reach
 * further than one rule can say (a role, a scope, an entry, a command rule), so it names every file this batch
 * touched, but the profile itself: naming one too many is better than leaving one out.
 */
function affected(line, files) {
  const glob = (patterns) => makeMatcher(list(patterns).filter((one) => typeof one === "string"));
  // A budget measures a file by its name and by the agent file name it stands for, as the budget check does.
  const budget = (patterns) => {
    const matches = glob(patterns);
    return (file) => measures({ files: matches, exempt: () => false }, file);
  };
  const regex = (pattern) => {
    try { return typeof pattern === "string" ? (file) => new RegExp(pattern).test(file) : () => false; } catch { return () => false; }
  };
  const named = {
    // An entry leaves out every file that has it as a name on the way, or as the path up to there.
    ignore: () => (file) => file.split("/").some((part, index, parts) => part === line.now || parts.slice(0, index + 1).join("/") === line.now),
    // A path listed as gone is exempt from the same-batch rule.
    gonePaths: () => () => false,
    codeExtensions: () => (file) => typeof line.from === "string" && file.endsWith(line.from),
    "garden.exempt": () => glob(line.now),
    "budgets.exempt": () => budget(line.now),
    "budgets.maxLines": () => budget(line.files),
    "budgets.maxChars": () => budget(line.files),
    pathExempt: () => regex(line.now),
    codeDocExempt: () => regex(line.now),
    "decisions.citeExempt": () => regex(line.now),
  };
  const test = line.looser ? named[line.set]?.() : undefined;
  return files.filter(test ?? ((file) => file !== PROFILE));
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
  // Committed on the branch, staged, and in the work tree, each on its own, so that one does not cancel another.
  for (const out of [diff(base.base, "HEAD"), diff("--cached"), diff()]) for (const file of out.split("\0")) if (file) changed.add(file);
  return base.files().filter((file) => changed.has(file));
}

/** The governance report when there is a baseline; see `governanceReport`. */
function made(p, base, invalid) {
  const notes = [...(base.degraded ? [base.degraded] : []), ...base.notes];
  let complete = true;
  const unknown = (note) => { notes.push(note); complete = false; };
  if (base.state === "first") notes.push("the base has no docaxioms.json, a first onboarding: compared with the template");
  if (base.state === "unusable") unknown("the base has no usable docaxioms.json, so what this batch changed in it cannot be told");
  // A setting that is not valid is dropped from the profile the checks read; here it counts as unchanged, and is named.
  const bad = (path) => invalid.some((one) => one === path || one.startsWith(`${path}.`) || path.startsWith(`${one}.`));
  if (invalid.length) unknown(`docaxioms.json has an invalid setting (${invalid.join(", ")}), so what this batch changed in it cannot be told`);
  const known = (profile, from) => {
    const out = structuredClone(profile);
    for (const path of invalid) {
      const keys = path.split(".");
      const was = keys.reduce((one, key) => one?.[key], from);
      let at = out;
      for (const key of keys.slice(0, -1)) at = at[key] ??= {};
      if (was === undefined) delete at[keys.at(-1)]; else at[keys.at(-1)] = structuredClone(was);
    }
    return out;
  };
  const against = base.state === "profile" ? effective(base.profile) : base.state === "first" ? templateOf(p).template : undefined;
  const current = against ? known(base.state === "profile" ? effective(p.profile) : p.profile, against) : p.profile;
  const lines = [];
  if (against) {
    lines.push(...differences(against, current).map((line) => ({ ...reported(line, against), looser: true })));
    if (base.state === "profile") {
      for (const one of list(against.codeExtensions).filter((ext) => !list(current.codeExtensions).includes(ext))) {
        lines.push({ set: "codeExtensions", from: one, now: null, looser: true });
      }
      // Every other setting that changed, looser or not: what cannot be judged is still shown.
      const covered = (path) => lines.some(({ set }) => set === path || set.startsWith(`${path}.`) || path.startsWith(`${set}.`));
      const was = new Map(leaves(against));
      const is = new Map(leaves(current));
      for (const path of [...new Set([...was.keys(), ...is.keys()])].sort()) {
        if (OWN(path) || covered(path) || canonical(was.get(path) ?? null) === canonical(is.get(path) ?? null)) continue;
        lines.push({ set: path, from: was.get(path) ?? null, now: is.get(path) ?? null, looser: false });
      }
    }
  }
  // The core is listed, not judged against the base: update changes its hashes as a matter of course.
  const core = [];
  if (base.state === "profile" && !bad("core")) {
    const was = base.profile.core ?? {};
    const is = p.profile.core ?? {};
    for (const key of ["dir", "source", "version", "commit"]) {
      if (canonical(was[key] ?? null) !== canonical(is[key] ?? null)) core.push({ set: `core.${key}`, from: was[key] ?? null, now: is[key] ?? null });
    }
    for (const name of [...new Set([...Object.keys(was.files ?? {}), ...Object.keys(is.files ?? {})])].sort()) {
      if (was.files?.[name] !== is.files?.[name]) core.push({ set: "core.files", files: name, from: was.files?.[name] ?? null, now: is.files?.[name] ?? null });
    }
  }
  // Rows are compared only where they can be told apart by the same table and prefix; else one note says why.
  const was = base.profile?.decisions ?? p.profile.decisions;
  const is = p.profile.decisions;
  let decisions = [];
  if (bad("decisions")) unknown("the decisions setting is not valid, so the old decision rows were not compared");
  else if (was && is && (was.file !== is.file || was.id !== is.id)) unknown("the decisions file or its id prefix changed, so the old decision rows were not compared here");
  else if (was && (!is || !p.isFile(is.file))) unknown("there is no decisions file now, so the old decision rows were not compared here");
  else if (is) decisions = changedRows(base.decisionRows(), decisionRows(p));
  const touched = touchedFiles(p, base);
  const sameBatch = lines.flatMap(({ looser, ...line }) => {
    const paths = affected({ looser, ...line }, touched);
    return paths.length ? [{ ...line, paths }] : [];
  });
  return { baseline: base.state, lines, core, decisions, sameBatch, notes, complete };
}

/**
 * { baseline, lines, core, decisions, sameBatch, notes, complete } for project `p`; `invalid` names the settings of
 * the profile that are not valid (dotted paths). `lines` are the settings that changed against what they are compared
 * with (the base's profile, or the template in a first onboarding, where only what is looser is shown), with `from`;
 * `looser` says whether the comparison with the template's rules shows it looser (a code extension removed is), or it
 * only changed.
 * `core` lists the core's changes, not judged; `decisions` the old rows changed or removed; `sameBatch` the base's
 * files each line lets through that this batch changed or deleted. `complete` is whether every part was compared. It
 * never throws: what it could not tell is a note.
 */
export function governanceReport(p, invalid = []) {
  try {
    const base = readBaseline(p.root, p.profile);
    if (base.state === "none") return { baseline: "none", ...EMPTY, notes: [NO_BASELINE, ...(base.degraded ? [base.degraded] : [])] };
    return made(p, base, invalid);
  } catch (error) {
    return { baseline: "unread", ...EMPTY, notes: [`the governance report could not be made: ${error.message}`] };
  }
}
