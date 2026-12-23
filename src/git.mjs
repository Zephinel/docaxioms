// Running git for docaxioms. A command that fails is an error, never an empty result (A6); only the states named
// here fall back: a folder outside any repository, a repository with no commit yet, a ref that does not exist.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

// What `git rev-parse --local-env-vars` lists: a git hook sets some of these, and they would point git at the
// repository of the hook instead of the folder named by `-C`.
const LOCAL = [
  "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG", "GIT_CONFIG_PARAMETERS", "GIT_CONFIG_COUNT", "GIT_OBJECT_DIRECTORY",
  "GIT_DIR", "GIT_WORK_TREE", "GIT_IMPLICIT_WORK_TREE", "GIT_GRAFT_FILE", "GIT_INDEX_FILE", "GIT_NO_REPLACE_OBJECTS",
  "GIT_REPLACE_REF_BASE", "GIT_PREFIX", "GIT_SHALLOW_FILE", "GIT_COMMON_DIR",
];

// Reading must not write, also in a submodule, which git gives these settings too: an index is left as it was and is not
// split, and no file monitor is started. Nor may a setting hide a change: git asks a submodule by a command of its own,
// which gets these settings but not the options of the first. Like git status, comparisons run the project's filters.
// What those programs write (for example, objects in the Git LFS cache) is outside these guarantees.
const SETTINGS = ["core.fsmonitor=false", "core.splitIndex=false", "status.showUntrackedFiles=all", "status.renames=true", "diff.ignoreSubmodules=none"].flatMap((one) => ["-c", one]);

function commandIndex(args) {
  let at = 0;
  while (args[at] === "-c") at += 2;
  return at;
}

// The one place that starts git. Messages in English, so that "not a git repository" can be told from a failure; output
// of any size.
function run(root, args, { input, index } = {}) {
  const env = { ...process.env, LC_ALL: "C" };
  for (const name of LOCAL) delete env[name];
  for (const name of Object.keys(env)) if (name.startsWith("GIT_TRACE")) delete env[name];
  env.GIT_OPTIONAL_LOCKS = "0";
  if (index) env.GIT_INDEX_FILE = index;
  // After the settings a caller gives, so that these hold.
  const at = commandIndex(args);
  return spawnSync("git", ["-C", root, ...args.slice(0, at), ...SETTINGS, ...args.slice(at)], { encoding: "utf8", env, maxBuffer: 1 << 30, ...(input !== undefined && { input }) });
}

/** A git command that failed or could not run, told apart from any other error. */
export class GitError extends Error {}

const failure = (args, { stderr, status }) => new GitError(`git ${args.join(" ")} failed: ${stderr.trim().split("\n")[0] || `exit code ${status}`}`);

/**
 * A copy of the index in a new temporary folder, or null when there is none or it cannot be made: then `git diff` reads
 * the real one. Whatever `run` sets, it writes the index when a file has a new time and the same text, and no option
 * stops that without listing the file as changed.
 * The copy is dated no later than the index: by that date git knows which files to compare by what is in them.
 */
function indexCopy(root) {
  const found = run(root, ["rev-parse", "--git-path", "index"]);
  const index = !found.error && found.status === 0 && resolve(root, found.stdout.replace(/\n$/, ""));
  if (!index || !existsSync(index)) return null;
  let dir = null;
  try {
    dir = mkdtempSync(join(tmpdir(), "docaxioms-index-"));
    copyFileSync(index, join(dir, "index"));
    const seconds = Math.floor(statSync(index).mtimeMs / 1000);
    utimesSync(join(dir, "index"), seconds, seconds);
    return dir;
  } catch {
    if (dir) rmSync(dir, { recursive: true, force: true });
    return null;
  }
}

