// AD-45: the settings in src/session-start/, which give an agent the report of `docaxioms start` when a session starts.
// No agent is needed: the commands run as the agent runs them, and the scripts get a stand-in for the agent.
// Whether an agent still takes its format is not tested here.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { onboardingGuide } from "../src/manage.mjs";

const BIN = fileURLToPath(new URL("../bin/docaxioms.mjs", import.meta.url));
const SETTINGS = new URL("../src/session-start/", import.meta.url);
const POSIX = process.platform !== "win32";
const CARD = "# Now\n\nThe word of this stage is pelican.\n";
const read = (file) => readFileSync(new URL(file, SETTINGS), "utf8");

/** The hook in each JSON file, with the matcher that Claude Code and Codex keep beside it. */
function hooks() {
  const [claude, codex] = ["claude-code.json", "codex.json"].map((file) => JSON.parse(read(file)).hooks.SessionStart[0]);
  return { claude: { ...claude, ...claude.hooks[0] }, codex: { ...codex, ...codex.hooks[0] }, agy: JSON.parse(read("agy.json")).docaxioms.SessionStart[0] };
}

/** A folder whose name has a space, removed after the test. */
function temporary(t) {
  const top = realpathSync.native(mkdtempSync(join(tmpdir(), "docaxioms session-")));
  t.after(() => rmSync(top, { recursive: true, force: true }));
  return top;
}

