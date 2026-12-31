// Read-only Doc-Gardening manifest generator (A0, A1, A2, A6).
// Surfaces every K3 description document and the stage card, with line budgets, active pins,
// and codeToDocs mappings so a fresh reader or agent can run a structured fact-check audit.
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { descriptionDocs, found, lineCount, logFiles, mappedChanges, mappedDocs, project, projectPath, settingName, why } from "./project.mjs";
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
  const garden = gardenDue(p);
  const mappings = p.profile.codeToDocs ?? [];

  const items = garden.documents.filter(({ file }) => file !== p.profile.card?.file).map(({ file, lastNamed }) => {
    const text = toLf(p.read(file));
    const lines = lineCount(text);
    const pins = p.markdown(file).htmlComments.map(parsePinComment).filter((pin) => pin && !pin.malformed);
    const mappedCode = mappings
      .filter((mapping) => mappedDocs(mapping).includes(file))
      .flatMap((mapping) => (Array.isArray(mapping.code) ? mapping.code : [mapping.code]));
    return {
      file,
      lastNamed,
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
      lastNamed: garden.documents.find((one) => one.file === cardFile).lastNamed,
      lines: lineCount(p.read(cardFile)),
      chars: toLf(p.read(cardFile)).length,
    }
    : null;

  return {
    root: p.root,
    missed: p.missed,
    guidePath,
    descriptions: items,
    due: garden.due,
    counted: garden.counted,
    batch: garden.batch,
    notes: garden.notes,
    findings: garden.findings,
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

// Locate the closing bracket outside quoted strings. JSON.parse decides which arrays are valid.
function parseAudit(text) {
  const array = /^\[(?:"(?:\\.|[^"\\])*"|[^"\]])*\]/.exec(text)?.[0];
  let paths;
  try { paths = JSON.parse(array); } catch { return { error: "expected a JSON array of file paths" }; }
  if (!paths.length || paths.some((path) => !projectPath(path))) return { error: "expected one or more file paths relative to the project root" };
  if (!/^\s*;\s*\d+\s+findings?\s*;\s*by\s+\S/.test(text.slice(array.length))) {
    return { error: "expected a whole number of findings and who audited, as in ; 2 findings; by the owner" };
  }
  return { paths: paths.map(projectPath) };
}

export function gardenRecords(p) {
  const files = new Set(descriptionDocs(p, p.profile.garden?.exempt ?? []));
  const card = p.profile.card?.file;
  if (card && p.isFile(card)) files.add(card);
  const documents = new Map([...files].map((file) => [file, { file, commits: new Set(), named: false, time: -Infinity }]));
  const logs = p.all.filter(logFiles(p));
  const findings = [];
  const notes = [];
  const records = new Map();
  let older = false;
  let unread;
  for (const file of logs) {
    const lines = new Map();
    let text;
    try { text = toLf(p.read(file)); } catch (error) { unread ??= why(error); continue; }
    for (const [index, line] of text.split("\n").entries()) {
      const prefix = GARDEN_LINE.exec(line);
      if (!prefix) continue;
      const record = line.slice(prefix[0].length).trimStart();
      if (!record.startsWith("[")) { older = true; continue; }
      const { paths, error } = parseAudit(record);
      if (error) {
        findings.push(found("garden-line-unread", `${file}:${index + 1}: Garden: ${error}`, file, index + 1));
        continue;
      }
      const named = paths.map((path) => documents.get(path)).filter(Boolean);
      for (const doc of named) doc.named = true;
      if (named.length) lines.set(index + 1, named);
    }
    if (lines.size) records.set(file, lines);
  }
  if (older) notes.push("older Garden: lines do not name their documents");
  return { documents: [...documents.values()], records, logs, findings, notes, unread };
}

// Blame the work tree once per log. Git gives new lines a zero hash; a whole new log has no entry in HEAD. At the edge of
// a shallow clone, blame names the edge for every older line, so when such a line was written is not known.
function attribute(p, records, head, edges) {
  for (const [file, lines] of records) {
    if (!head || !git(p.root, ["ls-tree", "-z", "HEAD", "--", `:(literal)${file}`]).out) {
      for (const docs of lines.values()) for (const doc of docs) doc.time = Infinity;
      continue;
    }
    let commit, number;
    const output = git(p.root, ["-c", "blame.ignoreRevsFile=", "blame", "--no-textconv", "--line-porcelain", "--", file]).out;
    for (const line of output.split("\n")) {
      const header = /^([0-9a-f]{40,64}) \d+ (\d+)/.exec(line);
      if (header) {
        commit = header[1];
        number = Number(header[2]);
      }
      if (!lines.has(number) || !line.startsWith("committer-time ")) continue;
      for (const doc of lines.get(number)) {
        if (/^0+$/.test(commit)) doc.time = Infinity;
        else {
          doc.commits.add(commit);
          if (!edges.has(commit)) doc.time = Math.max(doc.time, Number(line.slice(15)));
        }
      }
      lines.delete(number);
    }
    if (lines.size) throw new Error(`git blame gave no commit for ${file}:${lines.keys().next().value}`);
  }
}

