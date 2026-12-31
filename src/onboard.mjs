// onboard: whether a project's move to docaxioms passes mechanical acceptance. It writes nothing and keeps no
// state: everything is read from the repository each time.
import { readdirSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname } from "node:path";
import { modeTakesEffect } from "./authority.mjs";
import { checkForOnboard } from "./check.mjs";
import { toLf } from "./eol.mjs";
import { wiringNoCodeAdvice } from "./floors.mjs";
import { gardenRecords } from "./garden.mjs";
import { git, gitPartly, inGitRepo } from "./git.mjs";
import { governanceReport } from "./governance.mjs";
import { coreFiles, inFolders, replaceable } from "./manage.mjs";
import { invalidSettings, isPath } from "./profile.mjs";
import { agentName, descriptionWiring, isSourceFile, logFiles, makeMatcher, measures, pathNamed, project, there, why } from "./project.mjs";
import { baseline, canonical, differences, notCompared, relaxations, stricter } from "./relaxations.mjs";
import {
  AGENTS, actual, bridgeFailures, coverageFailures, entryLinks, failure, identity, importFailures, initDocs, movingFiles, oldRows, readsEntry,
  stepReads, unread,
} from "./steps.mjs";

const within = (path, folder) => `${path}/`.startsWith(`${folder}/`);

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

function entryFailures(p) {
  if (!there(p.at(AGENTS))) return [failure("entry-missing", `${AGENTS}: does not exist: write the entry, with links to the specification`, AGENTS)];
  if (!readsEntry(p)) return [failure("entry-unread", `${AGENTS}: ${unread}: make it a file of its own that is checked`, AGENTS)];
  return entryLinks(p);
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
  if (!counts.size) return { items: [], values: [] };
  const sorted = [...counts].sort(([a], [b]) => (a < b ? -1 : 1));
  const found = sorted.map(([ending, count]) => `${JSON.stringify(ending)} (${files(count)})`);
  return {
    items: [suggestion("suggest-code-extensions", `docaxioms.json: codeExtensions does not hold ${found.join(", ")}, which look like source code; add the endings of the project's code, so that the checks read it`, "docaxioms.json")],
    values: sorted.map(([ending]) => ending),
  };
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
  if (!p.all.includes("package.json")) return { items: [], rules: [] };
  let parsed;
  try { parsed = JSON.parse(p.read("package.json")); } catch (error) { throw new Error(`package.json: ${why(error)}`); }
  const scripts = parsed?.scripts;
  const some = scripts && typeof scripts === "object" && !Array.isArray(scripts) && Object.keys(scripts).length;
  if (!some || readsCommands(p, "jsonFile", "package.json", (rule) => rule.key === "scripts")) return { items: [], rules: [] };
  const rule = { prefix: "npm run", jsonFile: "package.json", key: "scripts" };
  return { items: [commandSuggestion("package.json", rule, "scripts")], rules: [rule] };
}

