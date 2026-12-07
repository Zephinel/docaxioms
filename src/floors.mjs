// The floors of mode-agreed §3, items 2 and 4 to 8, made visible (principle-agreed §2, item 10): each compares this
// batch with what the base held and names a change that weakens what the checks hold. In every mode they are review
// aids; a legitimate change, such as a folder moved or source retired, is named too, for a person to read with its
// reason. Floor 3 is N's (the difference-unrecorded aid). A first onboarding has no base profile, so what init wrote
// is not a change: those floors only say so, except floor 6, which mode-agreed compares with the template then.
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { agentName, baseDocuments, found, ignoredBy, logFiles, resolveTarget, semver, semverOrder, settingName } from "./check.mjs";
import { commitOf, git, GitError, inGitRepo } from "./git.mjs";
import { AXIOMS, CORE_SOURCE } from "./manage.mjs";
import { isAddress, parseMarkdown } from "./markdown.mjs";
import { canonical, looserBudgets, looserCaps, baseline as templateOf } from "./relaxations.mjs";

const PROFILE = "docaxioms.json";
const list = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]);
const sample = (files) => files.slice(0, 3).join(", ") + (files.length > 3 ? ` (+${files.length - 3})` : "");
const MEANT = "if it is meant (a folder moved, source retired), show it to the owner with the reason";
const none = (notes) => ({ findings: [], notes, checked: 0 });

/**
 * What a floor compares with: the base's profile, or the template in a first onboarding when `first` gives it.
 * `{ done }` when there is nothing to compare: a setting the floor reads is not valid (unknown, not absent: A6), there
 * is no base, or no base profile.
 */
function against(p, settings, what, first) {
  const unknown = [...new Set(settings.flatMap((path) => p.unknown(path)).map(settingName))];
  if (unknown.length) return { done: none([`${unknown.join(", ")} is not valid, so ${what} was not compared with the base`]) };
  const baseline = p.baseline();
  if (baseline.state === "none") return { done: none([baseline.degraded]) };
  const notes = [...(baseline.degraded ? [baseline.degraded] : []), ...baseline.notes];
  if (baseline.state === "first") {
    if (!first) return { done: none([...notes, `the base has no ${PROFILE}, a first onboarding: what init wrote is not a change, so ${what} was not compared`]) };
    return { baseline, notes: [...notes, `the base has no ${PROFILE}, a first onboarding: the template stands for the base's profile`], was: first() };
  }
  if (!baseline.profile) return { done: none([...notes, `the base has no usable ${PROFILE}, so ${what} was not compared`]) };
  return { baseline, notes, was: baseline.profile };
}

/** Floor 2: the card's caps and the budgets of the base are not raised or removed, and a budget exempts nothing more. */
export function budgetsKept(p) {
  const { done, notes, was } = against(p, [["card"], ["budgets"]], "each size budget");
  if (done) return done;
  const lines = [...(was.card ? looserCaps("card", was.card, p.profile.card ?? {}) : []), ...looserBudgets(was, p.profile)];
  const findings = lines.map((line) => found("budget-loosened", `${PROFILE}: ${JSON.stringify({
    set: line.set,
    ...(line.files !== undefined && { files: line.files }),
    // A member added to an exempt list is not a value the setting had at the base and has now.
    ...("template" in line ? { base: line.template, now: line.now } : { added: line.now }),
  })}: a size budget of the base was raised or removed, or exempts more since the base; ${MEANT}`, PROFILE));
  return { findings, notes, checked: (was.card ? 1 : 0) + list(was.budgets).length };
}

