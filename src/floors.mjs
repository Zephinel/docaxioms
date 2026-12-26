// The floors of mode-agreed §3, items 2 to 8, and its same-batch rule: each compares this batch with what the base
// held and names a change that weakens what the checks hold. Under direct mode they are review aids (principle-agreed
// §2, item 10); a legitimate change, such as a folder moved or source retired, is named too, for a person to read with
// its reason. Under balanced or delegated mode they are gates (principle-agreed §3): only the owner, taking the project
// out of that mode in the same change, may weaken them. Floor 3, the role settings of floor 4 and the same-batch rule
// run only under those modes: in direct mode N (the difference-unrecorded aid) and the governance report show them. A
// first onboarding has no base profile: under direct mode what init wrote is not a change, so most floors only say
// so; under balanced or delegated mode the template stands for the base's profile (mode-agreed §3), and floor 6, which
// compares with the template in every mode, is then only reported.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { recordedIn } from "./authority.mjs";
import {
  agentName, baseDocuments, exists, found, ignoredBy, ignoreMatcher, logFiles, makeMatcher, measures, resolveTarget, semver, semverOrder, settingName,
} from "./project.mjs";
import { commitOf, git, GitError, inGitRepo, scratchRepository } from "./git.mjs";
import { normal, touchedFiles } from "./governance.mjs";
import { AXIOMS, CORE_SOURCE } from "./manage.mjs";
import { isAddress, parseMarkdown } from "./markdown.mjs";
import { invalidSettings, SCHEMA } from "./profile.mjs";
import { canonical, confirmationKey, differences, looserBudgets, looserCaps, notCompared, baseline as templateOf } from "./relaxations.mjs";

const PROFILE = "docaxioms.json";
const DELEGATING = new Set(["balanced", "delegated"]);
/** The mode now, when it is balanced or delegated; undefined under direct mode (a value not valid is read as direct). */
export const delegating = (p) => (DELEGATING.has(p.profile.autonomy) ? p.profile.autonomy : undefined);

/**
 * How an unwired description that describes no code can be handled under `p`'s autonomy setting:
 * Floor 3 forbids adding to `garden.exempt` under `balanced` or `delegated`, and an invalid `autonomy` leaves the
 * active mode unknown (A6) so `garden.exempt` is not recommended until `autonomy` is fixed.
 */
export function wiringNoCodeAdvice(p, { forOnboard = false } = {}) {
  const mode = delegating(p);
  if (mode) {
    return forOnboard
      ? `leave it as is (the check only reports it as an aid), because under ${mode} mode garden.exempt cannot list more`
      : `or map it in codeToDocs; if it describes no code, leave this aid finding as is, because under ${mode} mode garden.exempt cannot list more`;
  }
  if (p.unknown(["autonomy"]).length) {
    return forOnboard
      ? "fix autonomy in docaxioms.json first (garden.exempt can list more only under direct mode; otherwise leave this aid finding as is)"
      : "or map it in codeToDocs; if it describes no code, fix autonomy in docaxioms.json first (garden.exempt can list more only under direct mode, and this finding is an aid)";
  }
  return forOnboard
    ? "list it in garden.exempt (a change listed for the owner to confirm)"
    : "map it in codeToDocs, or list it in garden.exempt when it describes no code";
}
/** A floor's level: a gate under balanced or delegated mode, an aid under direct mode. */
export const floorLevel = (p) => (delegating(p) ? "gate" : "aid");
/** Floor 6 compares a first onboarding with the template in every mode, and then only reports (mode-agreed §3). */
export const protectedLevel = (p) => (delegating(p) && p.baseline().state !== "first" ? "gate" : "aid");
/** The template, standing for the base's profile in a first onboarding under balanced or delegated mode. */
const templateWhenDelegating = (p) => (delegating(p) ? () => templateOf(p).template : undefined);
/** How the owner weakens a floor under balanced or delegated mode (mode-agreed §3, item 3). */
const OUT = (mode) => `under ${mode} mode no change weakens this: the owner takes the project out of ${mode} mode in the same change and allows it as in direct mode`;
const list = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]);
const sample = (files) => files.slice(0, 3).join(", ") + (files.length > 3 ? ` (+${files.length - 3})` : "");
const MEANT = "if it is meant (a folder moved, source retired), show it to the owner with the reason";
/** What a floor's finding asks: under direct mode, to show a meant change to the owner; as a gate, the owner's way out. */
const meant = (p, level = floorLevel(p)) => (level === "gate" ? OUT(delegating(p)) : MEANT);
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
    // The template is the one init.docs names, or the one inferred from decisions.file and core.dir when it is not
    // written: one of them not valid leaves the template unknown (A6).
    const folder = p.profile.init?.docs === undefined ? [["init", "docs"], ["decisions", "file"], ["core", "dir"]] : [["init", "docs"]];
    const unread = [...new Set(folder.flatMap((path) => p.unknown(path)).map(settingName))];
    if (unread.length) return { done: none([...notes, `${unread.join(", ")} is not valid, so which template stands for the base's profile in this first onboarding is not known, and ${what} was not compared`]) };
    return { baseline, notes: [...notes, `the base has no ${PROFILE}, a first onboarding: the template stands for the base's profile`], was: first() };
  }
  if (!baseline.profile) return { done: none([...notes, `the base has no usable ${PROFILE}, so ${what} was not compared`]) };
  return { baseline, notes, was: baseline.profile };
}

