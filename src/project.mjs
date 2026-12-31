// Repository view, file readers, matchers and shared lower-level helpers of docaxioms.
import { lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, normalize, posix, relative, resolve, sep, win32 } from "node:path";
import picomatch from "picomatch";
import { findBase, readBaseline } from "./baseline.mjs";
import { changedFiles, gitPartly, inGitRepo, missedPlaces } from "./git.mjs";
import { withoutFences } from "./markdown.mjs";
import { parsePinComment } from "./pins.mjs";
import { invalidSettings, usableProfile } from "./profile.mjs";
import { documentView, markdownReader, resolveTarget } from "./view.mjs";

export { resolveTarget, withoutFences };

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

/** Any thrown value as text, even null or an object without a prototype; this function itself never throws. */
export function why(error) {
  try { return error instanceof Error ? error.message : String(error); } catch { return "a value that could not be turned into text"; }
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

/** A project-relative file name, whether or not the file is still there. */
export function projectPath(value) {
  if (typeof value !== "string" || !value || value.includes("\0") || win32.isAbsolute(value)) return;
  const file = posix.normalize(value);
  if (file === ".." || file.startsWith("../") || file === "." || file.endsWith("/")) return;
  return file;
}

/** The documents a codeToDocs mapping names, each under its one name in the project: a leading `./` is dropped. */
export const mappedDocs = (mapping) => [...new Set(asArray(mapping.docs).map((file) => projectPath(file) ?? file))];

/** The line of `index` in `text`. */
const lineAt = (text, index) => text.slice(0, index).split("\n").length;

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

export function pathsInCode(p, resolveFolder = path => path, files = p.code) {
  const folders = new Set(p.all.filter((file) => file.endsWith(".md") && file.includes("/")).map((file) => dirname(file)));
  const exempt = new RegExp(p.profile.codeDocExempt ?? "^$");
  return files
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
 * What the codeToDocs aid finds, worked out once per project: { findings, notes, checked, reported, reason }, where `reported`
 * is how many mappings have a finding and changed code (GARDEN.md: gardening falls due at 3). One that fails throws the same error to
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
  const targets = new Map();
  for (const [index, mapping] of mappings.entries()) {
    for (const file of mappedDocs(mapping)) {
      if (!targets.has(file)) targets.set(file, new Set());
      targets.get(file).add(index);
    }
  }
  const existing = new Set();
  const missing = new Set();
  for (const [file, indices] of targets) {
    try {
      if (p.isFile(file)) existing.add(file);
      else {
        missing.add(file);
        const names = [...indices].map((index) => `codeToDocs[${index}]`).join(", ");
        findings.push(found("mapped-doc-missing", `${file}: listed in ${names} but no such file exists`, file));
      }
    } catch (error) {
      gaps.set(file, why(error));
    }
  }
  const reported = new Set();
  const touched = new Set();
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
    for (const doc of mappedDocs(mapping)) {
      if (missing.has(doc)) reported.add(index);
      if (!existing.has(doc)) continue;
      touched.add(doc);
      if (!changed.has(doc)) {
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
  const reportedDocs = new Set([...reported].flatMap((index) => mappedDocs(mappings[index])).filter((file) => existing.has(file)));
  return { findings, notes, checked, reported: reported.size, touched, reportedDocs, reason, baseOnly: !unread && bases.size > 0 };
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
  const mapped = new Set(codeToDocs.flatMap(mappedDocs));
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

export function comparisonBases(historyRef, mappings = []) {
  const named = new Map([[historyRef, ["history.base"]]]);
  mappings.forEach(({ base }, index) => {
    if (base !== undefined) named.set(base, [...(named.get(base) ?? []), `codeToDocs[${index}].base`]);
  });
  return named;
}