// One revision walk per distinct set of audit commits. Judge each candidate once across walks.
function codeCommits(p, { documents, records, logs, notes }) {
  const not = (because) => ({ note: `${because}, so commits that touch code were not counted; only the codeToDocs mappings decide whether gardening is due` });
  const repo = logs.length && inGitRepo(p.root);
  const head = repo && commitOf(p.root, "HEAD");
  const edgeFile = repo && resolve(p.root, git(p.root, ["rev-parse", "--git-path", "shallow"]).out.trim());
  const edges = new Set(repo && existsSync(edgeFile) ? readFileSync(edgeFile, "utf8").split("\n").filter(Boolean) : []);
  // Without git, when a line was written is not known.
  if (repo) attribute(p, records, head, edges);
  const invalid = [["codeExtensions"], ["log"], ["core"], ["ignore"], ["garden", "exempt"], ["history", "dir"], ["research"], ["decisions", "file"], ["card", "file"]].flatMap((path) => p.unknown(path)).map(settingName);
  if (invalid.length) return not(`${[...new Set(invalid)].join(", ")} is not valid`);
  const extensions = p.profile.codeExtensions ?? [];
  if (!extensions.length) return not(p.profile.codeExtensions === undefined ? "codeExtensions is not set, so which files are code is not known" : "codeExtensions lists no extension, so no file is code");
  if (!logs.length) return not(p.profile.log === undefined ? "there is no log (log is not set)" : `there is no log (${p.asRead("no file matches log")})`);
  if (!repo) return not("the project is not in git");
  if (!head) return not("the repository has no commit yet");
  const pathspecs = extensions.map((extension) => `:(glob)**/*${extension.replace(/[*?[\]\\]/g, "\\$&")}`);
  const unknown = edges.size ? "this clone does not hold the whole history: commits past its edge, and the commits at its edge, were not counted" : undefined;
  if (unknown) notes.push(unknown);
  const code = (file) => !p.inCore(file) && !p.ignoredPath(file) && extensions.some((extension) => file.endsWith(extension));
  const judged = new Map();
  const due = [];
  const groups = Map.groupBy(documents.filter((doc) => doc.time !== Infinity), (doc) => [...doc.commits].sort().join(" "));
  for (const group of groups.values()) {
    const exclude = [...group[0].commits].map((commit) => `^${commit}`);
    const candidates = git(p.root, ["rev-list", "--no-merges", "--full-history", "HEAD", ...exclude, "--", ...pathspecs]).out.split("\n");
    let count = 0;
    for (const commit of candidates) {
      if (!commit || edges.has(commit)) continue;
      if (!judged.has(commit)) {
        const files = git(p.root, ["diff-tree", "--root", "--no-commit-id", "-r", "-z", "--name-only", "--no-renames", "--relative", commit]).out.split("\0");
        judged.set(commit, files.some(code));
      }
      if (judged.get(commit)) count += 1;
      if (count >= COMMITS) { due.push(...group); break; }
    }
  }
  return { due, unknown };
}

export function gardenDue(p) {
  const audit = gardenRecords(p);
  const { documents, findings, notes } = audit;
  let counted;
  try {
    // A log that was not read may name any document.
    if (audit.unread) throw new Error(audit.unread);
    counted = codeCommits(p, audit);
  }
  catch (error) {
    const unknown = `commits that touch code could not be counted: ${why(error)}`;
    counted = { note: unknown, unknown };
  }
  if (counted.note) notes.push(counted.note);
  let mapped;
  if (p.unknown(["codeToDocs"]).length) notes.push("codeToDocs is not valid, so how many mappings have findings was not counted");
  else {
    try { mapped = mappedChanges(p); }
    catch (error) { notes.push(`which codeToDocs mappings have findings could not be told: ${why(error)}`); }
  }
  if (mapped && (p.profile.codeToDocs ?? []).length && !mapped.checked) notes.push("no codeToDocs mapping was compared (the codeToDocs check's notes say why), so none counts towards gardening");
  // Fewer mappings than the threshold cannot make an audit due, compared or not.
  const mappingsKnown = (p.profile.codeToDocs ?? []).length < MAPPINGS || (mapped && !mapped.reason);
  if (mapped?.checked && !mappingsKnown) notes.push(`not every codeToDocs mapping could be compared: ${mapped.reason}`);
  const byMapping = mapped?.reported >= MAPPINGS;
  const due = counted.due ?? [];
  const candidates = documents.filter((doc) => due.includes(doc) || (byMapping && mapped.reportedDocs.has(doc.file)));
  const changed = (doc) => Number(mapped?.touched.has(doc.file) ?? false);
  const batch = candidates.sort((a, b) => a.named - b.named || changed(b) - changed(a) || a.time - b.time ||
    (a.file < b.file ? -1 : 1)).slice(0, 3).map((doc) => doc.file);
  const guide = p.profile.core?.dir ? `${p.profile.core.dir}/GARDEN.md` : "GARDEN.md";
  const then = `next batch: ${batch.length ? JSON.stringify(batch) : "none, because no mapping with findings names a document to audit"}; follow ${guide} and write the Garden: line only after the audit`;
  if (due.length) {
    const summary = `${due.length} of ${documents.length} documents are due after ${COMMITS} or more commits that touch code; no Garden: line names ${due.filter((doc) => !doc.named).length} of them`;
    findings.push(found("garden-due-commits", `${p.asRead(summary)}; ${then}`, audit.logs[0]));
  }
  if (byMapping) findings.push(found("garden-due-mappings", `gardening is due for ${mapped.reported} mappings with changed code and findings; ${then}`, "docaxioms.json"));
  return {
    findings, notes, checked: (counted.note ? 0 : 1) + (mapped?.checked ? 1 : 0) || findings.length,
    due: due.length > 0 || byMapping, counted: !counted.note && !counted.unknown && Boolean(mappingsKnown) && !p.missed, unknown: counted.unknown ?? (p.missed ? `not everything was read: ${p.missed}` : undefined), batch,
    documents: documents.map(({ file, named, time }) => ({
      file, lastNamed: !named ? (audit.unread ? "unknown, a log could not be read" : p.missed ? "unknown, not everything was read" : "no line names it") : time === Infinity ? "not committed yet" :
        time === -Infinity ? "date unknown" : new Date(time * 1000).toISOString().slice(0, 10),
    })),
  };
}