/** Floor 2: the card's caps and the budgets of the base are not raised or removed, and a budget exempts nothing more. */
export function budgetsKept(p) {
  const { done, notes, was } = against(p, [["card"], ["budgets"]], "each size budget", templateWhenDelegating(p));
  if (done) return done;
  const lines = [...(was.card ? looserCaps("card", was.card, p.profile.card ?? {}) : []), ...looserBudgets(was, p.profile)];
  const findings = lines.map((line) => found("budget-loosened", `${PROFILE}: ${JSON.stringify({
    set: line.set,
    ...(line.files !== undefined && { files: line.files }),
    // A member added to an exempt list is not a value the setting had at the base and has now.
    ...("template" in line ? { base: line.template, now: line.now } : { added: line.now }),
  })}: a size budget of the base was raised or removed, or exempts more since the base; ${meant(p)}`, PROFILE));
  return { findings, notes, checked: (was.card ? 1 : 0) + list(was.budgets).length };
}

/** The value at a path of keys in a profile. */
const at = (profile, path) => path.reduce((one, key) => one?.[key], profile);

const EXEMPTIONS = [["pathExempt"], ["codeDocExempt"], ["decisions", "citeExempt"]];

/**
 * Floor 3, under balanced or delegated mode: no exemption pattern is set or rewritten, even to a narrower one (which
 * cannot be told in general), and garden.exempt lists nothing more. A pattern set to "^$" exempts nothing, as one not
 * set; one removed exempts nothing more. Under direct mode N shows a new exemption.
 */
export function exemptionsKept(p) {
  const mode = delegating(p);
  if (!mode) return none([]);
  const { done, notes, was } = against(p, [...EXEMPTIONS, ["garden", "exempt"]], "the exemptions", () => templateOf(p).template);
  if (done) return done;
  const findings = [];
  for (const path of EXEMPTIONS) {
    const pattern = (profile) => (at(profile, path) === "^$" ? undefined : at(profile, path));
    const [before, after] = [pattern(was), pattern(p.profile)];
    if (after === undefined || after === before) continue;
    findings.push(found("exemption-written", `${PROFILE}: ${path.join(".")} ${before === undefined ? "is set" : `went from ${JSON.stringify(before)}`} to ${JSON.stringify(after)} since the base; ${OUT(mode)}`, PROFILE));
  }
  const listed = list(was.garden?.exempt);
  for (const one of [...new Set(list(p.profile.garden?.exempt))].filter((member) => !listed.includes(member))) {
    findings.push(found("garden-exempt-added", `${PROFILE}: garden.exempt lists ${JSON.stringify(one)}, which the base did not; ${OUT(mode)}`, PROFILE));
  }
  return { findings, notes, checked: EXEMPTIONS.length + 1 };
}

const ROLES = [["card", "file"], ["decisions", "file"], ["decisions", "id"], ["decisions", "landedSection"], ["research", "dir"], ["research", "items"], ["history", "dir"], ["history", "banner"], ["history", "erratum"]];

/**
 * Floor 4's role settings, under balanced or delegated mode: what the base set for the card, the decisions, research
 * and history is not removed or changed (mode-agreed §3, item 4). One the base did not set may be added.
 */