// What git reads with, and for a command that can also write, the form that does not. Nothing else runs in a project.
const only = (...options) => (rest) => rest.every((one) => !one.startsWith("-") || options.includes(one));
const READS = {
  blame: only("--no-textconv", "--line-porcelain"),
  "check-ignore": only("--no-index", "-q", "--stdin", "-z"),
  "diff-tree": only("--root", "--no-commit-id", "-r", "-z", "--name-only", "--no-renames", "--relative"),
  "ls-files": only("-v", "-z", "--stage", "--cached", "--others", "--ignored", "--exclude-standard"),
  "ls-tree": only("-r", "-z", "--full-tree"),
  "merge-base": only("--is-ancestor"),
  "rev-list": only("--count", "--no-merges", "--full-history"),
  "rev-parse": only("--verify", "--quiet", "--absolute-git-dir", "--show-prefix", "--show-toplevel", "--git-path", "--git-common-dir", "--path-format=absolute", "--show-object-format"),
  show: only("-s", "--no-show-signature", "--format=%s", "--format=%ct"),
  status: only("--porcelain=v1", "-z"),
  diff: only("--name-only", "--name-status", "--no-renames", "--relative", "--diff-filter=MD", "--cached", "-z"),
  config: (rest) => only("--null", "--get", "--list")(rest) && rest.some((one) => one === "--get" || one === "--list"),
  "hash-object": only("--stdin-paths"),
  "symbolic-ref": (rest) => only("-q", "--quiet", "--short")(rest) && rest.filter((one) => !one.startsWith("-")).length === 1,
};

// The other reads above ask about objects, refs or configuration, not the contents of the working tree.
const WORK_TREE = new Set(["status", "diff", "ls-files", "blame", "hash-object", "check-ignore"]);
const HARMLESS = [
  // Conversion on the next checkout does not prevent reading the file now.
  /^warning: (?:CRLF will be replaced by LF|LF will be replaced by CRLF) in .+\.$/,
  /^The file will have its original line endings in your working directory\.?$/,
  /^warning: in the working copy of '.+', (?:CRLF will be replaced by LF|LF will be replaced by CRLF) the next time Git touches it$/,
  // Without rename detection both paths are still reported.
  /^warning: (?:exhaustive |inexact )?rename detection was skipped due to too many files\.$/,
  /^warning: you may want to set your (?:diff|merge)\.renamelimit variable to at least \d+ and retry the command\.$/i,
  // Updating the timestamp of a shared index is optional.
  /^warning: could not freshen shared index '.+'$/,
];

