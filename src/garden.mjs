// Read-only Doc-Gardening manifest generator (A0, A1, A2, A6).
// Surfaces every K3 description document and the stage card, with line budgets, active code pins,
// and codeToDocs mappings so a fresh reader or agent can run a structured fact-check audit.
import { resolve } from "node:path";
import { descriptionDocs, found, lineCount, logFiles, mappedChanges, project, why } from "./check.mjs";
import { toLf } from "./eol.mjs";
import { git, inGitRepo } from "./git.mjs";
import { parsePinComment } from "./pins.mjs";

export function gardenManifest(root, profile) {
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
    guidePath,
    descriptions: items,
    decisionsFile: p.profile.decisions?.file ?? null,
    stageCard,
  };
}

// GARDEN.md, "When to run": the thresholds.
const COMMITS = 10;
const MAPPINGS = 3;
// A line of a log that records an audit, as GARDEN.md step 7 writes it, also as a list item; and the same for git.
const GARDEN_LINE = /^[ \t]*(?:[-*+][ \t]+|\d{1,9}[.)][ \t]+)?Garden:/;
const GARDEN_LINE_GIT = "^[[:space:]]*([-*+][[:space:]]+|[0-9]+[.)][[:space:]]+)?Garden:";
const gardenLines = (text) => toLf(text).split("\n").filter((line) => GARDEN_LINE.test(line));

/**
 * How many commits touched code since the log's latest `Garden:` line, from the first commit when there is none:
 * { count, since } (`since`, the commit that wrote the line), or { note } when they cannot be counted. A commit
 * touches code when it changes a file that the checks take for code: one with an extension codeExtensions lists, not in
 * the core and not ignored. Merges are not counted; the commits they bring are. A `Garden:` line the work tree holds
 * and HEAD does not is an audit just made, and nothing is counted since.
 */
function codeCommits(p) {
  const not = (because) => ({ note: `${because}, so commits that touch code were not counted; only the codeToDocs mappings decide whether gardening is due` });
  const extensions = p.profile.codeExtensions ?? [];
  if (!extensions.length) return not("codeExtensions is not set, so which files are code is not known");
  const isLog = logFiles(p);
  const logs = p.all.filter(isLog);
  if (!logs.length) return not(p.profile.log === undefined ? "there is no log (log is not set)" : "there is no log (no file matches log)");
  if (!inGitRepo(p.root)) return not("the project is not in git");
  if (git(p.root, ["rev-parse", "--verify", "--quiet", "HEAD^{commit}"], [0, 1]).status) return not("the repository has no commit yet");
  const committed = new Set(logs.flatMap((file) => {
    const shown = git(p.root, ["show", `HEAD:./${file}`], [0, 128]);
    return shown.status ? [] : gardenLines(shown.out);
  }));
  if (logs.some((file) => gardenLines(p.read(file)).some((line) => !committed.has(line)))) return { count: 0, since: "the work tree" };
  const since = git(p.root, ["log", "-1", "--format=%H", "-E", `-G${GARDEN_LINE_GIT}`, "HEAD", "--", ...logs.map((file) => `:(literal)${file}`)]).out.trim();
  // Each commit is its hash after \x01, then the files it changed, each ended by NUL.
  // Only commits that change a file with one of the extensions are listed; which of those files are code is told below.
  const suffixes = extensions.map((extension) => `:(glob)**/*${extension.replace(/[*?[\]\\]/g, "\\$&")}`);
  const listed = git(p.root, ["log", "-z", "--no-merges", "--format=%x01%H", "--name-only", since ? `${since}..HEAD` : "HEAD", "--", ...suffixes]).out;
  const code = (file) => !p.inCore(file) && !p.ignoredPath(file) && extensions.some((extension) => file.endsWith(extension));
  let count = 0;
  let touches = false;
  for (const token of listed.split("\0")) {
    if (token.startsWith("\x01")) {
      count += touches ? 1 : 0;
      touches = false;
    } else if (code(token.replace(/^\n/, ""))) {
      touches = true;
    }
  }
  count += touches ? 1 : 0;
  const shallow = git(p.root, ["rev-parse", "--is-shallow-repository"]).out.trim() === "true";
  return { count, since: since || "the first commit", ...(shallow && { shallow: true }) };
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
  let counted;
  try {
    counted = codeCommits(p);
  } catch (error) {
    counted = { note: `commits that touch code could not be counted: ${why(error)}` };
  }
  if (counted.note) notes.push(counted.note);
  else {
    const since = counted.since === "the first commit" || counted.since === "the work tree" ? counted.since : counted.since.slice(0, 12);
    if (counted.shallow) notes.push("this clone does not hold the whole history, so commits past its edge were not counted");
    if (counted.count >= COMMITS) {
      const log = p.all.find(logFiles(p));
      findings.push(found("garden-due-commits", `${counted.count} commits touched code since the log's latest Garden: line (since ${since}), ${COMMITS} or more: gardening is due; follow ${guide}, which says who runs it, and write its Garden: line in the log once the audit is done`, log));
    }
  }
  let reported;
  try {
    ({ reported } = mappedChanges(p));
  } catch (error) {
    notes.push(`which codeToDocs mappings have findings could not be told: ${why(error)}`);
  }
  if (reported >= MAPPINGS) {
    findings.push(found("garden-due-mappings", `the codeToDocs check reports findings for ${reported} mappings, ${MAPPINGS} or more: gardening is due; follow ${guide}, which says who runs it, and write its Garden: line in the log once the audit is done`, "docaxioms.json"));
  }
  return { findings, notes, checked: (counted.note ? 0 : 1) + (reported === undefined ? 0 : 1) };
}