/** The make files at the root that no rule of `commands` reads; the file is not read for targets. */
function makeSuggestions(p) {
  const found = ["GNUmakefile", "makefile", "Makefile"].filter((file) => p.all.includes(file) && !readsCommands(p, "makefile", file));
  const rules = found.map((file) => ({ prefix: "make", makefile: file }));
  return {
    items: found.map((file, index) => commandSuggestion(file, rules[index], "make targets")),
    rules,
  };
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
  const values = folders.map((one) => `${one}/`);
  return {
    items: values.length
      ? [suggestion("suggest-path-prefixes", `docaxioms.json: pathPrefixes does not cover ${quoted(values)}; add the folders whose paths documents name, so that a path named there must exist`, "docaxioms.json")]
      : [],
    values,
  };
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
  // Floor 3 forbids more of garden.exempt under balanced/delegated, and an invalid autonomy leaves the mode unknown.
  const rest = wiringNoCodeAdvice(p, { forOnboard: true });
  return [...new Set(descriptionWiring(p).unwired)].filter((file) => !elsewhere.test(file)).sort().flatMap((file) => {
    const named = [...new Set(p.markdown(file).inlineCodes.map(({ value }) => pathNamed(value)?.lexical))].filter((path) => sources.has(path)).sort();
    return named.length ? [suggestion("suggest-wiring", `${file}: has no pin and is in no codeToDocs mapping, but names ${named.join(", ")}. If the whole document describes that code, map it in codeToDocs. If only a passage does, pin the lines there: <!-- pin: <file>#L<first>-L<last> -->. If it describes no code, ${rest}`, file)] : [];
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

const { entry: docs, imports: records } = stepReads;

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
      replaced: null, pending: null, recorded: null, recordedLines: null, suggestions: [], suggestedProfile: null, enabled: null, askFirst: null, changedChecks: null,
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
  const extOut = advise("suggested codeExtensions", [...docs, ["codeExtensions"]], () => codeExtensionSuggestions(p), { needsCore: true });
  const npmOut = advise("suggested npm commands", [["ignore"], ["commands"]], () => npmSuggestions(p));
  const makeOut = advise("suggested make commands", [["ignore"], ["commands"]], () => makeSuggestions(p));
  const prefixOut = advise("suggested pathPrefixes", [["ignore"], ["core", "dir"], ["pathPrefixes"]], () => pathPrefixSuggestions(p), { needsCore: true });
  const suggestions = [
    extOut?.items,
    npmOut?.items,
    makeOut?.items,
    prefixOut?.items,
    advise("suggested base", [["history", "base"]], () => baseSuggestions(p)),
    advise("suggested entries", [...docs, ["entries"]], () => entrySuggestions(p), { needsCore: true }),
    advise("suggested wiring", [...docs, ["core", "files"], ["log"], ["decisions", "file"], ["card", "file"], ["research"], ["entries"], ["sections"],
      ["codeToDocs"], ["codeExtensions"], ["garden", "exempt"], ["pathExempt"]], () => wiringSuggestions(p), { needsInit: true, needsCore: true }),
    advise("links to replaced paths", [...records, ["init"], ...template], () => replacedLinkSuggestions(p, replaced), { needsInit: true, needsCore: true }),
  ].flatMap((one) => one ?? []);
  const suggestedRules = [...(npmOut?.rules ?? []), ...(makeOut?.rules ?? [])];
  const patch = {};
  if (extOut?.values.length) patch.codeExtensions = [...(p.profile.codeExtensions ?? []), ...extOut.values];
  if (suggestedRules.length) patch.commands = [...(p.profile.commands ?? []), ...suggestedRules];
  if (prefixOut?.values.length) patch.pathPrefixes = [...(p.profile.pathPrefixes ?? []), ...prefixOut.values];
  const suggestedProfile = Object.keys(patch).length ? patch : null;
  const enabled = advise("enabled beyond the template", [["codeExtensions"], ["pathPrefixes"], ["commands"], ["sections"], ["codeToDocs"],
    ["projectChecks"], ["evolutionary"], ["research", "openUntil"], ["card"], ["budgets"], ["garden"], ...template], () => stricter(baseline(p).template, p.profile)) ?? null;
  // Read only, and never a failure: what this batch changed in what governs the checks, for the owner to see.
  const coverage = advise("document counts", [...docs, ["core", "files"], ["log"], ["decisions", "file"], ["card", "file"], ["research"], ["entries"], ["sections"],
    ["codeToDocs"], ["garden", "exempt"]], () => {
    const { docs, unwired } = descriptionWiring(p);
    const { documents, unread } = gardenRecords(p);
    if (unread || p.missed) throw new Error(unread ?? `not everything was read: ${p.missed}`);
    return { descriptions: docs.length, unwired: unwired.length, documents: documents.length, unnamed: documents.filter((one) => !one.named).length };
  }, { needsInit: true, needsCore: true });
  const governance = governanceReport(p, invalid);
  const effect = advise("the questions to ask the owner first", [["autonomy"]], () => modeTakesEffect(p)) ?? {};
  if (effect.note) unsure.push(effect.note);
  return {
    governance, coverage,
    askFirst: effect.mode ? { mode: effect.mode, text: askFirstText(p) } : null,
    changedChecks: (allowances && advise("checks loosened or changed, for line 5", [], () => changedChecks(p, allowances))) ?? null,
    pending: allowances?.pending ?? null,
    recorded: allowances?.recorded ?? null,
    recordedLines: allowances?.recordedLines ?? null,
    ...(allowances?.inferred !== undefined && { inferred: allowances.inferred }),
    // A note the check said already, with the check's name, is not said again.
    notes: [...notes, ...(allowances?.notes ?? []).filter((one) => !results.some((result) => result.notes?.includes(one))), ...unsure],
    suggestions,
    suggestedProfile,
    enabled,
    replaced: replaced === null ? null : given?.init != null ? replaced : undefined,
    failing: [...errors, ...gates, ...stopped, ...failing],
  };
}
