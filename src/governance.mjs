// The governance report: what this batch changed in the files that govern the checks, against the baseline. It is
// read only: it never fails, it is not a docaxioms-allow block and is not copied into one. It is for the owner to see.
import { readBaseline } from "./baseline.mjs";
import { decisionRows } from "./decisions.mjs";
import { git } from "./git.mjs";
import { baseline as templateOf, canonical, differences } from "./relaxations.mjs";

const list = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]);
const NO_BASELINE = "there is no baseline, so what this batch changed cannot be told";
const EMPTY = { compared: null, lines: [], core: [], decisions: [], sameBatch: null, complete: false };
const PROFILE = "docaxioms.json";
// The core is listed in a section of its own; a code extension added only adds checks, and one removed is a line.
const OWN = (path) => path[0] === "core" || path[0] === "codeExtensions";
// Settings that are a set of names however they are written: one name or a list, in any order.
const SETS = ["ignore", "gonePaths", "entries", "pathPrefixes", "log", "garden.exempt"];
// What `differences()` reports with no way to tell looser from stricter: a scope, or where a role is.
const UNJUDGED = /^(reachable|log|entries$|decisions\.(file|id|landedSection)|research\.(dir|items)|history\.|card\.file)/;
// An exemption written as one pattern: a new one lets more through, another one in its place may let less.
const PATTERNS = ["pathExempt", "codeDocExempt", "decisions.citeExempt"];
// One setting inside another, either way round, as onboard reads an invalid one.
const covers = (one, other) => one.every((key, at) => at >= other.length || other[at] === key);

/**
 * Each setting of a profile as [path of keys, value]: a plain object is opened, anything else is one value; a project's
 * own `x-` setting is one value, since its check reads it whole.
 */
const leaves = (value, path = []) => (value && typeof value === "object" && !Array.isArray(value)
  && !String(path.at(-1) ?? "").startsWith("x-")
  ? Object.entries(value).flatMap(([key, one]) => leaves(one, [...path, key]))
  : path.length ? [[path, value]] : []);

/** A setting's value as the checks compare it: a set of names sorted, a log path without a leading `./`. */
const normal = (path, value) => {
  const set = path.join(".");
  // A budget rule's patterns and exemptions are sets of names too; the rules are compared as a set of rules.
  const names = (one) => [...new Set(list(one))].sort();
  if (set === "budgets") {
    return list(value).map((rule) => (rule && typeof rule === "object"
      ? Object.fromEntries(Object.entries({ ...rule, files: names(rule.files), exempt: names(rule.exempt) }).filter(([key, one]) => key !== "exempt" || one.length))
      : rule)).sort((a, b) => (canonical(a) < canonical(b) ? -1 : 1));
  }
  if (!SETS.includes(set)) return value;
  // As the checks read them: a log path without a leading `./`, a gone folder without a trailing `/`.
  const strip = (one) => (typeof one !== "string" ? one : set === "log" ? one.replace(/^(?:\.\/)+/, "") : set === "gonePaths" ? one.replace(/\/$/, "") : one);
  return [...new Set(list(value).map(strip))].sort();
};
/** A path of keys as the report writes it: dotted, or as a list when a key holds a dot itself. */
const shown = (path) => (path.some((key) => String(key).includes(".")) ? JSON.stringify(path) : path.map((key) => key || '""').join("."));

/**
 * Whether a setting reads the same to the checks: a set of names in any spelling, a list absent or empty; elsewhere a
 * setting absent and one set to null differ.
 */
function unchanged(path, before, after, had, has) {
  if ([...SETS, "budgets"].includes(path.join("."))) return canonical(normal(path, before)) === canonical(normal(path, after));
  // An exemption pattern not set is "^$", which exempts nothing.
  if (PATTERNS.includes(path.join("."))) return (before ?? "^$") === (after ?? "^$");
  // The checks' own lists read absent as empty; a project's own `x-` setting is read by its check, as it is written.
  const empty = (value) => value === undefined || (Array.isArray(value) && !value.length);
  if (!path.some((key) => String(key).startsWith("x-")) && empty(before) && empty(after)) return true;
  return had === has && canonical(before) === canonical(after);
}

/** The value at a path of keys in a profile. */
const at = (profile, path) => path.reduce((one, key) => one?.[key], profile);

