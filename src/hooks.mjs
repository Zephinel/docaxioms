// Git hooks that run the check (mode-agreed §4, AD-20, AD-26, AD-27): `.githooks/pre-commit` and `pre-push`, tracked
// by git, with `core.hooksPath` set in this clone. The agent runs it once the owner's row records balanced or
// delegated mode, or under direct once the owner said yes. It never overwrites, and it turns off no hook the project
// has: where the project has its own, it changes nothing and says so. A hook is a reminder on this machine, not a gate.
import { lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { modeAuthorized } from "./authority.mjs";
import { project } from "./check.mjs";
import { git, inGitRepo } from "./git.mjs";
import { checkCommand } from "./manage.mjs";

export const HOOKS_DIR = ".githooks";
export const HOOKS = ["pre-commit", "pre-push"];

/** What each hook holds: the check, run in the project's folder from the top of the work tree, where git runs hooks. */
export const hookScript = (root, top) =>
  `#!/bin/sh\n# Installed by docaxioms hooks: runs the check. A reminder, not a gate: --no-verify skips it.\n${checkCommand(root, top)}\n`;

const read = (file) => { try { return readFileSync(file, "utf8"); } catch { return undefined; } };
const exists = (file) => { try { lstatSync(file); return true; } catch { return false; } };

/**
 * Installs the hooks for the project at `root` with `profile`. Returns { state, wrote, set, reasons }: `installed`
 * when it wrote a hook or set `core.hooksPath`, `already` when both were in place, `own` when the project has hooks of
 * its own (each reason names one) and nothing was changed. Throws, changing nothing, outside a git work tree, and under
 * balanced or delegated until a row of the owner records the mode.
 */
export function installHooks(root, profile) {
  const p = project(root, profile);
  if (p.unknown(["autonomy"]).length) throw new Error("docaxioms.json: autonomy is not valid, so whether hooks may be installed is not known");
  if (p.profile.autonomy && p.profile.autonomy !== "direct") {
    const { findings, notes } = modeAuthorized(p);
    if (findings.length || notes.length) {
      throw new Error(`hooks not installed: ${p.profile.autonomy} mode holds only once a decision of the owner records it, and until then hooks are not installed (${[...findings.map((one) => one.message), ...notes].join("; ")})`);
    }
  }
  if (!inGitRepo(root)) throw new Error(`hooks not installed: ${root} is not in a git work tree`);

  const top = git(root, ["rev-parse", "--show-toplevel"]).out.trim();
  const common = git(root, ["rev-parse", "--path-format=absolute", "--git-common-dir"]).out.trim();
  const dir = join(top, HOOKS_DIR);
  // git gives the top as a real path; the project's folder is compared with it the same way.
  const script = hookScript(realpathSync.native(root), top);
  const shown = (file) => relative(top, file).split(sep).join("/");
  const reasons = [];

  // Where git looks for hooks now, from any level of git's configuration.
  const path = git(root, ["config", "--type=path", "--get", "core.hooksPath"], [0, 1]).out.trim();
  const pointed = Boolean(path) && resolve(top, path) === dir;
  if (path && !pointed) reasons.push(`core.hooksPath is set to ${path}`);
  // Setting core.hooksPath turns off every hook in git's own folder, not only those of the same name.
  if (!path) {
    const own = join(common, "hooks");
    let names = [];
    try { names = readdirSync(own); } catch (error) { if (error.code !== "ENOENT") throw error; }
    for (const name of names.filter((one) => !one.endsWith(".sample")).sort()) reasons.push(`${shown(join(own, name))} is there`);
  }
  // A file the project keeps there is its own, unless it is one of these hooks as this command writes it.
  if (exists(dir)) {
    if (!lstatSync(dir).isDirectory()) reasons.push(`${HOOKS_DIR} is there and is not a folder`);
    else {
      for (const name of readdirSync(dir).sort()) {
        if (!HOOKS.includes(name) || read(join(dir, name)) !== script) reasons.push(`${HOOKS_DIR}/${name} is there`);
      }
    }
  }
  if (reasons.length) return { state: "own", wrote: [], set: false, reasons };

  // Nothing is overwritten: each file is made new, and what this run made is taken away again if a later step fails.
  const made = [];
  const madeDir = !exists(dir);
  try {
    if (madeDir) mkdirSync(dir);
    for (const name of HOOKS) {
      const file = join(dir, name);
      if (exists(file)) continue;
      writeFileSync(file, script, { flag: "wx", mode: 0o755 });
      made.push(file);
    }
    if (!pointed) git(root, ["config", "--local", "core.hooksPath", HOOKS_DIR]);
  } catch (error) {
    for (const file of made.reverse()) { try { unlinkSync(file); } catch { /* reported below by the error */ } }
    if (madeDir) { try { rmdirSync(dir); } catch { /* idem */ } }
    throw error;
  }
  const wrote = made.map(shown);
  return { state: wrote.length || !pointed ? "installed" : "already", wrote, set: !pointed, reasons: [] };
}
