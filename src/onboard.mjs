// onboard: whether a project's move to docaxioms passes mechanical acceptance. It writes nothing and keeps no
// state: everything is read from the repository each time.
import { realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, sep } from "node:path";
import { check, logFiles, makeMatcher, project, reachableFrom, resolveTarget } from "./check.mjs";
import { relaxations } from "./relaxations.mjs";

const AGENTS = "AGENTS.md";
const BRIDGE = "CLAUDE.md";
const SPECIFICATION = ["AXIOMS.lock.md", "GUIDE.md"];
// The files a tool loads on its own, in any case of letters.
const isAgentFile = (file) => [AGENTS, BRIDGE].some((name) => basename(file).toLowerCase() === name.toLowerCase());

const failure = (code, message, file) => ({ code, message, ...(file !== undefined && { file }) });

/**
 * The paths a document imports: `@path` in its prose, as the tools that read CLAUDE.md take it. Code imports
 * nothing. An `@word` that names no file is a name or a package, unless it ends in `.md`.
 */
function imports(p, file) {
  return p.markdown(file).proseSegments.flatMap(({ value }) => [...value.matchAll(/(?<![\w@./-])@([^\s@]+)/g)])
    .map(([, written]) => written.replace(/#.*$/, "").replace(/[.,;:!?)\]}'"。，、；：！？）」』]+$/, ""))
    // A path from a home folder is not in the repository.
    .filter((written) => written && !written.startsWith("~"))
    .flatMap((written) => {
      // An absolute path is the machine's, not one from the repository root.
      const path = isAbsolute(written) ? relative(realpathSync(p.root), written).split(sep).join("/") : join(dirname(file), written).split(sep).join("/");
      const target = resolveTarget(".", path.replace(/%/g, "%25"));
      if (target.outside || !p.inside(target.path)) return [];
      if (!p.has(target.path) && !written.endsWith(".md")) return [];
      return [{ written, path: target.path }];
    });
}

/** Every import that loading `file` leads to, itself included, as { from, written, path }. */
function loaded(p, file) {
  const seen = new Set([file]);
  const queue = [file];
  const found = [];
  while (queue.length) {
    const from = queue.shift();
    for (const one of imports(p, from)) {
      found.push({ from, ...one });
      // What is in history is reported as such where it is imported, and followed no further.
      if (one.path.endsWith(".md") && p.isFile(one.path) && !p.inHistory(one.path) && !seen.has(one.path)) {
        seen.add(one.path);
        queue.push(one.path);
      }
    }
  }
  return found;
}

/** Where each file that init renamed is now: still to retire, retired into history, or gone. */
function transitions(p) {
  const history = p.profile.history?.dir;
  return Object.entries(p.profile.init?.replaced ?? {}).map(([from, to]) => {
    const archive = history ? `${history}/onboarding/${to}` : undefined;
    const state = p.isFile(to) && !p.inHistory(to) ? "here" : archive && p.isFile(archive) ? "retired" : "gone";
    return { from, to, archive, state };
  });
}

function transitionFailures(replaced) {
  return replaced.flatMap(({ from, to, archive, state }) => {
    if (state === "retired") return [];
    const where = archive ?? "the onboarding folder of history (docaxioms.json sets no history)";
    return state === "here"
      ? [failure("transition-left", `${to}: still to be retired: move what it holds into the documents that own it, then move it to ${where}`, to)]
      : [failure("transition-gone", `${to}: ${from} was renamed to it at init, and it is neither there nor at ${where}: restore it from git, then retire it there`, to)];
  });
}

/** The entry leads to the specification; CLAUDE.md loads the entry; nothing loads what is gone or out of date. */
function entryFailures(p, replaced) {
  const failures = [];
  const core = p.profile.core?.dir;
  if (!p.isFile(AGENTS)) {
    failures.push(failure("entry-missing", `${AGENTS}: does not exist: write the entry, with links to the specification`, AGENTS));
  } else {
    const linked = new Set(p.links(AGENTS).filter((link) => !link.outside && !link.image).map((link) => link.path));
    const missing = SPECIFICATION.map((name) => (core ? `${core}/${name}` : name)).filter((file) => !linked.has(file));
    if (missing.length) failures.push(failure("entry-specification", `${AGENTS}: does not link to ${missing.join(" or ")}: link both`, AGENTS));
  }
  // The root's is read also when it is a link or ignored by git: it is loaded all the same.
  const bridges = [...new Set([...(p.isFile(BRIDGE) ? [BRIDGE] : []), ...p.currentDocs.filter((file) => basename(file) === BRIDGE)])];
  // A CLAUDE.md that is a link to the entry is the entry.
  const isEntry = p.has(BRIDGE) && p.has(AGENTS) && realpathSync(p.at(BRIDGE)) === realpathSync(p.at(AGENTS));
  if (bridges.includes(BRIDGE) && !isEntry && !loaded(p, BRIDGE).some((one) => one.path === AGENTS)) {
    failures.push(failure("bridge-import", `${BRIDGE}: does not import the entry: add the line @${AGENTS}, or delete the file if nothing reads it`, BRIDGE));
  }
  const moving = new Set(replaced.filter((one) => one.state === "here").map((one) => one.to));
  const reported = new Set();
  for (const { from, written, path } of bridges.flatMap((file) => loaded(p, file))) {
    const report = (code, why) => {
      const key = `${code}\0${from}\0${written}`;
      if (!reported.has(key)) failures.push(failure(code, `${from}: imports @${written}, ${why}`, from));
      reported.add(key);
    };
    if (!p.has(path)) report("import-missing", "which does not exist: correct or remove the import");
    else if (p.inHistory(path)) report("import-history", "which is out of date: remove the import");
    else if (moving.has(path)) report("import-transition", "which is still to be retired: move what is needed into current documents, then remove the import");
  }
  return failures;
}

/** Once nothing is left to retire, no current document leads back to what was retired. The log records where things came from. */
function archiveFailures(p, replaced) {
  const history = p.profile.history?.dir;
  if (!history || !replaced.length || replaced.some((one) => one.state === "here")) return [];
  const isLog = logFiles(p);
  const archive = `${history}/onboarding`;
  return p.currentDocs
    .filter((file) => !isLog(file))
    .flatMap((file) => [...p.links(file).filter((link) => !link.outside), ...(basename(file) === BRIDGE ? imports(p, file) : [])]
      .filter(({ path }) => path === archive || path.startsWith(`${archive}/`))
      .map(({ path }) => failure("archive-linked", `${file}: leads to ${path}, which is out of date: link the current document instead; only the log says where things came from`, file)));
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
 * there is no record of init, so that it is not known), everything that does not pass, and what is looser than the template (relaxations.mjs). Mechanical acceptance passes when `failing`
 * is empty; the rest does not change that. It does not show that what was moved is still right.
 */
export async function onboard(root, given) {
  const results = await check(root, given);
  const errors = results.flatMap(({ name, errors: why = [] }) => why.map((one) => failure("check-not-run", `${name}: could not run: ${one}`)));
  const gates = results
    .filter((result) => result.level !== "aid")
    .flatMap(({ name, findings }) => findings.map((one) => failure("check", `${name}: ${one.message}`, one.file)));
  let p;
  try {
    p = project(realpathSync(root), given);
  } catch (error) {
    // Every check has said why already; without them, say it here, so that this is never a pass.
    return { failing: errors.length ? errors : [failure("check-not-run", error.message)], pending: [], recorded: { count: 0, by: [] }, notes: [] };
  }
  const replaced = transitions(p);
  return {
    ...relaxations(p, new Set(replaced.filter((one) => one.state === "here").map((one) => one.to))),
    replaced: p.profile.init ? replaced : undefined,
    failing: [
      ...errors,
      ...gates,
      ...transitionFailures(replaced),
      ...entryFailures(p, replaced),
      ...archiveFailures(p, replaced),
      ...coverageFailures(p, replaced),
      ...budgetFailures(p),
    ],
  };
}
