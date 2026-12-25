// onboard: whether a project's move to docaxioms passes mechanical acceptance. It writes nothing and keeps no
// state: everything is read from the repository each time.
import { readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { actualPath, agentName, checkForOnboard, descriptionWiring, isSourceFile, logFiles, makeMatcher, measures, pathNamed, there, project, reachableFrom, realPath, why } from "./check.mjs";
import { modeTakesEffect } from "./authority.mjs";
import { decisionRows } from "./decisions.mjs";
import { toLf } from "./eol.mjs";
import { governanceReport } from "./governance.mjs";
import { git, gitPartly, inGitRepo } from "./git.mjs";
import { coreFiles, inFolders, replaceable } from "./manage.mjs";
import { isAddress } from "./markdown.mjs";
import { invalidSettings, isPath } from "./profile.mjs";
import { baseline, canonical, differences, notCompared, relaxations, stricter } from "./relaxations.mjs";

const AGENTS = "AGENTS.md";
const BRIDGE = "CLAUDE.md";
const SPECIFICATION = ["AXIOMS.lock.md", "GUIDE.md"];
// The files a tool loads on its own, in any case of letters: a file system that ignores case gives either.
const named = (file, name) => basename(file).toLowerCase() === name.toLowerCase();
const isAgentFile = (file) => Boolean(agentName(file));

const failure = (code, message, file) => ({ code, message, ...(file !== undefined && { file }) });

/** Where `path` really is in the project (check.mjs, `actualPath`). */
const actual = (p, path) => actualPath(p.root, path);

/**
 * What a path is compared as. Names from git, the profile, links and imports may spell one file in several ways, so
 * every comparison here is between these.
 */
const identity = (p, path) => actual(p, path) ?? path;
const within = (path, folder) => `${path}/`.startsWith(`${folder}/`);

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

/**
 * The check tells history, the core, the log and the other roles by the names the profile writes. A path written
 * another way than the disk has it, through a link or in other letters, gives the role to nothing there.
 */
function roleFailures(p) {
  const { core, history, research, decisions, card, log, entries, sections, commands } = p.profile;
  const roles = [
    ...(entries ?? []).map((one) => ["entries", one]),
    ...(sections ?? []).map((one) => ["sections.document", one.document]),
    ...(commands ?? []).flatMap((one) => [["commands.jsonFile", one.jsonFile], ["commands.makefile", one.makefile]]),
    ["core.dir", core?.dir], ["history.dir", history?.dir], ["research.dir", research?.dir], ["research.items", research?.items],
    ["decisions.file", decisions?.file], ["card.file", card?.file],
    ...[log ?? []].flat().map((one) => ["log", one.replace(/^(?:\.\/)+/, "")]),
  ];
  return roles.flatMap(([key, path]) => {
    const real = path === undefined ? undefined : actual(p, path);
    // An agent file the disk has in other letters is renamed to its name, not written in the profile as the disk has
    // it: agent-file-name says so. A profile that names it in other letters than a right disk is wrong, as any path is.
    const wrongOnDisk = real !== undefined && agentName(real) && basename(real) !== agentName(real) && real.toLowerCase() === path.toLowerCase()
      && p.agentFiles.some((one) => identity(p, one) === real);
    if (wrongOnDisk) return [];
    return real === undefined || real === path ? [] : [failure("profile-path",
      `docaxioms.json: names ${path} as ${key}, but the disk has ${real}, so the check does not see it in that role: write the path as the disk has it`, "docaxioms.json")];
  });
}

/** Where each file that init renamed is now: still to retire, retired into history, there but unread, or gone. */
function transitions(p) {
  const history = p.profile.history?.dir;
  // What the checks of history hold.
  const held = new Set(p.all
    .filter((file) => p.inHistory(file) && file.endsWith(".md") && !file.endsWith("/README.md"))
    .map((file) => identity(p, file)));
  return Object.entries(p.profile.init?.replaced ?? {}).map(([from, to]) => {
    const archive = history ? `${history}/onboarding/${to}` : undefined;
    const here = there(p.at(to)) && !p.inHistory(to);
    let outside;
    try { outside = archive && !p.inside(archive); }
    catch (error) { if (!here) throw error; }
    const state = here ? "here"
      : outside ? "unread"
      : !archive || !there(p.at(archive)) ? "gone"
      : !there(p.at(archive)).isSymbolicLink() && held.has(identity(p, archive)) ? "retired" : "unread";
    return { from, to, archive, state, ...(outside && { outside }) };
  });
}

function transitionFailures(replaced) {
  return replaced.flatMap(({ from, to, archive, state, outside }) => {
    if (outside) return [failure("transition-unread", `${archive}: the archive leads outside the project; correct history.dir or the link first`, archive)];
    if (state === "retired") return [];
    const where = archive ?? "the onboarding folder of history (docaxioms.json sets no history)";
    if (state === "here") return [failure("transition-left", `${to}: still to be retired: move what it holds into the documents that own it, then move it to ${where}`, to)];
    if (state === "unread") return [failure("transition-unread", `${archive}: is not a file the check reads (a link, ignored by git, under "ignore", or another case of the name), so nothing holds it as a record`, archive)];
    return [failure("transition-gone", `${to}: ${from} was renamed to it at init, and it is neither there nor at ${where}: restore it from git, then retire it there`, to)];
  });
}

/** The pinned copy of the specification is all there, and the version that pins it is named. */
function coreFailures(p) {
  const { dir, version, files = {} } = p.profile.core ?? {};
  return dir && version && coreFiles().every((name) => Object.hasOwn(files, name))
    ? []
    : [failure("core-unpinned", "docaxioms.json: does not pin the whole specification (core.dir, core.version and core.files): restore \"core\" from git, then run docaxioms update", "docaxioms.json")];
}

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

const unread = "is not a document the check reads (a link, not a file, ignored by git, or under \"ignore\"), so the document checks do not see it";

/** The files init renamed that are still to be retired, as `identity` gives them: there, and not in history. */
export function movingFiles(p) {
  return new Set(Object.values(p.profile.init?.replaced ?? {}).filter((to) => p.present(to) && !p.inHistory(to)).map((to) => identity(p, to)));
}

function entryFailures(p) {
  if (!there(p.at(AGENTS))) return [failure("entry-missing", `${AGENTS}: does not exist: write the entry, with links to the specification`, AGENTS)];
  if (!readsEntry(p)) return [failure("entry-unread", `${AGENTS}: ${unread}: make it a file of its own that is checked`, AGENTS)];
  return entryLinks(p);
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
function oldRows(p) {
  const { decisions } = p.profile;
  if (!decisions || !p.isFile(decisions.file) || (p.hasBytes && !p.hasBytes(decisions.file))) return () => false;
  const lines = new Set(decisionRows(p)
    .filter((row) => row.status === undefined || /^(superseded|withdrawn)\b/.test(row.status))
    .map((row) => row.line));
  return (file, line) => file === decisions.file && lines.has(line);
}

/** Once nothing is left to retire, no current document leads to what was retired. The log records where things came from. */
function archiveFailures(p, replaced) {
  const history = p.profile.history?.dir;
  if (!history || replaced.some((one) => one.state === "here")) return [];
  const isLog = logFiles(p);
  const isRecord = oldRows(p);
  const archive = identity(p, `${history}/onboarding`);
  return p.currentDocs.filter((file) => !isLog(file)).flatMap((file) => {
    // Imports into history are reported by importFailures.
    return p.links(file).filter((link) => !link.outside && !isRecord(file, link.line)).map((link) => identity(p, link.path))
      .filter((path) => within(path, archive))
      .map((path) => failure("archive-linked", `${file}: leads to ${path}, which is out of date: link the current document instead; only the log says where things came from`, file));
  });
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

/**
 * The names an agent file has in its folder on disk: a folder listing, not the path itself, so that a link is not
 * followed and a disk that ignores case still says how the name is written. More than one when files that differ only
 * in case stand side by side; undefined when the folder cannot be listed or does not hold it, so that the name is not known.
 */
function namesOnDisk(p, file) {
  try {
    const found = readdirSync(dirname(p.at(file)), { withFileTypes: true })
      .filter((one) => (one.isFile() || one.isSymbolicLink()) && one.name.toLowerCase() === basename(file).toLowerCase()).map((one) => one.name);
    return found.length ? found : undefined;
  } catch {
    return undefined;
  }
}

function budgetFailures(p) {
  const budgets = (p.profile.budgets ?? []).map((rule) => ({ files: makeMatcher(rule.files), exempt: makeMatcher(rule.exempt) }));
  // Every agent file a tool loads, also one in other letters or a link; the check measures each under the name it stands
  // for, and a link straight to another of them as that file.
  const measured = new Set(p.measuredAgentFiles);
  const project = new Set([...p.all, ...p.agentFiles]);
  const said = new Map();
  for (const file of p.agentFiles) {
    const name = agentName(file);
    const where = dirname(file) === "." ? "" : `${dirname(file)}/`;
    // The name a tool finds is the one in the folder on disk, which git may record in other letters.
    // Two spellings side by side happen only on a disk that tells case apart, where git spells names as the disk does:
    // of them, only files of the project count, not one that git or "ignore" leaves out.
    const listed = namesOnDisk(p, file);
    const own = listed?.filter((one) => project.has(`${where}${one}`));
    const names = listed && listed.length > 1 && own.length ? own : listed;
    const disk = names?.length === 1 ? `${where}${names[0]}` : file;
    const say = (one) => said.set(`${one.code} ${one.file}`, one);
    if (names === undefined) {
      say(failure("check-not-run", `budgets: could not run: the folder of ${file} could not be read or does not hold it, so the name it has on disk is not known`, file));
    } else if (names.length > 1) {
      // One finding for the pair, whichever of them is listed first.
      const both = names.sort().map((one) => `${where}${one}`);
      say(failure("agent-file-ambiguous", `${both.join(" and ")}: agent files whose names differ only in case, of which a disk that ignores case keeps one; keep one`, both[0]));
    } else if (basename(disk) !== name) {
      say(failure("agent-file-name", `${disk}: a tool may look only for ${name}; rename it to ${name}`, disk));
    } else if (basename(file) !== name) {
      say(failure("agent-file-name", `${disk}: git records it as ${file}; record the name the disk has (git rm --cached ${file}, then git add ${disk})`, disk));
    }
    if (measured.has(file) && !budgets.some((one) => measures(one, file))) {
      say(failure("agent-file-unbudgeted", `${disk}: is loaded into every session there, but no budget measures it; add it to "budgets" in docaxioms.json`, disk));
    }
  }
  return [...said.values()];
}

/**
 * Files the base tracked at a path the index no longer has, whose text lies on disk under the same name where git
 * ignores it: a folder moved into history by the file system and then added leaves out what .gitignore matches (A5: do
 * not lose text). A file moved by git stays tracked, and one deleted outright is not on disk; neither is this.
 * A folder git could not open goes to `unsure`. Without a base, nothing is compared, as the checks that compare with one say already.
 */
function untrackedFailures(p, unsure) {
  if (!inGitRepo(p.root)) return [];
  const { state, base } = p.baseline();
  if (state === "none") return [];
  // "<mode> <blob> <stage>\t<path>" from ls-files, "<mode> blob <blob>\t<path>" from ls-tree: the blob is field `at`.
  const entry = (line, at) => {
    const tab = line.indexOf("\t");
    return { head: line.slice(0, tab), blob: line.slice(0, tab).split(" ")[at], path: line.slice(tab + 1) };
  };
  const tracked = git(p.root, ["ls-files", "-z", "--stage"]).out.split("\0").filter(Boolean).map((line) => entry(line, 1));
  const paths = new Set(tracked.map(({ path }) => path));
  const before = new Map();
  // The same text may have been at more than one path.
  const gone = new Map();
  for (const line of git(p.root, ["ls-tree", "-r", "-z", base, "--", "."]).out.split("\0")) {
    const { head, blob, path } = entry(line, 2);
    before.set(path, blob);
    if (!/^100(?:644|755) blob /.test(`${head} `)) continue;
    if (!paths.has(path)) gone.set(blob, [...(gone.get(blob) ?? []), path]);
  }
  // A file moved by git is tracked where the base did not have its text. An ignored copy of it, as in an installed package,
  // is not where it went.
  for (const { blob, path } of tracked) {
    const from = before.get(path) === blob ? undefined : gone.get(blob);
    const at = from?.findIndex((was) => basename(was) === basename(path)) ?? -1;
    if (at >= 0) from.splice(at, 1);
  }
  if (!gone.size) return [];
  // Only a file named as one that is gone is hashed. A name with a line break cannot be passed to git one per line.
  const names = new Set([...gone.values()].flat().map((path) => basename(path)));
  const { out, missed } = gitPartly(p.root, ["ls-files", "-z", "--others", "--ignored", "--exclude-standard"]);
  if (missed) unsure.push(`files the base tracked: not all ignored files were looked at: ${missed}`);
  const ignored = out.split("\0")
    .filter((file) => file && !/[\r\n]/.test(file) && names.has(basename(file)));
  if (!ignored.length) return [];
  // hash-object reads the paths it is given on its input from the repository's top, not from the project's folder.
  const prefix = git(p.root, ["rev-parse", "--show-prefix"]).out.replace(/\r?\n$/, "");
  const hashes = git(p.root, ["hash-object", "--stdin-paths"], [0], `${ignored.map((file) => prefix + file).join("\n")}\n`).out.split("\n");
  return ignored.flatMap((file, at) => {
    const was = gone.get(hashes[at])?.find((path) => basename(path) === basename(file));
    return was ? [failure("untracked", `${file}: holds what ${was} held, which the base tracked, but git ignores it here, so it is no longer tracked; add it with git add -f, so that its text is not lost`, file)] : [];
  });
}

const suggestion = (code, message, file, line) => ({ code, message, ...(file !== undefined && { file }), ...(line !== undefined && { line }) });
const quoted = (values) => values.map((one) => JSON.stringify(one)).join(", ");
const files = (count) => `${count} ${count === 1 ? "file" : "files"}`;

/** Endings of source code in common languages that the project has and codeExtensions does not cover. */
function codeExtensionSuggestions(p) {
  const covered = (file) => (p.profile.codeExtensions ?? []).some((extension) => file.endsWith(extension));
  const counts = new Map();
  // A conflicted index lists a path once per stage: each file counts once.
  for (const file of new Set(p.all)) {
    if (p.inCore(file) || p.inHistory(file) || !isSourceFile(file) || covered(file)) continue;
    const ending = /\.[^./]+$/.exec(file)[0];
    counts.set(ending, (counts.get(ending) ?? 0) + 1);
  }
  if (!counts.size) return [];
  const found = [...counts].sort(([a], [b]) => (a < b ? -1 : 1)).map(([ending, count]) => `${JSON.stringify(ending)} (${files(count)})`);
  return [suggestion("suggest-code-extensions", `docaxioms.json: codeExtensions does not hold ${found.join(", ")}, which look like source code; add the endings of the project's code, so that the checks read it`, "docaxioms.json")];
}

/**
 * Whether a rule of `commands` reads `file` as `key` says, and with `also` true of the rule. A valid rule has one
 * source. Like every step here, it compares paths as written, not the files they are on disk.
 */
const readsCommands = (p, key, file, also = () => true) => (p.profile.commands ?? [])
  .some((rule) => rule[key] === file && also(rule));
const commandSuggestion = (file, rule, what) => suggestion("suggest-commands", `docaxioms.json: no rule of commands reads the ${what} of ${file}; add ${JSON.stringify(rule)}, so that documents name only ${what} that are there`, "docaxioms.json");

/** The scripts of the root's package.json, when no rule of `commands` reads its `scripts` key. */
function npmSuggestions(p) {
  if (!p.all.includes("package.json")) return [];
  let parsed;
  try { parsed = JSON.parse(p.read("package.json")); } catch (error) { throw new Error(`package.json: ${why(error)}`); }
  const scripts = parsed?.scripts;
  const some = scripts && typeof scripts === "object" && !Array.isArray(scripts) && Object.keys(scripts).length;
  return some && !readsCommands(p, "jsonFile", "package.json", (rule) => rule.key === "scripts")
    ? [commandSuggestion("package.json", { prefix: "npm run", jsonFile: "package.json", key: "scripts" }, "scripts")]
    : [];
}

/** The make files at the root that no rule of `commands` reads; the file is not read for targets. */
function makeSuggestions(p) {
  return ["GNUmakefile", "makefile", "Makefile"].filter((file) => p.all.includes(file) && !readsCommands(p, "makefile", file))
    .map((file) => commandSuggestion(file, { prefix: "make", makefile: file }, "make targets"));
}

/** The folders at the root that hold files of the project and that no path prefix covers. */
function pathPrefixSuggestions(p) {
  const prefixes = p.profile.pathPrefixes ?? [];
  const core = p.profile.core?.dir;
  const folders = [...new Set(p.all.filter((file) => file.includes("/")).map((file) => file.split("/")[0]))]
    // The core's folder, or the folder at the root that holds it.
    .filter((folder) => !folder.startsWith(".") && !(core && `${core}/`.startsWith(`${folder}/`)))
    .filter((folder) => !prefixes.some((prefix) => `${folder}/`.startsWith(prefix) || prefix.startsWith(`${folder}/`)))
    .sort();
  return folders.length
    ? [suggestion("suggest-path-prefixes", `docaxioms.json: pathPrefixes does not cover ${quoted(folders.map((one) => `${one}/`))}; add the folders whose paths documents name, so that a path named there must exist`, "docaxioms.json")]
    : [];
}

/** The remote's default branch, as git recorded it for origin, when the base is another. */
function baseSuggestions(p) {
  if (!inGitRepo(p.root)) return [];
  const head = git(p.root, ["symbolic-ref", "--quiet", "refs/remotes/origin/HEAD"], [0, 1]);
  // The name as git prints it, less its line ending: any other character may be part of a ref's name.
  const ref = head.out.replace(/\r?\n$/, "");
  const branch = head.status === 0 && ref.startsWith("refs/remotes/origin/") && ref.length > "refs/remotes/origin/".length ? ref.slice("refs/remotes/".length) : undefined;
  const base = p.baseRef();
  // Without a history role, the base is set with the role, whose dir, banner and erratum are required.
  const role = p.profile.history ? "" : " (the profile has no history, which also needs dir, banner and erratum)";
  return branch && branch !== base
    ? [suggestion("suggest-base", `docaxioms.json: the base is ${base}, but the remote's default branch is ${branch}; set history.base to ${JSON.stringify(branch)}${role}`, "docaxioms.json")]
    : [];
}

/** The AGENTS.md files in folders below the root that entries does not list: an agent starts reading there. */
function entrySuggestions(p) {
  const entries = new Set(p.profile.entries ?? []);
  // Only the name a tool looks for: one in other letters fails as agent-file-name until it is renamed.
  // The name as the folder on disk has it too: one git records in other letters fails as agent-file-name.
  const found = [...new Set(p.currentDocs)]
    .filter((file) => file.includes("/") && basename(file) === AGENTS && !entries.has(file) && namesOnDisk(p, file)?.includes(AGENTS)).sort();
  // Only a path the profile's validator takes (isPath); one it refuses (a leading space, a backslash, a first folder
  // named like a drive) is said, not offered.
  const missing = found.filter(isPath);
  const unfit = found.filter((file) => !isPath(file)).map((file) => suggestion("suggest-entries", `${JSON.stringify(file)}: an agent starts reading in that folder, but docaxioms.json cannot list the path in entries; rename the folder to list it`, file));
  const one = missing.length === 1;
  return [...(missing.length
    ? [suggestion("suggest-entries", `docaxioms.json: entries does not list ${quoted(missing)}, where an agent starts reading in ${one ? "that folder" : "those folders"}; add ${one ? "it" : "them"} (a change to entries is listed for the owner to confirm)`, "docaxioms.json")]
    : []), ...unfit];
}

/**
 * The source files that a description names in backticks, when it has no pin and no mapping: candidates for the code it
 * describes. A name alone does not say that, so each document gets the choice, not a line for codeToDocs. The files are
 * those that are there, by codeExtensions or, before it is set, those that look like source code.
 */
function wiringSuggestions(p) {
  const { codeExtensions, pathExempt } = p.profile;
  const isCode = codeExtensions?.length ? (file) => codeExtensions.some((extension) => file.endsWith(extension)) : isSourceFile;
  const sources = new Set(p.all.filter((file) => !file.endsWith(".md") && !p.inCore(file) && !p.inHistory(file) && isCode(file)));
  const elsewhere = new RegExp(pathExempt ?? "^$");
  return [...new Set(descriptionWiring(p).unwired)].filter((file) => !elsewhere.test(file)).sort().flatMap((file) => {
    const named = [...new Set(p.markdown(file).inlineCodes.map(({ value }) => pathNamed(value)?.lexical))].filter((path) => sources.has(path)).sort();
    return named.length ? [suggestion("suggest-wiring", `${file}: has no pin and is in no codeToDocs mapping, but names ${named.join(", ")}. If the whole document describes that code, map it in codeToDocs. If only a passage does, pin the lines there: <!-- pin: <file>#L<first>-L<last> -->. If it describes no code, list it in garden.exempt (a change listed for the owner to confirm)`, file)] : [];
  });
}

/**
 * Links in current documents to a path where init put a template in place of the project's file, while that file is
 * not retired: the link does not break, so only this says to check it (A2). Markdown links in the renamed files were
 * rewritten at init; HTML links were not. The templates themselves, the log and the old rows of decisions are left out.
 */
function replacedLinkSuggestions(p, replaced) {
  if (!replaced.some((one) => one.state !== "retired")) return [];
  // The pair a link names is the one whose recorded path it leads to, retired or not, compared as written: not as the
  // file it is on disk, which a later link or another case of letters can make two recorded paths share.
  const pairOf = (path) => replaced.find((one) => one.from === path);
  const isLog = logFiles(p);
  const isRecord = oldRows(p);
  const templates = new Set(replaceable(p.profile.init?.docs ?? baseline(p).inferred));
  const found = [...new Set(p.currentDocs)].sort().filter((file) => !isLog(file) && !templates.has(file)).flatMap((file) => {
    const said = new Set();
    const sites = [
      ...p.links(file).filter((link) => !link.image).map((link) => ({ ...link, html: false })),
      // HTML drops the spaces around a URL before it reads it.
      ...p.markdown(file).htmlLinkSites().map(({ url, line }) => ({ ...p.targetOf(file, url.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, "")), line, html: true })),
    ];
    return sites.filter((site) => site.path !== undefined && !site.outside && !isRecord(file, site.line)).flatMap((site) => {
      // A link to a folder leads to its README, as the link check reads it.
      const pair = pairOf(p.isFolder(site.path) ? (site.path === "." ? "README.md" : `${site.path}/README.md`) : site.path);
      const one = pair?.state === "retired" ? undefined : pair;
      const key = `${site.line} ${one?.from}`;
      if (!one || said.has(key)) return [];
      said.add(key);
      const how = site.html ? "has an HTML link, which init does not rewrite," : "links";
      return [suggestion("link-to-replaced", `${file}:${site.line}: ${how} to ${one.from}, where init put the template after renaming what was there to ${one.to}: check that the link means the template, or point it at the document that now holds what it needs`, file, site.line)];
    });
  });
  return found.sort((a, b) => a.line - b.line).sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
}

/**
 * The entry template's paragraph on what to ask the owner first under balanced or delegated mode (mode-agreed §1), with
 * its links to the project's folders, as init writes them.
 */
export function askFirstText(p) {
  const template = readFileSync(new URL("../templates/AGENTS.md", import.meta.url), "utf8");
  const found = toLf(template).split("\n\n").find((one) => one.startsWith("If `docaxioms.json` sets `autonomy`"));
  if (!found) throw new Error("templates/AGENTS.md has no paragraph on what to ask the owner first");
  return inFolders(found.trim(), p.profile.init?.docs, p.profile.core?.dir);
}

/**
 * Line 5 of the acceptance sheet (mode-agreed §5): lines of the same form as `pending`, once each by canonical(). With a
 * base profile, what is pending and each difference from the template that the base's profile did not have, against
 * the same template (`base: true`); without one, what is pending and each recorded line of the agent (`base: false`).
 */
function changedChecks(p, allowances) {
  const base = p.baseline();
  const lines = new Map(allowances.pending.map((line) => [canonical(JSON.parse(line)), line]));
  if (base.profile && !base.degraded) {
    const { template } = baseline(p);
    const before = new Set(differences(template, base.profile).map(canonical));
    for (const one of differences(template, p.profile)) if (!before.has(canonical(one)) && !lines.has(canonical(one))) lines.set(canonical(one), JSON.stringify(one));
    return { base: true, lines: [...lines.values()] };
  }
  for (const { line, agent } of allowances.recordedLines) if (agent && !lines.has(canonical(JSON.parse(line)))) lines.set(canonical(JSON.parse(line)), line);
  return { base: false, lines: [...lines.values()] };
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

/**
 * Works out how far the onboarding of the project at `root` is. Resolves to { replaced, failing, pending, recorded,
 * recordedLines, notes, inferred, governance, suggestions, enabled, askFirst, changedChecks }.
 *
 * Mechanical acceptance passes when `failing`, everything that does not pass, is empty. The rest does not change that,
 * and a pass does not show that what was moved is still right.
 * - `replaced`: what init renamed and where it is now. Undefined when there is no record of init, and null when it could
 *   not be read, so that it is not known.
 * - `pending`, `recorded`, `recordedLines`: what is looser than the template (relaxations.mjs). Null when not known.
 * - `notes`: what could not be compared.
 * - `inferred`: the documents folder worked out from the profile, there only when init did not record it.
 * - `governance`: the governance report (governance.mjs), there when the project could be read.
 * - `suggestions`: values worked out from the repository that the profile does not have, and links to check.
 * - `enabled`: what the profile turns on beyond the template. Null when not known.
 * - `askFirst`: the questions to ask the owner first, given in the change where balanced or delegated mode takes effect.
 *   Null otherwise.
 * - `changedChecks`: line 5 of the acceptance sheet. Null when what is looser than the template is not known, or when
 *   line 5 itself could not be worked out. A note then says why.
 */
export async function onboard(root, given) {
  const results = await checkForOnboard(root, given);
  const errors = results.flatMap(({ name, errors: reasons = [] }) => reasons.map((one) => failure("check-not-run", `${name}: could not run: ${one.replace(/^not run: /, "")}`)));
  const gates = results
    .filter((result) => result.level !== "aid")
    .flatMap(({ name, findings }) => findings.map((one) => failure("check", `${name}: ${one.message}`, one.file)));
  const notes = results.flatMap(({ name, notes: said = [] }) => said.map((one) => `${name}: ${one}`));
  let p;
  try {
    p = project(realpathSync(root), given);
  } catch (error) {
    // Every check has said why already; without them, say it here, so that this is never a pass.
    return {
      failing: [...gates, ...(errors.length ? errors : [failure("check-not-run", `onboard: could not run: ${why(error)}`)])],
      replaced: null, pending: null, recorded: null, recordedLines: null, suggestions: [], enabled: null, askFirst: null, changedChecks: null,
      notes: [...notes, "suggestions and what is enabled beyond the template: not worked out, as the project could not be read"],
    };
  }
  // A step that cannot run, for instance on a file it cannot read, fails with why, as a check that cannot run does;
  // the other steps still run (A6).
  // A step that does not run leaves what it would have found unknown, never "nothing": it returns null, and a step that
  // needs its result does not run either, since it would report what it cannot know.
  const stopped = [];
  const missed = results[0]?.missed ?? p.missed;
  const unsure = missed ? [`not everything was read, so no step covers it: ${missed}`] : [];
  const step = (name, run) => {
    try {
      return run();
    } catch (error) {
      stopped.push(failure("check-not-run", `${name}: could not run: ${why(error)}`));
      return null;
    }
  };
  const skip = (name, why) => {
    stopped.push(failure("check-not-run", `${name}: not run: ${why}`));
    return null;
  };
  // A setting the profile holds but the checks could not read is dropped, so what reads it is unknown, not absent. Each
  // step names the settings it reads (one setting inside another covers it, either way round), and whether it needs
  // what init replaced; a step whose input is unknown does not run, and says why, rather than misread it.
  const invalid = invalidSettings(given);
  const covers = (one, other) => one.every((key, at) => at >= other.length || other[at] === key);
  const unread = (reads, unless = () => false) => invalid.filter((path) => !unless(path) && reads.some((read) => covers(path, read)))
    .map((path) => path.map((key) => key || '""').join("."));
  let replaced;
  const run = (name, reads, work, { needsInit = false, unless } = {}) => {
    const bad = unread(reads, unless);
    if (bad.length) return skip(name, `docaxioms.json has an invalid setting (${bad.join(", ")}), so what this step reads is not known`);
    if (needsInit && replaced === null) return skip(name, "it needs what init replaced, which is not known");
    return step(name, work);
  };
  // A profile with no record of init renamed nothing, whatever else is wrong in it. Any other wrong key of the record,
  // such as a misspelt `replaced`, leaves what it renamed unknown.
  const moved = given?.init == null ? { replaced: [], moving: new Set() } : run("files replaced at init", stepReads.moved, () => {
    const found = transitions(p);
    return { replaced: found, moving: movingFiles(p) };
  }, { unless: initDocs });
  replaced = moved?.replaced ?? null;
  const allowances = run("settings looser than the template", [[]],
    () => relaxations(p, moved.moving, (path) => identity(p, path)), { needsInit: true, unless: notCompared });
  const failing = [
    run("the specification", [["core", "dir"], ["core", "version"], ["core", "files"]], () => coreFailures(p)),
    // A role the checks dropped has no path to compare with the disk, and the profile check fails on it already.
    run("the roles of the profile", [], () => roleFailures(p)),
    run("files still to retire", [], () => transitionFailures(replaced), { needsInit: true }),
    run("the entry", stepReads.entry, () => [...entryFailures(p), ...bridgeFailures(p, moved.moving).findings], { needsInit: true }),
    run("imports", stepReads.imports, () => importFailures(p, moved.moving).findings, { needsInit: true }),
    run("archives", records, () => archiveFailures(p, replaced), { needsInit: true }),
    run("coverage", stepReads.coverage, () => coverageFailures(p).findings, { needsInit: true }),
    run("budgets", [...docs, ["budgets"]], () => budgetFailures(p)),
    run("files the base tracked", [["history", "base"]], () => untrackedFailures(p, unsure)),
  ].flatMap((one) => one ?? []);
  // Suggestions, and what the profile turns on beyond the template: read only, never a failure. One that cannot be
  // worked out says so in a note, and nothing is suggested for it.
  // Which template: the one init.docs names, or, when it is not written, the one decisions.file and core.dir point to.
  // As baseline() decides it, from the valid profile: a null or invalid init.docs is not there.
  const template = p.profile.init?.docs === undefined ? [["init", "docs"], ["decisions", "file"], ["core", "dir"]] : [["init", "docs"]];
  const advise = (name, reads, work, { needsInit = false, needsCore = false } = {}) => {
    const bad = unread(reads);
    if (bad.length) return void unsure.push(`${name}: not worked out: docaxioms.json has an invalid setting (${bad.join(", ")})`);
    // Without core.dir, which files are the core's, to leave out, is not known.
    if (needsCore && !p.profile.core?.dir) return void unsure.push(`${name}: not worked out: docaxioms.json sets no core.dir, so which files are the core's is not known`);
    if (needsInit && replaced === null) return void unsure.push(`${name}: not worked out: it needs what init replaced, which is not known`);
    try {
      return work();
    } catch (error) {
      unsure.push(`${name}: not worked out: ${why(error)}`);
      return undefined;
    }
  };
  const suggestions = [
    advise("suggested codeExtensions", [...docs, ["codeExtensions"]], () => codeExtensionSuggestions(p), { needsCore: true }),
    advise("suggested npm commands", [["ignore"], ["commands"]], () => npmSuggestions(p)),
    advise("suggested make commands", [["ignore"], ["commands"]], () => makeSuggestions(p)),
    advise("suggested pathPrefixes", [["ignore"], ["core", "dir"], ["pathPrefixes"]], () => pathPrefixSuggestions(p), { needsCore: true }),
    advise("suggested base", [["history", "base"]], () => baseSuggestions(p)),
    advise("suggested entries", [...docs, ["entries"]], () => entrySuggestions(p), { needsCore: true }),
    advise("suggested wiring", [...docs, ["core", "files"], ["log"], ["decisions", "file"], ["card", "file"], ["research"], ["entries"], ["sections"],
      ["codeToDocs"], ["codeExtensions"], ["garden", "exempt"], ["pathExempt"]], () => wiringSuggestions(p), { needsInit: true, needsCore: true }),
    advise("links to replaced paths", [...records, ["init"], ...template], () => replacedLinkSuggestions(p, replaced), { needsInit: true, needsCore: true }),
  ].flatMap((one) => one ?? []);
  const enabled = advise("enabled beyond the template", [["codeExtensions"], ["pathPrefixes"], ["commands"], ["sections"], ["codeToDocs"],
    ["projectChecks"], ["evolutionary"], ["research", "openUntil"], ["card"], ["budgets"], ["garden"], ...template], () => stricter(baseline(p).template, p.profile)) ?? null;
  // Read only, and never a failure: what this batch changed in what governs the checks, for the owner to see.
  const governance = governanceReport(p, invalid);
  const effect = advise("the questions to ask the owner first", [["autonomy"]], () => modeTakesEffect(p)) ?? {};
  if (effect.note) unsure.push(effect.note);
  return {
    governance,
    askFirst: effect.mode ? { mode: effect.mode, text: askFirstText(p) } : null,
    changedChecks: (allowances && advise("checks loosened or changed, for line 5", [], () => changedChecks(p, allowances))) ?? null,
    pending: allowances?.pending ?? null,
    recorded: allowances?.recorded ?? null,
    recordedLines: allowances?.recordedLines ?? null,
    ...(allowances?.inferred !== undefined && { inferred: allowances.inferred }),
    // A note the check said already, with the check's name, is not said again.
    notes: [...notes, ...(allowances?.notes ?? []).filter((one) => !results.some((result) => result.notes?.includes(one))), ...unsure],
    suggestions,
    enabled,
    replaced: replaced === null ? null : given?.init != null ? replaced : undefined,
    failing: [...errors, ...gates, ...stopped, ...failing],
  };
}
