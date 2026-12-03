// The governance report: what this batch changed in the files that govern the checks, against the baseline. It is
// read only: it is not a docaxioms-allow block and is not copied into one. What it lists is for the owner to see.
import { readBaseline } from "./baseline.mjs";
import { makeMatcher } from "./check.mjs";
import { decisionRows } from "./decisions.mjs";
import { git } from "./git.mjs";
import { baseline as templateOf, canonical, differences } from "./relaxations.mjs";

const list = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]);
const NO_BASELINE = "there is no baseline, so what this batch changed cannot be told";

/** A line of the report: the setting, the base's value as `from` and the current one as `now`. */
function reported({ template, ...line }, base) {
  const scalar = ["pathExempt", "codeDocExempt", "decisions.citeExempt", "decisions.landedSection"];
  const before = scalar.includes(line.set) ? line.set.split(".").reduce((one, key) => one?.[key], base) : undefined;
  const { now, ...rest } = line;
  return { ...rest, from: template !== undefined ? template : before ?? null, now };
}

/** The files of `files` (paths of the base tree) a line lets through, as its setting reads them. */
function affected(line, files, base, now) {
  const under = (folder) => (file) => typeof folder === "string" && (file === folder.replace(/\/$/, "") || file.startsWith(folder.replace(/\/?$/, "/")));
  const glob = (patterns) => {
    return makeMatcher(list(patterns).filter((one) => typeof one === "string"));
  };
  const regex = (pattern) => {
    try { return typeof pattern === "string" ? (file) => new RegExp(pattern).test(file) : () => false; } catch { return () => false; }
  };
  const either = (...tests) => (file) => tests.some((test) => test(file));
  const [key, field] = line.set.split(".");
  const tests = {
    // An entry leaves out every file that has it as a name on the way, or as the path up to there.
    ignore: () => (file) => file.split("/").some((part, index, parts) => part === line.now || parts.slice(0, index + 1).join("/") === line.now),
    // A path listed as gone is exempt from the same-batch rule.
    gonePaths: () => () => false,
    "garden.exempt": () => glob(line.now),
    "budgets.exempt": () => glob(line.now),
    budgets: () => glob(line.files),
    pathExempt: () => regex(line.now),
    codeDocExempt: () => regex(line.now),
    "decisions.citeExempt": () => regex(line.now),
    "decisions.landedSection": () => either(under(base.decisions?.file), under(now.decisions?.file)),
    entries: () => either(under(line.from), under(line.now)),
    pathPrefixes: () => (file) => file.endsWith(".md"),
    reachable: () => (file) => file.endsWith(".md") && regex(line.from)(file) !== regex(line.now)(file),
    log: () => either(glob(line.from), glob(line.now)),
  };
  const roleFiles = (value) => (value && typeof value === "object" ? Object.values(value) : [value]);
  const test = tests[line.set]?.() ?? tests[key]?.()
    // A role or a cap: the files the setting names, before and after.
    ?? either(...[...roleFiles(line.from), ...roleFiles(line.now), base[key]?.file, now[key]?.file, base[key]?.[field], now[key]?.[field]]
      .filter((one) => typeof one === "string").map(under));
  return files.filter(test);
}

/** The rows of the base's decision table that this batch changed or removed, as their cells read; new rows are not. */
function changedRows(before, after) {
  const waiting = new Map();
  for (const row of after) waiting.set(row.name, [...(waiting.get(row.name) ?? []), row]);
  const cells = (row) => row?.cells.map((one) => one.trim()).join(" | ").replace(/(?: \| )+$/, "") ?? null;
  return before.flatMap((row) => {
    const now = waiting.get(row.name)?.shift();
    return cells(row) === cells(now) ? [] : [{ set: "decisions", row: row.name, from: cells(row), now: cells(now) }];
  });
}

/**
 * { baseline, lines, removedCodeExtensions, core, decisions, sameBatch, notes } for project `p`. `lines` are the
 * settings looser than what they are compared with: the base's profile, or the template in a first onboarding.
 * `sameBatch` names, for each of them, the files of the base it lets through that this batch changed or deleted.
 */
export function governanceReport(p) {
  const base = readBaseline(p.root, p.profile);
  if (base.state === "none") return { baseline: "none", notes: [NO_BASELINE] };
  const notes = [...base.notes];
  const current = p.profile;
  const against = base.state === "profile" ? base.profile : base.state === "first" ? templateOf(p).template : undefined;
  if (base.state === "first") notes.push("the base has no docaxioms.json, a first onboarding: compared with the template");
  if (base.state === "unusable") notes.push("the base has no usable docaxioms.json, so what this batch loosened in it cannot be told");
  const lines = against ? differences(against, current).map((line) => reported(line, against)) : [];
  const removedCodeExtensions = base.state === "profile"
    ? list(base.profile.codeExtensions).filter((one) => !list(current.codeExtensions).includes(one))
    : [];
  // The core is listed, not judged against the base: update changes its hashes as a matter of course.
  const core = [];
  if (base.state === "profile") {
    const was = base.profile.core ?? {};
    const is = current.core ?? {};
    for (const key of ["dir", "source", "version", "commit"]) {
      if (canonical(was[key] ?? null) !== canonical(is[key] ?? null)) core.push({ set: `core.${key}`, from: was[key] ?? null, now: is[key] ?? null });
    }
    for (const name of [...new Set([...Object.keys(was.files ?? {}), ...Object.keys(is.files ?? {})])].sort()) {
      if (was.files?.[name] !== is.files?.[name]) core.push({ set: "core.files", files: name, from: was.files?.[name] ?? null, now: is.files?.[name] ?? null });
    }
  }
  const decisions = changedRows(base.decisionRows(), current.decisions && p.isFile(current.decisions.file) ? decisionRows(p) : []);
  // The base's files that this batch changed or deleted, the work tree and index both.
  const files = base.files();
  const changed = new Set(git(p.root, ["diff", "--name-only", "--no-renames", "--relative", "-z", base.base, "--", "."]).out.split("\0").filter(Boolean));
  const touched = files.filter((file) => changed.has(file));
  const sameBatch = lines.flatMap((line) => {
    const paths = affected(line, touched, against, current);
    return paths.length ? [{ set: line.set, ...(line.files !== undefined && { files: line.files }), now: line.now, paths }] : [];
  });
  return { baseline: base.state, lines, removedCodeExtensions, core, decisions, sameBatch, notes };
}