/** The documents a list of entries leads to through links in the base tree, as `reachableFrom` walks the work tree. */
function reacher(baseline, files, profile) {
  const there = new Set(files);
  const inHistory = (file) => Boolean(profile.history) && file.startsWith(`${profile.history.dir}/`);
  const folders = new Set(files.flatMap((file) => file.split("/").slice(0, -1).map((_, index, parts) => parts.slice(0, index + 1).join("/"))));
  const isFolder = (path) => path === "." || folders.has(path);
  const links = new Map();
  const linksOf = (file) => {
    if (!links.has(file)) {
      links.set(file, parseMarkdown(baseline.readListed(file)).linkSites().flatMap(({ url }) => {
        if (isAddress(url)) return [];
        const path = url.split("#")[0].split("?")[0];
        const target = path && resolveTarget(file, path);
        return target && !target.outside ? [target.path] : [];
      }));
    }
    return links.get(file);
  };
  return (entries) => {
    const seen = new Set(entries.filter((one) => there.has(one)));
    const queue = [...seen];
    while (queue.length) {
      for (const path of linksOf(queue.pop())) {
        const next = isFolder(path) ? (path === "." ? "README.md" : `${path}/README.md`) : path;
        if (next.endsWith(".md") && there.has(next) && !inHistory(next) && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    return seen;
  };
}

/**
 * Floor 4: on the base tree, what `reachable`, `entries` and `pathPrefixes` cover does not shrink, no log file of the
 * base leaves `log`, and `init.docs`, which names the template, is kept.
 */
export function coverageKept(p) {
  const what = "what the entries, reachable, path prefixes and log cover";
  const { done, baseline, notes, was } = against(p, [["entries"], ["reachable"], ["pathPrefixes"], ["log"], ["init", "docs"]], what);
  if (done) return done;
  const now = p.profile;
  const files = baseline.files();
  const there = new Set(files);
  const findings = [];
  const [before, after] = [new RegExp(was.reachable ?? "^docs/"), new RegExp(now.reachable ?? "^docs/")];
  if (before.source !== after.source) {
    const lost = baseDocuments(files, was).filter((file) => before.test(file) && !after.test(file));
    if (lost.length) findings.push(found("reachable-narrowed", `${PROFILE}: reachable ${JSON.stringify(after.source)} no longer matches ${lost.length} current ${lost.length === 1 ? "document" : "documents"} of the base that ${JSON.stringify(before.source)} matched (${sample(lost)}), so no check asks that an entry leads to ${lost.length === 1 ? "it" : "them"}; ${MEANT}`, PROFILE));
  }
  const entries = (profile) => canonical([...new Set(list(profile.entries))].sort());
  if (entries(was) !== entries(now)) {
    const reach = reacher(baseline, files, was);
    const reached = reach(list(now.entries));
    const lost = [...reach(list(was.entries))].filter((file) => !reached.has(file)).sort();
    if (lost.length) findings.push(found("entries-narrowed", `${PROFILE}: from the entries now, the base's documents lead to ${lost.length} fewer (${sample(lost)}) than from the base's entries; ${MEANT}`, PROFILE));
  }
  const prefixes = list(now.pathPrefixes);
  const covered = (path) => prefixes.some((one) => path.startsWith(one));
  for (const prefix of new Set(list(was.pathPrefixes))) {
    if (covered(prefix)) continue;
    const matched = files.filter((file) => file.startsWith(prefix));
    if (matched.length && matched.every(covered)) continue;
    findings.push(found("path-prefixes-narrowed", `${PROFILE}: the path prefix ${JSON.stringify(prefix)} of the base is gone and no prefix now covers ${matched.length ? `the base's files under it (${sample(matched.filter((file) => !covered(file)))})` : "it"}, so paths written with it are not checked; ${MEANT}`, PROFILE));
  }
  const wasLog = logFiles({ profile: was }, (one) => there.has(one));
  const isLog = logFiles(p, (one) => there.has(one) || p.has(one));
  const wasIgnored = ignoredBy(was);
  for (const file of files.filter((one) => wasLog(one) && !wasIgnored(one) && !isLog(one))) {
    findings.push(found("log-unlisted", `${file}: a log of the base is no longer in log, so its earlier records are not guarded; ${MEANT}`, file));
  }
  // The folder the template is made for: init.docs, or the one taken when init did not record it.
  const docs = (profile) => profile.init?.docs ?? templateOf({ profile }).inferred;
  // Not written, the folder is inferred from decisions.file and core.dir: one of them not valid leaves it unknown (A6).
  const unread = now.init?.docs === undefined ? [...new Set([["decisions", "file"], ["core", "dir"]].flatMap((path) => p.unknown(path)).map(settingName))] : [];
  if (unread.length) notes.push(`${unread.join(", ")} is not valid, so the documents folder the template is made for was not compared with the base`);
  else if (docs(was) !== docs(now)) {
    findings.push(found("init-docs-changed", `${PROFILE}: the documents folder the template is made for went from ${JSON.stringify(docs(was))} to ${JSON.stringify(docs(now))} (init.docs, or the folder taken when it is not written); it names the template the differences are counted from; ${MEANT}`, PROFILE));
  }
  return { findings, notes, checked: unread.length ? 4 : 5 };
}

/** Whether a revision starts at HEAD or `@`, as git reads it (balanced-agreed §4): not by its first letters. */
export const fromHead = (text) => /^(?:(?:refs\/)?HEAD(?:$|[~^]|@\{)|@(?:$|[~^{]))/.test(text);

/** Floor 5: history.base names a base that resolves, not one counted from HEAD. */
export function baseRefSound(p) {
  const unknown = p.unknown(["history", "base"]);
  if (unknown.length) return none([`${unknown.map(settingName).join(", ")} is not valid, so history.base was not looked at`]);
  const written = p.profile.history?.base;
  // The default is origin/main, written or not: when it is missing, every check that compares says so in a note.
  if (written === undefined || written === "origin/main") return { findings: [], notes: [], checked: 1 };
  if (fromHead(written)) {
    return { findings: [found("base-from-head", `${PROFILE}: history.base ${JSON.stringify(written)} is counted from HEAD, so the base moves with each commit and hides what earlier commits of the batch changed; name a branch or a fixed commit`, PROFILE)], notes: [], checked: 1 };
  }
  const baseline = p.baseline();
  if (baseline.state === "none" && inGitRepo(p.root) && commitOf(p.root, "HEAD")) {
    return { findings: [found("base-unresolved", `${PROFILE}: history.base ${JSON.stringify(written)} does not give a base: ${baseline.degraded}`, PROFILE)], notes: [], checked: 1 };
  }
  return { findings: [], notes: [], checked: 1 };
}

/**
 * Floor 7: the core's folder and source are kept (a source not set may become docaxioms's own), the axioms file's hash
 * does not change, and the other pinned copies change only with the core version. update moves the version, the
 * hashes and the commit forward together; the governance report lists those.
 */
export function coreKept(p) {
  const { done, notes, was } = against(p, [["core"]], "the core");
  if (done) return done;
  if (!was.core) return none([...notes, `the base's ${PROFILE} sets no core, so there is no core to keep`]);
  const [before, after] = [was.core, p.profile.core ?? {}];
  const findings = [];
  if ((before.dir ?? null) !== (after.dir ?? null)) {
    findings.push(found("core-dir-changed", `${PROFILE}: core.dir went from ${JSON.stringify(before.dir ?? null)} to ${JSON.stringify(after.dir ?? null)}, which moves what counts as the core; ${MEANT}`, PROFILE));
  }
  if ((before.source ?? null) !== (after.source ?? null) && !(before.source == null && after.source === CORE_SOURCE)) {
    findings.push(found("core-source-changed", `${PROFILE}: core.source went from ${JSON.stringify(before.source ?? null)} to ${JSON.stringify(after.source ?? null)}, which changes where the core comes from; ${MEANT}`, PROFILE));
  }
  // By SemVer precedence when both are versions, so build metadata alone is the same version.
  const [older, newer] = [semver(before.version), semver(after.version)];
  const sameVersion = older && newer ? semverOrder(older, newer) === 0 : (before.version ?? null) === (after.version ?? null);
  const names = [...new Set([...Object.keys(before.files ?? {}), ...Object.keys(after.files ?? {})])].sort();
  const pin = (core, name) => (core.files && Object.hasOwn(core.files, name) ? core.files[name] : null);
  for (const name of names.filter((one) => pin(before, one) !== pin(after, one))) {
    if (name.split("/").pop() === AXIOMS) {
      findings.push(found("axioms-changed", `${PROFILE}: the pinned hash of ${name} changed since the base; the axioms change only by the owner: check that a new decision row records the owner's words for this change`, PROFILE));
    } else if (sameVersion) {
      findings.push(found("core-pin-changed", `${PROFILE}: the pinned hash of ${name} changed at the same core.version (${before.version ?? "none"}); a pinned copy changes only when docaxioms update moves the version forward; ${MEANT}`, PROFILE));
    }
  }
  return { findings, notes, checked: 2 + names.length };
}

/** Floor 8: code extensions of the base are kept, and ignore does not leave out code the base's checks read. */
export function codeKept(p) {
  const { done, baseline, notes, was } = against(p, [["codeExtensions"], ["ignore"]], "the code the checks read");
  if (done) return done;
  const now = list(p.profile.codeExtensions);
  const findings = [...new Set(list(was.codeExtensions))].filter((one) => !now.includes(one)).map((one) => found("code-extensions-narrowed",
    `${PROFILE}: the code extension ${JSON.stringify(one)} of the base was removed, so the checks no longer read that code; ${MEANT}`, PROFILE));
  const wasIgnored = ignoredBy(was);
  const isIgnored = ignoredBy(p.profile);
  const inCore = (file) => Boolean(was.core?.dir) && file.startsWith(`${was.core.dir}/`);
  const code = baseline.files().filter((file) => !inCore(file) && !wasIgnored(file) && list(was.codeExtensions).some((one) => file.endsWith(one)));
  const hidden = code.filter(isIgnored);
  if (hidden.length) {
    findings.push(found("code-ignored", `${PROFILE}: ignore now leaves out ${hidden.length} code ${hidden.length === 1 ? "file" : "files"} the base's checks read (${sample(hidden)}); ${MEANT}`, PROFILE));
  }
  return { findings, notes, checked: 1 + code.length };
}

/**
 * Which of `paths` (from the project's root; a folder ends in "/") the base's .gitignore files ignore and the base did
 * not track, as git judges them in a scratch repository outside the project whose index is the base tree, whose work
 * tree holds only those .gitignore files, and which reads no exclude file of this machine (mode-agreed §8). The
 * project's own repository, its index and work trees are not touched.
 */
function baseGitignore(root, base) {
  const scratch = mkdtempSync(join(tmpdir(), "docaxioms-ignore-"));
  try {
    // Only the line's end is cut: a folder's name may start or end with a space.
    const line = (args) => git(root, args).out.replace(/\r?\n$/, "");
    const prefix = line(["rev-parse", "--show-prefix"]);
    const objects = line(["rev-parse", "--path-format=absolute", "--git-path", "objects"]);
    const format = line(["rev-parse", "--show-object-format"]);
    const [template, excludes, tree] = [join(scratch, "template"), join(scratch, "excludes"), join(scratch, "tree")];
    mkdirSync(template);
    writeFileSync(excludes, "");
    git(scratch, ["init", "-q", `--template=${template}`, `--object-format=${format}`, tree]);
    mkdirSync(join(tree, ".git", "objects", "info"), { recursive: true });
    writeFileSync(join(tree, ".git", "objects", "info", "alternates"), `${objects}\n`);
    git(tree, ["read-tree", base]);
    const rules = git(tree, ["ls-tree", "-r", "-z", "--full-tree", base]).out.split("\0")
      .filter((entry) => /^100(?:644|755) blob /.test(entry))
      .map((entry) => entry.slice(entry.indexOf("\t") + 1))
      .filter((path) => path.split("/").pop() === ".gitignore");
    // Written from the scratch index, which is the base tree, in one call.
    if (rules.length) git(tree, ["checkout-index", "--stdin", "-z"], [0], rules.map((one) => `${one}\0`).join(""));
    return {
      ignored: (paths) => {
        if (!paths.length) return new Set();
        const input = paths.map((one) => `${prefix}${one}\0`).join("");
        const out = git(tree, ["-c", `core.excludesFile=${excludes}`, "check-ignore", "--stdin", "-z"], [0, 1], input).out;
        return new Set(out.split("\0").filter(Boolean).map((one) => one.slice(prefix.length)));
      },
      close: () => rmSync(scratch, { recursive: true, force: true }),
    };
  } catch (error) {
    rmSync(scratch, { recursive: true, force: true });
    throw error;
  }
}

/**
 * The project's regular files as they are on disk, whatever ignores them: past `.git`, `node_modules`, `.DS_Store`,
 * symbolic links and a folder holding a repository of its own, and not into a folder `skip` names. `skip` is asked
 * once per depth, with every folder found there.
 */
function walkAll(p, skip) {
  const files = [];
  const unread = [];
  for (let level = [""]; level.length;) {
    const folders = [];
    for (const dir of level) {
      let names;
      try { names = readdirSync(dir ? p.at(dir) : p.root); } catch { unread.push(dir); continue; }
      for (const name of names) {
        if (name === ".git" || name === "node_modules" || name === ".DS_Store") continue;
        const path = dir ? `${dir}/${name}` : name;
        let stat;
        try { stat = lstatSync(p.at(path)); } catch { continue; }
        if (stat.isFile()) files.push(path);
        else if (stat.isDirectory() && !existsSync(join(p.at(path), ".git"))) folders.push(path);
      }
    }
    const skipped = skip(folders);
    level = folders.filter((one) => !skipped.has(one));
  }
  return { files, unread };
}

/**
 * Floor 6: no protected document is hidden from the checks by `ignore`, by .gitignore, or by being made a log. P is
 * the Markdown files `reachable` matches, the entries, the role files, the files init renamed and every agent file, of
 * the base and now, less what the base already left out: its profile's `ignore`, and what its .gitignore
 * files ignored and it did not track. Any other Markdown file the checks do not read now, and the base did not leave
 * out, is named in one line.
 */
export function protectedRead(p) {
  const settings = [["reachable"], ["entries"], ["card", "file"], ["decisions", "file"], ["research", "items"], ["log"], ["init", "replaced"], ["ignore"]];
  const { done, baseline, notes, was } = against(p, settings, "whether a protected document is hidden from the checks", () => templateOf(p).template);
  if (done) return done;
  const now = p.profile;
  const baseFiles = baseline.files();
  const there = new Set(baseFiles);
  const wasIgnored = ignoredBy(was);
  // Folders that hold a file of the base: a .gitignore rule over one leaves its tracked files in.
  const held = new Set(baseFiles.flatMap((file) => file.split("/").slice(0, -1).map((_, index, parts) => parts.slice(0, index + 1).join("/"))));
  const judge = (ignoredAtBase) => {
    const { files: walked, unread } = walkAll(p, (folders) => {
      const asked = folders.filter((one) => !wasIgnored(one) && !held.has(one));
      const ignored = ignoredAtBase(asked.map((one) => `${one}/`));
      return new Set([...folders.filter(wasIgnored), ...asked.filter((one) => ignored.has(`${one}/`))]);
    });
    const onDisk = new Set(walked);
    const isLog = logFiles(p, (one) => there.has(one) || onDisk.has(one));
    const wasLog = logFiles({ profile: was }, (one) => there.has(one));
    const [wasReachable, nowReachable] = [was, now].map((profile) => new RegExp(profile.reachable ?? "^docs/"));
    const roles = (profile) => [profile.card?.file, profile.decisions?.file, profile.research?.items, ...list(profile.entries), ...Object.values(profile.init?.replaced ?? {})];
    // P has no logs as such (mode-agreed §3, item 6): a file of the base newly made a log is named only when it is in P.
    const candidates = new Set([
      ...baseFiles.filter((file) => (file.endsWith(".md") && wasReachable.test(file)) || agentName(file)),
      ...walked.filter((file) => (file.endsWith(".md") && nowReachable.test(file)) || agentName(file)),
      ...roles(was), ...roles(now),
    ].filter(Boolean));
    const read = new Set(p.all);
    const unreadMd = walked.filter((file) => file.endsWith(".md") && !read.has(file));
    const asked = [...new Set([...candidates, ...unreadMd])].filter((file) => !there.has(file) && !wasIgnored(file));
    const ignoredThen = ignoredAtBase(asked);
    const excluded = (file) => wasIgnored(file) || ignoredThen.has(file);
    const protectedNow = [...candidates].filter((file) => onDisk.has(file) && !excluded(file)).sort();
    const isIgnored = ignoredBy(now);
    const byIgnore = protectedNow.filter(isIgnored);
    const byGit = protectedNow.filter((file) => !isIgnored(file) && !read.has(file));
    const byLog = protectedNow.filter((file) => there.has(file) && isLog(file) && !wasLog(file));
    const findings = [];
    const say = (code, files, one, many) => {
      if (files.length) findings.push(found(code, `${files.length} protected ${files.length === 1 ? one : many} (${sample(files)}); ${MEANT}`, files.length === 1 ? files[0] : PROFILE));
    };
    say("protected-ignored", byIgnore, "document is left out by ignore in docaxioms.json since the base, so no check reads it", "documents are left out by ignore in docaxioms.json since the base, so no check reads them");
    say("protected-git-ignored", byGit, "document is ignored by git and not tracked, so no check reads it", "documents are ignored by git and not tracked, so no check reads them");
    say("protected-logged", byLog, "document of the base is matched by log since the base, so it is read as a record, not as a current document", "documents of the base are matched by log since the base, so they are read as records, not as current documents");
    const named = new Set([...byIgnore, ...byGit]);
    const other = unreadMd.filter((file) => !excluded(file) && !named.has(file)).sort();
    if (other.length) {
      findings.push(found("md-unread", `${other.length} Markdown ${other.length === 1 ? "file is" : "files are"} left out by ignore or git, and no check reads ${other.length === 1 ? "it" : "them"} (${sample(other)}); if ${other.length === 1 ? "it holds" : "they hold"} documentation, stop leaving ${other.length === 1 ? "it" : "them"} out`, other.length === 1 ? other[0] : PROFILE));
    }
    return { findings, notes: unread.map((dir) => `${dir || "the project's folder"} could not be read, so what is in it was not looked at`), checked: protectedNow.length };
  };
  // When git cannot judge the base's .gitignore files, nothing is taken as left out by them (mode-agreed §8): P only
  // grows. Any other failure, such as a temporary folder that cannot be made, is an error of the check.
  const unjudged = (error) => `the base's .gitignore files could not be judged in a scratch repository (${error.message}), so nothing is taken as left out by them, and more files may be named than should be`;
  let gitignore;
  try {
    gitignore = baseGitignore(p.root, baseline.base);
  } catch (error) {
    if (!(error instanceof GitError)) throw error;
    notes.push(unjudged(error));
  }
  let result;
  let failed;
  const ask = (paths) => {
    try { return gitignore.ignored(paths); } catch (error) { failed = error; throw error; }
  };
  try {
    result = gitignore ? judge(ask) : undefined;
  } catch (error) {
    // Only git's failure is taken this way; anything else is an error of the check.
    if (error !== failed) throw error;
    notes.push(unjudged(error));
  } finally {
    gitignore?.close();
  }
  result ??= judge(() => new Set());
  return { ...result, notes: [...notes, ...result.notes] };
}