/** What a setting not set stands for, as the checks take it. */
const effective = (profile, other) => ({
  ...profile,
  reachable: profile.reachable ?? "^docs/",
  log: profile.log ?? [],
  // The base to compare with is origin/main when not set; where either side has the history role, that is compared.
  ...((profile.history || other?.history) && { history: { ...profile.history, base: profile.history?.base ?? "origin/main" } }),
});

/** A line of the report: the setting, the value compared with as `from` and the current one as `now`. */
function reported({ template, ...line }, against, current) {
  const scalar = ["pathExempt", "codeDocExempt", "decisions.citeExempt", "decisions.landedSection"];
  const before = scalar.includes(line.set) ? line.set.split(".").reduce((one, key) => one?.[key], against) : undefined;
  const { now, ...rest } = line;
  // A budget's rules that replace the template's cannot be told looser or stricter, nor can a scope or a role's place.
  const from = template !== undefined ? template : before ?? null;
  // Budget rules are compared pattern by pattern, and a rule over another pattern may cover the same files: a budget
  // line is looser only when one rule at most is left, and a rule's removal only when none is.
  const rules = list(current.budgets).length;
  const budget = line.set.split(".")[0] === "budgets" && (line.set === "budgets" ? now !== null || rules > 0 : rules > 1);
  const looser = !UNJUDGED.test(line.set) && !budget && !(PATTERNS.includes(line.set) && from !== null);
  return { ...rest, from, now, looser, path: line.set.split(".") };
}

/**
 * Whether the lines already account for every part of a setting that changed from `was` to `is`: a set of names whose
 * every added or removed name is in a line, or a value a line of the same setting gives, or a whole the line removed.
 */
