// onboard: whether a project's move to docaxioms passes mechanical acceptance. It writes nothing and keeps no
// state: everything is read from the repository each time.
import { lstatSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, sep } from "node:path";
import { check, logFiles, makeMatcher, project, reachableFrom } from "./check.mjs";
import { importsIn, LOADED_DEPTH } from "./imports.mjs";
import { coreFiles } from "./manage.mjs";
import { relaxations } from "./relaxations.mjs";

const AGENTS = "AGENTS.md";
const BRIDGE = "CLAUDE.md";
const SPECIFICATION = ["AXIOMS.lock.md", "GUIDE.md"];
// The files a tool loads on its own, in any case of letters: a file system that ignores case gives either.
const named = (file, name) => basename(file).toLowerCase() === name.toLowerCase();
const isAgentFile = (file) => named(file, AGENTS) || named(file, BRIDGE);

const failure = (code, message, file) => ({ code, message, ...(file !== undefined && { file }) });

const there = (path) => {
  try { return lstatSync(path); } catch { return undefined; }
};
const realPath = (path) => {
  try { return realpathSync.native(path); } catch { return undefined; }
};
const leaves = (path) => path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path);

/**
 * Where `path`, from the project's root, really is: through symbolic links, with each name in the case the disk has
 * it. Undefined when nothing is there, or it is outside the project.
 */
function actual(p, path) {
  const real = realPath(join(p.root, path));
  const inner = real === undefined ? undefined : relative(realPath(p.root), real);
  return inner === undefined || leaves(inner) ? undefined : inner.split(sep).join("/");
}

/**
 * What one import of the file at `from` leads to: { written, path } for a file that is loaded, or { written, problem }.
 * A path from a home folder, or from the machine's root to elsewhere, is not the project's. An `@word` that names no
 * file is a name or a package, unless it ends in `.md`.
 */
function resolveImport(p, from, written) {
  if (written.startsWith("~")) return undefined;
  const lexical = isAbsolute(written) ? relative(p.root, written) : join(dirname(from), written);
  if (isAbsolute(written) && leaves(lexical)) return undefined;
  const path = leaves(lexical) ? undefined : actual(p, lexical);
  if (path !== undefined) return statSync(join(p.root, path)).isFile() ? { written, path } : undefined;
  if (!/\.md$/i.test(written)) return undefined;
  // Written out of the project, or there but leading out of it through a link.
  return { written, problem: leaves(lexical) || realPath(join(p.root, lexical)) !== undefined ? "outside" : "missing" };
}

const text = (p, path) => {
  const bytes = readFileSync(join(p.root, path));
  return bytes.includes(0) ? "" : bytes.toString("utf8");
};

/**
 * Every import that loading `file` leads to, as { shown, written, path | problem }, and the files loaded. A relative
 * path is read from where the importing file really is. What is in history is reported where it is imported and
 * followed no further.
 */
function loaded(p, file) {
  const start = actual(p, file);
  const found = [];
  const files = new Set(start === undefined ? [] : [start]);
  const queue = start === undefined ? [] : [{ shown: file, path: start, depth: 0 }];
  while (queue.length) {
    const { shown, path, depth } = queue.shift();
    if (depth + 1 >= LOADED_DEPTH) continue;
    for (const written of importsIn(text(p, path))) {
      const one = resolveImport(p, path, written);
      if (!one) continue;
      found.push({ shown, ...one });
      if (one.path !== undefined && !files.has(one.path)) {
        files.add(one.path);
        if (!p.inHistory(one.path)) queue.push({ shown: one.path, path: one.path, depth: depth + 1 });
      }
    }
  }
  return { found, files };
}

