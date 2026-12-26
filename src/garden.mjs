// Read-only Doc-Gardening manifest generator (A0, A1, A2, A6).
// Surfaces every K3 description document and the stage card, with line budgets, active pins,
// and codeToDocs mappings so a fresh reader or agent can run a structured fact-check audit.
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { descriptionDocs, found, lineCount, logFiles, mappedChanges, project, settingName, why } from "./project.mjs";
import { toLf } from "./eol.mjs";
import { commitOf, git, inGitRepo } from "./git.mjs";
import { parsePinComment } from "./pins.mjs";
import { refuseInvalid } from "./profile.mjs";

/**
 * Returns the read-only gardening manifest for `root`, listing each non-exempt K3 description, the stage card and the protocol path.
 * Throws if `profile` is invalid.
 */
export function gardenManifest(root, profile) {
  refuseInvalid(profile);
  const p = project(resolve(root), profile);
  const docs = descriptionDocs(p, p.profile.garden?.exempt ?? []);
  const mappings = p.profile.codeToDocs ?? [];

  const items = docs.map((file) => {
    const text = toLf(p.read(file));
    const lines = lineCount(text);
    const pins = p.markdown(file).htmlComments.map(parsePinComment).filter((pin) => pin && !pin.malformed);
    const mappedCode = mappings
      .filter((mapping) => (Array.isArray(mapping.docs) ? mapping.docs : [mapping.docs]).includes(file))
      .flatMap((mapping) => (Array.isArray(mapping.code) ? mapping.code : [mapping.code]));
    return {
      file,
      lines,
      chars: text.length,
      pins: pins.length,
      mappedCode,
    };
  });

  const coreDir = p.profile.core?.dir;
  const guidePath = coreDir && p.isFile(`${coreDir}/GARDEN.md`) ? `${coreDir}/GARDEN.md` : null;
  const cardFile = p.profile.card?.file;
  const stageCard = cardFile && p.isFile(cardFile)
    ? {
      file: cardFile,
      lines: lineCount(p.read(cardFile)),
      chars: toLf(p.read(cardFile)).length,
    }
    : null;

  return {
    root: p.root,
    missed: p.missed,
    guidePath,
    descriptions: items,
    decisionsFile: p.profile.decisions?.file ?? null,
    stageCard,
  };
}

// GARDEN.md, "When to run": the thresholds.
const COMMITS = 10;
const MAPPINGS = 3;
// A line of a log that records an audit, as GARDEN.md step 7 writes it, also as a list item. The one test of such a
// line: git only says which commit wrote each line (blame), never which lines are audits.
const GARDEN_LINE = /^[ \t]*(?:[-*+][ \t]+|\d{1,9}[.)][ \t]+)?Garden:/;
const UNCOMMITTED = /^0+$/;

/**
 * The commits that wrote the `Garden:` lines the logs hold now, by `git blame` of each log as it is in the work tree
 * (a line not committed yet has a hash of zeros; a log HEAD does not have is not committed at all). A line that was
 * deleted is not in the logs, so it is not one of them.
 */
function audits(p, logs) {
  const commits = new Set();
  for (const file of logs) {
    const lines = toLf(p.read(file)).split("\n");
    const wanted = lines.flatMap((line, index) => (GARDEN_LINE.test(line) ? [index + 1] : []));
    if (!wanted.length) continue;
    // Not in HEAD: every line of it is new in the work tree.
    if (!git(p.root, ["ls-tree", "-z", "HEAD", "--", `:(literal)${file}`]).out) {
      commits.add("0");
      continue;
    }
    // Every line with its whole header, numbered as the file is, not as a text conversion shows it; a project's list of
    // commits for blame to skip is not read.
    const blamed = new Map();
    for (const line of git(p.root, ["-c", "blame.ignoreRevsFile=", "blame", "--no-textconv", "--line-porcelain", "--", file]).out.split("\n")) {
      const head = /^([0-9a-f]{40,64}) \d+ (\d+)/.exec(line);
      if (head) blamed.set(Number(head[2]), head[1]);
    }
    for (const number of wanted) {
      const commit = blamed.get(number);
      if (!commit) throw new Error(`git blame gave no commit for ${file}:${number}`);
      commits.add(UNCOMMITTED.test(commit) ? "0" : commit);
    }
  }
  return commits;
}

/**
 * How many commits touched code since the log's latest `Garden:` line, up to the threshold: { count, since }, or
 * { note } when they cannot be counted. `since` is "the first commit" when the logs hold no `Garden:` line, "the work
 * tree" when one is not committed yet (an audit just made: nothing is counted), and otherwise the commits that wrote
 * the lines: what is counted is what HEAD reaches and none of them does. A commit touches code when it changes a file
 * that the checks take for code: one with an extension codeExtensions lists, not in the core and not ignored, as `p.code`
 * reads a file, read from the project's folder. Each side of a rename counts; merges are not counted, the commits they
 * bring are, whatever a merge kept. In a shallow clone a commit at its edge has no parent to compare with, so it is not
 * counted (`shallow`).
 */
