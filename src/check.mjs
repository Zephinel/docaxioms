// The documentation check engine of docaxioms.
// Paths, id prefixes, budgets, commands, mappings and limits come from the project's profile (docaxioms.json),
// and project-only rules from its own module (`projectChecks`).
// Per M2 (A6, A7), every check has a level:
//   - "gate": predicate is precise; fails exit code 1 on any problem.
//   - "aid":  review aid; prints findings and counts without failing exit code (unless --strict-aids).
// A level may be a function of the project: a floor forbids under balanced or delegated mode and is an aid under
// direct mode (principle-agreed §3).
import { lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, normalize, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import picomatch from "picomatch";
import { ATTRIBUTES, ATTRIBUTES_FILE, sha256, sha256Lf, toLf } from "./eol.mjs";
import { findBase, readBaseline } from "./baseline.mjs";
import { citing, decisionRows, landedOffset, rewrittenRows, statusForm } from "./decisions.mjs";
import { agentFounded, byRules, byWritten, decisionsLogged, modeAuthorized, modeLeft } from "./authority.mjs";
import { gardenDue } from "./garden.mjs";
import {
  baseRefSound, budgetsKept, codeKept, coreKept, coreVersionKept, coverageKept, delegating, exemptionsKept, floorLevel, protectedLevel,
  prepareHidden, protectedRead, rolesKept, rulesKept, sameBatchKept, unreadMarkdown,
} from "./floors.mjs";
import { changedFiles, commitOf, git, gitPartly, inGitRepo, missedPlaces } from "./git.mjs";
import { clash, linkTargetRanges, parseMarkdown, withoutFences, withoutLinkTargets } from "./markdown.mjs";
import { bridgeFailures, coverageFailures, entryLinks, importFailures, initDocs, movingFiles, readsEntry, stepReads, toolFile } from "./onboard.mjs";
import { pinGraph } from "./pin-graph.mjs";
import { inspectPins, parsePinComment, pinFindings } from "./pins.mjs";
import { invalidSettings, profileProblems, usableProfile } from "./profile.mjs";
import { canonical, confirmationKey, differences, notCompared, recorded, baseline as templateOf } from "./relaxations.mjs";
import { documentView, markdownReader } from "./view.mjs";

export { resolveTarget } from "./view.mjs";
export { withoutFences };

const PACKAGE_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const PACKAGE_VERSION = JSON.parse(readFileSync(join(PACKAGE_ROOT, "package.json"), "utf8")).version;
const FULL_SHA = /^[0-9a-f]{40}$/i;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The name, as written here, of the agent file `file` is in any letters, or undefined. */
export const agentName = (file) => ["AGENTS.md", "CLAUDE.md"].find((name) => file.split("/").pop().toLowerCase() === name.toLowerCase());
/** `file` under the name it stands for: an agent file in other letters as the agent file, any other file as itself. */
const asNamed = (file) => (agentName(file) ? `${file.slice(0, file.lastIndexOf("/") + 1)}${agentName(file)}` : file);
/**
 * Whether a budget rule, as { files, exempt } matchers, measures `file`: by the name it has or the one it stands for, so
 * that a rule written for either holds.
 */
export const measures = (rule, file) => {
  const names = [file, asNamed(file)];
  return names.some(rule.files) && !names.some(rule.exempt);
};
const asArray = (value) => (Array.isArray(value) ? value : value ? [value] : []);
/**
 * One finding: `code` names its kind and stays the same across versions, `message` is what a person reads, and
 * `file` and `line` say where it is, when it is in one place.
 */
export const found = (code, message, file, line) => ({ code, message, ...(file !== undefined && { file }), ...(line !== undefined && { line }) });

/**
 * The current documents among a tree's files, as `profile` reads them: the Markdown files outside history and the
 * core's folder, less what `ignore` leaves out. The same rule as `currentDocs`, applied to the base's files.
 */
export function baseDocuments(files, profile) {
  const ignoredPath = ignoredBy(profile);
  const under = (dir) => (file) => Boolean(dir) && file.startsWith(`${dir}/`);
  return files.filter((file) => file.endsWith(".md") && !under(profile.history?.dir)(file) && !under(profile.core?.dir)(file) && !ignoredPath(file));
}

export const ignoredFolders = ["**/.git", "**/node_modules"];

export function ignoredBy(profile) {
  return ignoreMatcher([...ignoredFolders, ...(profile.ignore ?? [])]);
}

// A match on a folder covers its contents. Check each shared parent just once.
export function ignoreMatcher(patterns) {
  const matches = makeMatcher(patterns);
  const seen = new Map();
  return function ignored(path) {
    if (!seen.has(path)) {
      const slash = path.lastIndexOf("/");
      seen.set(path, (slash > 0 && ignored(path.slice(0, slash))) || matches(path));
    }
    return seen.get(path);
  };
}

// The extensions of source files in common languages, in lower case: what the wiring aid takes for code, whatever
// codeExtensions says. A language not here is not seen as code by that aid.
const SOURCE = new Set([
  ".c", ".cc", ".cjs", ".clj", ".cljs", ".cpp", ".cs", ".cts", ".cxx", ".dart", ".erl", ".ex", ".exs", ".fs", ".go",
  ".h", ".hh", ".hpp", ".hrl", ".hs", ".java", ".jl", ".js", ".jsx", ".kt", ".kts", ".lua", ".m", ".ml", ".mli", ".mjs",
  ".mm", ".mts", ".nim", ".php", ".pl", ".pm", ".ps1", ".py", ".r", ".rb", ".rs", ".scala", ".sh", ".sql", ".svelte",
  ".swift", ".ts", ".tsx", ".vb", ".vue", ".zig",
]);
/** A setting's path as a note names it; an empty key shows as "". */
export const settingName = (path) => path.map((key) => key || '""').join(".");
const extensionOf = (file) => /\.[^./]+$/.exec(file)?.[0].toLowerCase();
/** Whether a file's ending is one of SOURCE, in any case of letters. What a root folder that starts with a dot holds is a tool's own. */
export const isSourceFile = (file) => SOURCE.has(extensionOf(file)) && !/^\.[^/]+\//.test(file);

const BASE_UNKNOWN = "the history setting is not valid, so which base to compare with is not known, and nothing was compared with one";

/** One setting inside another, either way round, as paths of keys. */
const covers = (one, other) => one.every((key, at) => at >= other.length || other[at] === key);

/** A SemVer 2.0 version as [major, minor, patch, pre-release identifiers], or undefined; build metadata is dropped. */
export function semver(text) {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+[0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*)?$/.exec(String(text));
  return match ? [BigInt(match[1]), BigInt(match[2]), BigInt(match[3]), match[4] ? match[4].split(".") : []] : undefined;
}

/** SemVer precedence: below 0 when `a` is lower than `b`, 0 when equal, above 0 when higher. */
export function semverOrder(a, b) {
  for (let index = 0; index < 3; index += 1) if (a[index] !== b[index]) return a[index] < b[index] ? -1 : 1;
  const [x, y] = [a[3], b[3]];
  // A version with a pre-release is lower than the same version without one.
  if (!x.length || !y.length) return y.length - x.length;
  for (let index = 0; index < Math.min(x.length, y.length); index += 1) {
    const [one, other] = [x[index], y[index]];
    if (one === other) continue;
    const [isNumber, otherIsNumber] = [/^\d+$/.test(one), /^\d+$/.test(other)];
    if (isNumber && otherIsNumber) return BigInt(one) < BigInt(other) ? -1 : 1;
    // Numeric identifiers are lower than alphanumeric ones; alphanumeric ones compare in ASCII order.
    if (isNumber !== otherIsNumber) return isNumber ? -1 : 1;
    return one < other ? -1 : 1;
  }
  return x.length - y.length;
}

// Only these errors prove absence. A circular link is broken. Other failures leave the path unknown (A6).
export const notThere = (error) => ["ENOENT", "ENOTDIR", "ENAMETOOLONG", "ERR_INVALID_ARG_VALUE", "ELOOP"].includes(error.code);

function lookup(read, path, name = path) {
  try { return read(path); } catch (error) {
    if (notThere(error)) return undefined;
    throw Object.assign(new Error(`${name} could not be looked at: ${error.code ?? why(error)}`), { code: error.code });
  }
}

export const exists = (path) => Boolean(lookup(statSync, path));
export const realPath = (path) => lookup(realpathSync.native, path);
export const there = (path, name) => lookup(lstatSync, path, name);

/**
 * Where `path`, from the project's `root` or the machine's, really is: through symbolic links, with each name in the
 * case the disk has it, from the root. Undefined when nothing is there, or it is outside the project.
 */
export function actualPath(root, path) {
  const real = realPath(resolve(root, path));
  const inner = real === undefined ? undefined : relative(realPath(root), real);
  return inner === undefined || inner === ".." || inner.startsWith(`..${sep}`) || isAbsolute(inner) ? undefined : inner.split(sep).join("/");
}

/** The line of `index` in `text`. */
const lineAt = (text, index) => text.slice(0, index).split("\n").length;

/** Why a file that docaxioms.json names at `setting` cannot be read, or undefined when it can. */
function fileFault(p, file, setting) {
  const where = `${file} (${setting} in docaxioms.json)`;
  if (!p.inside(file)) return `${where} leads outside the repository`;
  if (p.isFolder(file)) return `${where} is a folder, not a file`;
  if (!p.isFile(file)) return `${where} does not exist`;
  return undefined;
}

const unlisted = "exists here but version control lists no file there, so it will be missing in a clean checkout";

/** The README.md of a folder; for `.`, the repository root, that is README.md itself. */
const readmeOf = (folder) => (folder === "." ? "README.md" : `${folder}/README.md`);

export function makeMatcher(patterns) {
  const list = asArray(patterns);
  if (!list.length) return () => false;
  return picomatch(list, { dot: true });
}

/** Lines of a text, not counting trailing blank lines; an empty text has none. */
export function lineCount(text) {
  const trimmed = text.trimEnd();
  return trimmed ? trimmed.split("\n").length : 0;
}

export function pathsInCode(p, resolveFolder = path => path) {
  const folders = new Set(p.all.filter((file) => file.endsWith(".md") && file.includes("/")).map((file) => dirname(file)));
  const exempt = new RegExp(p.profile.codeDocExempt ?? "^$");
  return p.code
    .filter((file) => !exempt.test(file))
    .flatMap((file) => {
      const text = p.read(file);
      return [...text.matchAll(/(?<![\w./-])((?:[\w.-]+\/)+[\w.-]+\.md)\b/g)]
        .filter(([, path]) => folders.has(resolveFolder(dirname(path))))
        .map((match) => ({ file, path: match[1], line: lineAt(text, match.index) }));
    });
}

/**
 * The path that a code span names, as { literal, lexical }: without its `#fragment`, `:line` and last `/`, and that with
 * its `.` and `..` parts resolved. Undefined for a placeholder, which marks an example.
 */
export function pathNamed(text) {
  // A placeholder anywhere, even in `#<line>`, marks an example. A `#fragment` after a name is not part of the path.
  if (/[*<>{}…()|$]|\.\.\./.test(text)) return undefined;
  const literal = text.replace(/(?<=[^/])#.*$/, "").replace(/(:\d+)+(-\d+)?$/, "").replace(/\/$/, "");
  return { literal, lexical: normalize(literal).replace(/\\/g, "/") };
}

export function pathsInDocuments(p) {
  const elsewhere = new RegExp(p.profile.pathExempt ?? "^$");
  const prefixes = (p.profile.pathPrefixes ?? []).map(escape).join("|");
  const named = new RegExp(`^(?:${prefixes})[^\\s]*$`);
  const card = p.profile.card?.file;
  const searched = prefixes ? [...descriptionDocs(p), ...(card && p.currentDocs.includes(card) ? [card] : [])] : [];
  return searched
    .filter((file) => !elsewhere.test(file))
    .flatMap((file) => p.markdown(file).inlineCodes.flatMap(({ value: path, line }) => {
      const target = named.test(path) && pathNamed(path);
      return target ? [{ file, path, line, ...target }] : [];
    }));
}

export const openStatus = /^Status: open \(.+\)$/m;

// Open items end at the heading whose whole line is `openUntil`, outside any list item or quote.
export function openItems(items, research) {
  if (!research.openUntil) return { lastOpenLine: Infinity, reason: null };
  const until = items.sections.find((one) => one.top && one.line.trim() === research.openUntil.trim());
  // If the heading that ends the open items is missing, treat no item as open, so that unlinked research still fails.
  return until ? { lastOpenLine: until.start, reason: null } : {
    lastOpenLine: 0,
    reason: `${research.items} has no heading "${research.openUntil}" (research.openUntil in docaxioms.json)`,
  };
}

// Reading the card, plan or entries does not need a working git index.
function diskFiles(root) {
  const at = (file) => join(root, file);
  // A path can look inside the repository and still lead out of it through a symbolic link. So take the nearest part
  // of the path that exists and check where it really is, without looking at anything outside the repository.
  const realRoot = realpathSync.native(root);
  const inside = (path) => {
    for (let probe = at(path); ; probe = dirname(probe)) {
      const real = lookup(realpathSync.native, probe, path);
      if (real !== undefined) return real === realRoot || real.startsWith(`${realRoot}${sep}`);
      // A broken link may point outside.
      if (there(probe, path)?.isSymbolicLink() || dirname(probe) === probe) return false;
    }
  };
  const cache = new Map();
  // Every read goes through here, so nothing outside the repository is read, whoever names it.
  const read = (file) => {
    if (!inside(file)) throw new Error(`${file} leads outside the repository`);
    if (!cache.has(file)) cache.set(file, readFileSync(at(file), "utf8"));
    return cache.get(file);
  };
  const bytes = (file) => {
    if (!inside(file)) throw new Error(`${file} leads outside the repository`);
    return readFileSync(at(file));
  };
  // has, isFile and isFolder look only inside the repository: a path that leads outside is never there. One that may not be
  // looked at is an error, so that no reader can take it for absent.
  const statOf = (file) => inside(file) ? lookup(statSync, at(file), file) : undefined;
  const has = (file) => Boolean(statOf(file));
  const isFile = (file) => Boolean(statOf(file)?.isFile());
  const isFolder = (file) => Boolean(statOf(file)?.isDirectory());
  return { at, inside, read, bytes, has, isFile, isFolder };
}

export function projectFiles(root) {
  const files = diskFiles(root);
  return { ...files, markdown: markdownReader(files.read) };
}

/**
 * Loads a project view at `root` using `given` as its profile, exposing file readers, Markdown queries, git state and baselines.
 * Throws if `given` is not a JSON object.
 */
export function project(root, given) {
  // The checks read only the valid part of the profile; the profile check reports the rest from `given` (profile.mjs).
  const profile = usableProfile(given);
  if (!profile) throw new Error("docaxioms.json: the profile must be a JSON object");
  const files = diskFiles(root);
  const { at, inside, read, bytes, has, isFile, isFolder } = files;
  const ignoredPath = ignoredBy(profile);
  const walked = [];
  const walk = (dir = "", out = []) => {
    for (const name of namesIn(dir)) {
      const path = dir ? `${dir}/${name}` : name;
      if (ignoredPath(path) || name === ".DS_Store") continue;
      const stat = lstatOf(path);
      if (!stat) continue;
      if (stat.isSymbolicLink()) walked.push(path);
      else if (stat.isDirectory()) walk(path, out); else if (stat.isFile()) out.push(path);
    }
    return out;
  };
  const isLink = (file) => Boolean(there(at(file), file)?.isSymbolicLink());
  // What git ignores is not part of the project; without git, the profile's `ignore` is what there is.
  // `missed` names what could not be read, a folder git could not open or a listed file that may not be looked at: it is
  // unknown, not absent (A6), and every command says so.
  const places = new Map();
  const inScope = ([path]) => typeof path !== "string" || !ignoredPath(path);
  const collect = (gaps) => {
    for (const [path, reason] of [...gaps].filter(inScope)) places.set(path, reason);
  };
  const listGaps = new Set();
  const list = (...options) => {
    const { out, places } = gitPartly(root, ["ls-files", "-z", ...options]);
    for (const path of places.keys()) listGaps.add(path);
    collect(places);
    return [...new Set(out.split("\0").filter(Boolean))];
  };
  const listed = inGitRepo(root) ? list("--cached", "--others", "--exclude-standard") : undefined;
  const missed = () => missedPlaces(places);
  // A failed lookup leaves a gap in the list. Keep the other entries.
  const seen = (look, file, place = file) => {
    try { return look(file); } catch (error) {
      const path = isAbsolute(place) ? relative(root, place) : place;
      if (!places.has(path)) places.set(path, error.message);
      return undefined;
    }
  };
  // A literal log name is probed once, also when a check compares it with the base's names.
  const logNames = new Map();
  const logExists = (file) => {
    if (!logNames.has(file)) logNames.set(file, seen(has, file));
    return logNames.get(file);
  };
  const lstatOf = (file) => seen(there, at(file), file);
  const namesIn = (dir) => seen(readdirSync, at(dir || "."), dir || ".") ?? [];
  // The files the checks read: what lstat says is a regular file, however the list was made. A path git lists that is
  // a folder now (not staged), a link, or anything else is not one; a file that cannot be read still fails the check
  // that reads it.
  const all = listed !== undefined
    ? listed
      .filter((file) => file && !ignoredPath(file) && lstatOf(file)?.isFile() && seen(has, file))
    : walk();
  // The submodules, which `all` leaves out: a path of the project the index has as one (mode 160000) and whose folder is
  // there, once, though a conflicted index lists it once per stage. Only checks that look for a path of the project, not
  // read it, take them.
  const gitlinks = new Set();
  const skipped = new Set();
  for (const line of listed === undefined ? [] : list("--stage", "-v")) {
    const file = line.slice(line.indexOf("\t") + 1);
    if (line.startsWith("160000 ", 2)) gitlinks.add(file);
    if (/^[Ss] (100644|100755) /.test(line)) skipped.add(file);
  }
  const submodules = [...gitlinks].filter((file) => !ignoredPath(file) && lstatOf(file)?.isDirectory() && seen(has, file));
  // The files that are symbolic links, which `all` leaves out: a tool still loads an agent file that is one.
  const linked = listed !== undefined
    ? listed.filter((file) => file && !ignoredPath(file) && lstatOf(file)?.isSymbolicLink())
    : walked;

  // Whether a file that is there is not this repository's own: it or a folder on its way is a link (staged or not), or
  // git does not list it under exactly that name (under a submodule, ignored, or spelled in another case on a volume
  // that ignores case). The base reads only a repository's own files, so such a file is lost to the next comparison.
  const prefixes = (file) => file.split("/").map((_, index, parts) => parts.slice(0, index + 1).join("/"));
  let own;
  const notOwnFile = (file) => {
    if (!has(file)) return false;
    if (prefixes(file).some(isLink)) return true;
    own ??= new Set(listed);
    return listed !== undefined && !own.has(file);
  };

  // A link can name a file the profile leaves out. Keep git's own names and gaps for this question.
  let names, folded;
  const inCheckout = (file) => {
    file = normalize(file).split(sep).join("/").replace(/\/$/, "");
    if (file === ".") return true;
    if (!listed) return undefined;
    if (!names) {
      names = new Set();
      for (const path of listed) {
        // An unregistered repository is listed as a folder with no files.
        if (path.endsWith("/")) continue;
        for (const part of prefixes(path)) names.add(part);
      }
      folded = new Set([...names].map(path => path.toLowerCase()));
    }
    // A loop can grow the path at every step. Bound the number of links followed.
    for (let hops = 0; hops <= 40; hops++) {
      if (file === ".") return true;
      for (const gap of listGaps) {
        if (typeof gap !== "string" || gap === "." || gap === file || file.startsWith(gap + "/") || gap.startsWith(file + "/")) return undefined;
      }
      const parts = prefixes(file);
      if (parts.some(path => gitlinks.has(path))) return undefined;
      // A listed link alone does not put what it leads to in the checkout.
      const link = parts.find(isLink);
      const path = link ?? file;
      if (!names.has(path)) return folded.has(path.toLowerCase()) ? undefined : false;
      if (!link) return true;
      const target = resolve(dirname(at(link)), readlinkSync(at(link)), file.slice(link.length + 1));
      file = relative(root, target).split(sep).join("/") || ".";
      if (file === ".." || file.startsWith("../") || isAbsolute(file)) return undefined;
    }
    return undefined;
  };

  const view = documentView({ ...files, all }, profile);
  const { inHistory, inCore, currentName, currentDocs, markdown, sections, passage, place, links, targetOf, locate } = view;
  // A refusal by one source need not keep another from proving the path is out.
  const leftOut = (file) => {
    if (!currentName(file) || ignoredPath(file)) return true;
    const paths = prefixes(file);
    if (paths.some((path) => gitlinks.has(path))) return true;
    try {
      for (const path of paths) {
        const stat = there(at(path), path);
        if (!stat) break;
        if (stat.isSymbolicLink()) return true;
      }
    } catch { /* git may still know */ }
    if (listed) {
      try {
        const ignored = gitPartly(root, ["check-ignore", "-q", "--", file], [0, 1]);
        if (!ignored.status) return true;
        collect(ignored.places);
      } catch { /* no verdict */ }
    }
    return false;
  };
  const documentStatus = (file) => {
    const scope = view.documentStatus(file);
    if (scope.status === "current") return scope;
    if (leftOut(file)) return scope;
    try {
      if (!isFile(file)) return scope;
    } catch (error) {
      if (!places.has(file)) places.set(file, error.message);
      return { status: "unreadable", detail: error.message };
    }
    const reason = gapOver(places, file);
    return reason ? { status: "unreadable", detail: `${file} was not searched: ${reason}` } : scope;
  };
  // An agent file is loaded however its name is written, and through a link that stays in the project.
  const current = (file) => agentName(file) && !inHistory(file) && !inCore(file) && seen(isFile, file);
  const agentFiles = [...all, ...linked].filter(current);
  // A link straight to another of these files is that file, measured once under that file's name; a link to anything
  // else, history and the core too, is measured under its own. A file is known by what the disk says it is, so a name in
  // other letters on a disk that ignores case, or through a linked folder, is the same file.
  // As exact numbers: a file number on Windows may be past what a plain number holds. A disk that numbers no file (0)
  // tells nothing, and then each link is measured under its own name.
  const node = (path) => {
    try { const { dev, ino } = lstatSync(path, { bigint: true }); return ino ? `${dev}:${ino}` : undefined; } catch { return undefined; }
  };
  const loaded = new Set(agentFiles.map((file) => node(at(file))).filter(Boolean));
  const leadsToLoaded = (file) => {
    try { return loaded.has(node(resolve(dirname(at(file)), readlinkSync(at(file))))); } catch { return false; }
  };
  // What is said because nothing was found in the files, with the reason why it may still be there.
  const asRead = (text, reason = missed()) => (reason ? `${text}, as far as could be read (${reason})` : text);
  const measuredAgentFiles = agentFiles.filter((file) => !linked.includes(file) || !leadsToLoaded(file));
  const code = all.filter((file) => !inCore(file) && (profile.codeExtensions ?? []).some((extension) => file.endsWith(extension)));

  // Whether anything stands at a path: a file, a folder, or a link, whether it leads inside the repository or not.
  const present = (file) => Boolean(there(at(file), file));
  // The settings the checks drop as not valid: unknown, not absent (A6). Whether one of them covers `path`.
  const invalid = invalidSettings(given);
  const unknown = (path) => invalid.filter((one) => covers(one, path));
  // The branch every check that compares with the base compares with: history.base, else origin/main. When that
  // setting is not valid, which base is not known, and nothing is compared (A6): undefined.
  const baseRef = () => (unknown(["history", "base"]).length ? undefined : profile.history?.base ?? "origin/main");
  // The commit each base ref gives, found once per ref for every check that compares with it (undefined: not known).
  const commits = new Map();
  const baseCommit = (ref) => {
    if (ref === undefined) return { base: null, ref, degraded: BASE_UNKNOWN };
    if (!commits.has(ref)) commits.set(ref, findBase(root, ref));
    return commits.get(ref);
  };
  // The baseline, read once for every check that reads its profile or files.
  let base;
  const baseline = () => (base ??= baseRef() === undefined
    ? { state: "none", degraded: BASE_UNKNOWN, notes: [], decisionNotes: [] }
    : readBaseline(root, profile, baseCommit(baseRef())));

  // What changed since a base, asked once for every reader of the same one. `missed` covers the files of the project too, so
  // that with it null, what is not found is not there.
  const changes = new Map();
  const changedSince = (one) => {
    const key = one.base ?? one.degraded;
    if (!changes.has(key)) changes.set(key, changedFiles(root, one));
    const { files, degraded, places: extra = [] } = changes.get(key);
    const unread = new Map([...[...extra].filter(inScope), ...places]);
    return { files, degraded, places: unread, missed: missedPlaces(unread) };
  };

  return {
    root,
    given,
    profile,
    get missed() { return missed(); },
    seen,
    logExists,
    lstatOf,
    namesIn,
    asRead,
    changedSince,
    present,
    unknown,
    baseRef,
    baseCommit,
    baseline,
    read,
    bytes,
    has,
    isFile,
    isFolder,
    isLink,
    notOwnFile,
    inCheckout,
    ignoredPath,
    all,
    submodules,
    skipped,
    linked,
    inHistory,
    inCore,
    currentDocs,
    leftOut,
    documentStatus,
    agentFiles,
    measuredAgentFiles,
    code,
    markdown,
    sections,
    passage,
    place,
    links,
    targetOf,
    inside,
    locate,
    match: makeMatcher,
    at,
  };
}

/** Resolve allowed command names for a `profile.commands` entry. */
function allowedCommands(p, rule) {
  if (Array.isArray(rule.list)) return { valid: new Set(rule.list) };
  if (rule.jsonFile) {
    const fault = fileFault(p, rule.jsonFile, "commands[].jsonFile");
    if (fault) return { error: fault };
    try {
      const parsed = JSON.parse(p.read(rule.jsonFile));
      const bucket = rule.key ? parsed?.[rule.key] : parsed;
      return { valid: bucket && typeof bucket === "object" ? new Set(Object.keys(bucket)) : new Set() };
    } catch (error) {
      return { error: `${rule.jsonFile}: invalid JSON (${error.message})` };
    }
  }
  if (rule.makefile) {
    const fault = fileFault(p, rule.makefile, "commands[].makefile");
    if (fault) return { error: fault };
    const targets = new Set();
    for (const line of p.read(rule.makefile).split("\n")) {
      if (!line || /^[\s#]/.test(line)) continue;
      const match = /^([^:=]+):(?!=)/.exec(line);
      if (!match) continue;
      for (const token of match[1].trim().split(/\s+/)) {
        if (token && !token.startsWith(".") && /^[A-Za-z0-9_.-]+$/.test(token)) targets.add(token);
      }
    }
    return { valid: targets };
  }
  return { valid: null };
}

/** Whether a file is a log of the project; `has` says which files are there (the project's, by default). */
export function logFiles(p, has = p.logExists) {
  // A leading `./` names the same file, so it is dropped before the log is compared with a file's name.
  const logs = asArray(p.profile.log).map((one) => one.replace(/^(?:\.\/)+/, ""));
  // A log is a file or a glob. A name of a file that is there is that file only, so that `[1]` in one stays a name.
  // If a literal name cannot be inspected, keep it literal and search the other logs.
  const matches = makeMatcher(logs.filter((one) => has(one) === false));
  return (file) => logs.includes(file) || matches(file);
}

/**
 * A log as the guard compares it: its head, before the line of the first heading whose text holds a date written
 * YYYY-MM-DD (a heading in a quote or a list item too, cut where its line starts), and its records, from that line on
 * (all of it without one), each without link targets, white space at the end of a line, or blank lines around it.
 */
function logParts(text) {
  const lf = toLf(text).replace(/^\uFEFF/, "");
  const dated = parseMarkdown(lf).sections.filter((one) => /\d{4}-\d{2}-\d{2}/.test(one.title)).map((one) => one.node.position.start.offset);
  const at = dated.length ? lf.lastIndexOf("\n", Math.min(...dated) - 1) + 1 : 0;
  // Targets are found in the whole log, so a reference in a record finds its definition in the head.
  const ranges = linkTargetRanges(lf);
  const bare = (from, to) => withoutLinkTargets(lf, ranges, from, to).replace(/[ \t]+$/gm, "").replace(/^\n+|\n+$/g, "");
  return { whole: bare(0, lf.length), head: bare(0, at), records: bare(at, lf.length) };
}

// Whether `text` starts, or ends, with all of `part`, cut at a line break.
const startsAt = (text, part) => text.startsWith(part) && (!part || text.length === part.length || text[part.length] === "\n");
const endsAt = (text, part) => text.endsWith(part) && (!part || text.length === part.length || text[text.length - part.length - 1] === "\n");

/**
 * What the project's decisions record (`recorded()`), with paths compared as they are on disk and the files init
 * renamed that are still to retire recording nothing, as onboard has it; worked out once per project.
 */
const recordedOnce = new WeakMap();
export function recordedIn(p) {
  if (!recordedOnce.has(p)) {
    const identity = (path) => actualPath(p.root, path) ?? path;
    recordedOnce.set(p, recorded(p, movingFiles(p), identity));
  }
  return recordedOnce.get(p);
}

/**
 * What the codeToDocs aid finds, worked out once per project: { findings, notes, checked, reported, reason }, where `reported`
 * is how many mappings have a finding (GARDEN.md: gardening falls due at 3). One that fails throws the same error to
 * every reader.
 */
const mappedOnce = new WeakMap();
export function mappedChanges(p) {
  if (!mappedOnce.has(p)) {
    // A failure is kept too: every reader gets the same error, and nothing is worked out twice.
    try {
      mappedOnce.set(p, { outcome: mappingOutcome(p) });
    } catch (error) {
      mappedOnce.set(p, { error });
    }
  }
  const { outcome, error } = mappedOnce.get(p);
  if (error) throw error;
  return outcome;
}

function gapOver(places, file) {
  return missedPlaces(new Map([...places].filter(([path]) =>
    typeof path !== "string" || path === "." || path === file || file.startsWith(path + "/"))));
}

export function mappingOutcome(p, override) {
  const mappings = p.profile.codeToDocs ?? [];
  // Why the comparison is not whole, each reason once.
  const gaps = new Map();
  const bases = new Set();
  const getChanged = (baseRef) => p.changedSince(p.baseCommit(override ?? baseRef ?? p.baseRef()));
  const findings = [];
  const notes = [];
  let checked = 0;
  // The mappings with a finding, by their place in codeToDocs: gardening falls due on how many there are.
  const reported = new Set();
  for (const [index, mapping] of mappings.entries()) {
    const matchCode = makeMatcher(mapping.code);
    const { files: changed, degraded, missed, places } = getChanged(mapping.base);
    // A file deleted on this branch still counts: its deletion is a change.
    const matches = [...p.all, ...p.submodules].some(matchCode) || [...(changed ?? [])].some(matchCode);
    // What was not read may hold such a file.
    if (!matches) notes.push(p.asRead(`codeToDocs code ${JSON.stringify(mapping.code)} matches no file, so no change can be noticed`, missed));
    for (const [path, reason] of places) gaps.set(path, reason);
    if (degraded && !bases.has(degraded)) {
      bases.add(degraded);
      notes.push(degraded);
    }
    if (matches && changed) checked += 1;
    if (!changed || !changed.size) continue;
    const touchedCode = [...changed].filter((file) => matchCode(file));
    if (!touchedCode.length) continue;
    const sample = touchedCode.slice(0, 3).join(", ") + (touchedCode.length > 3 ? ` (+${touchedCode.length - 3})` : "");
    for (const doc of asArray(mapping.docs)) {
      let there;
      try { there = p.has(doc); } catch (error) {
        if (!gaps.has(doc)) gaps.set(doc, why(error));
        continue;
      }
      if (!there) {
        findings.push(found("mapped-doc-missing", `${doc}: is listed in codeToDocs but does not exist`, doc));
        reported.add(index);
      } else if (!changed.has(doc)) {
        const reason = gapOver(places, doc);
        if (reason) {
          notes.push(`${doc}: whether it changed is not known: ${reason}`);
          continue;
        }
        findings.push(found("mapped-doc-unchanged", `${doc}: code it describes changed (${sample}); review this document against it`, doc));
        reported.add(index);
      }
    }
  }
  // Missing bases already have their own notes and named entries in the brief.
  const unread = missedPlaces(gaps);
  if (unread) notes.push(unread);
  const reason = unread ?? ([...bases].join("; ") || null);
  return { findings, notes, checked, reported: reported.size, reason, baseOnly: !unread && bases.size > 0 };
}

/**
 * Returns K3 description documents in `p`, excluding pinned rules, decisions, logs, plans, research, history, the stage card and any patterns in `extraExempt`.
 */
export function descriptionDocs(p, extraExempt = []) {
  const { core, decisions, research, card } = p.profile;
  const coreDir = core?.dir ?? "";
  const pinnedCore = Object.keys(core?.files ?? {}).map((name) => (coreDir ? `${coreDir}/${name}` : name));
  const skipFiles = new Set([
    ...pinnedCore,
    decisions?.file,
    research?.items,
    card?.file,
  ].filter(Boolean));
  const isLog = logFiles(p);
  const isExempt = makeMatcher(extraExempt);
  return p.currentDocs.filter((file) => {
    if (skipFiles.has(file) || isLog(file)) return false;
    if (research?.dir && file.startsWith(`${research.dir}/`)) return false;
    if (isExempt(file)) return false;
    return true;
  });
}

/**
 * The descriptions that the wiring aid looks at (`docs`), and those of them with no pin and in no codeToDocs mapping
 * (`unwired`). Not descriptions here: agent files at any depth, the files init renamed, the roles (descriptionDocs leaves
 * out the rest), the entries and what garden.exempt lists (principle-agreed §2, item 3).
 */
export function descriptionWiring(p) {
  const { entries = [], init, sections = [], garden, codeToDocs = [] } = p.profile;
  const excluded = new Set([...entries, ...Object.values(init?.replaced ?? {}), ...sections.map((one) => one.document)]);
  const exempt = makeMatcher(garden?.exempt);
  // docs names documents, as the code-changed aid and the garden read it, not globs.
  const mapped = new Set(codeToDocs.flatMap((mapping) => asArray(mapping.docs)));
  const docs = descriptionDocs(p).filter((file) => !agentName(file) && !excluded.has(file) && !exempt(file));
  const pinned = (file) => p.markdown(file).htmlComments.some((comment) => {
    const pin = parsePinComment(comment);
    return pin && !pin.malformed;
  });
  return { docs, unwired: docs.filter((file) => !mapped.has(file) && !pinned(file)) };
}

/** Every document the profile's entries lead to through links, the entries that exist included; history is not walked into. */
export function reachableFrom(p) {
  const seen = new Set((p.profile.entries ?? []).filter(p.isFile));
  const queue = [...seen];
  while (queue.length) {
    for (const { path, outside } of p.links(queue.pop())) {
      if (outside) continue;
      const next = p.isFolder(path) ? readmeOf(path) : path;
      if (next.endsWith(".md") && p.isFile(next) && !p.inHistory(next) && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

// The gate and both aids read the same pins and hashes.
const pinsOnce = new WeakMap();
function preparePins(p) {
  try { pinsOnce.set(p, { graph: pinGraph(p, inspectPins(p)) }); }
  catch (error) { pinsOnce.set(p, { error }); }
}
function pinsOf(p) {
  const { graph, error } = pinsOnce.get(p);
  if (error) throw error;
  return graph;
}

const CHECKS = [
  {
    name: "the profile has only known keys and valid values",
    axioms: "A6",
    level: "gate",
    run: ({ given }) => ({
      findings: profileProblems(given).map((message) => found("profile-invalid", message, "docaxioms.json")),
      checked: 1,
    }),
  },

  {
    name: "core files are the pinned version",
    axioms: "A4, A6",
    level: "gate",
    run: ({ at: at_, bytes, inside, isFile, isFolder, all, submodules, inCore, profile }) => {
      const { dir = "", files = {}, version, commit } = profile.core ?? {};
      const at = (file) => (dir ? `${dir}/${file}` : file);
      const versionProblem = version && version !== PACKAGE_VERSION
        ? [found("core-version", `docaxioms.json pins docaxioms version ${version}, but the docaxioms running is version ${PACKAGE_VERSION}: run docaxioms update, or run version ${version}`, "docaxioms.json")]
        : [];
      const runningCommit = commit && FULL_SHA.test(commit) && exists(join(PACKAGE_ROOT, ".git"))
        ? commitOf(PACKAGE_ROOT, "HEAD") ?? "no commit"
        : undefined;
      const commitProblem = runningCommit && runningCommit.toLowerCase() !== commit.toLowerCase()
        ? [found("core-commit", `docaxioms.json pins docaxioms commit ${commit.slice(0, 8)}, but the docaxioms checkout running is at ${runningCommit.slice(0, 8)}: run docaxioms update, or check out ${commit.slice(0, 8)}`, "docaxioms.json")]
        : [];
      const changed = (file, hash) => {
        const content = bytes(at(file));
        if (sha256(content) === hash) return [];
        return sha256Lf(content) === hash
          ? [found("core-line-endings", `${at(file)}: differs from the pinned version only in line endings: run docaxioms update`, at(file))]
          : [found("core-changed", `${at(file)}: differs from the pinned version. It is a copy from docaxioms: change it in docaxioms, then run docaxioms update`, at(file))];
      };
      // The core folder's .gitattributes keeps its files LF; it is docaxioms's, and holds that one line.
      const attributes = dir ? at(ATTRIBUTES_FILE) : undefined;
      // A core folder that leads outside is reported file by file below, and not looked into here.
      const there = attributes && inside(dir) && lstatSync(at_(attributes), { throwIfNoEntry: false });
      const attributesProblem = there && !(there.isFile() && toLf(bytes(attributes).toString("utf8")) === ATTRIBUTES)
        ? [found("core-attributes", `${attributes}: does not hold the line docaxioms writes there (${ATTRIBUTES.trim()}); remove it, then run docaxioms update`, attributes)]
        : [];
      const extra = [...all, ...submodules].filter((file) => inCore(file) && file !== attributes && !(file.slice(dir.length + 1) in files));
      const findings = [
        ...attributesProblem,
        ...versionProblem,
        ...commitProblem,
        ...Object.entries(files).flatMap(([file, hash]) => (!isFile(at(file))
          ? [found("file-unreadable", fileFault({ inside, isFolder, isFile }, at(file), "core.files"), at(file))]
          : changed(file, hash))),
        ...extra.map((file) => found("core-extra", `${file}: is in the core folder but is not one of the core files`, file)),
      ];
      // The pinned files, the version and commit it pins, and what else is in the core folder.
      const checked = Object.keys(files).length + [version, runningCommit, there].filter(Boolean).length + extra.length;
      return { findings, checked };
    },
  },

  {
    name: "links and anchors resolve",
    axioms: "A2, A4",
    level: "gate",
    run: (p) => {
      const all = p.currentDocs.flatMap((file) => p.links(file).map((link) => ({ file, ...link })));
      const findings = all.flatMap(({ file, target, path, anchor, outside, line }) => {
        if (outside) return [found("link-outside", `${file}: ${target} leads outside the repository`, file, line)];
        if (!p.has(path)) return [found("link-missing", `${file}: ${target} leads to a file that does not exist`, file, line)];
        if (p.inCheckout(path) === false) return [found("link-unlisted", `${file}: ${target} ${unlisted}`, file, line)];
        if (!anchor) return [];
        // A folder's headings are those of its README.
        const doc = p.isFolder(path) ? readmeOf(path) : path;
        if (doc !== path && p.isFile(doc) && p.inCheckout(doc) === false) return [found("link-unlisted", `${file}: ${target} needs ${doc}, which ${unlisted}`, file, line)];
        if (!doc.endsWith(".md")) return [];
        return p.isFile(doc) && p.passage(doc, anchor) !== undefined ? [] : [found("link-anchor-missing", `${file}: ${target} names a heading that does not exist`, file, line)];
      });
      return { findings, checked: all.length };
    },
  },

  // A check of its own, so that it is not part of what "links and anchors resolve" holds.
  {
    name: "anchors are unique in a document",
    axioms: "A2, A4",
    level: "gate",
    run: (p) => {
      let checked = 0;
      const findings = p.currentDocs.flatMap((file) => {
        const groups = new Map();
        for (const anchor of p.markdown(file).anchors) {
          const key = anchor.name.toLowerCase();
          groups.set(key, [...(groups.get(key) ?? []), anchor]);
        }
        checked += groups.size;
        return [...groups.values()].flatMap((declarations) => {
          const twice = clash(declarations);
          if (!twice) return [];
          const { first, second } = twice;
          const other = first.heading ? `is also the anchor of the heading on line ${first.line}` : `is declared on line ${first.line} too`;
          return [found("anchor-duplicate", `${file}:${second.line}: anchor "${second.name}" ${other}; a name names one place`, file, second.line)];
        });
      });
      // Documents not read above, such as history: only where a current document leads to an anchor of theirs.
      const current = new Set(p.currentDocs);
      const table = p.profile.decisions?.file;
      for (const file of new Set([...p.currentDocs, ...(table && p.isFile(table) ? [table] : [])])) {
        for (const { target, path, anchor, outside, line } of p.links(file)) {
          if (outside || !anchor) continue;
          const doc = p.isFolder(path) ? readmeOf(path) : path;
          if (current.has(doc) || !doc.endsWith(".md") || !p.isFile(doc)) continue;
          checked += 1;
          if (!p.markdown(doc).ambiguous(anchor)) continue;
          findings.push(found("link-anchor-ambiguous", `${file}: ${target} names more than one place`, file, line));
        }
      }
      return { findings, checked };
    },
  },

  {
    name: "decision numbers are unique, and every cited decision exists",
    axioms: "A4",
    level: "gate",
    run: (p) => {
      if (!p.profile.decisions) return { findings: [], checked: 0 };
      const { file: table, id, citeExempt } = p.profile.decisions;
      const fault = fileFault(p, table, "decisions.file");
      if (fault) return { findings: [found("file-unreadable", fault, table)], checked: 0 };
      const rows = decisionRows(p);
      const known = new Set(rows.map((row) => row.name));
      const findings = rows
        .filter((row, index) => rows.findIndex((one) => one.name === row.name) !== index)
        .map((row) => found("decision-duplicate", `${row.name} has more than one row`, table, row.line));
      const cite = new RegExp(citing(`${escape(id)}(\\d{1,4})`), "g");
      const exempt = new RegExp(citeExempt ?? "^$");
      const missing = new Map();
      // Each row is looked at for its number, and each citation for its row.
      let checked = rows.length;
      for (const file of [...p.code, ...p.currentDocs].filter((name) => !exempt.test(name))) {
        const text = file.endsWith(".md") ? p.markdown(file).withoutFences : withoutFences(p.read(file));
        for (const match of text.matchAll(cite)) {
          checked += 1;
          const message = `${file}: cites ${match[0]}, which is not in ${table}`;
          if (!known.has(match[0]) && !missing.has(message)) missing.set(message, found("decision-unknown", message, file, lineAt(text, match.index)));
        }
      }
      return { findings: [...findings, ...missing.values()], checked };
    },
  },

  {
    name: "cited sections exist",
    axioms: "A4",
    level: "gate",
    run: (p) => {
      const notes = [];
      let checked = 0;
      const findings = (p.profile.sections ?? []).flatMap(({ cite, files, document, rowTables = {} }) => {
        const fault = fileFault(p, document, "sections[].document");
        if (fault) return [found("file-unreadable", fault, document)];
        const searched = p.code.filter((file) => new RegExp(files).test(file));
        if (!searched.length) notes.push(p.asRead(`section files ${JSON.stringify(files)} match no code file, so nothing was searched for citations`));
        const heads = new Set(
          p.sections(document)
            .filter((one) => one.level >= 2)
            .map((one) => /^#{2,6} (\d+(?:\.\d+)*)[. ]/.exec(one.line)?.[1])
            .filter(Boolean),
        );
        const rows = Object.fromEntries(
          Object.entries(rowTables).map(([head, heading]) => [
            head,
            new Set(
              [...(p.sections(document).find((one) => one.line.startsWith(heading))?.text ?? "").matchAll(/^\| (\d+) \|/gm)]
                .map((match) => match[1]),
            ),
          ]),
        );
        return searched.flatMap((file) => {
          const text = p.read(file);
          return [...text.matchAll(new RegExp(cite, "g"))].flatMap((match) => {
            const [whole, section] = match;
            const [head, row] = section.split("-");
            checked += 1;
            const unknown = (what) => [found("section-unknown", `${file}: cites "${whole}", but that ${what} is not in ${document}`, file, lineAt(text, match.index))];
            if (row && rows[head]) return rows[head].has(row) ? [] : unknown("table row");
            return heads.has(head) ? [] : unknown("section");
          });
        });
      });
      return { findings, notes, checked };
    },
  },

  // A document named in code: only in a folder of documents that is there, so that a made-up path in a fixture is none.
  {
    name: "documents named in code exist",
    axioms: "A2, A7",
    level: "gate",
    run: (p) => {
      const paths = pathsInCode(p);
      const findings = paths.filter(({ path }) => !p.has(path))
        .map(({ file, path, line }) => found("named-doc-missing", `${file}: names ${path}, which does not exist`, file, line));
      const checked = paths.length;
      return { findings, checked };
    },
  },

  // Descriptions of the present and the stage card only: a plan or research note may name paths still to come, a record names the past.
  {
    name: "paths named in current documents exist",
    axioms: "A2, A7",
    level: "gate",
    run: (p) => {
      const gone = p.profile.gonePaths ?? [];
      const back = gone
        .filter((path) => p.has(path.replace(/\/$/, "")))
        .map((path) => found("gone-path-exists", `${path} is listed in gonePaths in docaxioms.json, but it still exists`, path.replace(/\/$/, "")));
      const paths = pathsInDocuments(p);
      const checked = gone.length + paths.length;
      const findings = paths.flatMap(({ file, line, path, lexical, literal }) => {
        if (lexical === ".." || lexical.startsWith("../") || isAbsolute(literal) || !p.inside(lexical)) {
          return [found("path-outside", `${file}: \`${path}\` leads outside the repository`, file, line)];
        }
        return p.has(lexical)
          || gone.some((one) => `${lexical}/`.startsWith(one.replace(/\/?$/, "/")))
          ? []
          : [found("path-missing", `${file}: \`${path}\` does not exist`, file, line)];
      });
      return { findings: [...back, ...findings], checked };
    },
  },

  // A description may name a build output on purpose.
  {
    name: "paths named in documents and documents named in code are in a clean checkout",
    axioms: "A2, A7",
    level: "aid",
    run: (p) => {
      const paths = [...pathsInDocuments(p), ...pathsInCode(p)];
      const findings = paths.filter(({ path, lexical = path }) => p.has(lexical) && p.inCheckout(lexical) === false)
        .map(({ file, path, line }) => found("path-unlisted", `${file}: ${path} ${unlisted}`, file, line));
      return { findings, checked: paths.length };
    },
  },

  {
    name: "pins are valid and code pins match the current source",
    axioms: "A2, A6, A7",
    level: "gate",
    run: (p) => pinFindings(pinsOf(p)),
  },

  {
    name: "anchor pins match their passages",
    axioms: "A2, A7",
    level: "aid",
    run: (p) => pinFindings(pinsOf(p), true),
  },

  {
    name: "anchor pins form no cycles",
    axioms: "A2, A7",
    level: "aid",
    run: (p) => pinsOf(p).cycles,
  },

  // K3 descriptions only: plans (K4) and research may name commands that do not exist yet (M1, A7).
  {
    name: "commands named in current documents exist",
    axioms: "A2, A7",
    level: "gate",
    run: (p) => {
      let checked = 0;
      const findings = (p.profile.commands ?? []).flatMap((rule) => {
        const { valid, error } = allowedCommands(p, rule);
        if (error) return [found("file-unreadable", error, rule.jsonFile ?? rule.makefile)];
        if (!valid) return [];
        const problems = [];
        for (const file of descriptionDocs(p, rule.exempt)) {
          for (const { value, line } of p.markdown(file).inlineCodes) {
            // When the prefix has no trailing space, it must be a whole word: the prefix `make` does not match `makefile`.
            if (!value.startsWith(rule.prefix) || /\S/.test(value[rule.prefix.length] ?? " ") && /\S$/.test(rule.prefix)) continue;
            const rest = value.slice(rule.prefix.length).trim();
            // The first word that is not an option, such as `--silent`, names the command.
            const command = rest.split(/\s+/).find((word) => !word.startsWith("-"));
            if (!command || /[*<>{}…()|$#]|\.\.\./.test(command)) continue;
            checked += 1;
            if (!valid.has(command)) {
              problems.push(found("command-unknown", `${file}:${line}: \`${rule.prefix}${/\s$/.test(rule.prefix) ? "" : " "}${command}\` is not a defined command`, file, line));
            }
          }
        }
        return problems;
      });
      return { findings, checked };
    },
  },

  {
    name: "open research is linked from an open item, open items never link into history, and history files have banners",
    axioms: "A3, A5",
    level: "gate",
    run: (p) => {
      const findings = [];
      let checked = 0;
      const { research, history } = p.profile;
      if (research && fileFault(p, research.items, "research.items")) {
        findings.push(found("file-unreadable", fileFault(p, research.items, "research.items"), research.items));
      } else if (research) {
        const items = p.markdown(research.items);
        const { lastOpenLine, reason } = openItems(items, research);
        if (reason) findings.push(found("items-heading-missing", reason, research.items));
        // What an open item links to, as the link resolves; an image is not a link to research, and neither is a
        // folder. A link by reference counts where it is written, wherever its definition is.
        const linked = new Set();
        for (const link of p.links(research.items)) {
          if (link.image || link.outside || link.line > lastOpenLine) continue;
          linked.add(link.path);
          if (!history) continue;
          checked += 1;
          if (p.inHistory(link.path)) findings.push(found("open-item-history", `${research.items}:${link.line}: an open item links into history at ${link.path}`, research.items, link.line));
        }
        // Only the folder's own index needs no status.
        for (const file of p.currentDocs.filter((name) => name.startsWith(`${research.dir}/`) && name !== `${research.dir}/README.md`)) {
          checked += 1;
          if (!openStatus.test(toLf(p.read(file)).replace(/^\uFEFF/, "").split("\n").slice(0, 12).join("\n"))) {
            findings.push(found("research-status", `${file}: open research must have \`Status: open (<item>)\` in its first lines; move done or dropped research to history`, file));
          } else if (!linked.has(file)) {
            findings.push(found("research-unlinked", `${file}: no open item in ${research.items} links to this research`, file));
          }
        }
      }
      if (history) {
        for (const file of p.all.filter((name) => p.inHistory(name) && name.endsWith(".md") && !name.endsWith("/README.md"))) {
          checked += 1;
          if (!p.read(file).split("\n").slice(0, 10).join("\n").includes(history.banner)) {
            findings.push(found("history-banner", `${file}: a history file needs the banner "${history.banner}" under its title (within its first 10 lines)`, file));
          }
        }
      }
      return { findings, checked };
    },
  },

  {
    name: "every current document is reachable from an entry point",
    axioms: "A3",
    level: "gate",
    run: (p) => {
      const entries = p.profile.entries ?? [];
      // The entries are candidates: a project need not have all of them, but it must have at least one.
      if (entries.length && !entries.some(p.isFile)) return { findings: [found("entries-missing", `none of the entries in docaxioms.json exists (${entries.join(", ")}); create one of them or change "entries"`, "docaxioms.json")], checked: 0 };
      const seen = reachableFrom(p);
      const wanted = new RegExp(p.profile.reachable ?? "^docs/");
      const documents = p.currentDocs.filter((file) => wanted.test(file));
      return {
        findings: documents.filter((file) => !seen.has(file)).map((file) => found("unreachable", file, file)),
        checked: documents.length,
      };
    },
  },

  {
    name: "a decision links, while active or partly superseded, to a passage outside history that mentions it",
    axioms: "A0, A4",
    level: "gate",
    run: (p) => {
      // A missing decisions file is already reported by the decision numbers check.
      if (!p.profile.decisions || !p.isFile(p.profile.decisions.file)) return { findings: [], checked: 0 };
      const table = p.profile.decisions.file;
      const { landedSection } = p.profile.decisions;
      if (landedSection && landedOffset(p.markdown(table), landedSection) === Infinity) {
        return { findings: [found("landed-heading-missing", `${table} has no heading "${landedSection}" (decisions.landedSection in docaxioms.json), so no row's status or landing is checked; set it to the heading's whole line, such as "## Decisions"`, table)], checked: 0 };
      }
      const rows = decisionRows(p).filter((row) => row.landed);
      const findings = rows.flatMap(({ name, line, status, landingTargets }) => {
        const problems = [];
        const report = (code, message) => problems.push(found(code, `${name}: ${message}`, table, line));
        if (!statusForm(status ?? "", p.profile.decisions.id)) {
          report("decision-status", `${status === undefined ? "it has no status cell; a status" : `status "${status}"`} must be one of: active, superseded by <id>, partly superseded (<what> by <id>), withdrawn, withdrawn (<when, why>)`);
        }
        if (!/^(active|partly superseded)/.test(status)) return problems;
        const targets = landingTargets ?? [];
        if (!targets.length) report("landing-none", "has no landing; an active decision links to the passage where it landed");
        for (const target of targets) {
          const where = p.targetOf(table, target);
          if (!where) { report("landing-external", `landing ${target} is an external link; a decision must land in a document in the repository`); continue; }
          const { path: file, anchor, outside } = where;
          if (outside) { report("landing-outside", `landing ${target} leads outside the repository`); continue; }
          if (p.inHistory(file)) report("landing-history", `landing ${target} leads into history`);
          if (!p.has(file)) { report("landing-missing", `landing ${target} does not exist`); continue; }
          if (p.inCheckout(file) === false) { report("landing-unlisted", `landing ${target} ${unlisted}`); continue; }
          if (!file.endsWith(".md") || !p.isFile(file)) { report("landing-not-document", `landing ${target} is not a Markdown document`); continue; }
          const text = anchor ? p.passage(file, anchor) : p.read(file);
          if (text === undefined) report("landing-anchor-missing", `landing ${target} names a heading that does not exist`);
          else if (!new RegExp(citing(escape(name))).test(text)) report("landing-unmentioned", `landing ${target} does not mention ${name}`);
        }
        return problems;
      });
      return { findings, checked: rows.length };
    },
  },

  {
    name: "a decision row of the base keeps what was asked and decided, and its status only moves forward",
    axioms: "A5",
    level: "gate",
    run: (p) => {
      const baseline = p.baseline();
      if (baseline.state === "none") return { findings: [], notes: [baseline.degraded], checked: 0 };
      const notes = [...(baseline.degraded ? [baseline.degraded] : []), ...baseline.notes, ...baseline.decisionNotes];
      const settings = p.profile.decisions;
      // A decisions path that is there but is no file is reported by the decision numbers check; it holds no rows to
      // compare, which is not the same as rows deleted.
      if (settings && (!p.inside(settings.file) || (p.has(settings.file) && !p.isFile(settings.file)))) return { findings: [], notes, checked: 0 };
      // The base's decisions file, if it was a file there, made into a link or put in a submodule, at its place or
      // another: once this is the base, it holds no rows to compare.
      // The file whose rows the base has: named by the base's profile, or the current one where W2 reads the base with it.
      const held = (baseline.profile ?? p.profile).decisions?.file;
      if (settings && p.notOwnFile(settings.file) && held && baseline.has(held)) {
        return { findings: [found("decision-file-linked", `${settings.file}: the decisions file is a link now, or not a file git has under this name (in a folder that is a link or a submodule, ignored, or spelled in another case); keep it a file of this repository and name it as git does, so that its rows stay comparable with the base`, settings.file)], notes, checked: 0 };
      }
      const before = baseline.decisionRows();
      if (settings && !p.has(settings.file) && before.length && !(baseline.profile?.decisions && baseline.profile.decisions.file !== settings.file)) {
        return { findings: [found("decision-file-deleted", `${settings.file}: the decisions file of the base, with its ${before.length} rows, is gone; put it back, as rows are never deleted`, settings.file)], notes, checked: before.length };
      }
      if (!settings && before.length) {
        return { findings: [found("decisions-unset", `docaxioms.json no longer names a decisions file (or its setting is not valid), while the base has ${before.length} decision rows; keep naming the file, so that its rows stay comparable with the base`, "docaxioms.json")], notes, checked: before.length };
      }
      const after = settings && p.isFile(settings.file) ? decisionRows(p) : [];
      const was = baseline.profile?.decisions ?? settings;
      const table = settings?.file ?? was?.file;
      if (!before.length && after.length) notes.push(`the base tree has no decision rows in ${was?.file}, so no row was compared with the base`);
      // Where the decisions file or the id prefix changed, a row of the base can be gone only by that.
      const moved = Boolean(was && settings && (was.file !== settings.file || was.id !== settings.id));
      const rewritten = rewrittenRows(before, after, was?.id, settings?.id);
      // Rows now above the landed section are one finding, as one heading or setting moves them all.
      const unlanded = rewritten.filter(({ change }) => change === "unlanded");
      const findings = rewritten.filter(({ change }) => change !== "unlanded").map(({ row, now, change }) => {
        if (change === "gone") {
          return found("decision-deleted", moved
            ? `${row.name}: this row of the base is not in ${table} with the id prefix ${settings.id}; the decisions file or its id prefix changed since the base, and every row must keep its id: move all the rows, and keep their ids`
            : `${row.name}: this row of the base is gone; rows are never deleted: put it back, and end a decision by its status instead`, table);
        }
        if (change === "status") {
          const status = now.statusText;
          return found("decision-status-moved", status
            ? `${row.name}: its status went from "${row.status}" to "${status}"; a status moves only forward: active may become superseded, partly superseded or withdrawn; partly superseded may add parts after its own, or become superseded or withdrawn; a bare withdrawn may gain its when and why; superseded and withdrawn are final, and nothing goes back to active. Put the status back, and record a correction or a revival as a new decision`
            : `${row.name}: its status "${row.status}" is gone; put the status cell back${now.landed ? "" : `, and keep the row from ${settings.landedSection ?? "the landed section"} on`}`, table, now.line);
        }
        if (change === "by") {
          const named = (one) => (one.byForm?.kind === "owner" ? "the owner" : one.byForm ? `the agent under ${one.byForm.ref}` : `"${one.by}"`);
          return found("decision-by-changed", `${row.name}: its By went from ${named(row)} to ${named(now)}; who decided a row does not change: put it back, and record a correction as a new decision`, table, now.line);
        }
        return found("decision-rewritten", row.landed
          ? `${row.name}: what was asked or what was decided changed since the base; put them back as they were, and record a change as a new decision${statusForm(now.status ?? "", settings.id)?.kind === "active" ? " that supersedes this one" : ""}`
          : `${row.name}: this row from before the landed section changed since the base; put it back as it was (only its link targets may change), and record a change as a new decision`, table, now.line);
      });
      if (unlanded.length) {
        findings.push(found("decision-unlanded", `${unlanded.map(({ row }) => row.name).join(", ")}: ${unlanded.length === 1 ? "this row was" : "these rows were"} in the landed section in the base (from ${was?.landedSection ?? "the top"} on) and ${unlanded.length === 1 ? "is" : "are"} not now${settings.landedSection !== was?.landedSection ? ` (from ${settings.landedSection ?? "the top"} on)` : ""}, where neither status nor landing is checked; keep ${unlanded.length === 1 ? "it" : "them"} in the landed section, with the landedSection setting and its heading as they were`, table, unlanded[0].now.line));
      }
      return { findings, notes, checked: before.length };
    },
  },

  {
    name: "a decision row's By cell is empty, owner or agent (<id>), within its table's header",
    axioms: "A0, A6",
    level: "aid",
    run: byWritten,
  },

  {
    name: "a decision the agent made names a decision of the owner, not itself",
    axioms: "A0, M1",
    level: "gate",
    run: agentFounded,
  },

  {
    name: "under balanced or delegated mode, a decision says who made it, and the agent decides only under the owner's delegation",
    axioms: "A0, A5, M1",
    level: "gate",
    run: byRules,
  },

  {
    name: "under balanced or delegated mode, an active decision of the owner records the mode, and no other mode is recorded",
    axioms: "A0, A6, M1",
    level: "gate",
    run: modeAuthorized,
  },

  {
    name: "a change that leaves balanced or delegated mode is decided by the owner in a new row that supersedes the delegation",
    axioms: "A0, A5, M1",
    level: "gate",
    run: modeLeft,
  },

  {
    name: "the stage card stays within its size limits",
    axioms: "A3",
    level: "gate",
    run: (p) => {
      const { card } = p.profile;
      if (!card) return { findings: [], checked: 0 };
      const fault = fileFault(p, card.file, "card.file");
      if (fault) return { findings: [found("file-unreadable", fault, card.file)], checked: 0 };
      const text = toLf(p.read(card.file));
      const lines = lineCount(text);
      const findings = [
        ...(card.maxLines && lines > card.maxLines ? [`${card.file}: ${lines} lines, more than the ${card.maxLines} allowed`] : []),
        ...(card.maxChars && text.length > card.maxChars ? [`${card.file}: ${text.length} characters, more than the ${card.maxChars} allowed`] : []),
      ].map((message) => found("card-too-long", message, card.file));
      return { findings, checked: 1 };
    },
  },

  {
    name: "documents with a size budget stay within it",
    axioms: "A3, M4",
    level: "gate",
    run: (p) => {
      const notes = [];
      let checked = 0;
      // An agent file is measured under the name it stands for.
      const candidates = [...new Set([...p.currentDocs, ...p.measuredAgentFiles])];
      const findings = (p.profile.budgets ?? []).flatMap((rule) => {
        const matchers = { files: makeMatcher(rule.files), exempt: makeMatcher(rule.exempt) };
        const measured = candidates.filter((file) => measures(matchers, file));
        checked += measured.length;
        if (!measured.length) notes.push(p.asRead(`budget files ${JSON.stringify(rule.files)} match no current document or agent file that is not exempt, as measured under the name it stands for, so nothing was measured`));
        return measured
          .flatMap((file) => {
            const text = toLf(p.read(file));
            const lines = lineCount(text);
            return [
              ...(rule.maxLines && lines > rule.maxLines ? [`${file}: ${lines} lines, more than the ${rule.maxLines} allowed`] : []),
              ...(rule.maxChars && text.length > rule.maxChars ? [`${file}: ${text.length} characters, more than the ${rule.maxChars} allowed`] : []),
            ].map((message) => found("budget-exceeded", message, file));
          });
      });
      return { findings, notes, checked };
    },
  },

  {
    name: "a history file changes only in link targets, or grows by a dated erratum",
    axioms: "A5",
    level: "gate",
    run: (p) => {
      const { history } = p.profile;
      if (!history) return { findings: [], checked: 0 };
      const { base, degraded } = p.baseCommit(p.baseRef());
      if (!base) return { findings: [], notes: [degraded], checked: 0 };
      // Only a link's target may change: titles, code and prose are compared as they are, with CRLF read as LF.
      const bare = (text) => withoutLinkTargets(toLf(text)).replace(/\n+$/, "");
      const diff = git(p.root, ["diff", "--name-status", "--no-renames", "--relative", "--diff-filter=MD", "-z", base, "--", history.dir]).out;
      const changed = diff
        .split("\0")
        .filter(Boolean)
        .reduce((pairs, part, index, parts) => (index % 2 ? pairs : [...pairs, [part, parts[index + 1]]]), [])
        .filter(([, file]) => !file.endsWith("/README.md"));
      const findings = changed.flatMap(([kind, file]) => {
        if (kind === "D") return [found("history-deleted", `${file}: a history file was deleted; history files are kept as records`, file)];
        const before = bare(git(p.root, ["show", `${base}:./${file}`]).out);
        const now = bare(p.read(file));
        // As it was, then nothing, or a dated erratum: the whole text, so that no line elsewhere can pass as part of it.
        const grown = now.startsWith(before) ? now.slice(before.length) : undefined;
        if (
          grown === ""
          || (grown?.trimStart().startsWith(history.erratum)
            && /^\n/.test(grown)
            && /^\d{4}-\d{2}-\d{2}/.test(grown.trimStart().slice(history.erratum.length)))
        ) return [];
        return [found("history-changed", `${file}: a history file may change only in its link targets, or by adding a dated erratum at its end`, file)];
      });
      return { findings, checked: changed.length };
    },
  },

  // --- Review Aids (M2: advisory signals measured before they may become gates) ---

  {
    name: "a log keeps its head and its earlier records, adding new ones after or before them",
    axioms: "A5, M2",
    level: "aid",
    run: (p) => {
      if (!p.profile.log) return { findings: [], checked: 0 };
      const baseline = p.baseline();
      if (baseline.state === "none") return { findings: [], notes: [baseline.degraded], checked: 0 };
      // The base's files the project does not ignore; a log named by a file the base has is that file only.
      const all = baseline.files();
      const there = new Set(all);
      const files = all.filter((file) => !p.ignoredPath(file));
      const isLog = logFiles(p, (one) => there.has(one) || p.logExists(one));
      const compared = files.filter(isLog);
      const findings = compared.flatMap((file) => {
        if (p.notOwnFile(file)) return [found("log-deleted", `${file}: this log of the base is a link now, or not a file git has under this name (in a folder that is a link or a submodule, or ignored); keep it a file of this repository where it was, and its records with it`, file)];
        if (!p.isFile(file)) return [found("log-deleted", `${file}: this log of the base is gone (deleted or moved); keep it where it was, and its records with it`, file)];
        const before = logParts(baseline.read(file));
        const now = logParts(p.read(file));
        // Kept: the base's whole log with more after it, or its head with its records whole, first or last.
        if (startsAt(now.whole, before.whole)) return [];
        if (startsAt(now.records, before.records) || endsAt(now.records, before.records)) {
          if (now.head === before.head) return [];
          return [found("log-head-changed", `${file}: the part before its first dated heading changed since the base; the base's records are still there. Leave it if this is the unreleased part of a change list; otherwise put it back`, file)];
        }
        return [found("log-rewritten", `${file}: its head or an earlier record changed since the base; put them back as they were, add new records after or before the earlier ones, and correct a mistake with a dated erratum at the end`, file)];
      });
      return { findings, notes: baseline.degraded ? [baseline.degraded] : [], checked: compared.length };
    },
  },

  {
    name: "a current document of the base is still read, or retired into history, or left out by a decision of the owner",
    axioms: "A3, A5, M2",
    level: "gate",
    run: (p) => {
      const named = (paths) => paths.map((one) => one.join(".")).join(", ");
      // A setting this check reads that is not valid is unknown, not absent (A6).
      const historyUnknown = p.unknown(["history", "dir"]);
      if (historyUnknown.length) return { findings: [], notes: [`${named(historyUnknown)} is not valid, so whether the base's current documents were kept or retired was not compared`], checked: 0 };
      if (!p.profile.history) return { findings: [], notes: ["docaxioms.json sets no history, so whether the base's current documents were kept or retired was not compared"], checked: 0 };
      const baseline = p.baseline();
      if (baseline.state === "none") return { findings: [], notes: [baseline.degraded], checked: 0 };
      const notes = [...(baseline.degraded ? [baseline.degraded] : []), ...baseline.notes];
      const settingsUnknown = [...new Map([["ignore"], ["core", "dir"], ["init", "replaced"]]
        .flatMap((path) => p.unknown(path)).map((path) => [JSON.stringify(path), path])).values()];
      if (settingsUnknown.length) return { findings: [], notes: [...notes, `${named(settingsUnknown)} is not valid, so which files are current documents, or where init moved them, is not known, and nothing was compared`], checked: 0 };
      // An older profile cannot establish which documents were current at the base.
      if (baseline.state === "first") notes.push("the base has no docaxioms.json, a first onboarding");
      if (baseline.profileCommit !== baseline.base || p.missed) {
        notes.push(p.asRead("the base's current documents were not compared"));
        return { findings: [], notes, checked: 0 };
      }
      const all = baseline.files();
      const there = new Set(all);
      const wanted = new RegExp(baseline.profile.reachable ?? "^docs/");
      const leftOut = ignoreMatcher((p.profile.ignore ?? []).filter((glob) =>
        recordedIn(p).holders.get(confirmationKey({ set: "ignore", now: glob }))?.some((row) => row.byForm?.kind === "owner")));
      // Under balanced or delegated, no decision leaves out what `reachable` matches; floor 6 sees it only while it is there.
      const documents = baseDocuments(all, baseline.profile)
        .filter((file) => !toolFile(file, wanted) && ((delegating(p) && wanted.test(file)) || !leftOut(file)));
      const alternative = `; or, if it was never the project's documentation, list it in "ignore" and have a decision of the owner record that line (under balanced or delegated, not for a document that "reachable" matches)`;
      // A file init renamed is kept under its new name, until that is retired.
      const renamed = p.profile.init?.replaced ?? {};
      // Judge both original paths and retirements by what the checks read or the index skips.
      const markdownHistory = (file) => p.inHistory(file) && file.endsWith(".md");
      const read = new Set([...p.currentDocs, ...p.all.filter(markdownHistory), ...p.agentFiles]);
      const paths = new Set([...read, ...p.skipped]);
      // A README.md is retired as README.project.md, as the onboarding guide says.
      const basename = (file) => file.split("/").pop();
      const aliases = new Map(Object.entries(renamed).map(([from, to]) => [basename(to), basename(from)]));
      aliases.set("README.project.md", "README.md");
      const key = (file) => aliases.get(basename(file)) ?? basename(file);
      const records = [...paths].filter((file) => markdownHistory(file) && !there.has(file));
      for (const file of records) {
        if (!read.has(file)) notes.push(`${file}: not checked out (skip-worktree), so the history banner was not checked`);
      }
      const addedHistory = Map.groupBy(records, key);
      const missing = [];
      let checked = documents.length;
      const findings = documents.flatMap((file) => {
        // The root CLAUDE.md only points at AGENTS.md: it holds no document.
        if (file === "CLAUDE.md") return [];
        const names = [file, ...(Object.hasOwn(renamed, file) ? [renamed[file]] : [])];
        if (names.some((name) => read.has(name))) return [];
        const where = names.length > 1 ? `${file} (renamed by init to ${names[1]})` : file;
        let there;
        try { there = names.some(p.present); } catch (error) { notes.push(error.message); return []; }
        if (there) {
          return [found("current-doc-unread", `${where}: a current document of the base is there, but not read by the checks at this path (ignored by docaxioms.json or git, under the core's folder, inside a submodule, a link, a folder, outside the repository, or spelled in other letters); keep it a current document, or retire it into ${p.profile.history.dir}${alternative}`, file)];
        }
        if (names.some((name) => paths.has(name))) {
          notes.push(`${where}: not checked out (skip-worktree), so the document was not compared`);
          checked--;
          return [];
        }
        const name = key(file);
        if (addedHistory.has(name)) {
          missing.push({ name, where });
          return [];
        }
        return [found("current-doc-deleted", `${where}: a current document of the base is no longer at this path, and no file of its name was added to ${p.profile.history.dir}; retire it there with the banner (also when it was only renamed: the old path is retired), or put it back${alternative}`, file)];
      });
      for (const [name, candidates] of Map.groupBy(missing, (doc) => doc.name)) {
        const short = candidates.length - addedHistory.get(name).length;
        if (short <= 0) continue;
        findings.push(found("current-doc-deleted", `${candidates.map((doc) => doc.where).sort().join(", ")}: retirements in ${p.profile.history.dir} are short by ${short}; it is not known which of these documents were retired; retire each missing document there with the banner, or put it back`));
      }
      return { findings, notes, checked };
    },
  },

  {
    name: "the core version of the base is kept and does not go down, and under balanced or delegated mode it is set",
    axioms: "A2, A6, M2",
    level: floorLevel,
    run: coreVersionKept,
  },

  {
    name: "code and descriptions are wired: code extensions are set, and each description has a pin or a codeToDocs mapping",
    axioms: "A2, M2",
    level: "aid",
    run: (p) => {
      // A setting this check reads that is not valid is unknown, not absent (A6): which files are there and which are
      // code (ignore, history, core, codeExtensions), and which are descriptions.
      const unknown = [...new Set([["codeExtensions"], ["ignore"], ["history"], ["core"], ["codeToDocs"], ["garden", "exempt"], ["init", "replaced"], ["entries"], ["sections"], ["decisions"], ["research"], ["card"], ["log"]]
        .flatMap((path) => p.unknown(path)).map(settingName))];
      if (unknown.length) return { findings: [], notes: [`${unknown.join(", ")} is not valid, so whether code and descriptions are wired was not looked at`], checked: 0 };
      const findings = [];
      const looksLikeSource = p.all.filter((file) => !p.inCore(file) && !p.inHistory(file) && isSourceFile(file));
      const sample = (files) => files.slice(0, 3).join(", ") + (files.length > 3 ? ` (+${files.length - 3})` : "");
      if (!p.profile.codeExtensions?.length && looksLikeSource.length) {
        findings.push(found("code-extensions-empty", `docaxioms.json: codeExtensions is empty, while ${looksLikeSource.length} ${looksLikeSource.length === 1 ? "file looks" : "files look"} like source code (${sample(looksLikeSource)}); set codeExtensions, so that the checks read code`, "docaxioms.json"));
      }
      if (!p.code.length && !looksLikeSource.length) {
        return { findings, notes: [p.asRead("there is no source code the checks read (none at all, or all of it left out by ignore or git), so whether descriptions are wired to code was not looked at")], checked: 0 };
      }
      const { docs, unwired } = descriptionWiring(p);
      for (const file of unwired) {
        findings.push(found("doc-unwired", `${file}: has no pin and is in no codeToDocs mapping, so no mechanical dependency is registered (this does not say it is out of date); pin the code or passage it describes, map it in codeToDocs, or list it in garden.exempt when it describes no code`, file));
      }
      // The setting codeExtensions is one thing looked at, and each description another.
      return { findings, notes: [], checked: docs.length + 1 };
    },
  },

  // N (balanced-agreed §3): an aid under direct mode, a gate under balanced or delegated mode. What it holds, said as
  // it is: with a usable base profile, a new difference from the template does not pass unrecorded; what was pending
  // at the base, or went back to pending when a delegation ended, is only reported (onboard lists it); a first
  // onboarding or a base with no usable profile is only noted; By: owner is a claim, not a proof (A6).
  {
    name: "a difference from the template that is new since the base is recorded by a decision",
    axioms: "A0, A6, M2",
    level: floorLevel,
    run: (p) => {
      const baseline = p.baseline();
      const said = [...(baseline.degraded ? [baseline.degraded] : []), ...baseline.notes];
      // What the comparison with the template and what decisions record read, as onboard's comparison reads them: one
      // not valid leaves both unknown (A6).
      const invalid = invalidSettings(p.given).filter((path) => !notCompared(path));
      if (invalid.length) return { findings: [], notes: [...said, `${invalid.map(settingName).join(", ")} is not valid, so the differences from the template were not compared`], checked: 0 };
      // What decisions record is said in every state, as onboard says it (the base's decisions file is the old rows'
      // check to note).
      const record = recordedIn(p);
      const notes = [...said, ...record.notes];
      if (baseline.state === "none") return { findings: [], notes: [...notes, "without a base, which differences from the template are new was not worked out; onboard lists the ones still to confirm"], checked: 0 };
      if (baseline.state === "first") return { findings: [], notes: [...notes, "the base has no docaxioms.json, a first onboarding, so no difference from the template is new since a base profile; onboard lists the ones still to confirm"], checked: 0 };
      if (!baseline.profile) return { findings: [], notes: [...notes, "the base has no usable docaxioms.json, so which differences from the template are new was not worked out; onboard lists the ones still to confirm"], checked: 0 };
      // N (balanced-agreed §3): the differences now less those the base's profile had, against one template.
      const { template } = templateOf(p);
      const before = new Set(differences(template, baseline.profile).map(canonical));
      const now = differences(template, p.profile);
      const findings = now.filter((one) => !before.has(canonical(one)) && !record.lines.has(confirmationKey(one))).map((one) => found("difference-unrecorded",
        `docaxioms.json: ${JSON.stringify(one)} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row of the owner (By: owner${one.set === "autonomy" ? "" : "; under delegated mode, a row of the agent under the delegation records it too"}) whose section copies this line into a docaxioms-allow block (onboard --guide, step 7), or undo it; recording it does not lift a floor's or the same-batch rule's own finding, which says its own way out`, "docaxioms.json"));
      return { findings, notes, checked: now.length };
    },
  },

  // The floors (mode-agreed §3): made visible in direct mode as aids (principle-agreed §2, item 10), forbidden under
  // balanced or delegated mode as gates (principle-agreed §3).
  {
    name: "a size budget of the base is not raised or removed, and exempts nothing more",
    axioms: "A3, M2",
    level: floorLevel,
    run: budgetsKept,
  },

  {
    name: "under balanced or delegated mode, no exemption is set or rewritten, and garden.exempt lists nothing more",
    axioms: "A3, A6",
    level: floorLevel,
    run: exemptionsKept,
  },

  {
    name: "what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept",
    axioms: "A3, A4, M2",
    level: floorLevel,
    run: coverageKept,
  },

  {
    name: "under balanced or delegated mode, the base's card, decisions, research and history settings are kept",
    axioms: "A3, A5",
    level: floorLevel,
    run: rolesKept,
  },

  {
    name: "history.base names a base that resolves, not one counted from HEAD",
    axioms: "A5, A6, M2",
    level: floorLevel,
    run: baseRefSound,
  },

  {
    name: "no protected document is hidden from the checks by ignore, .gitignore or log",
    axioms: "A3, A6, M2",
    level: protectedLevel,
    run: protectedRead,
  },

  {
    name: "no other Markdown file newly goes unread, left out by ignore or git",
    axioms: "A3, A6, M2",
    level: "aid",
    run: unreadMarkdown,
  },

  {
    name: "the core's folder, source and axioms are kept, and a pinned copy changes only with the core version",
    axioms: "A4, A6, M2",
    level: floorLevel,
    run: coreKept,
  },

  {
    name: "the code the base's checks read is still read: no code extension removed, none of it ignored",
    axioms: "A2, M2",
    level: floorLevel,
    run: codeKept,
  },

  {
    name: "a rule or check that the base's profile turned on is still in docaxioms.json",
    axioms: "A2, A6, M2",
    level: "aid",
    run: rulesKept,
  },

  {
    name: "under balanced or delegated mode, a relaxation the agent records does not come in the change that edits what it lets through",
    axioms: "A2, A5, M1",
    level: floorLevel,
    run: sameBatchKept,
  },

  {
    name: "code changed, but the documents mapped to it did not",
    axioms: "A2, A6, M2",
    level: "aid",
    run: (p) => {
      const { findings, notes, checked } = mappedChanges(p);
      return { findings, notes, checked };
    },
  },

  {
    name: "gardening falls due after 10 commits that touch code since the log's latest Garden: line (from the first commit if there is none), or when one check reports findings for 3 or more codeToDocs mappings",
    axioms: "A0, A1, A6",
    level: "aid",
    run: gardenDue,
  },

  {
    name: "a decision new since the base is named in the log",
    axioms: "A1, A5",
    level: "aid",
    run: decisionsLogged,
  },

  {
    name: "current descriptions narrate past changes",
    axioms: "A3, M1, M2",
    level: "aid",
    run: (p) => {
      const config = p.profile.evolutionary;
      if (!config?.phrases?.length) return { findings: [], checked: 0 };
      const docs = descriptionDocs(p, config.exempt);
      const matchers = config.phrases.map((phrase) => ({
        phrase,
        regex: /[\p{L}\p{N}_]$/u.test(phrase) && /^[\p{L}\p{N}_]/u.test(phrase) && /^[\x00-\x7F]+$/.test(phrase)
          ? new RegExp(`\\b${escape(phrase)}\\b`, "gi")
          : new RegExp(escape(phrase), "gi"),
      }));
      const findings = [];
      for (const file of docs) {
        const seen = new Set();
        for (const { value, line } of p.markdown(file).proseSegments) {
          for (const { phrase, regex } of matchers) {
            for (const match of value.matchAll(regex)) {
              const exactLine = line + value.slice(0, match.index).split("\n").length - 1;
              const key = `${exactLine}:${phrase}`;
              if (!seen.has(key)) {
                seen.add(key);
                findings.push(found("narrates-past", `${file}:${exactLine}: contains "${phrase}" (state what is now, or mark past behaviour as a record)`, file, exactLine));
              }
            }
          }
        }
      }
      return { findings, checked: docs.length };
    },
  },
];

const isFindings = (value) => Array.isArray(value) && Array.from(value).every((one) => typeof one === "string");

/**
 * A project check's result as { findings, notes }. Anything else, even an empty object, is an error, not "no
 * findings" (A6). Its findings are text, so they all have the code `project` and no place.
 */
function projectOutcome(outcome) {
  const findingsOf = (problems) => problems.map((message) => found("project", message));
  if (isFindings(outcome)) return { findings: findingsOf(outcome), notes: [] };
  if (outcome !== null && typeof outcome === "object" && isFindings(outcome.problems) && (outcome.notes === undefined || isFindings(outcome.notes))) {
    return { findings: findingsOf(outcome.problems), notes: [...(outcome.notes ?? [])] };
  }
  throw new Error("it returned neither a list of findings (text) nor { problems, notes } with lists of findings");
}

/** One result: `problems` is the messages of `findings`. `checked` is there for a check of docaxioms that ran. */
const result = (name, axioms, level, { findings = [], notes = [], errors = [], checked } = {}) => ({
  name, axioms, level, problems: findings.map((one) => one.message), findings, notes, errors, ...(checked !== undefined && { checked }),
});

/** Any thrown value as text, even null or an object without a prototype; this function itself never throws. */
export function why(error) {
  try { return error instanceof Error ? error.message : String(error); } catch { return "a value that could not be turned into text"; }
}

/**
 * A check's level, which may depend on the project (`level(p)`); without a project to judge by, as when no check can
 * run, "gate": such a check reports an error, which fails whatever the level.
 */
const levelOf = (level = "gate", p) => (typeof level !== "function" ? level : p ? level(p) : "gate");

/**
 * One check's result. A check that could not run says why in `errors`, and the others still run (A6).
 */
async function runCheck(one, p, outcomeOf = (outcome) => outcome) {
  const { name = "a project check", axioms = "" } = one ?? {};
  let level = "gate";
  try {
    level = levelOf(one.level, p);
    return result(name, axioms, level, outcomeOf(await one.run(p)));
  } catch (error) {
    return result(name, axioms, level, { errors: [why(error)] });
  }
}

export function comparisonBases(historyRef, mappings = []) {
  const named = new Map([[historyRef, ["history.base"]]]);
  mappings.forEach(({ base }, index) => {
    if (base !== undefined) named.set(base, [...(named.get(base) ?? []), `codeToDocs[${index}].base`]);
  });
  return named;
}

/**
 * With --require-base: each base that a check compares with, once per base ref, the history base first and then the
 * codeToDocs bases in the order written. One that is not found, or whose baseline profile cannot be told, fails; when
 * every one is found, each is a note (mode-agreed section 4). It looks only at whether there is a base, not at what
 * the checks found, so it resolves the base even when no check has anything to compare.
 */
const BASES = {
  name: "every check that compares with a base had one (--require-base)",
  axioms: "A6",
  level: "gate",
  run: (p) => {
    const mappingsUnknown = p.unknown(["codeToDocs"]).length > 0;
    const named = comparisonBases(p.baseRef(), mappingsUnknown ? [] : p.profile.codeToDocs);
    const findings = [];
    const notes = [];
    for (const [ref, settings] of named) {
      const label = ref === undefined ? settings.join(", ") : `base ${JSON.stringify(ref)} (${settings.join(", ")})`;
      // The history base is the baseline's: a profile there that cannot be told is degraded too.
      const { base, degraded } = ref === p.baseRef() ? p.baseline() : p.baseCommit(ref);
      if (degraded) findings.push(found("base-degraded", `${label}: ${degraded}`, "docaxioms.json"));
      else notes.push(`${label} is ${base.slice(0, 12)}, where HEAD meets it`);
    }
    if (mappingsUnknown) {
      findings.push(found("base-degraded", "codeToDocs is not valid, so which bases its mappings compare with is not known", "docaxioms.json"));
    }
    return { findings, notes: findings.length ? [] : notes, checked: named.size + (mappingsUnknown ? 1 : 0) };
  },
};

/** One step of onboard as a daily review aid. A setting it reads that is not valid is noted, and then nothing is compared. */
function dailyAid(name, step, compare) {
  return {
    name, axioms: "A3, M4", level: "aid",
    run: (p) => {
      const reads = step === "entry" ? stepReads.entry : [...stepReads[step], ...stepReads.moved];
      const unknown = [...new Set(reads.flatMap(p.unknown).filter((path) => !initDocs(path)).map(settingName))];
      if (unknown.length) return { findings: [], notes: [`${unknown.join(", ")} is not valid, so nothing was compared`], checked: 0 };
      // What may be imported and what the entry links to are docaxioms's own rules: they hold only in a project that sets
      // its core and has an entry the check reads.
      if (step !== "coverage" && !(p.profile.core?.dir && readsEntry(p))) return { findings: [], checked: 0 };
      return compare(p);
    },
  };
}

// Onboard runs these steps itself, in order, and fails on their findings.
const daily = [
  dailyAid("each current document that reachable does not cover is led to by an entry, or has a role of its own", "coverage", (p) => coverageFailures(p)),
  dailyAid("an import leads to a current file of the project; AGENTS.md imports none, the root CLAUDE.md only the entry and files still to retire, and another CLAUDE.md only an AGENTS.md", "imports", (p) => {
    const moving = movingFiles(p);
    const bridge = bridgeFailures(p, moving);
    const imports = importFailures(p, moving);
    return { findings: [...bridge.findings, ...imports.findings], checked: bridge.checked + imports.checked };
  }),
  dailyAid("the entry links to the axioms and the guide, and to each part of the guide once it links to one", "entry", (p) => ({ findings: entryLinks(p), checked: 1 })),
];

/**
 * Runs all docaxioms checks and any configured `projectChecks` for the project at `root`.
 * Resolves to an array of check result objects.
 */
export function check(root, given, { requireBase = false } = {}) {
  return runChecks(root, given, requireBase ? [...daily, BASES] : daily);
}

/** The checks onboard reads: not the daily aids, as it runs those steps itself, and their notes and errors would come twice. */
export function checkForOnboard(root, given) {
  return runChecks(root, given, []);
}

async function runChecks(root, given, asked) {
  // When docaxioms.json is not a JSON object, no check can run, so each one gets an error and even --report exits 1 (A6).
  const invalid = profileProblems(given);
  if (!usableProfile(given)) {
    const [first, ...rest] = CHECKS;
    return [
      result(first.name, first.axioms, first.level, { findings: invalid.map((message) => found("profile-invalid", message, "docaxioms.json")), checked: 1 }),
      ...[...rest, ...asked].map(({ name, axioms, level }) => result(name, axioms, levelOf(level), { errors: ["not run: docaxioms.json is not a JSON object"] })),
    ];
  }
  // When the repository cannot be read, for instance git fails to list its files, no check can run (A6).
  let p;
  try {
    p = project(resolve(root), given);
  } catch (error) {
    return [...CHECKS, ...asked].map(({ name, axioms, level }) => result(name, axioms, levelOf(level), { errors: [`not run: ${why(error)}`] }));
  }
  // Collect gaps before any check qualifies a finding. Errors belong to the checks that need these reads.
  prepareHidden(p);
  logFiles(p);
  preparePins(p);
  const { profile, missed } = p;
  const results = [];
  for (const one of [...CHECKS, ...asked]) results.push(await runCheck(one, p));
  if (profile.projectChecks) {
    const file = profile.projectChecks;
    // Project checks are code that runs: load them only from a file inside the repository, never through a link out.
    let own = [];
    let failure;
    try {
      failure = fileFault(p, file, "projectChecks");
    } catch (error) {
      failure = `${file}: ${why(error)}`;
    }
    if (!failure) {
      try {
        own = (await import(pathToFileURL(p.at(file)).href)).default;
        const shaped = Array.isArray(own) && Array.from(own).every((one) => one && typeof one.name === "string" && typeof one.run === "function");
        if (!shaped) failure = `${file}: its default export is not a list of checks, each with a string name and a run function`;
      } catch (error) {
        failure = `${file}: ${why(error)}`;
      }
    }
    if (failure) {
      own = [];
      results.push(result("project checks load", "A6", "gate", { errors: [failure] }));
    }
    for (const one of own) results.push(await runCheck(one, p, projectOutcome));
  }
  if (missed) for (const one of results) one.missed = missed;
  return results;
}