function explained(path, was, is, lines) {
  const mine = lines.filter((line) => canonical(line.path) === canonical(path));
  const inside = (line) => line.path.length < path.length && covers(path, line.path);
  if (is === undefined && lines.some((line) => line.now === null && line.files === undefined && inside(line))) return true;
  if (SETS.includes(path.join("."))) {
    const named = new Set(mine.flatMap((line) => [...normal(path, line.from ?? []), ...normal(path, line.now ?? [])]));
    const before = new Set(normal(path, was));
    const after = new Set(normal(path, is));
    return [...before, ...after].filter((one) => before.has(one) !== after.has(one)).every((one) => named.has(one));
  }
  return mine.some((line) => line.files === undefined && canonical(line.now) === canonical(is ?? null));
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
  let complete = !base.degraded;
  const unknown = (note) => { notes.push(note); complete = false; };

  if (base.state === "unusable") unknown("the base has no usable docaxioms.json, so what this batch changed in it cannot be told");
  // A setting the checks drop as invalid is unknown, not absent (A6): nothing under it is compared, and it is named.
  const unread = (path) => invalid.some((one) => covers(one, path));
  if (invalid.length) unknown(`docaxioms.json has an invalid setting (${invalid.map(shown).join(", ")}), so what this batch changed in it cannot be told`);
  // A first onboarding is compared with the template of the documents folder init recorded; when that record is not
  // valid, which template is not known.
  const folderUnknown = base.state === "first" && unread(["init", "docs"]);
  if (base.state === "first" && !folderUnknown) notes.push("the base has no docaxioms.json, a first onboarding: settings compared with the template");
  if (folderUnknown) unknown("the documents folder init recorded is not valid, so which template to compare with is not known");
  const against = base.state === "profile" ? effective(base.profile, p.profile)
    : base.state === "first" && !folderUnknown ? templateOf(p).template : undefined;
  // The default base is filled on the side compared with only, so that a role the batch removed stays absent.
  const current = base.state === "profile" ? effective(p.profile) : p.profile;
  const lines = [];
  if (against) {
    // A name added or removed only in its spelling (a log's `./`, a gone folder's `/`) is the same to the checks.
    const respelt = (line) => {
      const path = line.set.split(".");
      if (PATTERNS.includes(line.set)) return (at(against, path) ?? "^$") === (at(current, path) ?? "^$");
      if (!SETS.includes(line.set)) return false;
      const [before, after] = [normal(path, at(against, path)), normal(path, at(current, path))];
      const one = (value) => normal(path, value)[0];
      return line.now !== null && line.now !== undefined && typeof line.now !== "object" ? before.includes(one(line.now))
        : line.from !== null && line.from !== undefined && typeof line.from !== "object" ? after.includes(one(line.from)) : false;
    };
    lines.push(...differences(against, current).filter((line) => !respelt(line)).map((line) => reported(line, against, current)));
    if (base.state === "profile") {
      for (const one of list(against.codeExtensions).filter((ext) => !list(current.codeExtensions).includes(ext))) {
        lines.push({ set: "codeExtensions", from: one, now: null, looser: true, path: ["codeExtensions"] });
      }
      // Every other change, looser or not: what the comparison with the template cannot judge is still shown.
      const was = new Map(leaves(against).map(([path, value]) => [JSON.stringify(path), value]));
      const is = new Map(leaves(current).map(([path, value]) => [JSON.stringify(path), value]));
      for (const key of [...new Set([...was.keys(), ...is.keys()])].sort()) {
        const path = JSON.parse(key);
        const [before, after] = [was.get(key), is.get(key)];
        if (OWN(path) || unchanged(path, before, after, was.has(key), is.has(key))) continue;
        if (explained(path, before, after, lines)) continue;
        // A side where the setting is absent is left out, so that it reads apart from one set to null.
        lines.push({ set: shown(path), ...(was.has(key) && { from: before }), ...(is.has(key) && { now: after }), looser: false, path });
      }
    }
  }
  // A list that both gained and lost names this batch, a budget pattern that more than one rule names, or a rule of
  // several parts that did not go one way (below), may cover more or less than before: which, its members alone cannot tell, so none of its lines is
  // judged looser. The same in a first onboarding, against the template.
  if (against) {
    const both = (before, after) => before.some((one) => !after.includes(one)) && after.some((one) => !before.includes(one));
    const rules = (profile, files) => list(profile.budgets).filter((rule) => list(rule.files).includes(files));
    const exempt = (profile, files) => list(rules(profile, files)[0]?.exempt);
    for (const line of lines) {
      const path = line.set.split(".");
      // A rule of several parts (a budget rule, the stage card) is looser only when the whole rule went one way: the same
      // files, no exemption gone, and no cap lower or newly set. Any other change may cover more or less than before.
      const oneWay = (was, is, files) => {
        if (!was || !is) return true;
        const names = (value) => canonical([...new Set(list(value))].sort());
        const cap = (key) => is[key] !== undefined && (was[key] === undefined || is[key] < was[key]);
        return names(was[files]) === names(is[files]) && !cap("maxLines") && !cap("maxChars")
          && list(was.exempt).every((one) => list(is.exempt).includes(one));
      };
      const twoWay = line.set.startsWith("budgets.") && line.files !== undefined
        ? rules(against, line.files).length > 1 || rules(current, line.files).length > 1
          || !oneWay(rules(against, line.files)[0], rules(current, line.files)[0], "files")
        : line.set.startsWith("card.") ? !oneWay(against.card, current.card, "file")
        : [...SETS, "codeExtensions"].includes(line.set) && both(list(normal(path, at(against, path))), list(normal(path, at(current, path))));
      if (twoWay) line.looser = false;
    }
  }
  const compared = lines.filter((line) => !unread(line.path)).map(({ path, ...line }) => line);
  // The core is listed, not judged against the base: update changes its hashes as a matter of course.
  const core = [];
  if (base.state === "profile") {
    const was = base.profile.core ?? {};
    const is = p.profile.core ?? {};
    // The core's own fields, and a project's own `x-` setting in it, compared whole.
    const keys = [...new Set(["dir", "source", "version", "commit", ...[...Object.keys(was), ...Object.keys(is)].filter((one) => one.startsWith("x-"))])];
    for (const key of keys.filter((one) => !unread(["core", one]))) {
      if ((key in was) !== (key in is) || canonical(was[key]) !== canonical(is[key])) {
        core.push({ set: shown(["core", key]), ...(key in was && { from: was[key] ?? null }), ...(key in is && { now: is[key] ?? null }) });
      }
    }
    if (!unread(["core", "files"])) for (const name of [...new Set([...Object.keys(was.files ?? {}), ...Object.keys(is.files ?? {})])].sort()) {
      const pin = (one) => (one.files && Object.hasOwn(one.files, name) ? one.files[name] : null);
      if (pin(was) !== pin(is)) core.push({ set: "core.files", files: name, from: pin(was), now: pin(is) });
    }
  }
  // Rows are compared only where they can be told apart by the same table and prefix; else one note says why.
  const was = base.profile?.decisions ?? p.profile.decisions;
  const is = p.profile.decisions;
  let decisions = [];
  if (unread(["decisions", "file"]) || unread(["decisions", "id"])) unknown("the decisions setting is not valid, so the old decision rows were not compared");
  else if (was && is && (was.file !== is.file || was.id !== is.id)) unknown("the decisions file or its id prefix changed, so the old decision rows were not compared here");
  else if (was && !is) unknown("the profile names no decisions file now, so the old decision rows were not compared here");
  else if (was && !p.isFile(is.file)) unknown("there is no decisions file now, so the old decision rows were not compared here");
  else if (is && base.state === "profile" && !base.profile.decisions) unknown("the base profile sets no decisions file, so the old decision rows were not compared here");
  else if (is) decisions = changedRows(base.decisionRows(), decisionRows(p));
  // Same batch: which checks a changed setting reaches cannot be told one setting at a time, so the base's files this
  // batch changed are named once beside the settings that changed. A path listed as gone is exempt.
  // The core's folder is a setting too: what is under it is not a current document, also in a first onboarding (a
  // folder not set is none, in the template too). So is a pinned copy added or removed, which is not a document the
  // checks read, and a project's own setting in the core; a new hash for a pinned copy is not.
  const before = against?.core ?? {};
  const after = p.profile.core ?? {};
  const pins = (one) => Object.keys(one.files ?? {}).sort();
  const own = (one) => Object.keys(one).filter((key) => key.startsWith("x-"));
  const moved = !against ? [] : [
    ...(!unread(["core", "dir"]) && (before.dir ?? null) !== (after.dir ?? null) ? ["core.dir"] : []),
    ...(!unread(["core", "files"]) && canonical(pins(before)) !== canonical(pins(after)) ? ["core.files"] : []),
    ...[...new Set([...own(before), ...own(after)])].filter((key) => !unread(["core", key])
      && ((key in before) !== (key in after) || canonical(before[key]) !== canonical(after[key]))).map((key) => shown(["core", key])),
  ].map((set) => ({ set }));
  // A path listed as gone is exempt from the same-batch rule: a batch that changed nothing else has no same-batch list.
  // A setting that is not valid may have changed too: its lines are unknown, but the files this batch changed are named.
  const changed = [...new Set([...compared, ...moved].map((line) => line.set).concat(invalid.map(shown)))].sort();
  const sets = changed.some((set) => set !== "gonePaths") ? changed : [];
  const paths = sets.length ? touchedFiles(p, base).filter((file) => file !== PROFILE) : [];
  const sameBatch = paths.length ? { sets, paths } : null;
  const with_ = base.state === "profile" ? "base" : against ? "template" : null;
  return { baseline: base.state, compared: with_, lines: compared, core, decisions, sameBatch, notes, complete };
}