/** Where each file that init renamed is now: still to retire, retired into history, there but unread, or gone. */
function transitions(p) {
  const history = p.profile.history?.dir;
  const read = new Set(p.all);
  return Object.entries(p.profile.init?.replaced ?? {}).map(([from, to]) => {
    const archive = history ? `${history}/onboarding/${to}` : undefined;
    const state = there(p.at(to)) && !p.inHistory(to) ? "here"
      : archive && there(p.at(archive)) ? (read.has(archive) ? "retired" : "unread")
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
  const read = new Set(p.currentDocs);
  const unread = "is not a file the check reads (a link, ignored by git, or under \"ignore\"), so nothing measures it";
  if (!there(p.at(AGENTS))) {
    failures.push(failure("entry-missing", `${AGENTS}: does not exist: write the entry, with links to the specification`, AGENTS));
  } else if (!read.has(AGENTS)) {
    failures.push(failure("entry-unread", `${AGENTS}: ${unread}: make it a file of its own that is checked`, AGENTS));
  } else {
    const core = p.profile.core?.dir;
    const linked = new Set(p.links(AGENTS).filter((link) => !link.outside && !link.image).map((link) => link.path));
    const missing = SPECIFICATION.map((name) => (core ? `${core}/${name}` : name)).filter((file) => !linked.has(file));
    if (missing.length) failures.push(failure("entry-specification", `${AGENTS}: does not link to ${missing.join(" or ")}: link both`, AGENTS));
  }
  const entry = actual(p, AGENTS);
  // The root's is loaded whether or not the check reads it.
  const root = Boolean(there(p.at(BRIDGE)));
  const bridges = [...new Set([...(root ? [BRIDGE] : []), ...p.currentDocs.filter((file) => named(file, BRIDGE))])];
  // A CLAUDE.md that is a link to the entry is the entry.
  if (root && !(entry !== undefined && actual(p, BRIDGE) === entry)) {
    if (!read.has(BRIDGE)) failures.push(failure("bridge-unread", `${BRIDGE}: ${unread}: make it a file of its own that is checked, or a link to ${AGENTS}`, BRIDGE));
    if (entry === undefined || !loaded(p, BRIDGE).files.has(entry)) {
      failures.push(failure("bridge-import", `${BRIDGE}: does not import the entry: add a line that is only @${AGENTS}, or delete the file if nothing reads it`, BRIDGE));
    }
  }
  const moving = new Set(replaced.filter((one) => one.state === "here").map((one) => actual(p, one.to) ?? one.to));
  const reported = new Set();
  for (const { shown, written, path, problem } of bridges.flatMap((file) => loaded(p, file).found)) {
    const report = (code, why) => {
      const key = `${code}\0${shown}\0${written}`;
      if (!reported.has(key)) failures.push(failure(code, `${shown}: imports @${written}, ${why}`, shown));
      reported.add(key);
    };
    if (problem === "missing") report("import-missing", "which does not exist: correct or remove the import");
    else if (problem === "outside") report("import-outside", "which leads out of the project: correct or remove the import");
    else if (p.inHistory(path)) report("import-history", "which is out of date: remove the import");
    else if (moving.has(path)) report("import-transition", "which is still to be retired: move what is needed into current documents, then remove the import");
  }
  return failures;
}

/** Once nothing is left to retire, no current document leads to what was retired. The log records where things came from. */
function archiveFailures(p, replaced) {
  const history = p.profile.history?.dir;
  if (!history || replaced.some((one) => one.state === "here")) return [];
  const isLog = logFiles(p);
  const archive = `${history}/onboarding/`.toLowerCase();
  const old = (path) => `${path}/`.toLowerCase().startsWith(archive);
  return p.currentDocs.filter((file) => !isLog(file)).flatMap((file) => {
    const links = p.links(file).filter((link) => !link.outside).map((link) => actual(p, link.path) ?? link.path);
    // Imports under CLAUDE.md are reported where they are loaded.
    const imports = named(file, BRIDGE) ? [] : importsIn(text(p, file)).map((written) => resolveImport(p, file, written)?.path).filter(Boolean);
    return [...links, ...imports].filter(old)
      .map((path) => failure("archive-linked", `${file}: leads to ${path}, which is out of date: link the current document instead; only the log says where things came from`, file));
  });
}

/** Documents that neither `reachable` covers nor an entry leads to, apart from those with a place of their own. */
function coverageFailures(p, replaced) {
  const { reachable, card, decisions, research } = p.profile;
  const wanted = new RegExp(reachable ?? "^docs/");
  const seen = reachableFrom(p);
  const isLog = logFiles(p);
  const own = new Set([card?.file, decisions?.file, research?.items, ...replaced.map((one) => one.to)]);
  return p.currentDocs
    .filter((file) => !wanted.test(file) && !seen.has(file) && !own.has(file) && !isLog(file) && !isAgentFile(file) && !file.startsWith(".github/"))
    .map((file) => failure("uncovered", `${file}: no check of what is reachable covers it: link it from a document an entry leads to, or list it under "ignore"`, file));
}

function budgetFailures(p) {
  const budgets = (p.profile.budgets ?? []).map((rule) => ({ files: makeMatcher(rule.files), exempt: makeMatcher(rule.exempt) }));
  return p.currentDocs
    .filter((file) => isAgentFile(file) && !budgets.some((one) => one.files(file) && !one.exempt(file)))
    .map((file) => failure("agent-file-unbudgeted", `${file}: is loaded into every session there, but no budget measures it: add it to "budgets" in docaxioms.json`, file));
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
  const allowances = relaxations(p, new Set(replaced.filter((one) => one.state === "here").map((one) => one.to)));
  return {
    ...allowances,
    notes: [...notes, ...allowances.notes],
    replaced: p.profile.init ? replaced : undefined,
    failing: [
      ...errors,
      ...gates,
      ...coreFailures(p),
      ...transitionFailures(replaced),
      ...entryFailures(p, replaced),
      ...archiveFailures(p, replaced),
      ...coverageFailures(p, replaced),
      ...budgetFailures(p),
    ],
  };
}
