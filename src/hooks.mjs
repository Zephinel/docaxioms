// Git hooks (AD-20, AD-26, AD-27, AD-28) and project-level coding-agent hooks (AD-45, AD-46).
// Git hooks write `pre-commit` and `pre-push` into git's own hooks folder without touching git config.
// Agent hooks install or safely merge packaged templates from src/agent-hooks/, never overwriting custom content
// or writing through symlinks, and enforcing mode authorization under balanced/delegated before writing anything.
import { accessSync, chmodSync, closeSync, constants, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, renameSync, rmdirSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { modeAuthorized } from "./authority.mjs";
import { git, inGitRepo } from "./git.mjs";
import { readProfile, refuseInvalid } from "./profile.mjs";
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
  let finalStat = null;
  for (let i = 0; i < parts.length; i += 1) {
    current = join(current, parts[i]);
    const st = statOf(current);
    if (!st) {
      return { ok: true, exists: false, fullPath: join(root, ...parts), stat: null };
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
    if (isLast) finalStat = st;
  }
  return { ok: true, exists: true, fullPath: join(root, ...parts), stat: finalStat };
}

/** Whether `root` is inside a git work tree and is not the work-tree top. */
function isGitSubfolder(root) {
  if (!inGitRepo(root)) return false;
  const real = realpathSync.native(root);
  const top = realpathSync.native(pathOf(git(real, ["rev-parse", "--show-toplevel"]).out, "the work tree"));
  return real !== top;
}

/** Canonical exact decimal representation of a valid JSON number token: `{ zero, neg, digits, exp }`. */
function canonicalDecimal(token) {
  const neg = token.startsWith("-");
  const body = neg ? token.slice(1) : token;
  const [mantissa, expStr] = body.split(/[eE]/);
  const [intPart, fracPart = ""] = mantissa.split(".");
  let digits = (intPart + fracPart).replace(/^0+/, "");
  if (!digits) return { zero: true, neg, digits: "0", exp: 0n };
  let exp = (expStr ? BigInt(expStr) : 0n) - BigInt(fracPart.length);
  let trailing = 0;
  while (trailing < digits.length && digits[digits.length - 1 - trailing] === "0") trailing += 1;
  if (trailing > 0) {
    digits = digits.slice(0, -trailing);
    exp += BigInt(trailing);
  }
  return { zero: false, neg, digits, exp };
}

/**
 * Verifies whether a JSON document can round-trip through `JSON.parse` + `JSON.stringify` without losing
 * duplicate object keys or altering numeric values (unsafe integers, overflows, underflows, precision loss, `-0`).
 */
export function canRoundTripLosslessly(rawText) {
  const len = rawText.length;
  let pos = 0;
  const skipWs = () => {
    while (pos < len) {
      const ch = rawText[pos];
      if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") pos += 1;
      else break;
    }
  };
  const scanString = () => {
    if (rawText[pos] !== '"') return null;
    const start = pos;
    pos += 1;
    while (pos < len) {
      const ch = rawText[pos];
      if (ch === "\\") {
        pos += 2;
        continue;
      }
      if (ch === '"') {
        pos += 1;
        return rawText.slice(start, pos);
      }
      if (ch.charCodeAt(0) < 0x20) return null;
      pos += 1;
    }
    return null;
  };
  const parseValue = () => {
    skipWs();
    if (pos >= len) return { ok: false, kind: "invalid-json", reason: "unexpected end of JSON" };
    const ch = rawText[pos];
    if (ch === "{") {
      pos += 1;
      skipWs();
      const keys = new Set();
      if (rawText[pos] === "}") {
        pos += 1;
        return { ok: true };
      }
      while (true) {
        skipWs();
        const rawKey = scanString();
        if (rawKey === null) return { ok: false, kind: "invalid-json", reason: "expected JSON object key" };
        let key;
        try { key = JSON.parse(rawKey); } catch { return { ok: false, kind: "invalid-json", reason: "invalid JSON string" }; }
        if (keys.has(key)) {
          return { ok: false, kind: "duplicate-key", reason: `duplicate JSON key ${JSON.stringify(key)}` };
        }
        keys.add(key);
        skipWs();
        if (rawText[pos] !== ":") return { ok: false, kind: "invalid-json", reason: "expected ':'" };
        pos += 1;
        const valRes = parseValue();
        if (!valRes.ok) return valRes;
        skipWs();
        if (rawText[pos] === ",") {
          pos += 1;
          continue;
        }
        if (rawText[pos] === "}") {
          pos += 1;
          return { ok: true };
        }
        return { ok: false, kind: "invalid-json", reason: "expected ',' or '}'" };
      }
    }
    if (ch === "[") {
      pos += 1;
      skipWs();
      if (rawText[pos] === "]") {
        pos += 1;
        return { ok: true };
      }
      while (true) {
        const valRes = parseValue();
        if (!valRes.ok) return valRes;
        skipWs();
        if (rawText[pos] === ",") {
          pos += 1;
          continue;
        }
        if (rawText[pos] === "]") {
          pos += 1;
          return { ok: true };
        }
        return { ok: false, kind: "invalid-json", reason: "expected ',' or ']'" };
      }
    }
    if (ch === '"') {
      const rawStr = scanString();
      if (rawStr === null) return { ok: false, kind: "invalid-json", reason: "unterminated JSON string" };
      try { JSON.parse(rawStr); } catch { return { ok: false, kind: "invalid-json", reason: "invalid JSON string" }; }
      return { ok: true };
    }
    if (rawText.startsWith("true", pos)) { pos += 4; return { ok: true }; }
    if (rawText.startsWith("false", pos)) { pos += 5; return { ok: true }; }
    if (rawText.startsWith("null", pos)) { pos += 4; return { ok: true }; }
    if (ch === "-" || (ch >= "0" && ch <= "9")) {
      const slice = rawText.slice(pos);
      const match = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/.exec(slice);
      if (!match) return { ok: false, kind: "invalid-json", reason: "invalid JSON number" };
      const rawNum = match[0];
      pos += rawNum.length;
      const num = Number(rawNum);
      if (!Number.isFinite(num)) {
        return { ok: false, kind: "lossy-number", reason: `number ${rawNum} overflows IEEE-754 double` };
      }
      const roundTripped = JSON.stringify(num);
      const a = canonicalDecimal(rawNum);
      const b = canonicalDecimal(roundTripped);
      if (a.zero !== b.zero || a.neg !== b.neg || a.digits !== b.digits || a.exp !== b.exp) {
        return { ok: false, kind: "lossy-number", reason: `number ${rawNum} cannot be rewritten losslessly` };
      }
      return { ok: true };
    }
    return { ok: false, kind: "invalid-json", reason: `unexpected token "${ch}"` };
  };

  const res = parseValue();
  if (!res.ok) return res;
  skipWs();
  if (pos !== len) return { ok: false, kind: "invalid-json", reason: "trailing characters after JSON value" };
  return { ok: true };
}

/** Writes a new file exclusively (`wx`, mode 0o644), unlinking any partial file on write error. */
export function writeNewFileSafe(root, relTarget, fullPath, bytes, { writeFn = writeFileSync } = {}) {
  mkdirSync(dirname(fullPath), { recursive: true });
  const recheck = checkPathSafety(root, relTarget);
  if (!recheck.ok) throw new Error(recheck.reason);
  if (recheck.exists) throw new Error(`${relTarget} appeared while docaxioms hooks was running; nothing was written`);
  const handle = openSync(fullPath, "wx", 0o644);
  let closed = false;
  try {
    writeFn(handle, bytes);
    closeSync(handle);
    closed = true;
  } catch (error) {
    if (!closed) {
      try { closeSync(handle); } catch { /* ignore close error */ }
    }
    try { unlinkSync(fullPath); } catch { /* best-effort cleanup */ }
    throw error;
  }
}

/**
 * Atomically replaces an existing verified regular file (`nlink === 1`) via an exclusive temp file
 * in the same directory, preserving permissions and re-verifying parent path safety, target identity,
 * and original bytes right before `renameSync`. Never opens the target with `O_TRUNC`.
 */
export function writeExistingFileAtomic(
  root,
  relTarget,
  fullPath,
  expectedStat,
  expectedBytes,
  nextText,
  { writeFn = writeFileSync, beforeRename = null } = {},
) {
  if (!expectedStat?.isFile() || expectedStat.nlink > 1) {
    throw new Error(`${relTarget} is not a single-link regular file; nothing was written`);
  }
  const tmp = `${fullPath}.${process.pid}.tmp`;
  const handle = openSync(tmp, "wx", 0o600);
  let closed = false;
  try {
    try {
      writeFn(handle, Buffer.from(nextText, "utf8"));
    } finally {
      closeSync(handle);
      closed = true;
    }
    chmodSync(tmp, expectedStat.mode & 0o777);
    if (beforeRename) beforeRename();
    const recheck = checkPathSafety(root, relTarget);
    if (!recheck.ok) throw new Error(recheck.reason);
    if (!recheck.exists) throw new Error(`${relTarget} disappeared while docaxioms hooks was running; nothing was written`);
    const curStat = lstatSync(fullPath);
    if (
      !curStat.isFile()
      || curStat.nlink !== 1
      || (expectedStat.ino !== 0 && curStat.ino !== expectedStat.ino)
      || (expectedStat.dev !== 0 && curStat.dev !== expectedStat.dev)
      || !readFileSync(fullPath).equals(expectedBytes)
    ) {
      throw new Error(`${relTarget} changed while docaxioms hooks was running; nothing was written`);
    }
    renameSync(tmp, fullPath);
  } catch (error) {
    if (!closed) {
      try { closeSync(handle); } catch { /* ignore close error */ }
    }
    rmSync(tmp, { force: true });
    throw error;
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

const CODEX_TOML_HOOKS_RE = /docaxioms|^\s*\[+\s*["']?hooks["']?(?:\s*\]|\s*\.)|^\s*["']?hooks["']?\s*(?:=|\.)/m;

/** Conservative check of `.codex/config.toml` that never follows symlinks and skips on any ambiguity or read error. */
function checkCodexConfigToml(root) {
  const tomlPath = join(root, ".codex", "config.toml");
  let tomlStat;
  try {
    tomlStat = statOf(tomlPath);
  } catch {
    return { ok: false, reason: ".codex/config.toml could not be inspected; configure Codex hooks manually from docaxioms hooks --print codex" };
  }
  if (!tomlStat) return { ok: true };
  if (!tomlStat.isFile()) {
    return { ok: false, reason: ".codex/config.toml is not a regular file; configure Codex hooks manually from docaxioms hooks --print codex" };
  }
  let tomlText;
  try {
    tomlText = readFileSync(tomlPath, "utf8");
  } catch {
    return { ok: false, reason: ".codex/config.toml could not be read; configure Codex hooks manually from docaxioms hooks --print codex" };
  }
  if (CODEX_TOML_HOOKS_RE.test(tomlText)) {
    return { ok: false, reason: ".codex/config.toml already configures hooks; add entries manually from docaxioms hooks --print codex" };
  }
  return { ok: true };
}

/** Plans (when `dryRun` is true) or installs/merges one agent hook target safely and idempotently. */
function runAgentHook(root, spec, { dryRun = false, inGit = true, subfolder = false } = {}) {
  if (subfolder) {
    return {
      agent: spec.id,
      target: spec.target,
      state: "skipped",
      reason: `project is in a subfolder of the repository; customize paths from docaxioms hooks --print ${spec.id}`,
    };
  }

  if (spec.id === "codex" && !inGit) {
    return {
      agent: spec.id,
      target: spec.target,
      state: "skipped",
      reason: "Codex hooks require a git work tree",
    };
  }

  const safety = checkPathSafety(root, spec.target);
  if (!safety.ok) {
    return { agent: spec.id, target: spec.target, state: "skipped", reason: safety.reason };
  }

  if (spec.id === "codex") {
    const tomlCheck = checkCodexConfigToml(root);
    if (!tomlCheck.ok) {
      return { agent: spec.id, target: spec.target, state: "skipped", reason: tomlCheck.reason };
    }
  }

  const rawBytes = agentHookContent(spec.id);
  const rawText = rawBytes.toString("utf8");

  if (!safety.exists) {
    if (!dryRun) writeNewFileSafe(root, spec.target, safety.fullPath, rawBytes);
    return { agent: spec.id, target: spec.target, state: "installed" };
  }

  const existingBytes = readFileSync(safety.fullPath);

  if (spec.kind === "standalone-file") {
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

  const existingText = existingBytes.toString("utf8");
  if (!Buffer.from(existingText, "utf8").equals(existingBytes)) {
    return {
      agent: spec.id,
      target: spec.target,
      state: "skipped",
      reason: `${spec.target} is not valid UTF-8; merge manually from docaxioms hooks --print ${spec.id}`,
    };
  }
  let existing;
  try {
    existing = JSON.parse(existingText);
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

  const lossless = canRoundTripLosslessly(existingText);
  if (!lossless.ok && lossless.kind === "duplicate-key") {
    return {
      agent: spec.id,
      target: spec.target,
      state: "skipped",
      reason: `${spec.target} contains duplicate keys or numbers that cannot be rewritten losslessly (${lossless.reason}); merge manually from docaxioms hooks --print ${spec.id}`,
    };
  }

  const mergeGuard = () => {
    if (!lossless.ok) {
      return {
        agent: spec.id,
        target: spec.target,
        state: "skipped",
        reason: `${spec.target} contains duplicate keys or numbers that cannot be rewritten losslessly (${lossless.reason}); merge manually from docaxioms hooks --print ${spec.id}`,
      };
    }
    if (safety.stat.nlink > 1) {
      return {
        agent: spec.id,
        target: spec.target,
        state: "skipped",
        reason: `${spec.target} has multiple hard links; update it manually from docaxioms hooks --print ${spec.id}`,
      };
    }
    return null;
  };

  const template = JSON.parse(rawText);

  if (spec.kind === "docaxioms-key-json") {
    if (isDeepStrictEqual(existing.docaxioms, template.docaxioms)) {
      return { agent: spec.id, target: spec.target, state: "already" };
    }
    if (existing.docaxioms === undefined) {
      const blocked = mergeGuard();
      if (blocked) return blocked;
      if (!dryRun) {
        const merged = { ...existing, docaxioms: template.docaxioms };
        writeExistingFileAtomic(root, spec.target, safety.fullPath, safety.stat, existingBytes, `${JSON.stringify(merged, null, 2)}\n`);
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
    const startExact = startArr.filter((entry) => isDeepStrictEqual(entry, tplStart));
    const stopExact = stopArr.filter((entry) => isDeepStrictEqual(entry, tplStop));

    if (
      startDoc.length === 1
      && stopDoc.length === 1
      && startExact.length === 1
      && stopExact.length === 1
    ) {
      return { agent: spec.id, target: spec.target, state: "already" };
    }

    if (startDoc.length === 0 && stopDoc.length === 0) {
      const blocked = mergeGuard();
      if (blocked) return blocked;
      if (!dryRun) {
        const merged = {
          ...existing,
          hooks: {
            ...existingHooks,
            SessionStart: [...startArr, structuredClone(tplStart)],
            Stop: [...stopArr, structuredClone(tplStop)],
          },
        };
        writeExistingFileAtomic(root, spec.target, safety.fullPath, safety.stat, existingBytes, `${JSON.stringify(merged, null, 2)}\n`);
      }
      return { agent: spec.id, target: spec.target, state: "merged" };
    }

    if (startDoc.length > 1 || stopDoc.length > 1) {
      return {
        agent: spec.id,
        target: spec.target,
        state: "skipped",
        reason: `${spec.target} already has multiple docaxioms hook entries; deduplicate manually (see docaxioms hooks --print ${spec.id})`,
      };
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

/** Builds a rich error carrying completed, failed, and not-attempted hook targets when a batch fails midway. */
function partialHooksError(error, completed, failedTarget, notAttempted) {
  const lines = [`hooks installation failed on ${failedTarget}: ${error.message}`];
  const hasCompleted = Boolean(completed.git) || completed.agents.length > 0;
  if (hasCompleted) {
    lines.push("completed before failure:");
    for (const line of formatHooksSummary(completed)) lines.push(`  ${line}`);
  } else {
    lines.push("completed before failure: none");
  }
  lines.push(`not attempted: ${notAttempted.length ? notAttempted.join(", ") : "none"}`);
  const wrapped = new Error(lines.join("\n"), { cause: error });
  wrapped.partial = {
    completed,
    failed: { target: failedTarget, message: error.message },
    notAttempted,
  };
  return wrapped;
}

/**
 * Installs selected Git and/or coding-agent hooks sequentially, reporting any already-completed targets,
 * the failing target, and unattempted targets if an unexpected error interrupts the run midway.
 */
export function installSelectedHooks(root, profile, { wantGit = false, wantAgents = [], skipNoGit = false } = {}) {
  const ids = wantAgents.length ? parseAgentSelection(wantAgents) : [];
  assertHooksAuthorized(root, profile);

  let gitResult = null;
  if (wantGit) {
    if (skipNoGit && !inGitRepo(root)) {
      gitResult = { state: "skipped", folder: null, wrote: [], reasons: [`${root} is not in a git work tree`] };
    } else {
      try {
        gitResult = installHooks(root, profile);
      } catch (error) {
        if (ids.length === 0) throw error;
        throw partialHooksError(error, { git: null, agents: [] }, "git", ids);
      }
    }
  }

  const completedAgents = [];
  if (ids.length > 0) {
    const inGit = inGitRepo(root);
    const subfolder = inGit ? isGitSubfolder(root) : false;
    for (let i = 0; i < ids.length; i += 1) {
      const id = ids[i];
      try {
        completedAgents.push(runAgentHook(root, AGENT_HOOK_MAP.get(id), { dryRun: false, inGit, subfolder }));
      } catch (error) {
        throw partialHooksError(error, { git: gitResult, agents: completedAgents }, id, ids.slice(i + 1));
      }
    }
  }

  return { git: gitResult, agents: completedAgents };
}

/**
 * Installs or safely merges project-level coding-agent hooks for `agents` in `root`.
 * Enforces mode authorization before writing anything and returns an array of per-agent results.
 */
export function installAgentHooks(root, profile, agents) {
  const ids = parseAgentSelection(agents);
  return installSelectedHooks(root, profile, { wantGit: false, wantAgents: ids }).agents;
}

/** Pre-inspects git hooks and all 5 coding-agent hooks without writing any file. */
export function inspectHooks(root, profile) {
  assertHooksAuthorized(root, profile);
  const gitPlan = planGitHooks(root);
  const inGit = gitPlan.state !== "no-git";
  const subfolder = inGit ? isGitSubfolder(root) : false;
  const agents = AGENT_HOOKS.map((spec) => runAgentHook(root, spec, { dryRun: true, inGit, subfolder }));
  return { git: gitPlan, agents };
}

/** Captures a target's current existence, file identity, and bytes for interactive TOCTOU verification. */
function snapshotAgentTarget(root, spec) {
  const safety = checkPathSafety(root, spec.target);
  if (!safety.ok) return { ok: false, reason: safety.reason };
  if (!safety.exists) return { ok: true, exists: false, bytes: null };
  try {
    return { ok: true, exists: true, bytes: readFileSync(safety.fullPath) };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

const sameAgentSnapshot = (a, b) => {
  if (a.ok !== b.ok) return false;
  if (!a.ok) return a.reason === b.reason;
  if (a.exists !== b.exists) return false;
  if (!a.exists) return true;
  return a.bytes.equals(b.bytes);
};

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
  const usableAgents = new Set(
    inspected.agents.filter((one) => one.state !== "skipped").map((one) => one.agent),
  );
  const alreadyIds = [
    ...(inspected.git.state === "already" ? ["git"] : []),
    ...inspected.agents.filter((one) => one.state === "already").map((one) => one.agent),
  ];
  const detectedDirs = AGENT_HOOKS.filter((spec) => Boolean(statOf(join(root, spec.detectDir))?.isDirectory())).map((spec) => spec.id);

  if (alreadyIds.length > 0 || detectedDirs.length > 0) {
    const selected = new Set(alreadyIds);
    if (gitUsable) selected.add("git");
    for (const id of detectedDirs) {
      if (usableAgents.has(id)) selected.add(id);
    }
    return [...selected];
  }
  return [
    ...(gitUsable ? ["git"] : []),
    ...DEFAULT_INTERACTIVE_AGENTS.filter((id) => usableAgents.has(id)),
  ];
}

/**
 * Interactive multi-select picker and installer for `docaxioms hooks -i`.
 * Uses `searchMultiSelect` from `src/tui.mjs`, re-verifies `docaxioms.json` and target states
 * after confirmation before writing, and installs all chosen targets safely.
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
  const initialMode = profile.autonomy ?? "direct";
  const inspected = inspectHooks(root, profile);
  const initialSnapshots = new Map(AGENT_HOOKS.map((spec) => [spec.id, snapshotAgentTarget(root, spec)]));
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

  if (chosen.length === 0) {
    return { selected: [], git: null, agents: [] };
  }

  // Re-read docaxioms.json strictly and re-inspect selected targets before writing anything (TOCTOU guard).
  const freshProfile = readProfile(root);
  refuseInvalid(freshProfile);
  assertHooksAuthorized(root, freshProfile);
  const freshMode = freshProfile.autonomy ?? "direct";
  if (freshMode !== initialMode) {
    throw new Error(`docaxioms.json autonomy mode changed from "${initialMode}" to "${freshMode}" while the prompt was open; nothing was written. Re-run docaxioms hooks -i`);
  }

  const freshInspected = inspectHooks(root, freshProfile);
  const changed = [];
  const wantGit = chosen.includes("git");
  const wantAgents = chosen.filter((id) => id !== "git");

  if (wantGit) {
    const before = inspected.git;
    const after = freshInspected.git;
    if (
      before.state !== after.state
      || before.folder !== after.folder
      || !isDeepStrictEqual(before.write, after.write)
      || !isDeepStrictEqual(before.reasons, after.reasons)
    ) {
      changed.push("git");
    }
  }
  const initialAgentsById = new Map(inspected.agents.map((one) => [one.agent, one]));
  const freshAgentsById = new Map(freshInspected.agents.map((one) => [one.agent, one]));
  for (const id of wantAgents) {
    const before = initialAgentsById.get(id);
    const after = freshAgentsById.get(id);
    const snapAfter = snapshotAgentTarget(root, AGENT_HOOK_MAP.get(id));
    if (
      !isDeepStrictEqual(before, after)
      || !sameAgentSnapshot(initialSnapshots.get(id), snapAfter)
    ) {
      changed.push(id);
    }
  }
  if (changed.length > 0) {
    throw new Error(`target state changed while the prompt was open (${changed.join(", ")}); nothing was written. Re-run docaxioms hooks -i`);
  }

  const { git: gitResult, agents: agentResults } = installSelectedHooks(root, freshProfile, {
    wantGit,
    wantAgents,
    skipNoGit: true,
  });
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
    lines.push(`Project hook files written (review and git add to commit): ${writtenAgents.map((one) => one.target).join(", ")}.`);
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