function codeCommits(p) {
  const not = (because) => ({ note: `${because}, so commits that touch code were not counted; only the codeToDocs mappings decide whether gardening is due` });
  const invalid = [["codeExtensions"], ["log"], ["core", "dir"], ["ignore"]].flatMap((path) => p.unknown(path)).map(settingName);
  if (invalid.length) return not(`${[...new Set(invalid)].join(", ")} is not valid`);
  const extensions = p.profile.codeExtensions ?? [];
  if (!extensions.length) return not(p.profile.codeExtensions === undefined ? "codeExtensions is not set, so which files are code is not known" : "codeExtensions lists no extension, so no file is code");
  const logs = p.all.filter(logFiles(p));
  if (!logs.length) return not(p.profile.log === undefined ? "there is no log (log is not set)" : `there is no log (${p.asRead("no file matches log")})`);
  if (!inGitRepo(p.root)) return not("the project is not in git");
  if (!commitOf(p.root, "HEAD")) return not("the repository has no commit yet");
  const written = audits(p, logs);
  if (written.has("0")) return { count: 0, since: "the work tree" };
  // Paths with one of the extensions: the commits git lists may touch code. Whether one does is told file by file
  // below, with the same test as p.code; the list only lets git look at fewer commits, and leaves none out that test
  // would take.
  const pathspecs = extensions.map((extension) => `:(glob)**/*${extension.replace(/[*?[\]\\]/g, "\\$&")}`);
  const candidates = git(p.root, ["rev-list", "--no-merges", "--full-history", "HEAD", ...[...written].map((commit) => `^${commit}`), "--", ...pathspecs])
    .out.split("\n").filter(Boolean);
  const edgeFile = git(p.root, ["rev-parse", "--git-path", "shallow"]).out.trim();
  const edges = new Set(existsSync(resolve(p.root, edgeFile)) ? readFileSync(resolve(p.root, edgeFile), "utf8").split("\n").filter(Boolean) : []);
  const code = (file) => !p.inCore(file) && !p.ignoredPath(file) && extensions.some((extension) => file.endsWith(extension));
  let count = 0;
  for (const commit of candidates) {
    if (count >= COMMITS) break;
    if (edges.has(commit)) continue;
    // NUL ends each path, and nothing else is printed; paths are read from the project's folder.
    const files = git(p.root, ["diff-tree", "--root", "--no-commit-id", "-r", "-z", "--name-only", "--no-renames", "--relative", commit]).out.split("\0");
    if (files.some(code)) count += 1;
  }
  return { count, since: written.size ? [...written] : "the first commit", ...(edges.size > 0 && { shallow: true }) };
}

/**
 * Gardening falls due (GARDEN.md, "When to run"; principle-agreed §2, item 4): after 10 commits that touch code since
 * the log's latest `Garden:` line, or when the codeToDocs aid reports findings for 3 or more mappings. An aid in every
 * mode; who runs the audit is GARDEN.md's. No state is kept: the log's line is the record of the last audit.
 */
export function gardenDue(p) {
  const findings = [];
  const notes = [];
  const guide = p.profile.core?.dir ? `${p.profile.core.dir}/GARDEN.md` : "GARDEN.md";
  const then = `gardening is due; follow ${guide}, which says who runs it, and write its Garden: line in the log once the audit is done`;
  let counted;
  try {
    counted = codeCommits(p);
  } catch (error) {
    counted = { note: `commits that touch code could not be counted: ${why(error)}` };
  }
  if (counted.note) notes.push(counted.note);
  else {
    if (counted.shallow) notes.push("this clone does not hold the whole history: commits past its edge, and the commits at its edge, were not counted");
    if (counted.count >= COMMITS) {
      const since = counted.since === "the first commit"
        ? `since the first commit (${p.asRead("the logs hold no Garden: line")})`
        : p.asRead(`since the commits that wrote the Garden: lines the logs hold (${counted.since.map((one) => one.slice(0, 12)).join(", ")})`);
      findings.push(found("garden-due-commits", `${COMMITS} or more commits touched code ${since}: ${then}`, p.all.find(logFiles(p))));
    }
  }
  let mapped;
  if (p.unknown(["codeToDocs"]).length) notes.push("codeToDocs is not valid, so how many mappings have findings was not counted");
  else {
    try {
      mapped = mappedChanges(p);
    } catch (error) {
      notes.push(`which codeToDocs mappings have findings could not be told: ${why(error)}`);
    }
  }
  if (mapped && (p.profile.codeToDocs ?? []).length && !mapped.checked) notes.push("no codeToDocs mapping was compared (the codeToDocs check's notes say why), so none counts towards gardening");
  if (mapped?.reported >= MAPPINGS) {
    findings.push(found("garden-due-mappings", `the codeToDocs check reports findings for ${mapped.reported} mappings, ${MAPPINGS} or more: ${then}`, "docaxioms.json"));
  }
  return { findings, notes, checked: (counted.note ? 0 : 1) + (mapped?.checked ? 1 : 0) };
}
