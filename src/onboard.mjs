// onboard: whether a project's move to docaxioms passes mechanical acceptance. It writes nothing and keeps no
// state: everything is read from the repository each time.
import { lstatSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { check, decisionRows, logFiles, makeMatcher, project, reachableFrom } from "./check.mjs";
import { importSites, importsIn, LOADED_DEPTH } from "./imports.mjs";
import { coreFiles } from "./manage.mjs";
import { relaxations } from "./relaxations.mjs";

const AGENTS = "AGENTS.md";
const BRIDGE = "CLAUDE.md";
const SPECIFICATION = ["AXIOMS.lock.md", "GUIDE.md"];
// The files a tool loads on its own, in any case of letters: a file system that ignores case gives either.
const named = (file, name) => basename(file).toLowerCase() === name.toLowerCase();
// The name, as written here, of the agent file `file` is in any letters, or undefined.
const isAgent = (file) => [AGENTS, BRIDGE].find((name) => named(file, name));
const isAgentFile = (file) => Boolean(isAgent(file));

const failure = (code, message, file) => ({ code, message, ...(file !== undefined && { file }) });

const there = (path) => {
  try { return lstatSync(path); } catch { return undefined; }
};
const realPath = (path) => {
  try { return realpathSync.native(path); } catch { return undefined; }
};
const leaves = (path) => path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path);

/**
 * Where `path`, from the project's root or the machine's, really is: through symbolic links, with each name in the
 * case the disk has it. Undefined when nothing is there, or it is outside the project.
 */
function actual(p, path) {
  const real = realPath(resolve(p.root, path));
  const inner = real === undefined ? undefined : relative(realPath(p.root), real);
  return inner === undefined || leaves(inner) ? undefined : inner.split(sep).join("/");
}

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
 * What one import of the file at `from` leads to: { written, path } for a file that is loaded, or { written, problem }.
 * A path from a home folder, or from the machine's root to elsewhere, is not the project's. An `@word` that names no
 * file is a name or a package, unless it ends in `.md`.
 */
function resolveImport(p, from, written) {
  if (written.startsWith("~")) return undefined;
  const absolute = isAbsolute(written);
  // From the importing file's folder; it may leave the project's folder and come back, or name it another way.
  const target = absolute ? written : join(dirname(from), written);
  const file = fileAt(p, target);
  if (file !== undefined) return { written, path: file };
  if (!/\.md$/i.test(written)) return undefined;
  // Where the nearest part of it that is there really is.
  const whole = resolve(p.root, target);
  let probe = whole;
  while (realPath(probe) === undefined && dirname(probe) !== probe) probe = dirname(probe);
  if (actual(p, probe) !== undefined) return { written, problem: "missing" };
  // Written into the project, it leads out of it through a link; from the machine's root to elsewhere, it is not ours.
  return absolute && leaves(relative(p.root, written)) ? undefined : { written, problem: "outside" };
}

const text = (p, path) => {
  const bytes = readFileSync(join(p.root, path));
  return bytes.includes(0) ? "" : bytes.toString("utf8");
};

/**
 * Every import that loading `file` leads to, as { shown, written, path | problem }, and the files loaded. As the loader
 * does: depth first, in the order written, each file once, so a file first met too deep to read on is not read again.
 * A relative path is read from where the importing file really is. What is in history is reported where it is imported
 * and followed no further.
 */
function loaded(p, file) {
  const found = [];
  const files = new Set();
  const load = (path, shown, depth) => {
    files.add(path);
    if (depth + 1 >= LOADED_DEPTH) return;
    for (const written of importsIn(text(p, path))) {
      const one = resolveImport(p, path, written);
      if (!one) continue;
      found.push({ shown, ...one });
      if (one.path === undefined || files.has(one.path)) continue;
      if (p.inHistory(one.path)) files.add(one.path);
      else load(one.path, one.path, depth + 1);
    }
  };
  const start = fileAt(p, file);
  if (start !== undefined) load(start, file, 0);
  return { found, files };
}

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
    const state = there(p.at(to)) && !p.inHistory(to) ? "here"
      : archive && there(p.at(archive)) ? (!there(p.at(archive)).isSymbolicLink() && held.has(identity(p, archive)) ? "retired" : "unread")
        : "gone";
    return { from, to, archive, state };
  });
}

