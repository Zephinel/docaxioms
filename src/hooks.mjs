// Git hooks (AD-20, AD-26, AD-27, AD-28) and project-level coding-agent hooks (AD-45, AD-46).
// Git hooks write `pre-commit` and `pre-push` into git's own hooks folder without touching git config.
// Agent hooks install or safely merge packaged templates from src/agent-hooks/, never overwriting custom content
// or writing through symlinks, and enforcing mode authorization under balanced/delegated before writing anything.
import { accessSync, chmodSync, closeSync, constants, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { modeAuthorized } from "./authority.mjs";
import { git, inGitRepo } from "./git.mjs";
import { project } from "./project.mjs";
import { searchMultiSelect } from "./tui.mjs";

export const HOOKS = ["pre-commit", "pre-push"];
// Where the file system has no executable bit, git runs a hook without one.
const POSIX = process.platform !== "win32";

const AGENT_HOOKS_DIR = new URL("./agent-hooks/", import.meta.url);
const DSH_PLUGIN_HINT = "dsh uses the docaxioms package as a personal profile plugin (`dsh plugin --profile <name> add docaxioms@alpha`; see `docaxioms onboard --guide`)";

/** Declarative catalog of project-level coding-agent hooks packaged in src/agent-hooks/. */
export const AGENT_HOOKS = [
  {
    id: "claude-code",
    file: "claude-code.json",
    target: ".claude/settings.json",
    detectDir: ".claude",
    kind: "hooks-array-json",
    trust: "Trust the folder in Claude Code",
    description: "Claude Code (.claude/settings.json): SessionStart report and Stop check hook. After install: trust the folder in Claude Code.",
  },
  {
    id: "codex",
    file: "codex.json",
    target: ".codex/hooks.json",
    detectDir: ".codex",
    kind: "hooks-array-json",
    trust: "Trust the project, then approve both hooks in `/hooks`",
    description: "Codex (.codex/hooks.json): SessionStart report and Stop check hook. After install: trust the project, then approve both hooks in /hooks.",
  },
  {
    id: "agy",
    file: "agy.json",
    target: ".agents/hooks.json",
    detectDir: ".agents",
    kind: "docaxioms-key-json",
    trust: "Trust the folder in agy",
    description: "agy (.agents/hooks.json): SessionStart report and Stop check hook. After install: trust the folder in agy.",
  },
  {
    id: "pi",
    file: "pi.js",
    target: ".pi/extensions/docaxioms.js",
    detectDir: ".pi",
    kind: "standalone-file",
    trust: "Trust the project in Pi",
    description: "Pi (.pi/extensions/docaxioms.js): extension for start report and pre-settle check. After install: trust the project in Pi.",
  },
  {
    id: "opencode",
    file: "opencode.js",
    target: ".opencode/plugins/docaxioms.js",
    detectDir: ".opencode",
    kind: "standalone-file",
    trust: null,
    description: "opencode (.opencode/plugins/docaxioms.js): plugin for start report and idle check. Loaded automatically by opencode 2.6+.",
  },
];

export const AGENT_HOOK_NAMES = AGENT_HOOKS.map((spec) => spec.id);
const AGENT_HOOK_MAP = new Map(AGENT_HOOKS.map((spec) => [spec.id, spec]));
const DEFAULT_INTERACTIVE_AGENTS = ["claude-code", "codex", "agy", "pi"];

const quoted = (text) => `'${text.replace(/'/g, "'\\''")}'`;
const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * What each hook holds: from the top of the work tree, where git runs these hooks, the check in the project's folder.
 * Work trees that use git's own hooks folder share it, so a work tree without the project (an older branch), or whose
 * project folder leads out of the work tree through a link (another project), is skipped with a note.
 */
export function hookScript(root, top) {
  const rel = relative(top, root).split(sep).join("/");
  const dir = quoted(rel ? `./${rel}` : ".");
  return [
    "#!/bin/sh",
    "# Installed by docaxioms hooks: runs the check. A reminder, not a gate: --no-verify skips it.",
    `dir=${dir}`,
    'if [ ! -f "$dir/docaxioms.json" ]; then echo "docaxioms hooks: no $dir/docaxioms.json in this work tree; the check is skipped" >&2; exit 0; fi',
    'top=$(pwd -P) && real=$(cd -P "$dir" && pwd -P) || exit 1',
    'case "$real" in "$top"|"$top"/*) ;; *) echo "docaxioms hooks: $dir leads out of this work tree; the check is skipped" >&2; exit 0;; esac',
    // npm may run a command from an enclosing workspace's folder: the project is named, not left to the folder.
    'cd "$real" && npx --no-install docaxioms check --root "$real"',
    "",
  ].join("\n");
}

const statOf = (file) => { try { return lstatSync(file); } catch (error) { if (error.code === "ENOENT") return undefined; throw error; } };
const listOf = (dir) => { try { return readdirSync(dir); } catch (error) { if (error.code === "ENOENT") return []; throw error; } };
/** A path git printed, without its line ending; one git could not print as UTF-8 is refused, not guessed. */
const pathOf = (out, what) => {
  const path = out.replace(/\n$/, "");
  if (path.includes("\uFFFD")) throw new Error(`hooks not installed: the path of ${what} is not valid UTF-8; nothing was changed`);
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

/** Enforces valid autonomy mode and owner decision authorization before any hook write. */
export function assertHooksAuthorized(root, profile) {
  const p = project(root, profile);
  if (p.unknown(["autonomy"]).length) throw new Error("hooks not installed: autonomy in docaxioms.json is not valid");
  if (p.profile.autonomy && p.profile.autonomy !== "direct") {
    const { findings, notes } = modeAuthorized(p);
    if (notes.length) throw new Error(`hooks not installed: whether the owner recorded ${p.profile.autonomy} mode could not be read (${notes.join("; ")})`);
    if (findings.length) {
      throw new Error(`hooks not installed: ${p.profile.autonomy} mode holds only once a decision of the owner records it, and until then hooks are not installed (${findings.map((one) => one.message).join("; ")})`);
    }
  }
}

/** Returns exact packaged bytes of a coding-agent hook file for `--print <agent>`, or throws with a clear message. */
export function agentHookContent(agent) {
  if (agent === "dsh") {
    throw new Error(`dsh has no project hook file to print: ${DSH_PLUGIN_HINT}`);
  }
  const spec = AGENT_HOOK_MAP.get(agent);
  if (!spec) {
    throw new Error(`unknown agent "${agent}": expected one of ${AGENT_HOOK_NAMES.join(", ")} (for dsh, ${DSH_PLUGIN_HINT})`);
  }
  return readFileSync(new URL(spec.file, AGENT_HOOKS_DIR));
}

/**
 * Parses `--agent` values (comma-separated and/or repeated, plus `all`) into a deduplicated list of agent IDs.
 * Rejects `dsh`, empty items, and unknown names before any filesystem work runs.
 */
export function parseAgentSelection(rawValues) {
  const inputs = Array.isArray(rawValues) ? rawValues : [rawValues];
  const tokens = [];
  for (const raw of inputs) {
    if (typeof raw !== "string" || raw.trim() === "") {
      throw new Error(`--agent requires one or more of ${AGENT_HOOK_NAMES.join(", ")}, or all`);
    }
    for (const part of raw.split(",")) {
      const name = part.trim();
      if (!name) {
        throw new Error(`empty agent name in "${raw}": expected ${AGENT_HOOK_NAMES.join(", ")}, or all`);
      }
      tokens.push(name);
    }
  }
  if (!tokens.length) {
    throw new Error(`--agent requires one or more of ${AGENT_HOOK_NAMES.join(", ")}, or all`);
  }
  const selected = [];
  const seen = new Set();
  const add = (id) => {
    if (!seen.has(id)) {
      seen.add(id);
      selected.push(id);
    }
  };
  for (const token of tokens) {
    if (token === "all") {
      for (const id of AGENT_HOOK_NAMES) add(id);
    } else if (token === "dsh") {
      throw new Error(`dsh cannot be installed as a project hook: ${DSH_PLUGIN_HINT}`);
    } else if (AGENT_HOOK_MAP.has(token)) {
      add(token);
    } else {
      throw new Error(`unknown agent "${token}": expected one of ${AGENT_HOOK_NAMES.join(", ")}, or all (for dsh, ${DSH_PLUGIN_HINT})`);
    }
  }
  return selected;
}

/** Inspects git hooks status in `root` without modifying any file. */
function planGitHooks(root) {
  if (!inGitRepo(root)) {
    return { state: "no-git", folder: null, write: [], reasons: [`${root} is not in a git work tree`] };
  }
  // git runs in the folder itself, not in the link that may lead to it, and prints relative paths from there.
  const real = realpathSync.native(root);
  const top = realpathSync.native(pathOf(git(real, ["rev-parse", "--show-toplevel"]).out, "the work tree"));
  const folder = join(resolve(real, pathOf(git(real, ["rev-parse", "--git-common-dir"]).out, "the repository")), "hooks");
  const script = hookScript(real, top);
  const reasons = [];

  // Any hooks setting, at any of git's configuration levels, is left as it is, whatever folder it names.
  const setting = git(real, ["config", "--null", "--get", "core.hooksPath"], [0, 1]);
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
    if (HOOKS.includes(name.toLowerCase()) && !(HOOKS.includes(name) && ours(file, script))) reasons.push(`${file} is there`);
  }
  if (reasons.length) return { state: "own", folder, write: [], reasons, real, stat, script };
  const write = HOOKS.filter((name) => !names.includes(name));
  return { state: write.length ? "ready" : "already", folder, write, reasons: [], real, stat, script };
}

/**
 * Installs the hooks for the project at `root` with `profile`. Returns { state, folder, wrote, reasons }: `installed`
 * when it wrote a hook, `already` when both were there as it writes them, `own` when the repository has hooks or a
 * hooks setting of its own in the way (each reason names one) and nothing was changed. Throws, changing nothing,
 * outside a git work tree, where autonomy is not valid, under balanced or delegated until a row of the owner records
 * the mode, and where git prints a path that is not UTF-8; throws, taking away what it made, when a step fails.
 */
export function installHooks(root, profile) {
  assertHooksAuthorized(root, profile);
  const plan = planGitHooks(root);
  if (plan.state === "no-git") throw new Error(`hooks not installed: ${root} is not in a git work tree`);
  if (plan.state === "own") return { state: "own", folder: plan.folder, wrote: [], reasons: plan.reasons };

  const { real, folder, stat, script, write } = plan;
  // Each file is made new, and what this run made is taken away again if a later step fails.
  const made = [];
  const madeDir = !stat;
  // git's configuration may include a file in that folder: with the hooks written, it must read the same.
  const settings = () => git(real, ["config", "--list", "--null"]).out;
  const was = settings();
  try {
    if (madeDir) mkdirSync(folder);
    for (const name of write) {
      const file = join(folder, name);
      const handle = openSync(file, "wx", 0o700);
      made.push(file);
      try { writeFileSync(handle, script); } finally { closeSync(handle); }
      chmodSync(file, 0o755);
      if (!ours(file, script)) throw new Error(`hooks not installed: ${file} was written but does not read back as written, or cannot run for this user`);
    }
    if (settings() !== was) throw new Error("hooks not installed: with the hooks written, git's configuration reads differently");
  } catch (error) {
    const left = [];
    for (const file of made.reverse()) { try { unlinkSync(file); } catch { left.push(file); } }
    if (madeDir) { try { rmdirSync(folder); } catch { left.push(folder); } }
    if (left.length) error.message += `; could not take away ${left.join(", ")}`;
    throw error;
  }
  return { state: made.length ? "installed" : "already", folder, wrote: made, reasons: [] };
}

/** Verifies that no segment from `root` to `relTarget` is a symlink or has the wrong file type. */
function checkPathSafety(root, relTarget) {
  const parts = relTarget.split("/");
  let current = root;
  for (let i = 0; i < parts.length; i += 1) {
    current = join(current, parts[i]);
    const st = statOf(current);
    if (!st) {
      return { ok: true, exists: false, fullPath: join(root, ...parts) };
    }
    const relSoFar = parts.slice(0, i + 1).join("/");
    if (st.isSymbolicLink()) {
      return { ok: false, reason: `${relSoFar} is a symbolic link; refusing to write through a symlink` };
    }
    const isLast = i === parts.length - 1;
    if (!isLast && !st.isDirectory()) {
      return { ok: false, reason: `${relSoFar} is not a folder` };
    }
    if (isLast && !st.isFile()) {
      return { ok: false, reason: `${relTarget} is not a regular file` };
    }
  }
  return { ok: true, exists: true, fullPath: join(root, ...parts) };
}

/** Whether `root` is inside a git work tree and is not the work-tree top. */
function isGitSubfolder(root) {
  if (!inGitRepo(root)) return false;
  const real = realpathSync.native(root);
  const top = realpathSync.native(pathOf(git(real, ["rev-parse", "--show-toplevel"]).out, "the work tree"));
  return real !== top;
}

/** Writes a new file exclusively (`wx`, mode 0o644), creating parent directories first. */
function writeNewFile(fullPath, bytes) {
  mkdirSync(dirname(fullPath), { recursive: true });
  const handle = openSync(fullPath, "wx", 0o644);
  try {
    writeFileSync(handle, bytes);
  } finally {
    closeSync(handle);
  }
}

/** Overwrites an existing verified regular file without following symlinks on POSIX. */
function writeExistingFile(fullPath, text) {
  const flags = constants.O_WRONLY | constants.O_TRUNC | (constants.O_NOFOLLOW ?? 0);
  const handle = openSync(fullPath, flags);
  try {
    writeFileSync(handle, text, "utf8");
  } finally {
    closeSync(handle);
  }
}

/** Whether a Claude Code / Codex hook event entry contains a command mentioning `docaxioms`. */
function entryMentionsDocaxioms(entry) {
  if (!entry || typeof entry !== "object") return false;
  if (typeof entry.command === "string" && entry.command.includes("docaxioms")) return true;
  if (Array.isArray(entry.hooks)) {
    return entry.hooks.some((one) => one && typeof one === "object" && typeof one.command === "string" && one.command.includes("docaxioms"));
  }
  return false;
}

/** Plans (when `dryRun` is true) or installs/merges one agent hook target safely and idempotently. */
function runAgentHook(root, spec, { dryRun = false, subfolder = false } = {}) {
  if (subfolder) {
    return {
      agent: spec.id,
      target: spec.target,
      state: "skipped",
      reason: `project is in a subfolder of the repository; customize paths from docaxioms hooks --print ${spec.id}`,
    };
  }

  const safety = checkPathSafety(root, spec.target);
  if (!safety.ok) {
    return { agent: spec.id, target: spec.target, state: "skipped", reason: safety.reason };
  }

  if (spec.id === "codex") {
    const tomlPath = join(root, ".codex", "config.toml");
    const tomlStat = statOf(tomlPath);
    if (tomlStat?.isFile()) {
      const tomlText = readFileSync(tomlPath, "utf8");
      if (/(?:docaxioms|\[hooks|\bhooks\.)/.test(tomlText)) {
        return {
          agent: spec.id,
          target: spec.target,
          state: "skipped",
          reason: ".codex/config.toml already configures hooks; add entries manually from docaxioms hooks --print codex",
        };
      }
    }
  }

  const rawBytes = agentHookContent(spec.id);
  const rawText = rawBytes.toString("utf8");

  if (!safety.exists) {
    if (!dryRun) writeNewFile(safety.fullPath, rawBytes);
    return { agent: spec.id, target: spec.target, state: "installed" };
  }

  if (spec.kind === "standalone-file") {
    const existingBytes = readFileSync(safety.fullPath);
    const sameBytes = existingBytes.equals(rawBytes)
      || existingBytes.toString("utf8").replace(/\r\n/g, "\n") === rawText.replace(/\r\n/g, "\n");
    if (sameBytes) return { agent: spec.id, target: spec.target, state: "already" };
    return {
      agent: spec.id,
      target: spec.target,
      state: "skipped",
      reason: `${spec.target} already exists with different content; inspect docaxioms hooks --print ${spec.id}`,
    };
  }

  let existing;
  try {
    existing = JSON.parse(readFileSync(safety.fullPath, "utf8"));
  } catch {
    return {
      agent: spec.id,
      target: spec.target,
      state: "skipped",
      reason: `${spec.target} is not valid JSON; inspect docaxioms hooks --print ${spec.id}`,
    };
  }
  if (!isPlainObject(existing)) {
    return {
      agent: spec.id,
      target: spec.target,
      state: "skipped",
      reason: `${spec.target} is not a JSON object; inspect docaxioms hooks --print ${spec.id}`,
    };
  }

  const template = JSON.parse(rawText);

  if (spec.kind === "docaxioms-key-json") {
    if (isDeepStrictEqual(existing.docaxioms, template.docaxioms)) {
      return { agent: spec.id, target: spec.target, state: "already" };
    }
    if (existing.docaxioms === undefined) {
      if (!dryRun) {
        const merged = { ...existing, docaxioms: template.docaxioms };
        writeExistingFile(safety.fullPath, `${JSON.stringify(merged, null, 2)}\n`);
      }
      return { agent: spec.id, target: spec.target, state: "merged" };
    }
    return {
      agent: spec.id,
      target: spec.target,
      state: "skipped",
      reason: `${spec.target} already defines "docaxioms"; update it from docaxioms hooks --print ${spec.id}`,
    };
  }

  if (spec.kind === "hooks-array-json") {
    if (existing.hooks !== undefined && !isPlainObject(existing.hooks)) {
      return {
        agent: spec.id,
        target: spec.target,
        state: "skipped",
        reason: `${spec.target} has a non-object "hooks" field; inspect docaxioms hooks --print ${spec.id}`,
      };
    }
    const existingHooks = existing.hooks ?? {};
    if (existingHooks.SessionStart !== undefined && !Array.isArray(existingHooks.SessionStart)) {
      return {
        agent: spec.id,
        target: spec.target,
        state: "skipped",
        reason: `${spec.target} has a non-array "hooks.SessionStart"; inspect docaxioms hooks --print ${spec.id}`,
      };
    }
    if (existingHooks.Stop !== undefined && !Array.isArray(existingHooks.Stop)) {
      return {
        agent: spec.id,
        target: spec.target,
        state: "skipped",
        reason: `${spec.target} has a non-array "hooks.Stop"; inspect docaxioms hooks --print ${spec.id}`,
      };
    }

    const startArr = existingHooks.SessionStart ?? [];
    const stopArr = existingHooks.Stop ?? [];
    const tplStart = template.hooks.SessionStart[0];
    const tplStop = template.hooks.Stop[0];
    const startDoc = startArr.filter(entryMentionsDocaxioms);
    const stopDoc = stopArr.filter(entryMentionsDocaxioms);

    if (
      startDoc.length > 0
      && stopDoc.length > 0
      && startArr.some((entry) => isDeepStrictEqual(entry, tplStart))
      && stopArr.some((entry) => isDeepStrictEqual(entry, tplStop))
      && startDoc.every((entry) => isDeepStrictEqual(entry, tplStart))
      && stopDoc.every((entry) => isDeepStrictEqual(entry, tplStop))
    ) {
      return { agent: spec.id, target: spec.target, state: "already" };
    }

    if (startDoc.length === 0 && stopDoc.length === 0) {
      if (!dryRun) {
        const merged = {
          ...existing,
          hooks: {
            ...existingHooks,
            SessionStart: [...startArr, structuredClone(tplStart)],
            Stop: [...stopArr, structuredClone(tplStop)],
          },
        };
        writeExistingFile(safety.fullPath, `${JSON.stringify(merged, null, 2)}\n`);
      }
      return { agent: spec.id, target: spec.target, state: "merged" };
    }

    return {
      agent: spec.id,
      target: spec.target,
      state: "skipped",
      reason: `${spec.target} already has a custom docaxioms hook; inspect docaxioms hooks --print ${spec.id}`,
    };
  }

  throw new Error(`unsupported hook kind: ${spec.kind}`);
}

/**
 * Installs or safely merges project-level coding-agent hooks for `agents` in `root`.
 * Enforces mode authorization before writing anything and returns an array of per-agent results.
 */
export function installAgentHooks(root, profile, agents) {
  const ids = parseAgentSelection(agents);
  assertHooksAuthorized(root, profile);
  const subfolder = isGitSubfolder(root);
  return ids.map((id) => runAgentHook(root, AGENT_HOOK_MAP.get(id), { dryRun: false, subfolder }));
}

/** Pre-inspects git hooks and all 5 coding-agent hooks without writing any file. */
export function inspectHooks(root, profile) {
  assertHooksAuthorized(root, profile);
  const gitPlan = planGitHooks(root);
  const subfolder = isGitSubfolder(root);
  const agents = AGENT_HOOKS.map((spec) => runAgentHook(root, spec, { dryRun: true, subfolder }));
  return { git: gitPlan, agents };
}

const badgeForGit = (gitPlan) => {
  if (gitPlan.state === "already") return "(already installed)";
  if (gitPlan.state === "ready") return "(new file)";
  if (gitPlan.state === "no-git") return "(conflict: no git repo)";
  return "(conflict)";
};

const badgeForAgent = (result) => {
  if (result.state === "already") return "(already installed)";
  if (result.state === "merged") return "(will merge)";
  if (result.state === "installed") return "(new file)";
  return "(conflict)";
};

/** Computes initial selected hook targets for `hooks -i` based on installed hooks and detected agent folders. */
function defaultInteractiveSelection(root, inspected) {
  const gitUsable = inspected.git.state === "ready" || inspected.git.state === "already";
  const alreadyIds = [
    ...(inspected.git.state === "already" ? ["git"] : []),
    ...inspected.agents.filter((one) => one.state === "already").map((one) => one.agent),
  ];
  const detectedAgents = AGENT_HOOKS.filter((spec) => Boolean(statOf(join(root, spec.detectDir))?.isDirectory())).map((spec) => spec.id);

  if (alreadyIds.length > 0 || detectedAgents.length > 0) {
    const selected = new Set(alreadyIds);
    if (gitUsable) selected.add("git");
    for (const id of detectedAgents) selected.add(id);
    return [...selected];
  }
  return [
    ...(gitUsable ? ["git"] : []),
    ...DEFAULT_INTERACTIVE_AGENTS,
  ];
}

/**
 * Interactive multi-select picker and installer for `docaxioms hooks -i`.
 * Uses `searchMultiSelect` from `src/tui.mjs` and installs all chosen targets safely.
 */
export async function installHooksInteractive(
  root,
  profile,
  {
    terminal = Boolean(process.stdin.isTTY && process.stdout.isTTY),
    io = { input: process.stdin, output: process.stdout },
    env = process.env,
  } = {},
) {
  if (!terminal) {
    throw new Error("hooks -i requires an interactive terminal; pass --git and/or --agent <name|all> instead");
  }
  const inspected = inspectHooks(root, profile);
  const gitDesc = inspected.git.state === "own" || inspected.git.state === "no-git"
    ? `Git pre-commit & pre-push hooks (.git/hooks/*). Conflict: ${inspected.git.reasons.join("; ")}`
    : "Git pre-commit & pre-push hooks (.git/hooks/*): untracked local reminders that run docaxioms check.";

  const options = [
    {
      value: "git",
      name: "git",
      badge: badgeForGit(inspected.git),
      description: gitDesc,
      keywords: ["pre-commit", "pre-push", "git-hooks"],
    },
    ...AGENT_HOOKS.map((spec, idx) => {
      const status = inspected.agents[idx];
      const desc = status.state === "skipped"
        ? `${spec.description} Conflict: ${status.reason}`
        : spec.description;
      return {
        value: spec.id,
        name: spec.id,
        badge: badgeForAgent(status),
        description: desc,
        keywords: [spec.target, spec.file],
      };
    }),
  ];

  const chosen = await searchMultiSelect(
    {
      title: "Select hooks to install",
      foundLabel: "hook targets",
      options,
      initialSelected: defaultInteractiveSelection(root, inspected),
      selectAllDescription: "Select or clear all matching hook targets.",
      what: "hooks",
    },
    { input: io.input, output: io.output, env },
  );

  const wantGit = chosen.includes("git");
  const wantAgents = chosen.filter((id) => id !== "git");
  let gitResult = null;
  if (wantGit) {
    if (inspected.git.state === "no-git") {
      gitResult = { state: "skipped", folder: null, wrote: [], reasons: inspected.git.reasons };
    } else {
      gitResult = installHooks(root, profile);
    }
  }
  const agentResults = wantAgents.length ? installAgentHooks(root, profile, wantAgents) : [];
  return { selected: chosen, git: gitResult, agents: agentResults };
}

/** Formats concise user-facing summary lines for batch (`--agent`) and interactive (`-i`) hook runs. */
export function formatHooksSummary({ git: gitResult = null, agents = [] }, { includeDshNote = false } = {}) {
  const lines = [];
  if (!gitResult && agents.length === 0) {
    lines.push("no hooks selected; nothing was changed");
    return lines;
  }

  if (gitResult) {
    if (gitResult.state === "installed") {
      for (const file of gitResult.wrote) lines.push(`made ${file}`);
    } else if (gitResult.state === "already") {
      lines.push(`already installed: git (${HOOKS.join(" and ")} in ${gitResult.folder})`);
    } else if (gitResult.state === "own") {
      lines.push("skipped git: this repository has its own hooks or hooks setting");
      for (const reason of gitResult.reasons) lines.push(`  ${reason}`);
    } else if (gitResult.state === "skipped") {
      lines.push(`skipped git: ${gitResult.reasons.join("; ")}`);
    }
  }

  for (const result of agents) {
    if (result.state === "installed") {
      lines.push(`made ${result.target} (${result.agent})`);
    } else if (result.state === "merged") {
      lines.push(`updated ${result.target} (${result.agent})`);
    } else if (result.state === "already") {
      lines.push(`already installed: ${result.target} (${result.agent})`);
    } else {
      lines.push(`skipped ${result.agent}: ${result.reason}`);
    }
  }

  const writtenAgents = agents.filter((one) => one.state === "installed" || one.state === "merged");
  if (writtenAgents.length > 0) {
    lines.push(`Tracked project files: review and commit ${writtenAgents.map((one) => one.target).join(", ")}.`);
  }
  if (gitResult?.state === "installed") {
    lines.push("Untracked git hooks (.git/hooks/*): nothing to commit; run docaxioms hooks again in each new clone.");
  }

  if (writtenAgents.length > 0) {
    const trustLines = [];
    for (const one of writtenAgents) {
      const spec = AGENT_HOOK_MAP.get(one.agent);
      if (spec?.trust) {
        trustLines.push(`  - ${spec.id}: ${spec.trust}`);
      } else if (spec?.id === "opencode") {
        trustLines.push("  - opencode: no trust prompt needed (opencode 2.6+ loads project plugins automatically)");
      }
    }
    if (trustLines.length > 0) {
      lines.push("Next, in an interactive session:");
      lines.push(...trustLines);
    }
  }

  if (includeDshNote) {
    lines.push(`Note: ${DSH_PLUGIN_HINT}.`);
  }

  return lines;
}
