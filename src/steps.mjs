// Steps shared by onboard, retire and check's daily review aids: entry links, bridges, imports, records and coverage.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { decisionRows } from "./decisions.mjs";
import { isAddress } from "./markdown.mjs";
import { isPath } from "./profile.mjs";
import { actualPath, agentName, logFiles, reachableFrom, realPath, there } from "./project.mjs";

export const AGENTS = "AGENTS.md";
const BRIDGE = "CLAUDE.md";
const SPECIFICATION = ["AXIOMS.lock.md", "GUIDE.md"];
// The files a tool loads on its own, in any case of letters: a file system that ignores case gives either.
const named = (file, name) => basename(file).toLowerCase() === name.toLowerCase();
const isAgentFile = (file) => Boolean(agentName(file));

export const failure = (code, message, file) => ({ code, message, ...(file !== undefined && { file }) });

/** Where `path` really is in the project (project.mjs, `actualPath`). */
export const actual = (p, path) => actualPath(p.root, path);

/**
 * What a path is compared as. Names from git, the profile, links and imports may spell one file in several ways, so
 * every comparison here is between these.
 */
export const identity = (p, path) => actual(p, path) ?? path;

/** The real file at `path`, if a file of the project is there. */
function fileAt(p, path) {
  const real = actual(p, path);
  return real !== undefined && statSync(join(p.root, real)).isFile() ? real : undefined;
}

/**
 * What one import of the file at `from` leads to: { written, path } for a file of the project, or { written, problem }.
 * Keep the lexical project path too so a move can check its spelling and any intervening links.
 * A relative path is read from the importing file's folder. A path from a home folder (`~`, `~/`, `~user/`) leads out of
 * the project. An address (`https:`, `//`) is not a file. An `@word` that names no file is a name or a package, unless
 * it ends in `.md`.
 */
export function resolveImport(p, from, written) {
  const markdown = /\.md$/i.test(written);
  if (/^~(?:$|[^/\\\s]*[/\\])/.test(written)) return { written, problem: "outside" };
  const target = isAbsolute(written) ? written : join(dirname(from), written);
  const name = relative(p.root, resolve(p.root, target)).split(sep).join("/");
  const lexical = isPath(name) ? name : undefined;
  const file = fileAt(p, target);
  if (file !== undefined) return { written, lexical, path: file };
  // A file is a file first; then a scheme makes it an address (a drive is a path).
  if (isAddress(written)) return undefined;
  if (!markdown) return undefined;
  // Where the nearest part of it that is there really is: in the project, the file is missing; else it leads out.
  let probe = resolve(p.root, target);
  while (realPath(probe) === undefined && dirname(probe) !== probe) probe = dirname(probe);
  return { written, lexical, problem: actual(p, probe) !== undefined ? "missing" : "outside" };
}

// An import as written: `@` at the start of a line or after a space, the path up to the next space, an anchor dropped.
const WRITTEN = /(?:^|\s)@(\S+)/g;

/**
 * Each import `file` writes, as { path, line }, each path once a line: read literally, with its code blocks and inline code
 * left out. Nothing is followed. Rows of the text that are records are the caller's to pass over, by their line.
 */
export function importSites(p, file) {
  const sites = new Map();
  p.markdown(file).withoutAnyCode.split("\n").forEach((line, index) => {
    for (const match of line.matchAll(WRITTEN)) {
      const path = match[1].split("#")[0];
      if (path) sites.set(`${index + 1}\0${path}`, { path, line: index + 1 });
    }
  });
  return [...sites.values()];
}

const text = (p, path) => {
  const bytes = readFileSync(join(p.root, path));
  return bytes.includes(0) ? "" : bytes.toString("utf8");
};

/** The CLAUDE.md files at the root, in the letters the disk has: each is loaded whether or not the check reads it. */
function rootBridges(p) {
  return readdirSync(p.root).filter((name) => named(name, BRIDGE));
}

/** Whether `file` is a file of its own that the check reads, in whatever letters the disk has its name. */
function isRead(p, file) {
  const kind = there(p.at(file));
  return kind !== undefined && !kind.isSymbolicLink() && p.currentDocs.some((one) => identity(p, one) === identity(p, file));
}

/** Whether `file`, as git or the disk spells it, is a CLAUDE.md at the root. */
const isRootBridge = (file) => !file.includes("/") && named(file, BRIDGE);