function transitionFailures(replaced) {
  return replaced.flatMap(({ from, to, archive, state }) => {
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

/** The entry leads to the specification; CLAUDE.md loads the entry; nothing loads what is gone or out of date. */
function entryFailures(p, replaced) {
  const failures = [];
  const current = new Set(p.currentDocs.map((file) => identity(p, file)));
  // A file of its own that is checked, in whatever letters the disk has its name.
  const isRead = (file) => !there(p.at(file)).isSymbolicLink() && current.has(identity(p, file));
  const unread = "is not a file the check reads (a link, not a file, ignored by git, or under \"ignore\"), so nothing measures it";
  if (!there(p.at(AGENTS))) {
    failures.push(failure("entry-missing", `${AGENTS}: does not exist: write the entry, with links to the specification`, AGENTS));
  } else if (!isRead(AGENTS)) {
    failures.push(failure("entry-unread", `${AGENTS}: ${unread}: make it a file of its own that is checked`, AGENTS));
  } else {
    const core = p.profile.core?.dir;
    const linked = new Set(p.links(AGENTS).filter((link) => !link.outside && !link.image).map((link) => identity(p, link.path)));
    const missing = SPECIFICATION.map((name) => (core ? `${core}/${name}` : name)).filter((file) => !linked.has(identity(p, file)));
    if (missing.length) failures.push(failure("entry-specification", `${AGENTS}: does not link to ${missing.join(" or ")}: link both`, AGENTS));
  }
  const entry = actual(p, AGENTS);
  // Also one the check does not take for Markdown: what it imports is loaded all the same.
  const bridges = p.all.filter((file) => named(file, BRIDGE) && !p.inHistory(file) && !p.inCore(file));
  // The root's is loaded whether or not the check reads it, by its name in any letters on a disk that ignores case.
  const root = bridges.find((file) => !file.includes("/")) ?? (there(p.at(BRIDGE)) ? BRIDGE : undefined);
  if (root && !bridges.includes(root)) bridges.unshift(root);
  // A CLAUDE.md that is a link to the entry is the entry.
  if (root && !(entry !== undefined && actual(p, root) === entry)) {
    if (!isRead(root)) failures.push(failure("bridge-unread", `${root}: ${unread}: make it a file of its own that is checked, or a link to ${AGENTS}`, root));
    if (entry === undefined || !loaded(p, root).files.has(entry)) {
      failures.push(failure("bridge-import", `${root}: does not import the entry: add a line that is only @${AGENTS}, or delete the file if nothing reads it`, root));
    }
  }
  const moving = new Set(replaced.filter((one) => one.state === "here").map((one) => identity(p, one.to)));
  const reported = new Set();
  for (const { shown, written, path, problem } of bridges.flatMap((file) => loaded(p, file).found)) {
    const report = (code, why) => {
      const key = `${code}\0${shown}\0${written}`;
      if (!reported.has(key)) failures.push(failure(code, `${shown}: imports @${written}, ${why}`, shown));
      reported.add(key);
    };
    if (problem === "missing") report("import-missing", "which does not name a file: correct or remove the import");
    else if (problem === "outside") report("import-outside", "which leads out of the project: correct or remove the import");
    else if (p.inHistory(path)) report("import-history", "which is out of date: remove the import");
    else if (moving.has(path)) report("import-transition", "which is still to be retired: move what is needed into current documents, then remove the import");
  }
  return failures;
}

/**
 * The rows of the decision table that are records: of a decision that no longer holds, or from before the table had a
 * status. What they say may name what was retired. Returns (file, line) -> whether that line is one.
 */
function oldRows(p) {
  const { decisions } = p.profile;
  if (!decisions || !p.isFile(decisions.file)) return () => false;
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
    const links = p.links(file).filter((link) => !link.outside && !isRecord(file, link.line)).map((link) => identity(p, link.path));
    // Imports under CLAUDE.md are reported where they are loaded. The text is read whole, and record rows passed over.
    const imports = named(file, BRIDGE) ? [] : importSites(text(p, file))
      .filter((site) => !isRecord(file, site.line))
      .map((site) => resolveImport(p, file, site.path)?.path).filter(Boolean);
    return [...links, ...imports].filter((path) => within(path, archive))
      .map((path) => failure("archive-linked", `${file}: leads to ${path}, which is out of date: link the current document instead; only the log says where things came from`, file));
  });
}

/** Documents that neither `reachable` covers nor an entry leads to, apart from those with a place of their own. */
function coverageFailures(p, replaced) {
  const { reachable, card, decisions, research } = p.profile;
  const wanted = new RegExp(reachable ?? "^docs/");
  const isLog = logFiles(p);
  const own = [card?.file, decisions?.file, research?.items, ...replaced.map((one) => one.to)].filter(Boolean);
  const placed = new Set([...reachableFrom(p), ...own].map((file) => identity(p, file)));
  return p.currentDocs
    .filter((file) => !wanted.test(file) && !placed.has(identity(p, file)) && !isLog(file) && !isAgentFile(file) && !file.startsWith(".github/"))
    .map((file) => failure("uncovered", `${file}: no check of what is reachable covers it: link it from a document an entry leads to, or list it under "ignore"`, file));
}

function budgetFailures(p) {
  const budgets = (p.profile.budgets ?? []).map((rule) => ({ files: makeMatcher(rule.files), exempt: makeMatcher(rule.exempt) }));
  const measured = new Set(p.currentDocs);
  // Every file of these names, also one whose name the check does not take for Markdown.
  return p.all.filter((file) => isAgentFile(file) && !p.inHistory(file) && !p.inCore(file)).flatMap((file) => {
    const said = (why) => [failure("agent-file-unbudgeted", `${file}: is loaded into every session there, but ${why}`, file)];
    const name = isAgent(file);
    const rename = basename(file) === name ? "" : `rename it to ${name}, or `;
    if (!measured.has(file)) return said(`the check reads only names that end in .md, so nothing measures it: rename it to ${name}`);
    return budgets.some((one) => one.files(file) && !one.exempt(file)) ? [] : said(`no budget measures it: ${rename}add it to "budgets" in docaxioms.json`);
  });
}

/**
 * { replaced, failing, pending, recorded, notes, inferred }: what init renamed and where it is now (undefined when
 * there is no record of init, so that it is not known), everything that does not pass, what is looser than the
 * template (relaxations.mjs), and what could not be compared. Mechanical acceptance passes when `failing` is empty;
 * the rest does not change that. It does not show that what was moved is still right.
 */
export async function onboard(root, given) {
  const results = await check(root, given);
  const errors = results.flatMap(({ name, errors: why = [] }) => why.map((one) => failure("check-not-run", `${name}: could not run: ${one}`)));
  const gates = results
    .filter((result) => result.level !== "aid")
    .flatMap(({ name, findings }) => findings.map((one) => failure("check", `${name}: ${one.message}`, one.file)));
  const notes = results.flatMap(({ name, notes: said = [] }) => said.map((one) => `${name}: ${one}`));
  let p;
  try {
    p = project(realpathSync(root), given);
  } catch (error) {
    // Every check has said why already; without them, say it here, so that this is never a pass.
    return { failing: errors.length ? errors : [failure("check-not-run", error.message)], pending: [], recorded: { count: 0, by: [] }, notes };
  }
  const replaced = transitions(p);
  const moving = replaced.filter((one) => one.state === "here").map((one) => identity(p, one.to));
  const allowances = relaxations(p, new Set(moving), (path) => identity(p, path));
  return {
    ...allowances,
    notes: [...notes, ...allowances.notes],
    replaced: p.profile.init ? replaced : undefined,
    failing: [
      ...errors,
      ...gates,
      ...coreFailures(p),
      ...roleFailures(p),
      ...transitionFailures(replaced),
      ...entryFailures(p, replaced),
      ...archiveFailures(p, replaced),
      ...coverageFailures(p, replaced),
      ...budgetFailures(p),
    ],
  };
}
