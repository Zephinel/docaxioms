// Git hooks that run the check (mode-agreed §4, AD-20, AD-26, AD-27): `.githooks/pre-commit` and `pre-push`, tracked
// by git, with `core.hooksPath` set in this repository. The agent runs it once the owner's row records balanced or
// delegated mode, or under direct once the owner said yes. It never overwrites, and it turns no hook of the project
// on or off: where the project has one, it changes nothing and says so. A hook is a reminder on this machine, not a gate.
import { accessSync, chmodSync, closeSync, constants, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { modeAuthorized } from "./authority.mjs";
import { project } from "./check.mjs";
import { git, inGitRepo } from "./git.mjs";
import { checkCommand } from "./manage.mjs";

export const HOOKS_DIR = ".githooks";
export const HOOKS = ["pre-commit", "pre-push"];

// The names git runs a hook by (githooks(5)); a file of any other name in a hooks folder never runs.
const HOOK_NAMES = new Set([
  "applypatch-msg", "pre-applypatch", "post-applypatch", "pre-commit", "pre-merge-commit", "prepare-commit-msg",
  "commit-msg", "post-commit", "pre-rebase", "post-checkout", "post-merge", "pre-push", "pre-receive", "update",
  "proc-receive", "post-receive", "post-update", "reference-transaction", "push-to-checkout", "pre-auto-gc",
  "post-rewrite", "sendemail-validate", "fsmonitor-watchman", "p4-changelist", "p4-prepare-changelist",
  "p4-post-changelist", "p4-pre-submit", "post-index-change",
]);
// Where the file system has no executable bit, git runs a hook without one.
const POSIX = process.platform !== "win32";

/** What each hook holds: the check, run in the project's folder from the top of the work tree, where git runs hooks. */
export const hookScript = (root, top) =>
  `#!/bin/sh\n# Installed by docaxioms hooks: runs the check. A reminder, not a gate: --no-verify skips it.\n${checkCommand(root, top)}\n`;

const statOf = (file) => { try { return lstatSync(file); } catch (error) { if (error.code === "ENOENT") return undefined; throw error; } };
const listOf = (dir) => { try { return readdirSync(dir); } catch (error) { if (error.code === "ENOENT") return []; throw error; } };
// A line git printed, without its line ending: a path may end in a space.
const line = (out) => out.replace(/\n$/, "");

/**
 * A hook file of this command: a regular file, not a link, that runs, holding exactly `script`. Anything else under a
 * hook's name is the project's own.
 */
const ours = (file, script) => {
  const stat = statOf(file);
  const bytes = Buffer.from(script);
  if (!stat?.isFile() || stat.size !== bytes.length || !readFileSync(file).equals(bytes)) return false;
  try { if (POSIX) accessSync(file, constants.X_OK); return true; } catch { return false; }
};

/**
 * Installs the hooks for the project at `root` with `profile`. Returns { state, wrote, set, reasons }: `installed`
 * when it wrote a hook or set `core.hooksPath`, `already` when both were in place, `own` when the project has hooks or
 * a hooks setting of its own (each reason names one) and nothing was changed. Throws, changing nothing, outside a git
 * work tree, where git ignores the hook files, and under balanced or delegated until a row of the owner records the
 * mode.
 */
export function installHooks(root, profile) {
  const p = project(root, profile);
  if (p.unknown(["autonomy"]).length) throw new Error("hooks not installed: autonomy in docaxioms.json is not valid");
  if (p.profile.autonomy && p.profile.autonomy !== "direct") {
    const { findings, notes } = modeAuthorized(p);
    if (notes.length) throw new Error(`hooks not installed: whether the owner recorded ${p.profile.autonomy} mode could not be read (${notes.join("; ")})`);
    if (findings.length) {
      throw new Error(`hooks not installed: ${p.profile.autonomy} mode holds only once a decision of the owner records it, and until then hooks are not installed (${findings.map((one) => one.message).join("; ")})`);
    }
  }
  if (!inGitRepo(root)) throw new Error(`hooks not installed: ${root} is not in a git work tree`);

  const top = line(git(root, ["rev-parse", "--show-toplevel"]).out);
  const common = line(git(root, ["rev-parse", "--path-format=absolute", "--git-common-dir"]).out);
  const dir = join(top, HOOKS_DIR);
  const script = hookScript(realpathSync.native(root), top);
  const shown = (file) => relative(top, file).split(sep).join("/");
  const reasons = [];

  // What setting core.hooksPath to .githooks reaches, by git's own rules: in every work tree of the repository, the
  // hooks git runs there now (its effective setting, or git's own hooks folder when there is none), and the folders a
  // relative .githooks then names: the top of the work tree for most hooks, the git folder for those a push runs
  // (githooks(5)). Each hook there must be one this command wrote, or the project has its own. Names are compared
  // without case, as a disk that ignores case finds them. An empty value is a value.
  const setting = (at, scope = []) => {
    const run = git(at, ["config", ...scope, "--null", "--get", "core.hooksPath"], [0, 1]);
    return run.status ? undefined : run.out.replace(/\0$/, "");
  };
  const hookNames = (folder) => listOf(folder).filter((one) => HOOK_NAMES.has(one.toLowerCase())).sort();
  // Each work tree git lists, with the folder it is at; a bare repository has none, and one whose folder is gone
  // cannot run a hook.
  const trees = git(root, ["worktree", "list", "--porcelain", "-z"]).out.split("\0\0")
    .map((record) => record.split("\0").filter(Boolean))
    .filter((fields) => fields[0]?.startsWith("worktree ") && !fields.includes("bare"))
    .map((fields) => fields[0].slice("worktree ".length))
    .filter((tree) => statOf(tree));
  if (!trees.includes(top)) trees.unshift(top);
  const local = setting(root, ["--local"]);
  if (local !== undefined && local !== HOOKS_DIR) reasons.push(`core.hooksPath is set to ${JSON.stringify(local)} in this repository`);
  const own = join(common, "hooks");
  let unset = false;
  const write = [];
  const seen = new Set();
  for (const tree of trees) {
    const where = (path) => (tree === top ? shown(path) : `${path} (another work tree)`);
    const path = setting(tree);
    if (path !== undefined && path !== HOOKS_DIR) reasons.push(`core.hooksPath is set to ${JSON.stringify(path)}${tree === top ? "" : ` in the work tree ${tree}`}`);
    if (path === undefined) unset = true;
    const gitDir = line(git(tree, ["rev-parse", "--absolute-git-dir"]).out);
    for (const base of [tree, gitDir, common]) {
      const folder = join(base, HOOKS_DIR);
      if (seen.has(folder)) continue;
      seen.add(folder);
      const stat = statOf(folder);
      if (!stat) { if (folder === dir) write.push(...HOOKS); continue; }
      if (!stat.isDirectory()) { reasons.push(`${where(folder)} is there and is not a folder of its own`); continue; }
      const names = hookNames(folder);
      for (const name of names) {
        // This command's hooks are only ever at the top of a work tree, under their own names.
        if (base === gitDir || base === common || !HOOKS.includes(name) || !ours(join(folder, name), script)) reasons.push(`${where(join(folder, name))} is there`);
      }
      if (folder === dir) write.push(...HOOKS.filter((name) => !names.includes(name)));
    }
  }
  // git's own hooks folder is the repository's: a hook there of the same name is the project's in any case, and
  // where a work tree has no setting, every hook there would be turned off.
  for (const name of hookNames(own).filter((one) => unset || HOOKS.includes(one.toLowerCase()))) reasons.push(`${shown(join(own, name))} is there`);
  if (reasons.length) return { state: "own", wrote: [], set: false, reasons: [...new Set(reasons)] };

  // Files git ignores cannot be tracked, so a clone would not get them.
  const files = HOOKS.map((name) => `${HOOKS_DIR}/${name}`);
  const ignored = git(top, ["check-ignore", "--stdin", "-z"], [0, 1], files.map((one) => `${one}\0`).join("")).out.split("\0").filter(Boolean);
  if (ignored.length) throw new Error(`hooks not installed: git ignores ${ignored.join(", ")}, so it cannot be committed; nothing was changed`);

  // Each file is made new, and what this run made is taken away again if a later step fails.
  const made = [];
  const madeDir = !statOf(dir);
  try {
    if (madeDir) mkdirSync(dir);
    for (const name of write) {
      const file = join(dir, name);
      const handle = openSync(file, "wx", 0o700);
      made.push(file);
      try { writeFileSync(handle, script); } finally { closeSync(handle); }
      chmodSync(file, 0o755);
    }
    if (local !== HOOKS_DIR) git(root, ["config", "--local", "core.hooksPath", HOOKS_DIR]);
  } catch (error) {
    const left = [];
    for (const file of made.reverse()) { try { unlinkSync(file); } catch { left.push(shown(file)); } }
    if (madeDir) { try { rmdirSync(dir); } catch { left.push(HOOKS_DIR); } }
    if (left.length) error.message += `; could not take away ${left.join(", ")}`;
    throw error;
  }
  const wrote = made.map(shown);
  return { state: wrote.length || local !== HOOKS_DIR ? "installed" : "already", wrote, set: local !== HOOKS_DIR, reasons: [] };
}