const IMPORT_LINE = /^@[^#\s]\S*$/;

export const unread = "is not a document the check reads (a link, not a file, ignored by git, or under \"ignore\"), so the document checks do not see it";

/** The files init renamed that are still to be retired, as `identity` gives them: there, and not in history. */
export function movingFiles(p) {
  return new Set(Object.values(p.profile.init?.replaced ?? {}).filter((to) => p.present(to) && !p.inHistory(to)).map((to) => identity(p, to)));
}

/** What is wrong with the entry's links to the axioms, the guide and its parts, once `readsEntry` holds. */
export function entryLinks(p) {
  const failures = [];
  const core = p.profile.core?.dir;
  const linked = new Set(p.links(AGENTS).filter((link) => !link.outside && !link.image).map((link) => identity(p, link.path)));
  const missing = SPECIFICATION.map((name) => (core ? `${core}/${name}` : name)).filter((file) => !linked.has(identity(p, file)));
  if (missing.length) failures.push(failure("entry-specification", `${AGENTS}: does not link to ${missing.join(" or ")}: link both`, AGENTS));
  // An entry that links any part of the guide links every second-level part; one that links only the whole guide
  // passes. A link names a part when its anchor, read as the link check reads it, names the place where that part
  // starts. A guide that is not a file of the repository is not read here: the link check reports it.
  const guide = core ? `${core}/GUIDE.md` : "GUIDE.md";
  const reached = new Set(p.isFile(guide) ? p.links(AGENTS)
    .filter((link) => !link.outside && !link.image && link.anchor && identity(p, link.path) === identity(p, guide))
    .map((link) => p.place(guide, link.anchor)).filter((at) => at !== undefined) : []);
  const unnamed = reached.size
    ? p.sections(guide).filter((one) => one.top && one.level === 2 && !reached.has(one.node.position.start.offset)).map((one) => `#${one.anchor}`)
    : [];
  if (unnamed.length) {
    failures.push(failure("entry-guide-parts", `${AGENTS}: links to parts of ${guide} but not to ${unnamed.join(", ")}: link each part by the task that reaches it, or link only the whole guide`, AGENTS));
  }
  // A target written with `//` is an address, so no check reads it as a link. In the entry, one that would name the
  // axioms or the guide once the extra slashes are dropped is a slip for a path: say so, or a link to a part of the
  // guide drops out in silence. Only these two files: a repository file named like a host is no proof of a slip.
  const specification = new Set(SPECIFICATION.map((name) => identity(p, core ? `${core}/${name}` : name)));
  const said = new Set();
  for (const { url } of p.markdown(AGENTS).linkSites()) {
    if (!url.startsWith("//") || said.has(url)) continue;
    const rest = url.replace(/^\/+/, "");
    const path = rest.split("#")[0].split("?")[0];
    if (!path) continue;
    const meant = p.locate(AGENTS, `/${path}`);
    if (meant.outside || !p.isFile(meant.path) || !specification.has(identity(p, meant.path))) continue;
    said.add(url);
    // The fix is the path as the link check reads it, with the query and anchor as written.
    failures.push(failure("entry-address", `${AGENTS}: ${url} is an address, not a path to ${meant.path}: drop the extra slashes, /${meant.path}${rest.slice(path.length)}`, AGENTS));
  }
  return failures;
}

/** Whether the root's AGENTS.md is a file of its own that the check reads. */
export function readsEntry(p) {
  return isRead(p, AGENTS);
}

/** The root's CLAUDE.md imports the entry and only files still to be retired besides it. */
export function bridgeFailures(p, moving) {
  const failures = [];
  let checked = 0;
  const entry = actual(p, AGENTS);
  // A line that leads straight to the root's AGENTS.md; also when that is missing or unread, which entry-* says.
  const isEntry = (root, one) => (entry !== undefined && one.path === entry)
    || (entry === undefined && one.problem !== "other"
      && resolve(p.root, isAbsolute(one.written) ? one.written : join(dirname(root), one.written)) === resolve(p.root, AGENTS));
  for (const root of rootBridges(p)) {
    // A CLAUDE.md that is a link to the entry is the entry.
    if (entry !== undefined && actual(p, root) === entry) continue;
    checked += 1;
    if (!isRead(p, root)) failures.push(failure("bridge-unread", `${root}: ${unread}: make it a file of its own that is checked, or a link to ${AGENTS}`, root));
    const lines = fileAt(p, root) === undefined ? [] : text(p, root).split("\n").map((line) => line.trim()).filter(Boolean);
    const prose = lines.some((line) => !IMPORT_LINE.test(line));
    if (prose) failures.push(failure("bridge-form", `${root}: holds more than import lines; keep only lines like @${AGENTS}, and move the rest into ${AGENTS}`, root));
    // A line that names no file of the project is not one of these imports either.
    const targets = [...new Set(lines.filter((line) => IMPORT_LINE.test(line)).map((line) => line.slice(1).split("#")[0]))]
      .map((written) => resolveImport(p, root, written) ?? { written, problem: "other" });
    if (!prose && !targets.some((one) => isEntry(root, one))) {
      // One finding says it all: the other lines are reported once it imports the entry.
      failures.push(failure("bridge-import", `${root}: does not import the entry; add a line that is only @${AGENTS}, or delete the file if nothing reads it`, root));
      continue;
    }
    for (const one of targets) {
      if (isEntry(root, one) || moving.has(one.path)) continue;
      if (one.problem === "other") failures.push(failure("bridge-target", `${root}: the line @${one.written} imports no file of the project; remove it`, root));
      else failures.push(importFailure(p, root, one, "remove the line") ?? bridgeTarget(root, one.written));
    }
  }
  return { findings: failures, checked };
}

const bridgeTarget = (file, written) => failure("bridge-target", `${file}: imports @${written}; a CLAUDE.md imports only an ${AGENTS} the check reads, so put the rule in ${AGENTS}, or link the document from it`, file);

/** What is wrong with one import that leads nowhere, out of the project, or into history; undefined otherwise. */
function importFailure(p, file, { written, path, problem }, fix = "remove the import; to name a file without importing it, write it as code") {
  const said = (code, why) => failure(code, `${file}: imports @${written}, ${why}; ${fix}`, file);
  if (problem === "missing") return said("import-missing", "which names no file");
  if (problem === "outside") return said("import-outside", "which leads out of the project");
  if (p.inHistory(path)) return said("import-history", "which is out of date");
  return undefined;
}

/**
 * Every current document but the root's CLAUDE.md, read for imports as written. None leads nowhere, out of the project,
 * into history, or to a file still to be retired. An AGENTS.md imports no file of the project: an import puts the file
 * into the entry, past its budget, so it links instead. A CLAUDE.md in a subfolder imports only an AGENTS.md the check
 * reads. The log, and the rows of decisions that no longer hold, are records, and are not read (A5).
 */
export function importFailures(p, moving) {
  const isRecord = recordLines(p);
  // Also an agent file the check does not take for Markdown: a tool loads it all the same.
  const files = [...new Set([...p.currentDocs, ...p.all.filter((file) => isAgentFile(file) && !p.inHistory(file) && !p.inCore(file))])]
    .filter((file) => !isRootBridge(file));
  const findings = files.flatMap((file) => {
    const said = new Set();
    return importSites(p, file).filter((site) => !isRecord(file, site.line)).flatMap((site) => {
      const one = resolveImport(p, file, site.path);
      if (!one || said.has(one.written)) return [];
      said.add(one.written);
      const wrong = importFailure(p, file, one);
      if (wrong) return [wrong];
      if (moving.has(one.path)) return [failure("import-transition", `${file}: imports @${one.written}, which is still to be retired; move what is needed into current documents, then remove the import`, file)];
      if (named(file, AGENTS)) return [failure("entry-import", `${file}: imports @${one.written}, which puts the whole file into the entry, past its budget; link the document instead, for readers to open when they need it`, file)];
      if (named(file, BRIDGE) && !(named(one.path, AGENTS) && isRead(p, one.path))) return [bridgeTarget(file, one.written)];
      return [];
    });
  });
  return { findings, checked: files.length };
}

export function recordLines(p) {
  const isLog = logFiles(p);
  const old = oldRows(p);
  return (file, line) => p.inHistory(file) || (file === p.profile.decisions?.file
    ? old(file, line) : !isAgentFile(file) && isLog(file));
}

/**
 * The rows of the decision table that are records: of a decision that no longer holds, or from before the table had a
 * status. What they say may name what was retired. Returns (file, line) -> whether that line is one.
 */
export function oldRows(p) {
  const { decisions } = p.profile;
  if (!decisions || !p.isFile(decisions.file) || (p.hasBytes && !p.hasBytes(decisions.file))) return () => false;
  const lines = new Set(decisionRows(p)
    .filter((row) => row.status === undefined || /^(superseded|withdrawn)\b/.test(row.status))
    .map((row) => row.line));
  return (file, line) => file === decisions.file && lines.has(line);
}

/** Whether `file` is a tool's own: under a root folder that starts with a dot, and not what `reachable` (`wanted`) matches. */
export function toolFile(file, wanted) {
  return file.startsWith(".") && file.includes("/") && !wanted.test(file);
}

/** Documents that neither `reachable` covers nor an entry leads to, apart from those with a place of their own. */
export function coverageFailures(p) {
  const { reachable, card, decisions, research } = p.profile;
  const wanted = new RegExp(reachable ?? "^docs/");
  const isLog = logFiles(p);
  const own = [card?.file, decisions?.file, research?.items, ...Object.values(p.profile.init?.replaced ?? {})].filter(Boolean);
  const placed = new Set([...reachableFrom(p), ...own].map((file) => identity(p, file)));
  const files = p.currentDocs.filter((file) => !toolFile(file, wanted) && !wanted.test(file) && !isLog(file) && !isAgentFile(file));
  const findings = files.filter((file) => !placed.has(identity(p, file)))
    .map((file) => failure("uncovered", `${file}: no entry leads to it: link it from a document an entry leads to, or retire it if it is out of date; list a change list in "log"; or, if it was never the project's documentation, list it in "ignore" and have a decision of the owner record that line`, file));
  return { findings, checked: files.length };
}

const docs = [["ignore"], ["core", "dir"], ["history", "dir"]];
const records = [...docs, ["log"], ["decisions", "file"], ["decisions", "id"], ["decisions", "landedSection"]];
export const initDocs = (path) => path[0] === "init" && path[1] === "docs";
/** The settings that the steps shared with check's daily aids read, as paths of keys; `moved`: to know what init renamed. */
export const stepReads = {
  moved: [["init"], ["ignore"], ["history", "dir"]],
  entry: docs,
  imports: records,
  coverage: [...records, ["entries"], ["reachable"], ["card", "file"], ["research"]],
};
