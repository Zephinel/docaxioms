// Git hooks that run the check (AD-20, AD-26, AD-27, AD-28): `pre-commit` and `pre-push` in git's own hooks folder of
// the repository. The agent runs it once the owner's row records balanced or delegated mode, or under direct once
// the owner said yes. It sets no git setting, so it turns no other hook on or off; it never overwrites, and it changes
// nothing where those two hooks are there already or where git does not read its own hooks folder. A hook is a
// reminder on this machine, not a gate.
import { accessSync, chmodSync, closeSync, constants, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { modeAuthorized } from "./authority.mjs";
import { project } from "./check.mjs";
import { git, inGitRepo } from "./git.mjs";

export const HOOKS = ["pre-commit", "pre-push"];
// Where the file system has no executable bit, git runs a hook without one.
const POSIX = process.platform !== "win32";

// The first lines of every hook this command writes, whatever the project folder.
const HEADER = "#!/bin/sh\n# Installed by docaxioms hooks: runs the check of one project.";
const quoted = (text) => `'${text.replace(/'/g, "'\\''")}'`;

/**
 * What each hook holds: from the top of the work tree, where git runs these hooks, the check in the project's folder.
 * Work trees that use git's own hooks folder share it, so a work tree without the project (an older branch), whose
 * project folder leads out of the work tree, or whose profile is a link (either may be another project's), is skipped
 * with a note.
 * Paths are read whole: `$(...)` drops trailing line breaks, so a mark follows them and is taken off again.
 */
export function hookScript(root, top) {
  const rel = relative(top, root).split(sep).join("/");
  const dir = quoted(rel ? `./${rel}` : ".");
  return [
    HEADER,
    "# A reminder, not a gate: --no-verify skips it.",
    `dir=${dir}`,
    'if [ ! -f "$dir/docaxioms.json" ]; then echo "docaxioms hooks: no $dir/docaxioms.json in this work tree; the check is skipped" >&2; exit 0; fi',
    'if [ -L "$dir/docaxioms.json" ]; then echo "docaxioms hooks: $dir/docaxioms.json is a link; the check is skipped" >&2; exit 0; fi',
    'top=$(pwd -P && echo x) && top=${top%?x} && real=$(cd -P "$dir" && pwd -P && echo x) && real=${real%?x} || exit 1',
    'case "$real" in "$top"|"$top"/*) ;; *) echo "docaxioms hooks: $dir leads out of this work tree; the check is skipped" >&2; exit 0;; esac',
    'cd "$real" && npx --no-install docaxioms check',
    "",
  ].join("\n");
}

const statOf = (file) => { try { return lstatSync(file); } catch (error) { if (error.code === "ENOENT") return undefined; throw error; } };
const listOf = (dir) => { try { return readdirSync(dir); } catch (error) { if (error.code === "ENOENT") return []; throw error; } };
/** A path git printed, without its line ending; one git could not print as UTF-8 is refused, not guessed. */
const pathOf = (out, what) => {
  const path = out.replace(/\n$/, "");
  if (path.includes("�")) throw new Error(`hooks not installed: the path of ${what} is not valid UTF-8; nothing was changed`);
  return path;
};

/** A hook file of this command: a regular file, not a link, that runs, holding exactly `script`. */
const ours = (file, script) => {
  const stat = statOf(file);
  const bytes = Buffer.from(script);
  if (!stat?.isFile() || stat.size !== bytes.length) return false;
  try { if (!readFileSync(file).equals(bytes)) return false; } catch { return false; }
  try { if (POSIX) accessSync(file, constants.X_OK); return true; } catch { return false; }
};

/**
 * What an existing hook that is not this one is, when this command made it, unedited: the same lines but the folder
 * (another project of the repository, or one that moved), or this one that cannot run. Anything else says nothing.
 */
function whose(file, script) {
  let text;
  try { text = statOf(file).isFile() ? readFileSync(file, "utf8") : undefined; } catch { return ""; }
  const lines = text?.split("\n");
  const at = script.split("\n").findIndex((one) => one.startsWith("dir="));
  if (!lines?.[at]?.startsWith("dir=") || lines.length !== script.split("\n").length) return "";
  if (text === script) return ", made by docaxioms hooks for this project but not executable for this user: make it executable, or remove it and run the command again";
  const same = script.split("\n").every((one, index) => index === at || one === lines[index]);
  return same ? `, made by docaxioms hooks for the folder ${lines[at].slice(4)}: one project of a repository holds these hooks; if that one no longer needs them, remove it by hand and run the command again` : "";
}

/**
 * Installs the hooks for the project at `root` with `profile`. Returns { state, folder, wrote, reasons }: `installed`
 * when it wrote a hook, `already` when both were there as it writes them, `own` when the repository has hooks or a
 * hooks setting of its own in the way (each reason names one) and nothing was changed. Throws, changing nothing,
 * outside a git work tree, where autonomy is not valid, under balanced or delegated until a row of the owner records
 * the mode, and where git prints a path that is not UTF-8; throws, taking away what it made, when a step fails.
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
  // A hook skips a profile that is a link, which may lead to another project's.
  if (statOf(join(root, "docaxioms.json"))?.isSymbolicLink()) throw new Error("hooks not installed: docaxioms.json is a link, which the hooks would skip");

  // git runs in the folder itself, not in the link that may lead to it, and prints relative paths from there.
  const real = realpathSync.native(root);
  const top = realpathSync.native(pathOf(git(real, ["rev-parse", "--show-toplevel"]).out, "the work tree"));
  const folder = join(resolve(real, pathOf(git(real, ["rev-parse", "--git-common-dir"]).out, "the repository")), "hooks");
  const script = hookScript(real, top);
  const reasons = [];

  // Any hooks setting, at any of git's configuration levels, is left as it is, whatever folder it names.
  const hooksPath = () => git(real, ["config", "--null", "--get", "core.hooksPath"], [0, 1]);
  const setting = hooksPath();
  if (!setting.status) reasons.push(`core.hooksPath is set to ${JSON.stringify(setting.out.replace(/\0$/, ""))}; this command leaves a hooks setting as it is`);
  const stat = statOf(folder);
  // A linked folder may be shared with other repositories.
  if (stat && !stat.isDirectory()) reasons.push(`${folder} is ${stat.isSymbolicLink() ? "a link" : "not a folder"}`);
  const names = stat?.isDirectory() ? listOf(folder).sort() : [];
  for (const name of names) {
    const file = join(folder, name);
    // A link to nothing could lead to a hook this command makes, which would turn it on.
    if (statOf(file)?.isSymbolicLink()) {
      try { statSync(file); } catch (error) { if (!["ENOENT", "ENOTDIR", "ELOOP"].includes(error.code)) throw error; reasons.push(`${file} is a link to nothing`); }
    }
    // Names are compared without case, as a disk that ignores case finds them.
    if (HOOKS.includes(name.toLowerCase()) && !(HOOKS.includes(name) && ours(file, script))) reasons.push(`${file} is there${whose(file, script)}`);
  }
  if (reasons.length) return { state: "own", folder, wrote: [], reasons };
  const write = HOOKS.filter((name) => !names.includes(name));

  // Each file is made new, and what this run made is taken away again if a later step fails.
  const made = [];
  const madeDir = !stat;
  try {
    if (madeDir) mkdirSync(folder);
    for (const name of write) {
      const file = join(folder, name);
      const handle = openSync(file, "wx", 0o700);
      made.push(file);
      try { writeFileSync(handle, script); } finally { closeSync(handle); }
      chmodSync(file, 0o755);
      if (!ours(file, script)) throw new Error(`hooks not installed: ${file} was written but is not as written, or not executable for this user`);
    }
    // A file git's configuration includes could be one of these: git must still read its configuration, and still
    // find no hooks setting, now that they are there.
    git(real, ["config", "--list"]);
    if (!hooksPath().status) throw new Error("hooks not installed: with the hooks written, git's configuration sets core.hooksPath");
  } catch (error) {
    const left = [];
    for (const file of made.reverse()) { try { unlinkSync(file); } catch { left.push(file); } }
    if (madeDir) { try { rmdirSync(folder); } catch { left.push(folder); } }
    if (left.length) error.message += `; could not take away ${left.join(", ")}`;
    throw error;
  }
  return { state: made.length ? "installed" : "already", folder, wrote: made, reasons: [] };
}