/** Installs a docaxioms in the project at `root`: the shell script given, or a link to this repository's own. */
function install(root, script) {
  const bin = join(root, "node_modules", ".bin");
  mkdirSync(bin, { recursive: true });
  if (script) writeFileSync(join(bin, "docaxioms"), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
  else symlinkSync(BIN, join(bin, "docaxioms"));
}

/** Runs each command as its agent does, in a project in a git repository. `script` is as in `install`. */
function sessions(t, script) {
  const root = temporary(t);
  execFileSync("git", ["init", "-q", "-b", "main", root]);
  for (const dir of ["sub", ".agents"]) mkdirSync(join(root, dir));
  writeFileSync(join(root, "docaxioms.json"), JSON.stringify({ card: { file: "now.md" } }));
  writeFileSync(join(root, "now.md"), CARD);
  install(root, script);
  const { claude, codex, agy } = hooks();
  const sh = ({ command }, dir, env) => spawnSync("sh", ["-c", command], { cwd: join(root, dir), env: { ...process.env, ...env }, encoding: "utf8" });
  // Claude Code runs it in the folder that the session is in, which can be a subfolder.
  return { root, claude: sh(claude, "sub", { CLAUDE_PROJECT_DIR: root }), codex: sh(codex, "sub"), agy: sh(agy, ".agents") };
}

/** The report that each agent is given. A run that fails gives none, and agy drops an output that has any other key. */
function reports({ claude, codex, agy }) {
  assert.deepEqual([claude.status, codex.status, agy.status], [0, 0, 0]);
  const report = JSON.parse(agy.stdout).injectSteps[0].systemMessage.systemMessage;
  assert.deepEqual(JSON.parse(agy.stdout), { injectSteps: [{ systemMessage: { systemMessage: report } }] });
  return Object.entries({ claude: claude.stdout, codex: codex.stdout, agy: report });
}

test("session start: the guide's table gives each agent its files, and they hold what it reads besides the command", () => {
  const [, , ...rows] = onboardingGuide().split("\n## 8. ")[1].match(/^\|.*\|$/gm).map((line) => line.split("|").map((cell) => cell.trim()));
  const names = (cell) => [...cell.matchAll(/`([^`]+)`/g)].map(([, one]) => one);
  const files = rows.map(([, agent, file]) => [agent.split(" ")[0], ...names(file)]);
  assert.deepEqual(files, [["Claude", "claude-code.json"], ["Codex", "codex.json"], ["agy", "agy.json"], ["Pi", "pi.js"], ["dsh", "dsh.mjs", "dsh.yml"]]);
  assert.deepEqual(files.flatMap(([, ...own]) => own).sort(), readdirSync(SETTINGS).sort());
  // dsh.yml loads dsh.mjs from where the table puts it, and hands it a list of projects.
  const [script, patch] = names(rows.at(-1)[3]);
  const [, name] = read("dsh.yml").match(/^ +name: (\S+)$/m);
  assert.equal(posix.join(posix.dirname(patch), name), script);
  assert.match(read("dsh.yml"), /^( +)name: .+\n\1config:\n\1 +projects:\n\1 +- /m);
  const { claude, codex, agy } = hooks();
  assert.deepEqual([claude.matcher, codex.matcher], ["startup|resume|clear", "startup|resume|clear"]);
  assert.deepEqual([claude.timeout, codex.timeout, agy.timeout, codex.additionalContextLimit], [30, 30, 30, 5000]);
});

test("session start: the commands for Claude Code, Codex and agy give the report", { skip: !POSIX }, (t) => {
  for (const [agent, report] of reports(sessions(t))) assert.ok(report.includes(CARD), `${agent}: ${report}`);
});

test("session start: each command runs in the project's folder, and a long report comes whole", { skip: !POSIX }, (t) => {
  // More than the 64 KiB that a pipe holds, so a character is split between two reads.
  const long = "开工先看这份报告。".repeat(10_000);
  const { root, ...runs } = sessions(t, `printf '%s\\n' "$PWD" "$@" '${long}'`);
  const whole = [root, "start", "--root", root, long, ""].join("\n");
  for (const [agent, report] of reports(runs)) {
    assert.ok(report === whole, `${agent}: ${report.length} characters of ${whole.length}, from ${JSON.stringify(report.slice(0, 200))}`);
  }
});

test("session start: a run that fails gives no report", { skip: !POSIX }, (t) => {
  const { claude, codex, agy } = sessions(t, "exit 1");
  assert.ok(claude.status > 0 && codex.status > 0, `exit codes ${claude.status} and ${codex.status}`);
  assert.equal(agy.stdout, "");
});

test("session start: pi.js runs the command of the JSON files, in a new or resumed session only, and warns when it fails", async () => {
  const { default: extension } = await import("../src/session-start/pi.js");
  const folder = "/work/my project";
  const session = async (reason, result = { code: 0, stdout: "the report", stderr: "" }) => {
    const seen = { ran: [], sent: [], warned: [] };
    const on = {};
    extension({
      on: (event, run) => { on[event] = run; },
      exec: async (file, args, { cwd, timeout }) => { seen.ran.push([cwd, timeout, file, ...args]); return result; },
      sendMessage: ({ content }) => seen.sent.push(content),
    });
    await on.session_start({ reason }, { cwd: folder, ui: { notify: (...said) => seen.warned.push(said) } });
    return seen;
  };
  for (const { command } of Object.values(hooks())) {
    const [npx] = command.slice(command.indexOf("npx ")).split(" | ");
    const ran = [[folder, 30_000, ...npx.split(" ").map((word) => word === '"$PWD"' ? folder : word)]];
    for (const reason of ["startup", "new", "resume"]) assert.deepEqual(await session(reason), { ran, sent: ["the report"], warned: [] }, reason);
  }
  for (const reason of ["reload", "fork", "unknown"]) assert.deepEqual(await session(reason), { ran: [], sent: [], warned: [] }, reason);
  const { sent, warned } = await session("startup", { code: 1, stdout: "half a report", stderr: "it broke\n" });
  assert.deepEqual({ sent, warned }, { sent: [], warned: [["docaxioms start failed: it broke", "warning"]] });
});

test("session start: dsh.mjs runs only in a listed folder, only the docaxioms installed there, and throws nothing", { skip: !POSIX }, async (t) => {
  const { apply, inject } = await import("../src/session-start/dsh.mjs");
  const top = temporary(t);
  const trace = join(top, "ran");
  const [above, listed, below, bare, broken, gone] = ["a", "a/b", "a/b/c", "a/bare", "a/broken", "a/gone"].map((one) => join(top, one));
  for (const folder of [above, listed, below]) install(folder, `printf '%s\\n' "$PWD" "$@" | tee -a '${trace}'`);
  mkdirSync(bare);
  install(broken, "exit 1");
  const session = async (config, folder, { source = "startup", header = {}, host } = {}) => {
    const seen = { given: [], warned: 0 };
    const on = {};
    writeFileSync(trace, "");
    const services = { workingDirectory: { get: () => folder, host: () => host } };
    // As in dsh, a plugin has only the services that its `inject` names.
    const named = Object.fromEntries(inject.map((service) => [service, services[service]]));
    apply({ on: (event, run) => { on[event] = run; }, logger: { warn: () => { seen.warned++; } }, ...named }, config);
    await on["agent/created"]({ agent: { session: { header }, inject: ({ content }) => seen.given.push(content[0].text) }, source });
    return { ran: readFileSync(trace, "utf8"), ...seen };
  };
  const report = `${listed}\nstart\n--root\n${listed}\n`;
  const nothing = { ran: "", given: [], warned: 0 };
  // One path instead of a list: the path of the folder above is a part of it.
  for (const projects of [[listed], listed]) {
    for (const source of ["startup", "resume", "clear"]) assert.deepEqual(await session({ projects }, listed, { source }), { ran: report, given: [report], warned: 0 }, source);
    for (const folder of [above, below]) assert.deepEqual(await session({ projects }, folder), nothing, folder);
  }
  for (const config of [{}, undefined]) assert.deepEqual(await session(config, listed), nothing);
  const others = [{ source: "compact" }, { source: "unknown" }, { header: { origin: "subagent" } }, { host: { id: "other", cwd: listed } }];
  for (const other of others) assert.deepEqual(await session({ projects: [listed] }, listed, other), nothing, JSON.stringify(other));
  // `bare` has no docaxioms, and the folder above it has one.
  for (const folder of [bare, broken, gone]) assert.deepEqual(await session({ projects: [folder] }, folder), { ...nothing, warned: 1 }, folder);
  assert.deepEqual(await session({ projects: [listed] }, listed, { header: null }), { ...nothing, warned: 1 });
});