// A string key names a place in the project. A diagnostic without one can affect any path.
function unreadPlaces(root, stderr) {
  const places = new Map();
  let top, project, excludes;
  for (const line of stderr.split(/\r?\n/)) {
    if (!line || HARMLESS.some((pattern) => pattern.test(line))) continue;
    const quoted = line.match(/^warning: (?:could not open directory|unable to access|could not open|could not read) '(.+)': .+$/);
    const bare = line.match(/^(?!warning: |error: |fatal: )(.+): (?:Permission denied|Operation not permitted|Input\/output error|No such file or directory)$/);
    const name = quoted?.[1] ?? bare?.[1];
    let key = Symbol.for(line);
    if (name) {
      top ??= git(root, ["rev-parse", "--show-toplevel"]).out.replace(/\n$/, "");
      excludes ??= git(root, ["config", "--get", "core.excludesFile"], [0, 1]).out.replace(/\n$/, "");
      // Git walks from the top. Explicit ./ and ../ names are relative to the caller.
      project ??= resolve(top, git(root, ["rev-parse", "--show-prefix"]).out.replace(/\n$/, ""));
      const path = resolve(/^\.\.?\//.test(name) ? project : top, name);
      const local = relative(project, path);
      if (local !== ".." && !local.startsWith(".." + sep) && !isAbsolute(local)
          && !path.startsWith(join(top, ".git") + sep) && (!excludes || path !== resolve(top, excludes))) {
        key = (basename(path) === ".gitignore" ? dirname(local) : local || ".").split(sep).join("/");
      }
    }
    if (!places.has(key) || line.startsWith("warning: could not open directory")) places.set(key, line);
  }
  return places;
}

/** A folder already accounts for the paths below it. */
export function missedPlaces(places, skip) {
  const reasons = [];
  for (const [path, reason] of places) {
    if (typeof path !== "string") { reasons.push(reason); continue; }
    if (skip?.(path)) continue;
    let parent = dirname(path);
    while (!places.has(parent) && parent !== dirname(parent)) parent = dirname(parent);
    if (parent === path || !places.has(parent)) reasons.push(reason);
  }
  return reasons.join("; ") || null;
}

// What no setting above undoes: `ignore` of one submodule, in `.gitmodules` or the configuration.
const WHOLE = { status: ["--ignore-submodules=none"], diff: ["--ignore-submodules=none"] };

function result(root, args, expected, options) {
  const done = run(root, args, options);
  if (done.error) throw new GitError(`git ${args[commandIndex(args)]} could not run: ${done.error.message}`);
  if (!expected.includes(done.status)) throw failure(args, done);
  return { status: done.status, out: done.stdout, err: done.stderr };
}

/**
 * Reads with git in `root`, with `input`, if given, on its standard input, also when git could not read a part and only
 * warned about it: `missed` then says so, else it is null. For a caller that passes that on (A6); every other uses `git`.
 */
export function gitPartly(root, args, expected = [0], input = undefined) {
  const at = commandIndex(args);
  const command = args[at];
  // A path or a revision after the option terminator can itself start with a dash.
  const terminator = command === "rev-parse" ? "--end-of-options" : "--";
  const split = args.indexOf(terminator, at + 1);
  const end = split < 0 || ["config", "symbolic-ref", "hash-object"].includes(command) ? args.length : split;
  const rest = args.slice(at + 1, end);
  if (!Object.hasOwn(READS, command) || !READS[command](rest)) throw new Error(`git ${args.join(" ")} does not only read`);
  const copy = command === "diff" ? indexCopy(root) : null;
  try {
    // Last among the options, so that these hold whatever a caller gives.
    const whole = [...args.slice(0, end), ...(WHOLE[command] ?? []), ...args.slice(end)];
    const done = result(root, whole, expected, { input, index: copy && join(copy, "index") });
    const places = WORK_TREE.has(command) ? unreadPlaces(root, done.err) : new Map();
    return { ...done, places, missed: missedPlaces(places) };
  } finally {
    if (copy) rmSync(copy, { recursive: true, force: true });
  }
}

/** Reads with git, whole or not at all. Returns the exit code and what git printed. */
export function git(root, args, expected, input) {
  const done = gitPartly(root, args, expected, input);
  if (done.missed) throw new GitError(`git ${args[commandIndex(args)]} could not read everything: ${done.missed}`);
  return done;
}

/**
 * A new repository outside the project whose index is the tree of `commit`, sharing the objects of the repository at
 * `root`: the only place where git writes. What it writes is fixed here: nothing a caller gives is an option, or names
 * another place. `checkout` writes files of that tree into `tree`; `remove` takes the whole of `dir` away.
 */
export function scratchRepository(root, commit) {
  const dir = mkdtempSync(join(tmpdir(), "docaxioms-ignore-"));
  const [tree, template] = [join(dir, "tree"), join(dir, "template")];
  const remove = () => rmSync(dir, { recursive: true, force: true });
  const write = (args, input) => result(tree, args, [0], { input });
  try {
    // Only the line's end is cut: a folder's name may start or end with a space.
    const line = (args) => git(root, args).out.replace(/\r?\n$/, "");
    const id = line(["rev-parse", "--verify", "--end-of-options", `${commit}^{commit}`]);
    const objects = line(["rev-parse", "--path-format=absolute", "--git-path", "objects"]);
    const format = line(["rev-parse", "--show-object-format"]);
    mkdirSync(tree);
    mkdirSync(template);
    write(["init", "-q", `--template=${template}`, `--object-format=${format}`]);
    mkdirSync(join(tree, ".git", "objects", "info"), { recursive: true });
    writeFileSync(join(tree, ".git", "objects", "info", "alternates"), `${objects}\n`);
    write(["read-tree", id]);
    // Written in one call, from names on its input.
    const checkout = (paths) => { if (paths.length) write(["checkout-index", "--stdin", "-z"], paths.map((one) => `${one}\0`).join("")); };
    return { dir, tree, checkout, remove };
  } catch (error) {
    remove();
    throw error;
  }
}

const gitAbove = (root) => {
  for (let dir = resolve(root); ; dir = dirname(dir)) {
    if (existsSync(join(dir, ".git"))) return true;
    if (dirname(dir) === dir) return false;
  }
};

/**
 * Whether `root` is in a git work tree. A folder outside any repository is not, and neither is one that its
 * repository ignores, or one where git is not installed and no `.git` is above it. Anything else that fails throws:
 * a `.git` above that git cannot read is a broken repository, not a folder without one.
 */
export function inGitRepo(root) {
  const args = ["rev-parse", "--is-inside-work-tree"];
  const done = run(root, args);
  if (done.error?.code === "ENOENT") {
    if (!gitAbove(root)) return false;
    throw new Error(`git was not found, but ${root} is in a git repository`);
  }
  if (done.error) throw new GitError(`git could not run: ${done.error.message}`);
  if (done.status === 0) {
    if (done.stdout.trim() !== "true") return false;
    // A project in a folder its repository ignores is not part of that repository: git lists none of its files.
    // Only the line ending goes: a folder's name may start or end with a space.
    const prefix = git(root, ["rev-parse", "--show-prefix"]).out.replace(/\n$/, "").replace(/\/$/, "");
    if (!prefix) return true;
    const top = git(root, ["rev-parse", "--show-toplevel"]).out.replace(/\n$/, "");
    const ignored = gitPartly(top, ["check-ignore", "-q", "--", prefix], [0, 1]);
    return ignored.status === 1 || Boolean(ignored.missed);
  }
  if (/not a git repository/i.test(done.stderr) && !gitAbove(root)) return false;
  throw failure(args, done);
}

/**
 * The commit `ref` names (a tag gives the commit it tags), or undefined when there is no such ref. A ref that
 * exists but whose commit cannot be read throws, and so does a ref git warns is broken. An expression such as
 * `main^{commit}` reads its object to resolve, so for one git cannot tell "unreadable" from "not there".
 */
export function commitOf(root, ref) {
  const found = git(root, ["rev-parse", "--verify", "--quiet", ref], [0, 1]);
  if (found.status) {
    if (found.err.trim()) throw new Error(`git rev-parse ${ref} failed: ${found.err.trim().split("\n")[0]}`);
    return undefined;
  }
  return git(root, ["rev-parse", "--verify", `${found.out.trim()}^{commit}`]).out.trim();
}

/**
 * What is not committed in the project's folder, every untracked file on its own, conflicts first. `checked` is false,
 * with the `reason`, when there may be more. Paths of git's status start at the repository's root, even with a
 * pathspec, and a rename gives the new name first.
 */
export function uncommitted(root, exclude = [], skip) {
  if (!inGitRepo(root)) return { checked: false, reason: "not in a git work tree", items: [] };
  const prefix = git(root, ["rev-parse", "--show-prefix"]).out.replace(/\n$/, "");
  const { out, places } = gitPartly(root, ["status", "--porcelain=v1", "-z", "--", ".", ...exclude]);
  const missed = missedPlaces(places, skip);
  const fields = out.split("\0");
  const items = [];
  const conflicts = [];
  for (let i = 0; i < fields.length - 1; i++) {
    const status = fields[i].slice(0, 2);
    const item = { status, path: fields[i].slice(3 + prefix.length) };
    if (/[RC]/.test(status)) item.from = fields[++i].slice(prefix.length);
    if (status.includes("U") || status === "AA" || status === "DD") conflicts.push(item);
    else items.push(item);
  }
  return { checked: !missed, reason: missed, items: conflicts.concat(items) };
}

/** The files that differ from the commit `base`, untracked ones too, by their paths from `root`; none without a base (A6). `missed`
 * says why there may be more. */
export function changedFiles(root, { base, degraded }) {
  if (!base) return { files: null, degraded, missed: null };
  const changed = gitPartly(root, ["diff", "--name-only", "--no-renames", "--relative", "-z", base]);
  const added = gitPartly(root, ["ls-files", "-z", "--others", "--exclude-standard"]);
  const files = new Set([changed, added].flatMap(({ out }) => out.split("\0")).filter(Boolean));
  const places = new Map([...changed.places, ...added.places]);
  return { files, degraded, places, missed: missedPlaces(places) };
}
