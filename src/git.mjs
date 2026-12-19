// Running git for docaxioms. A command that fails is an error, never an empty result (A6); only the states named
// here fall back: a folder outside any repository, a repository with no commit yet, a ref that does not exist.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, rmSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

// What `git rev-parse --local-env-vars` lists: a git hook sets some of these, and they would point git at the
// repository of the hook instead of the folder named by `-C`.
const LOCAL = [
  "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG", "GIT_CONFIG_PARAMETERS", "GIT_CONFIG_COUNT", "GIT_OBJECT_DIRECTORY",
  "GIT_DIR", "GIT_WORK_TREE", "GIT_IMPLICIT_WORK_TREE", "GIT_GRAFT_FILE", "GIT_INDEX_FILE", "GIT_NO_REPLACE_OBJECTS",
  "GIT_REPLACE_REF_BASE", "GIT_PREFIX", "GIT_SHALLOW_FILE", "GIT_COMMON_DIR",
];

// Messages in English, so that "not a git repository" can be told from a failure; output of any size. Reading must not
// write: git leaves an index it only read as it was, in a submodule too, starts no file monitor, and does not split an index.
function options() {
  const env = { ...process.env, LC_ALL: "C" };
  for (const name of LOCAL) delete env[name];
  Object.assign(env, {
    GIT_OPTIONAL_LOCKS: "0", GIT_CONFIG_COUNT: "2",
    GIT_CONFIG_KEY_0: "core.fsmonitor", GIT_CONFIG_VALUE_0: "false",
    GIT_CONFIG_KEY_1: "core.splitIndex", GIT_CONFIG_VALUE_1: "false",
  });
  return { encoding: "utf8", env, maxBuffer: 1 << 30 };
}

/** A git command that failed or could not run, told apart from any other error. */
export class GitError extends Error {}

const failure = (args, run) => new GitError(`git ${args.join(" ")} failed: ${run.stderr.trim().split("\n")[0] || `exit code ${run.status}`}`);

/**
 * A copy of the index in a new temporary folder, or null when there is none or it cannot be made: then `git diff` reads
 * the real one. Whatever `options` sets, it writes the index when a file has a new time and the same text, and no option
 * stops that without listing the file as changed.
 * The copy is dated no later than the index: by that date git knows which files to compare by what is in them.
 */
function indexCopy(root) {
  const run = spawnSync("git", ["-C", root, "rev-parse", "--git-path", "index"], options());
  const index = !run.error && run.status === 0 && resolve(root, run.stdout.replace(/\n$/, ""));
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

/**
 * Runs git in `root`, with `input`, if given, on its standard input. An exit code not in `expected` throws. Returns the
 * exit code and what git printed.
 */
export function git(root, args, expected = [0], input = undefined) {
  const settings = { ...options(), ...(input !== undefined && { input }) };
  const copy = args[0] === "diff" ? indexCopy(root) : null;
  if (copy) settings.env.GIT_INDEX_FILE = join(copy, "index");
  const run = spawnSync("git", ["-C", root, ...args], settings);
  if (copy) rmSync(copy, { recursive: true, force: true });
  if (run.error) throw new GitError(`git ${args[0]} could not run: ${run.error.message}`);
  if (!expected.includes(run.status)) throw failure(args, run);
  return { status: run.status, out: run.stdout, err: run.stderr };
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
  const run = spawnSync("git", ["-C", root, ...args], options());
  if (run.error?.code === "ENOENT") {
    if (!gitAbove(root)) return false;
    throw new Error(`git was not found, but ${root} is in a git repository`);
  }
  if (run.error) throw new GitError(`git could not run: ${run.error.message}`);
  if (run.status === 0) {
    if (run.stdout.trim() !== "true") return false;
    // A project in a folder its repository ignores is not part of that repository: git lists none of its files.
    // Only the line ending goes: a folder's name may start or end with a space.
    const prefix = git(root, ["rev-parse", "--show-prefix"]).out.replace(/\n$/, "").replace(/\/$/, "");
    if (!prefix) return true;
    const top = git(root, ["rev-parse", "--show-toplevel"]).out.replace(/\n$/, "");
    return git(top, ["check-ignore", "-q", "--", prefix], [0, 1]).status === 1;
  }
  if (/not a git repository/i.test(run.stderr) && !gitAbove(root)) return false;
  throw failure(args, run);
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

// Porcelain paths start at the repository root, even with a pathspec. A rename gives the new name first.
// git only warns about a folder it cannot open, and leaves out what is in it: then the list is not complete.
export function uncommitted(root) {
  if (!inGitRepo(root)) return { checked: false, reason: "not in a git work tree", items: [] };
  const prefix = git(root, ["rev-parse", "--show-prefix"]).out.replace(/\n$/, "");
  const { out, err } = git(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all", "--", "."]);
  const fields = out.split("\0");
  const unread = err.split("\n").filter((line) => line.includes("could not open directory"));
  const items = [];
  const conflicts = [];
  for (let i = 0; i < fields.length - 1; i++) {
    const status = fields[i].slice(0, 2);
    const item = { status, path: fields[i].slice(3 + prefix.length) };
    if (/[RC]/.test(status)) item.from = fields[++i].slice(prefix.length);
    if (status.includes("U") || status === "AA" || status === "DD") conflicts.push(item);
    else items.push(item);
  }
  return { checked: !unread.length, reason: unread.join("; ") || null, items: conflicts.concat(items) };
}