/**
 * { baseline, compared, lines, core, decisions, sameBatch, notes, complete } for project `p`; `compared` is what the
 * settings were compared with: "base", "template", or null; `invalid` holds the settings of
 * the profile the checks drop as invalid, as paths of keys (`invalidSettings`). `lines` are the settings that changed
 * against what they are compared with (the base's profile, or the template in a first onboarding, where only what is
 * looser is shown), with `from` and `now` (a side where the setting is absent is left out of a line that only
 * changed); `looser` is true where the change lets more through, false for any other change. `core` lists the core's changes, not judged; `decisions` the old rows changed or removed; `sameBatch`, when a
 * setting changed, { sets, paths }: those settings and the base's files this batch changed or deleted. `complete` is
 * whether every part was compared. It never throws: what it could not tell is a note.
 */
export function governanceReport(p, invalid = []) {
  try {
    // The base to compare with is chosen by history.base: when that setting is not valid, which base is not known.
    if (invalid.some((one) => covers(one, ["history", "base"]))) {
      return { baseline: "none", ...EMPTY, notes: ["the history setting is not valid, so which base to compare with is not known"] };
    }
    const base = readBaseline(p.root, p.profile);
    if (base.state === "none") return { baseline: "none", ...EMPTY, notes: [NO_BASELINE, ...(base.degraded ? [base.degraded] : [])] };
    return made(p, base, invalid);
  } catch (error) {
    return { baseline: "unread", ...EMPTY, notes: [`the governance report could not be made: ${error.message}`] };
  }
}