export function rolesKept(p) {
  const mode = delegating(p);
  if (!mode) return none([]);
  const { done, notes, was } = against(p, ROLES, "the role settings", () => templateOf(p).template);
  if (done) return done;
  const findings = ROLES.filter((path) => at(was, path) !== undefined && canonical(at(was, path)) !== canonical(at(p.profile, path) ?? null))
    .map((path) => found("role-changed", `${PROFILE}: ${path.join(".")} went from ${JSON.stringify(at(was, path))} to ${JSON.stringify(at(p.profile, path) ?? null)} since the base; it names where the checks find what they guard; ${OUT(mode)}`, PROFILE));
  return { findings, notes, checked: ROLES.length };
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
  const { done, baseline, notes, was } = against(p, [["entries"], ["reachable"], ["pathPrefixes"], ["log"], ["init", "docs"]], what, templateWhenDelegating(p));
  if (done) return done;
  const now = p.profile;
  const files = baseline.files();
  const there = new Set(files);
  const findings = [];
  const [before, after] = [new RegExp(was.reachable ?? "^docs/"), new RegExp(now.reachable ?? "^docs/")];
  if (before.source !== after.source) {
    const lost = baseDocuments(files, was).filter((file) => before.test(file) && !after.test(file));
    if (lost.length) findings.push(found("reachable-narrowed", `${PROFILE}: reachable ${JSON.stringify(after.source)} no longer matches ${lost.length} current ${lost.length === 1 ? "document" : "documents"} of the base that ${JSON.stringify(before.source)} matched (${sample(lost)}), so no check asks that an entry leads to ${lost.length === 1 ? "it" : "them"}; ${meant(p)}`, PROFILE));
  }
  const entries = (profile) => canonical([...new Set(list(profile.entries))].sort());
  if (entries(was) !== entries(now)) {
    const reach = reacher(baseline, files, was);
    const reached = reach(list(now.entries));
    const lost = [...reach(list(was.entries))].filter((file) => !reached.has(file)).sort();
    if (lost.length) findings.push(found("entries-narrowed", `${PROFILE}: from the entries now, the base's documents lead to ${lost.length} fewer (${sample(lost)}) than from the base's entries; ${meant(p)}`, PROFILE));
  }
  const prefixes = list(now.pathPrefixes);
  const covered = (path) => prefixes.some((one) => path.startsWith(one));
  for (const prefix of new Set(list(was.pathPrefixes))) {
    if (covered(prefix)) continue;
    const matched = files.filter((file) => file.startsWith(prefix));
    if (matched.length && matched.every(covered)) continue;
    findings.push(found("path-prefixes-narrowed", `${PROFILE}: the path prefix ${JSON.stringify(prefix)} of the base is gone and no prefix now covers ${matched.length ? `the base's files under it (${sample(matched.filter((file) => !covered(file)))})` : "it"}, so paths written with it are not checked; ${meant(p)}`, PROFILE));
  }
  const wasLog = logFiles({ profile: was }, (one) => there.has(one));
  const isLog = logFiles(p, (one) => there.has(one) || p.logExists(one));
  const wasIgnored = ignoredBy(was);
  for (const file of files.filter((one) => wasLog(one) && !wasIgnored(one) && !isLog(one))) {
    findings.push(found("log-unlisted", `${file}: a log of the base is no longer in log, so its earlier records are not guarded; ${meant(p)}`, file));
  }
  // The folder the template is made for: init.docs, or the one taken when init did not record it.
  const docs = (profile) => profile.init?.docs ?? templateOf({ profile }).inferred;
  // Not written, the folder is inferred from decisions.file and core.dir: one of them not valid leaves it unknown (A6).
  const unread = now.init?.docs === undefined ? [...new Set([["decisions", "file"], ["core", "dir"]].flatMap((path) => p.unknown(path)).map(settingName))] : [];
  // In a first onboarding the template is the one this folder names: what init wrote is no change (balanced-agreed §3).
  if (baseline.state === "first") notes.push("a first onboarding: the documents folder the template is made for is the one init recorded, and is no change");
  else if (unread.length) notes.push(`${unread.join(", ")} is not valid, so the documents folder the template is made for was not compared with the base`);
  else if (docs(was) !== docs(now)) {
    findings.push(found("init-docs-changed", `${PROFILE}: the documents folder the template is made for went from ${JSON.stringify(docs(was))} to ${JSON.stringify(docs(now))} (init.docs, or the folder taken when it is not written); it names the template the differences are counted from; ${meant(p)}`, PROFILE));
  }
  return { findings, notes, checked: unread.length || baseline.state === "first" ? 4 : 5 };
}

/** Whether a revision starts at HEAD or `@`, as git reads it (balanced-agreed §4): not by its first letters. */
export const fromHead = (text) => /^(?:(?:refs\/)?HEAD(?:$|[~^]|@\{)|@(?:$|[~^{]))/.test(text);

/**
 * Floor 5: history.base names a base that resolves, not one counted from HEAD; under balanced or delegated mode the
 * project is in git, and a value other than the default resolves even before the first commit (balanced-agreed §4).
 */
export function baseRefSound(p) {
  const mode = delegating(p);
  if (mode && !inGitRepo(p.root)) {
    return { findings: [found("not-in-git", `${PROFILE}: the project is not in a git repository, so under ${mode} mode there is no base to compare a change with; put it in git, or else ${OUT(mode)}`, PROFILE)], notes: [], checked: 1 };
  }
  const unknown = p.unknown(["history", "base"]);
  if (unknown.length) return none([`${unknown.map(settingName).join(", ")} is not valid, so history.base was not looked at`]);
  const written = p.profile.history?.base;
  // The default is origin/main, written or not: when it is missing, every check that compares says so in a note.
  if (written === undefined || written === "origin/main") return { findings: [], notes: [], checked: 1 };
  if (fromHead(written)) {
    return { findings: [found("base-from-head", `${PROFILE}: history.base ${JSON.stringify(written)} is counted from HEAD, so the base moves with each commit and hides what earlier commits of the batch changed; name a branch or a fixed commit`, PROFILE)], notes: [], checked: 1 };
  }
  const baseline = p.baseline();
  if (baseline.state === "none" && inGitRepo(p.root) && (mode || commitOf(p.root, "HEAD"))) {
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
    findings.push(found("core-dir-changed", `${PROFILE}: core.dir went from ${JSON.stringify(before.dir ?? null)} to ${JSON.stringify(after.dir ?? null)}, which moves what counts as the core; ${meant(p)}`, PROFILE));
  }
  if ((before.source ?? null) !== (after.source ?? null) && !(before.source == null && after.source === CORE_SOURCE)) {
    findings.push(found("core-source-changed", `${PROFILE}: core.source went from ${JSON.stringify(before.source ?? null)} to ${JSON.stringify(after.source ?? null)}, which changes where the core comes from; ${meant(p)}`, PROFILE));
  }
  // By SemVer precedence when both are versions, so build metadata alone is the same version.
  const [older, newer] = [semver(before.version), semver(after.version)];
  const sameVersion = older && newer ? semverOrder(older, newer) === 0 : (before.version ?? null) === (after.version ?? null);
  const names = [...new Set([...Object.keys(before.files ?? {}), ...Object.keys(after.files ?? {})])].sort();
  const pin = (core, name) => (core.files && Object.hasOwn(core.files, name) ? core.files[name] : null);
  for (const name of names.filter((one) => pin(before, one) !== pin(after, one))) {
    if (name.split("/").pop() === AXIOMS) {
      findings.push(found("axioms-changed", `${PROFILE}: the pinned hash of ${name} changed since the base; the axioms change only by the owner: check that a new decision row records the owner's words for this change${delegating(p) ? `; ${OUT(delegating(p))}` : ""}`, PROFILE));
    } else if (sameVersion) {
      findings.push(found("core-pin-changed", `${PROFILE}: the pinned hash of ${name} changed at the same core.version (${before.version ?? "none"}); a pinned copy changes only when docaxioms update moves the version forward; ${meant(p)}`, PROFILE));
    }
  }
  return { findings, notes, checked: 2 + names.length };
}

/**
 * Floor 7's version: core.version of the base is kept and does not go down, and under balanced or delegated mode a
 * profile that sets a core sets its version, a SemVer version, with a base or without one (mode-agreed §3, item 7).
 */
export function coreVersionKept(p) {
  const kept = versionKept(p);
  const mode = delegating(p);
  const unset = mode && p.profile.core && !semver(p.profile.core.version) && !p.unknown(["core", "version"]).length
    && !kept.findings.some((one) => one.code === "core-version-removed" || one.code === "core-version-lowered");
  if (!unset) return kept;
  const written = p.profile.core.version === undefined ? "sets no version" : `sets the version ${JSON.stringify(p.profile.core.version)}, which is not a version (SemVer)`;
  return { ...kept, findings: [...kept.findings, found("core-version-missing", `${PROFILE}: core ${written}; under ${mode} mode the version of the core the project uses is set, so that it is seen to go only forward: run docaxioms update`, PROFILE)], checked: kept.checked + 1 };
}

function versionKept(p) {
  const baseline = p.baseline();
  if (baseline.state === "none") return { findings: [], notes: [baseline.degraded], checked: 0 };
  const notes = [...(baseline.degraded ? [baseline.degraded] : []), ...baseline.notes];
  const was = baseline.profile?.core?.version;
  if (baseline.state === "first") return { findings: [], notes: [...notes, "the base has no docaxioms.json, so there is no core version to keep"], checked: 0 };
  if (was === undefined) return { findings: [], notes: [...notes, "the base sets no core.version, so there is no core version to keep"], checked: 0 };
  // A version the profile check drops as not valid, or in a core that is not valid, is unknown, not removed (A6).
  const invalid = p.unknown(["core", "version"]);
  if (invalid.length) return { findings: [], notes: [...notes, `${invalid.map((one) => one.join(".")).join(", ")} is not valid now, so whether core.version went down was not compared`], checked: 0 };
  const now = p.profile.core?.version;
  if (now === undefined) return { findings: [found("core-version-removed", `docaxioms.json: core.version ${was} of the base was removed; keep it, as the version of the core the project uses`, "docaxioms.json")], notes, checked: 1 };
  const [before, after] = [semver(was), semver(now)];
  if (!before) return { findings: [], notes: [...notes, `core.version ${was} of the base is not a version (SemVer), so whether it went down was not compared`], checked: 0 };
  if (!after) return { findings: [found("core-version-lowered", `docaxioms.json: core.version ${now} is not a version (SemVer); the base had ${was}`, "docaxioms.json")], notes, checked: 1 };
  return { findings: semverOrder(after, before) < 0 ? [found("core-version-lowered", `docaxioms.json: core.version went down from ${was} to ${now}; a project only moves its core forward, with docaxioms update`, "docaxioms.json")] : [], notes, checked: 1 };
}

/** Floor 8: code extensions of the base are kept, and ignore does not leave out code the base's checks read. */
export function codeKept(p) {
  const { done, baseline, notes, was } = against(p, [["codeExtensions"], ["ignore"]], "the code the checks read");
  if (done) return done;
  const now = list(p.profile.codeExtensions);
  const findings = [...new Set(list(was.codeExtensions))].filter((one) => !now.includes(one)).map((one) => found("code-extensions-narrowed",
    `${PROFILE}: the code extension ${JSON.stringify(one)} of the base was removed, so the checks no longer read that code; ${meant(p)}`, PROFILE));
  const wasIgnored = ignoredBy(was);
  const isIgnored = ignoredBy(p.profile);
  const inCore = (file) => Boolean(was.core?.dir) && file.startsWith(`${was.core.dir}/`);
  const code = baseline.files().filter((file) => !inCore(file) && !wasIgnored(file) && list(was.codeExtensions).some((one) => file.endsWith(one)));
  const hidden = code.filter(isIgnored);
  if (hidden.length) {
    findings.push(found("code-ignored", `${PROFILE}: ignore now leaves out ${hidden.length} code ${hidden.length === 1 ? "file" : "files"} the base's checks read (${sample(hidden)}); ${meant(p)}`, PROFILE));
  }
  return { findings, notes, checked: 1 + code.length };
}

// How a list field inside a rule may change without letting more through:
// - WIDENS: monitored patterns; adding patterns only checks more.
// - EXEMPTIONS: optional globs (absent means none); removing patterns only exempts less.
// - ALLOWLISTS: explicit list sources (absent means another source); removing names only allows less.
// Every other field, list or not, must stay as it was after normal() (A6).
const RULE_WIDENS = new Set(["codeToDocs.code", "codeToDocs.docs"]);
const RULE_EXEMPTIONS = new Set(["commands.exempt"]);
const RULE_ALLOWLISTS = new Set(["commands.list"]);

/**
 * Whether the rule `now` still holds all of the rule `was`, under the monotonicity declared for `set`'s fields.
 */
const holds = (set, was, now) => (typeof was !== "object" ? was === now : Object.keys({ ...was, ...now }).every((key) => {
  const [before, after] = [was[key], now[key]];
  const field = `${set}.${key}`;
  if (RULE_WIDENS.has(field)) return Array.isArray(before) && Array.isArray(after) && before.every((one) => after.includes(one));
  if (RULE_EXEMPTIONS.has(field)) return list(after).every((one) => list(before).includes(one));
  if (RULE_ALLOWLISTS.has(field)) return Array.isArray(before) === Array.isArray(after) && list(after).every((one) => list(before).includes(one));
  return canonical(before) === canonical(after);
}));

/**
 * Not a floor: an aid in every mode. Each rule and check that the base's profile turned on is still there, whole, alone
 * or in a wider rule. These are the settings the comparison with the template leaves out (`notCompared`), so that no
 * other check sees one go, less the core and the code extensions, which floors 7 and 8 hold. It compares what the
 * profile says: not what a pattern matches, nor what the module of projectChecks holds. One that is not valid is not
 * compared, and the others are.
 */
export function rulesKept(p) {
  const { done, notes, was } = against(p, [], "each rule and check the base's profile turned on");
  if (done) return done;
  const paths = Object.entries(SCHEMA)
    .flatMap(([key, shape]) => (typeof shape === "object" && !Array.isArray(shape) ? Object.keys(shape).map((field) => [key, field]) : [[key]]))
    .filter((path) => notCompared(path) && path[0] !== "core" && path[0] !== "codeExtensions");
  const unknown = [...new Set(paths.flatMap((path) => p.unknown(path)).map(settingName))];
  if (unknown.length) notes.push(`${unknown.join(", ")} is not valid, so whether it still has what the base's profile turned on was not compared`);
  let checked = 0;
  const findings = paths.filter((path) => !p.unknown(path).length).flatMap((path) => {
    const set = path.join(".");
    const [before, after] = [was, p.profile].map((profile) => list(normal(path, at(profile, path))));
    if (set === "evolutionary.exempt") {
      // An exemption lets something through only while there are phrases to look for, at the base and now.
      if (![was, p.profile].every((profile) => profile.evolutionary?.phrases?.length)) return [];
      return after.filter((one) => !before.includes(one)).map((one) => found("phrases-exempt-added",
        `${PROFILE}: ${JSON.stringify({ set, added: one })}: the base's profile looked for the phrases of evolutionary there too; ${MEANT}`, PROFILE));
    }
    if (set === "research.openUntil" && was.research && !before.length && after.length) {
      checked += 1;
      return [found("open-until-added",
        `${PROFILE}: ${JSON.stringify({ set, added: after[0] })}: the base's profile read all of ${was.research.items} as open items, and ${PROFILE} stops at ${JSON.stringify(after[0])}; ${MEANT}`, PROFILE)];
    }
    checked += before.length;
    return before.filter((one) => !after.some((other) => holds(set, one, other))).map((one) => found("rule-removed",
      `${PROFILE}: ${JSON.stringify({ set, base: one })}: the base's profile has this, and ${PROFILE} no longer holds all of it: it was removed, rewritten or lets more through; ${MEANT}`, PROFILE));
  });
  return { findings, notes, checked };
}

/**
 * Which of `paths` (from the project's root; a folder ends in "/") the base's .gitignore files ignore and the base did
 * not track, as git judges them in a scratch repository outside the project whose index is the base tree, whose work
 * tree holds only those .gitignore files, and which reads no exclude file of this machine (mode-agreed §8). The
 * project's own repository, its index and work trees are not touched.
 */
function baseGitignore(root, base) {
  const { dir, tree, checkout, remove } = scratchRepository(root, base);
  try {
    // Only the line's end is cut: a folder's name may start or end with a space.
    const prefix = git(root, ["rev-parse", "--show-prefix"]).out.replace(/\r?\n$/, "");
    const excludes = join(dir, "excludes");
    writeFileSync(excludes, "");
    const rules = git(tree, ["ls-tree", "-r", "-z", "--full-tree", base]).out.split("\0")
      .filter((entry) => /^100(?:644|755) blob /.test(entry))
      .map((entry) => entry.slice(entry.indexOf("\t") + 1))
      .filter((path) => path.split("/").pop() === ".gitignore");
    checkout(rules);
    return {
      ignored: (paths) => {
        if (!paths.length) return new Set();
        const input = paths.map((one) => `${prefix}${one}\0`).join("");
        const out = git(tree, ["-c", `core.excludesFile=${excludes}`, "check-ignore", "--stdin", "-z"], [0, 1], input).out;
        return new Set(out.split("\0").filter(Boolean).map((one) => one.slice(prefix.length)));
      },
      close: remove,
    };
  } catch (error) {
    remove();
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
  for (let level = [""]; level.length;) {
    const folders = [];
    for (const dir of level) {
      for (const name of p.namesIn(dir)) {
        if (name === ".git" || name === "node_modules" || name === ".DS_Store") continue;
        const path = dir ? `${dir}/${name}` : name;
        const stat = p.lstatOf(path);
        if (stat?.isFile()) files.push(path);
        else if (stat?.isDirectory()) folders.push(path);
      }
    }
    const skipped = skip(folders);
    level = folders.filter((one) => !skipped.has(one) && p.seen(exists, join(p.at(one), ".git"), one) === false);
  }
  return files;
}

const hiddenOnce = new WeakMap();
const UNREAD = "md-unread";

/** Floor 6: no protected document is hidden from the checks; see `hidden`. Its notes are said here. */
export function protectedRead(p) {
  const { findings, notes, checked } = hiddenIn(p);
  return { findings: findings.filter((one) => one.code !== UNREAD), notes, checked: checked?.protected ?? 0 };
}

/**
 * Any other Markdown file the checks do not read now, and the base did not leave out, in one line, in every mode. The
 * notes of the one computation are said with floor 6, except why nothing was compared.
 */
export function unreadMarkdown(p) {
  const { findings, notes, checked } = hiddenIn(p);
  return { findings: findings.filter((one) => one.code === UNREAD), notes: checked ? [] : notes, checked: checked?.unread ?? 0 };
}

export function prepareHidden(p) {
  if (hiddenOnce.has(p)) return;
  try { hiddenOnce.set(p, { result: hidden(p) }); }
  catch (error) { hiddenOnce.set(p, { error }); }
}

function hiddenIn(p) {
  prepareHidden(p);
  const { result, error } = hiddenOnce.get(p);
  if (error) throw error;
  return result;
}

/**
 * Floor 6: no protected document is hidden from the checks by `ignore`, by .gitignore, or by being made a log. P is
 * the Markdown files `reachable` matches, the entries, the role files, the files init renamed and every agent file, of
 * the base and now, less what the base already left out: its profile's `ignore`, and what its .gitignore
 * files ignored and it did not track. Any other Markdown file the checks do not read now, and the base did not leave
 * out, is named in one line (`md-unread`). `checked` is { protected, unread }, or undefined when nothing was compared.
 */
function hidden(p) {
  const settings = [["reachable"], ["entries"], ["card", "file"], ["decisions", "file"], ["research", "items"], ["log"], ["init", "replaced"], ["ignore"]];
  const { done, baseline, notes, was } = against(p, settings, "whether a protected document is hidden from the checks, or another Markdown file newly goes unread", () => templateOf(p).template);
  if (done) return { ...done, checked: undefined };
  const now = p.profile;
  const baseFiles = baseline.files();
  const there = new Set(baseFiles);
  const wasIgnored = ignoredBy(was);
  // Folders that hold a file of the base: a .gitignore rule over one leaves its tracked files in.
  const held = new Set(baseFiles.flatMap((file) => file.split("/").slice(0, -1).map((_, index, parts) => parts.slice(0, index + 1).join("/"))));
  const judge = (ignoredAtBase) => {
    const walked = walkAll(p, (folders) => {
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
      if (files.length) findings.push(found(code, `${files.length} protected ${files.length === 1 ? one : many} (${sample(files)}); ${meant(p, protectedLevel(p))}`, files.length === 1 ? files[0] : PROFILE));
    };
    say("protected-ignored", byIgnore, "document is left out by ignore in docaxioms.json since the base, so no check reads it", "documents are left out by ignore in docaxioms.json since the base, so no check reads them");
    say("protected-git-ignored", byGit, "document is ignored by git and not tracked, so no check reads it", "documents are ignored by git and not tracked, so no check reads them");
    say("protected-logged", byLog, "document of the base is matched by log since the base, so it is read as a record, not as a current document", "documents of the base are matched by log since the base, so they are read as records, not as current documents");
    const named = new Set([...byIgnore, ...byGit]);
    const other = unreadMd.filter((file) => !excluded(file) && !named.has(file)).sort();
    if (other.length) {
      findings.push(found(UNREAD, `${other.length} Markdown ${other.length === 1 ? "file is" : "files are"} left out by ignore or git, and no check reads ${other.length === 1 ? "it" : "them"} (${sample(other)}); if ${other.length === 1 ? "it holds" : "they hold"} documentation, stop leaving ${other.length === 1 ? "it" : "them"} out`, other.length === 1 ? other[0] : PROFILE));
    }
    return { findings, notes: [], checked: { protected: protectedNow.length, unread: unreadMd.length } };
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

/**
 * The base's files a relaxation lets through, as the check that reads its setting matches files: what an `ignore` entry,
 * a `garden.exempt` or `budgets.exempt` member names, the files a budget rule measures, the card for its caps. Any
 * other setting reaches files that cannot be told from its value: undefined, taken to reach every file.
 */
function reached(line, p, baseline) {
  if (line.set === "ignore") return ignoreMatcher(line.now);
  if (line.set === "garden.exempt") return makeMatcher(line.now);
  // A budget measures a file by the name it has or the one it stands for (`measures`).
  const rule = (exempt) => ({ files: makeMatcher(line.files), exempt });
  if (line.set === "budgets.exempt") return (file) => measures(rule(() => false), file) && !measures(rule(makeMatcher(line.now)), file);
  if (line.set === "budgets" || line.set === "budgets.maxLines" || line.set === "budgets.maxChars") return (file) => measures(rule(() => false), file);
  if (line.set === "card.maxLines" || line.set === "card.maxChars") {
    const cards = new Set([p.profile.card?.file, baseline.profile?.card?.file].filter(Boolean));
    return (file) => cards.has(file);
  }
  return undefined;
}

/**
 * The same-batch rule (mode-agreed §3), under balanced or delegated mode: a difference from the template new since the
 * base's profile that a row of the agent records does not reach a file of the base this batch changed or deleted. A
 * new path in gonePaths is not held to it; the governance report lists it. A first onboarding, or a base without a
 * usable profile, has no new differences to tell, so this rule is not judged then. Under balanced mode no row of the
 * agent records a relaxation (the By rules say so).
 */
export function sameBatchKept(p) {
  const mode = delegating(p);
  if (!mode) return none([]);
  const baseline = p.baseline();
  const notes = [...(baseline.degraded ? [baseline.degraded] : []), ...baseline.notes];
  const invalid = invalidSettings(p.given).filter((path) => !notCompared(path));
  if (invalid.length) return none([...notes, `${invalid.map(settingName).join(", ")} is not valid, so which relaxations the agent records was not worked out`]);
  if (baseline.state === "none") return none(notes);
  if (baseline.state === "first") return none([...notes, `the base has no ${PROFILE}, a first onboarding, so no relaxation is new since a base profile`]);
  if (!baseline.profile) return none([...notes, `the base has no usable ${PROFILE}, so which relaxations are new was not worked out`]);
  const { template } = templateOf(p);
  const before = new Set(differences(template, baseline.profile).map(canonical));
  const record = recordedIn(p);
  const agents = (line) => (record.holders.get(confirmationKey(line)) ?? []).filter((row) => row.byForm?.kind === "agent").map((row) => row.name);
  const lines = differences(template, p.profile).filter((line) => line.set !== "gonePaths" && !before.has(canonical(line)) && agents(line).length);
  if (!lines.length) return { findings: [], notes, checked: 0 };
  const touched = touchedFiles(p, baseline).filter((file) => file !== PROFILE);
  const findings = lines.flatMap((line) => {
    const reach = reached(line, p, baseline);
    const hit = reach ? touched.filter(reach) : touched;
    if (!hit.length) return [];
    return [found("same-batch-relaxed", `${PROFILE}: ${JSON.stringify(line)} is new since the base and recorded by the agent (${agents(line).join(", ")}), and this change also changed or deleted ${hit.length} ${hit.length === 1 ? "file" : "files"} of the base it reaches (${sample(hit)}): ${reach ? "record it in a change of its own, apart from what it lets through, or have the owner record it" : "what this setting reaches cannot be told from its value, so only the owner records it"}`, PROFILE)];
  });
  return { findings, notes, checked: lines.length };
}
