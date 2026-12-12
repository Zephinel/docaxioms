// Running git for docaxioms. A command that fails is an error, never an empty result (A6); only the states named
// here fall back: a folder outside any repository, a repository with no commit yet, a ref that does not exist.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

// What `git rev-parse --local-env-vars` lists: a git hook sets some of these, and they would point git at the
// repository of the hook instead of the folder named by `-C`.
const LOCAL = [
  "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG", "GIT_CONFIG_PARAMETERS", "GIT_CONFIG_COUNT", "GIT_OBJECT_DIRECTORY",
  "GIT_DIR", "GIT_WORK_TREE", "GIT_IMPLICIT_WORK_TREE", "GIT_GRAFT_FILE", "GIT_INDEX_FILE", "GIT_NO_REPLACE_OBJECTS",
  "GIT_REPLACE_REF_BASE", "GIT_PREFIX", "GIT_SHALLOW_FILE", "GIT_COMMON_DIR",
];

// Messages in English, so that "not a git repository" can be told from a failure; output of any size.
function options() {
  const env = { ...process.env, LC_ALL: "C" };
  for (const name of LOCAL) delete env[name];
  return { encoding: "utf8", env, maxBuffer: 1 << 30 };
}

/** A git command that failed or could not run, told apart from any other error. */
export class GitError extends Error {}

const failure = (args, run) => new GitError(`git ${args.join(" ")} failed: ${run.stderr.trim().split("\n")[0] || `exit code ${run.status}`}`);

/**
 * Runs git in `root`, with `input`, if given, on its standard input. An exit code not in `expected` throws. Returns the
 * exit code and what git printed.
 */
export function git(root, args, expected = [0], input = undefined) {
  const run = spawnSync("git", ["-C", root, ...args], { ...options(), ...(input !== undefined && { input }) });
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
