// AD-45, AD-46: the hooks in src/agent-hooks/, which give an agent the report of `docaxioms start` when a session starts
// and what `docaxioms check` finds when it ends a turn, and `check --hook`, the command of the second one.
// No agent is needed: the commands run as the agent runs them, and the scripts get a stand-in for the agent.
// Whether an agent still takes its format is not tested here.
import assert from "node:assert/strict";
import childProcess, { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { onboardingGuide } from "../src/manage.mjs";

const REPO = fileURLToPath(new URL("..", import.meta.url));
const BIN = join(REPO, "bin", "docaxioms.mjs");
const HOOKS = new URL("../src/agent-hooks/", import.meta.url);
const POSIX = process.platform !== "win32";
const CARD = "# Now\n\nThe word of this stage is pelican.\n";
// What was measured in real sessions, so a change of a word is a change to measure again.
const REASON = "This is docaxioms' hook, not the user. `docaxioms check` fails. Fix only what your own changes in this session caused. "
  + "If someone else's changes caused it, or the work is not finished, change nothing and say so in one sentence. "
  + "Then repeat your full answer to the user, because only your last message is shown.";
const BROKEN = "docs/page.md: gone.md leads to a file that does not exist";
// Files get the time of the test and the first commit an old one: a session that began BEFORE saw the files change, one that began AFTER did not.
const HOUR = 3_600_000;
const BEFORE = Date.now() - HOUR;
const AFTER = Date.now() + HOUR;
const OLD = { GIT_AUTHOR_DATE: "2001-01-01T00:00:00Z", GIT_COMMITTER_DATE: "2001-01-01T00:00:00Z" };

const read = (file) => readFileSync(new URL(file, HOOKS), "utf8");

/** The two hooks in each JSON file, with the matcher that Claude Code and Codex keep beside a hook. */
function hooks() {
  const beside = (file) => {
    const { SessionStart: [start], Stop: [stop] } = JSON.parse(read(file)).hooks;
    return { start: { ...start, ...start.hooks[0] }, stop: { ...stop, ...stop.hooks[0] } };
  };
  const { SessionStart: [start], Stop: [stop] } = JSON.parse(read("agy.json")).docaxioms;
  return { claude: beside("claude-code.json"), codex: beside("codex.json"), agy: { start, stop } };
}

/** A folder whose name has a space, removed after the test. */
function temporary(t) {
  const top = realpathSync.native(mkdtempSync(join(tmpdir(), "docaxioms hooks-")));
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

/** A project with a stage card and a broken link, committed long ago, in the folder `under` of a git repository. */
function sample(t, under = "") {
  const top = join(temporary(t), "repo");
  const root = join(top, under);
  const put = (file, text, at = root) => {
    mkdirSync(dirname(join(at, file)), { recursive: true });
    writeFileSync(join(at, file), text);
  };
  const git = (args, env) => execFileSync("git", ["-C", top, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { env: { ...process.env, ...env }, stdio: "pipe" });
  put(".gitignore", "node_modules\n");
  put("docaxioms.json", JSON.stringify({ entries: ["README.md"], reachable: "^docs/", card: { file: "now.md" }, projectChecks: "checks.mjs" }));
  put("checks.mjs", "export default [];\n");
  put("README.md", "# p\n\n[now](now.md) [page](docs/page.md)\n");
  put("now.md", CARD);
  put("docs/page.md", "# Page\n\nSee [it](gone.md).\n");
  put("docs/old/note.txt", "a note\n");
  git(["init", "-q", "-b", "main"]);
  git(["add", "-A"]);
  git(["commit", "-qm", "x"], OLD);
  return { top, root, put, git };
}

/** The record of a session that began at `began`, as Claude Code keeps it, with `lines` in it. */
function record(t, began, ...lines) {
  const file = join(temporary(t), "session.jsonl");
  writeFileSync(file, [{ type: "user", timestamp: new Date(began).toISOString() }, { timestamp: new Date(began + HOUR / 2).toISOString() }, ...lines].map((one) => `${JSON.stringify(one)}\n`).join(""));
  return file;
}

/** What `check --hook` hands back for what an agent tells its hook, or "" for nothing. It always exits with 0. */
async function handedBack(root, input) {
  const run = promisify(childProcess.execFile)(process.execPath, [BIN, "check", "--hook", "--root", root]);
  run.child.stdin.end(JSON.stringify(input));
  const { stdout, stderr } = await run;
  assert.equal(stderr, "");
  assert.ok(stdout === "" || /^\{.*\}\n$/.test(stdout), `one line of JSON, or nothing: ${stdout}`);
  return stdout && JSON.parse(stdout);
}

/** The failures in what was handed back. */
const failures = (back) => (back === "" ? [] : back.reason.slice(`${REASON}\n\n`.length).split("\n"));
const listed = (...problems) => problems.map((one) => `- ${one}`);

test("check --hook: each of six reasons keeps it silent, and the same case without it speaks", async (t) => {
  const { root, put } = sample(t);
  put("docs/old/note.txt", "changed, and not committed\n");
  // A server in the background can run for the whole session: a shell in Claude Code, and what keeps `fullyIdle` false in agy.
  const claude = { transcript_path: record(t, BEFORE), stop_hook_active: false, background_tasks: [{ type: "shell" }, { type: "monitor" }] };
  const agy = { transcriptPath: record(t, BEFORE), continuationActive: false, terminationReason: "NO_TOOL_CALL", fullyIdle: false, conversationId: "one", rootConversationId: "one" };
  const program = { since: BEFORE, told: "" };
  const all = (inputs) => Promise.all(inputs.map((input) => handedBack(root, input)));
  for (const back of await all([claude, agy, program])) assert.deepEqual(failures(back), listed(BROKEN));
  const silent = {
    "a hook already continued this turn": [{ ...claude, stop_hook_active: true }, { ...agy, continuationActive: true }],
    "the turn is not over": [
      ...["USER_CANCELED", "MAX_INVOCATIONS", ""].map((terminationReason) => ({ ...agy, terminationReason })),
      ...["subagent", "workflow", "teammate", "cloud session"].map((type) => ({ ...claude, background_tasks: [{ type: "shell" }, { type }] })),
    ],
    "it is a subagent's turn": [{ ...agy, conversationId: "two" }],
    "there is no record of the session": [undefined, null, "", join(root, "gone.jsonl")].map((transcript_path) => ({ ...claude, transcript_path })),
    "nothing changed since the session began": [{ ...claude, transcript_path: record(t, AFTER) }, { ...program, since: AFTER }],
    "the session knows the failure": [{ ...claude, transcript_path: record(t, BEFORE, BROKEN) }, { ...program, told: listed(BROKEN)[0] }],
  };
  for (const [reason, inputs] of Object.entries(silent)) assert.deepEqual(await all(inputs), inputs.map(() => ""), reason);
});

test("check --hook: what goes back is the text that was measured and at most 20 failures, in the agent's own format", async (t) => {
  const { root, put } = sample(t);
  const back = { decision: "block", reason: `${REASON}\n\n- ${BROKEN}` };
  put("docs/old/note.txt", "changed\n");
  assert.deepEqual(await handedBack(root, { since: BEFORE }), back);
  // agy drops an output with any other key.
  assert.deepEqual(await handedBack(root, { since: BEFORE, terminationReason: "NO_TOOL_CALL" }), { ...back, decision: "continue" });
  // A command that exits at once gets two writes of 64 KiB into a pipe at most, so this much is cut unless it waits.
  const many = Array.from({ length: 24 }, (_, i) => `problem ${i + 1} ${"x".repeat(20_000)}`);
  const own = (...checks) => put("checks.mjs", `export default [${checks.map(([level, body]) => `{ name: "own", axioms: "A1", level: ${JSON.stringify(level)}, run: () => { ${body} } }`)}];\n`);
  own(["gate", `return ${JSON.stringify(many)};`]);
  assert.deepEqual(failures(await handedBack(root, { since: BEFORE })), [...listed(BROKEN, ...many.slice(0, 19)), "… and 5 more"]);
  // The same text once, an aid not at all, and a check that could not run.
  own(["gate", 'return ["twice"];'], ["gate", 'return ["twice"];'], ["aid", 'return ["only an aid"];'], ["aid", 'throw new Error("it broke");']);
  assert.deepEqual(failures(await handedBack(root, { since: BEFORE })), listed(BROKEN, "twice", "it broke"));
});

test("check --hook: what the project's own checks print goes to stderr, and stdout holds the answer or nothing", (t) => {
  const { root, put } = sample(t);
  put("docs/page.md", "# Page\n");
  const prints = (when) => `console.log("${when}: console.log"); process.stdout.write("${when}: write\\n");`;
  const run = (found) => {
    put("checks.mjs", `${prints("loading")}\nexport default [{ name: "own", axioms: "A1", run: () => { ${prints("running")} return ${JSON.stringify(found)}; } }];\n`);
    const { stdout, stderr } = spawnSync(process.execPath, [BIN, "check", "--hook", "--root", root], { input: JSON.stringify({ since: BEFORE }), encoding: "utf8" });
    return { stdout, stderr };
  };
  const stderr = "loading: console.log\nloading: write\nrunning: console.log\nrunning: write\n";
  assert.deepEqual(run(["it broke"]), { stdout: `${JSON.stringify({ decision: "block", reason: `${REASON}\n\n- it broke` })}\n`, stderr });
  assert.deepEqual(run([]), { stdout: "", stderr });
});

test("check --hook: a docaxioms.json that cannot be used is a failure, told once, and one that is not there is none", async (t) => {
  const { root, put } = sample(t);
  put("docaxioms.json", '{ "entries": ["README.md"] "reachable": "^docs/" }');
  const [one, ...rest] = failures(await handedBack(root, { since: BEFORE }));
  assert.match(one, /^- docaxioms\.json could not be read: .+JSON/);
  assert.deepEqual(rest, []);
  // Told by the hook, or seen by the agent that ran the check itself.
  const { stderr } = spawnSync(process.execPath, [BIN, "check", "--root", root], { encoding: "utf8" });
  assert.deepEqual([await handedBack(root, { since: BEFORE, told: one }), await handedBack(root, { since: BEFORE, told: stderr })], ["", ""]);
  put("docaxioms.json", "[]");
  assert.deepEqual(failures(await handedBack(root, { since: BEFORE })), listed("docaxioms.json: the profile must be a JSON object", "not run: docaxioms.json is not a JSON object"));
  rmSync(join(root, "docaxioms.json"));
  assert.equal(await handedBack(root, { since: BEFORE }), "");
});

test("check --hook: a commit or a deletion of the session counts as a change, an older one does not, and a doubt does", async (t) => {
  const { top, root, git } = sample(t);
  const speaks = async (input) => failures(await handedBack(root, input)).length > 0;
  assert.equal(await speaks({ since: BEFORE }), false, "clean, and the commit is old");
  // Its folder is gone too: what is left of the time is that of docs/.
  rmSync(join(root, "docs/old"), { recursive: true });
  assert.deepEqual([await speaks({ since: BEFORE }), await speaks({ since: AFTER })], [true, false], "deleted in the session, and before it");
  git(["checkout", "-q", "--", "."]);
  rmSync(join(root, "checks.mjs"));
  git(["checkout", "-q", "--", "."]);
  assert.equal(await speaks({ since: BEFORE }), false, "written again as it is in the commit");
  git(["commit", "-q", "--allow-empty", "-m", "of the session"]);
  assert.deepEqual([await speaks({ since: BEFORE }), await speaks({ since: AFTER })], [true, false], "committed in the session, and before it");
  // git keeps no part of a second.
  const second = Math.ceil(AFTER / 1000);
  git(["commit", "-q", "--allow-empty", "-m", "later"], { GIT_COMMITTER_DATE: `@${second} +0000` });
  assert.deepEqual([await speaks({ since: 1000 * second + 999 }), await speaks({ since: 1000 * second + 1000 })], [true, false], "committed in the second in which the session began, and in the one before");
  const untimed = record(t, BEFORE);
  writeFileSync(untimed, '{"type":"user"}\n');
  assert.equal(await speaks({ transcript_path: untimed }), true, "a record without a time");
  rmSync(join(top, ".git"), { recursive: true });
  assert.equal(await speaks({ since: AFTER }), true, "not in a git repository");
  git(["init", "-q", "-b", "main"]);
  assert.deepEqual([await speaks({ since: BEFORE }), await speaks({ since: AFTER })], [true, false], "a repository without a commit");
});

/** A project in which `check` fails with `found` and nothing else. */
function failing(t, found) {
  const { root, put } = sample(t);
  put("docs/page.md", "# Page\n");
  put("checks.mjs", `export default [{ name: "own", axioms: "A1", run: () => ${JSON.stringify(found)} }];\n`);
  return root;
}

test("check --hook: a failure is known however the record writes it", async (t) => {
  const json = JSON.stringify;
  const xml = (text, apostrophe = "&apos;") => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", apostrophe);
  const go = (text) => json(text).replace(/[<>&]/g, (one) => `\\u00${one.charCodeAt().toString(16)}`);
  const writings = [(text) => text, json, (text) => json(json(text)), (text) => json(xml(text)), (text) => json(xml(text, "&#39;")), go, (text) => go(xml(text)), (text) => json(go(xml(text)))];
  // As `check` prints a finding and an error, as the hook handed one back, and as `check --json` has it.
  const lines = [(one) => `       ${one}\n`, (one) => `       error: ${one}\n`, (one) => `fails.\n\n- ${one}\n- the next`, (one) => json([one, "the next"], null, 2)];
  const cases = writings.flatMap((write) => lines.map((line) => (one) => write(line(one))));
  const found = cases.map((_, i) => `"Release" ${i} <item> & 'b' \\ &lt; C:\\new\\u.md "1"\nmore\tof ${i}.`);
  const told = cases.map((write, i) => write(found[i])).join("\n");
  const root = failing(t, found);
  assert.deepEqual(await Promise.all([{ since: BEFORE, told }, { transcript_path: record(t, BEFORE, told) }].map((input) => handedBack(root, input))), ["", ""]);
});

test("check --hook: a failure is new when the record holds its words only in another text", async (t) => {
  const told = ['Expected "new foo"', 'Expected "foo bar"', "docs/README.md: a.md leads nowhere", "docs/b.md: too long by 12"];
  // The last one is what a missing record or a missing `told` would leave in a text.
  const found = ['Expected "foo"', "Expected foo", 'Expected "new"', "README.md: a.md leads nowhere", "docs/b.md: too long by 1", "undefined"];
  const root = failing(t, found);
  const inputs = [{ since: BEFORE, told: told.join("\n") }, { transcript_path: record(t, BEFORE, ...told) }];
  for (const back of await Promise.all(inputs.map((input) => handedBack(root, input)))) assert.deepEqual(failures(back), listed(...found));
});

test("check --hook: it checks the same project folder in the work tree that the agent is in", async (t) => {
  const { top, root, put, git } = sample(t, "sub/project");
  const tree = join(dirname(top), "tree");
  git(["worktree", "add", "-q", tree]);
  const there = join(tree, "sub/project");
  put("docs/page.md", "# Page\n\nSee [it](lost.md).\n", there);
  const other = sample(t);
  const lost = BROKEN.replace("gone", "lost");
  const found = (cwd) => handedBack(root, { since: BEFORE, cwd }).then(failures);
  for (const cwd of [tree, join(there, "docs")]) assert.deepEqual(await found(cwd), listed(lost), cwd);
  put("docs/old/note.txt", "changed\n");
  for (const cwd of [undefined, top, join(root, "docs"), other.root, dirname(top), join(top, "gone")]) assert.deepEqual(await found(cwd), listed(BROKEN), cwd);
  rmSync(join(there, "docaxioms.json"));
  assert.deepEqual(await found(tree), [], "a branch from before docaxioms");
});

test("check --hook: when it fails itself, it says so on stderr and exits with 0", (t) => {
  const { root } = sample(t);
  const run = (input) => spawnSync(process.execPath, [BIN, "check", "--hook", "--root", root], { input, encoding: "utf8" });
  for (const input of ["", "not JSON", "null"]) {
    const { status, stdout, stderr } = run(input);
    assert.deepEqual([status, stdout], [0, ""], input);
    assert.match(stderr, /^docaxioms check --hook failed: .+\n$/, input);
  }
});

/** Runs a command of each agent as the agent does, in a project in a git repository. `script` is as in `install`. */
function sessions(t, event, { script, installed = true, tells = {}, env } = {}) {
  const { root, put } = sample(t);
  for (const dir of ["sub", ".agents"]) mkdirSync(join(root, dir));
  put("docs/old/note.txt", "changed\n");
  if (installed) install(root, script);
  const sh = (agent, dir, own) => spawnSync("sh", ["-c", hooks()[agent][event].command], { cwd: join(root, dir), env: { ...process.env, ...env, ...own }, input: JSON.stringify(tells[agent]) ?? "", encoding: "utf8" });
  // Claude Code runs it in the folder that the session is in, which can be a subfolder.
  return { root, claude: sh("claude", "sub", { CLAUDE_PROJECT_DIR: root }), codex: sh("codex", "sub"), agy: sh("agy", ".agents") };
}

/** The report that each agent is given. A run that fails gives none, and agy drops an output that has any other key. */
function reports({ claude, codex, agy }) {
  assert.deepEqual([claude.status, codex.status, agy.status], [0, 0, 0]);
  const report = JSON.parse(agy.stdout).injectSteps[0].systemMessage.systemMessage;
  assert.deepEqual(JSON.parse(agy.stdout), { injectSteps: [{ systemMessage: { systemMessage: report } }] });
  return Object.entries({ claude: claude.stdout, codex: codex.stdout, agy: report });
}

test("agent hooks: the guide's table names each agent's file, and its example sets up the plugin for dsh", () => {
  const step = onboardingGuide().split("\n## 8. ")[1];
  const [, , ...rows] = step.match(/^\|.*\|$/gm).map((line) => line.split("|").map((cell) => cell.trim()));
  const files = rows.map(([, agent, file]) => [agent.split(" ")[0], ...(file.match(/(?<=`)[^`]+(?=`)/g) ?? [])]);
  assert.deepEqual(files, [["Claude", "claude-code.json"], ["Codex", "codex.json"], ["agy", "agy.json"], ["Pi", "pi.js"], ["dsh"], ["opencode", "opencode.js"]]);
  // The other two files are the plugin, which package.json declares.
  assert.deepEqual([...files.flatMap(([, ...own]) => own), "dsh.mjs", "dsh.yml"].sort(), readdirSync(HOOKS).sort());
  const { dsh } = JSON.parse(readFileSync(join(REPO, "package.json"), "utf8"));
  assert.equal(join(REPO, dsh.bundle.patch), fileURLToPath(new URL("dsh.yml", HOOKS)));
  assert.match(read("dsh.yml"), /^- insert:\n +- id: docaxioms\n +name: \.\/dsh\.mjs\n +config:\n +projects: \[\]\n$/);
  assert.match(step, /^```yaml\n- id: docaxioms\n  config:\n    projects:\n      - "\/.+"\n```$/m);
});

test("agent hooks: the JSON files hold what an agent reads besides the command", () => {
  const { claude, codex, agy } = hooks();
  // No matcher: a session gets the report however it starts.
  for (const { start, stop } of [claude, codex]) assert.deepEqual([start.matcher, stop.matcher], [undefined, undefined]);
  for (const { start, stop } of [claude, codex, agy]) assert.deepEqual([start.type, start.timeout, stop.type, stop.timeout], ["command", 30, "command", 60]);
  // Codex shows this as the hook's name.
  assert.deepEqual([codex.start.statusMessage, codex.stop.statusMessage], ["docaxioms start", "docaxioms check"]);
  assert.equal(codex.start.additionalContextLimit, 5000);
});

test("agent hooks: at the start of a session, the commands for Claude Code, Codex and agy give the report", { skip: !POSIX }, (t) => {
  for (const [agent, report] of reports(sessions(t, "start"))) assert.ok(report.includes(CARD), `${agent}: ${report}`);
});

test("agent hooks: each start command runs in the project's folder, and a long report comes whole", { skip: !POSIX }, (t) => {
  // More than the 64 KiB that a pipe holds, so a character is split between two reads.
  const long = "开工先看这份报告。".repeat(10_000);
  const { root, ...runs } = sessions(t, "start", { script: `printf '%s\\n' "$PWD" "$@" '${long}'` });
  const whole = [root, "start", "--root", root, long, ""].join("\n");
  for (const [agent, report] of reports(runs)) {
    assert.ok(report === whole, `${agent}: ${report.length} characters of ${whole.length}, from ${JSON.stringify(report.slice(0, 200))}`);
  }
});

test("agent hooks: a start that fails gives no report", { skip: !POSIX }, (t) => {
  const { claude, codex, agy } = sessions(t, "start", { script: "exit 1" });
  assert.ok(claude.status > 0 && codex.status > 0, `exit codes ${claude.status} and ${codex.status}`);
  assert.equal(agy.stdout, "");
});

test("agent hooks: at the end of a turn, each command runs the check in the project's folder on what the agent tells it", { skip: !POSIX }, (t) => {
  // The fields are those of each agent's documentation.
  const file = record(t, BEFORE);
  const tells = {
    claude: { transcript_path: file, hook_event_name: "Stop", stop_hook_active: false, background_tasks: [] },
    codex: { transcript_path: file, hook_event_name: "Stop", stop_hook_active: false, turn_id: "1" },
    agy: { transcriptPath: file, hookEventName: "Stop", executionNum: 0, terminationReason: "NO_TOOL_CALL", error: "", fullyIdle: true, continuationActive: false },
  };
  const { root, ...echo } = sessions(t, "stop", { script: 'printf "%s\\n" "$PWD" "$@"; cat', tells });
  for (const [agent, { status, stdout }] of Object.entries(echo)) assert.deepEqual([status, stdout], [0, `${root}\ncheck\n--hook\n${JSON.stringify(tells[agent])}`], agent);
  const real = sessions(t, "stop", { tells });
  for (const [agent, decision] of Object.entries({ claude: "block", codex: "block", agy: "continue" })) assert.deepEqual(JSON.parse(real[agent].stdout), { decision, reason: `${REASON}\n\n- ${BROKEN}` }, agent);
});

test("agent hooks: without docaxioms, the end of a turn neither fails nor speaks in Claude Code and Codex", { skip: !POSIX }, (t) => {
  // npx would run a copy in its cache, or a global one.
  const empty = temporary(t);
  const { claude, codex } = sessions(t, "stop", { installed: false, env: { npm_config_cache: join(empty, "cache"), npm_config_prefix: join(empty, "global") } });
  for (const { status, stdout, stderr } of [claude, codex]) {
    assert.deepEqual([status, stdout], [0, ""]);
    assert.match(stderr, /npm/);
  }
});

/** Runs `body` while each `execFile` gets the options that `change` makes of its own, and of the command. */
async function withOptions(change, body) {
  const real = childProcess.execFile;
  const custom = promisify.custom;
  childProcess.execFile = Object.assign(() => assert.fail("execFile without promisify"), { [custom]: (file, args, options) => real[custom](file, args, change(options, [file, ...args])) });
  syncBuiltinESMExports();
  try { return await body(); } finally {
    childProcess.execFile = real;
    syncBuiltinESMExports();
  }
}

/** How many ms `body` takes. */
async function time(body) {
  const from = performance.now();
  await body();
  return performance.now() - from;
}

/** pi.js in a stand-in for Pi, for a session in the folder `cwd` whose record is `file`. */
async function pi(cwd, file, start = { code: 0, stdout: "the report", stderr: "" }) {
  const { default: extension } = await import("../src/agent-hooks/pi.js");
  const seen = { ran: [], sent: [], warned: [] };
  const on = {};
  extension({
    on: (event, run) => { on[event] = run; },
    exec: async (program, args, { cwd: folder, timeout }) => { seen.ran.push([folder, timeout, program, ...args]); return start; },
    sendMessage: ({ content }, options) => seen.sent.push([content, options]),
  });
  const ctx = { cwd, sessionManager: { getSessionFile: () => file }, ui: { notify: (...said) => seen.warned.push(said) } };
  return { seen, fire: (type, event) => on[type]({ type, ...event }, ctx) };
}

test("agent hooks: pi.js gives the report when a session starts and after a compaction, and warns when it fails", async () => {
  const folder = "/work/my project";
  const session = async (type, event, start) => {
    const { seen, fire } = await pi(folder, undefined, start);
    await fire(type, event);
    return seen;
  };
  for (const { start: { command } } of Object.values(hooks())) {
    const [npx] = command.slice(command.indexOf("npx ")).split(" | ");
    const ran = [[folder, 30_000, ...npx.split(" ").map((word) => word === '"$PWD"' ? folder : word)]];
    for (const reason of ["startup", "new", "resume", "fork"]) assert.deepEqual(await session("session_start", { reason }), { ran, sent: [["the report", undefined]], warned: [] }, reason);
    // Pi can compact in the middle of a run, where a message starts a turn unless it says not to.
    for (const reason of ["manual", "threshold", "overflow"]) assert.deepEqual(await session("session_compact", { reason }), { ran, sent: [["the report", { triggerTurn: false }]], warned: [] }, reason);
  }
  // A reload keeps the session, and the report in it.
  assert.deepEqual(await session("session_start", { reason: "reload" }), { ran: [], sent: [], warned: [] });
  const { sent, warned } = await session("session_start", { reason: "startup" }, { code: 1, stdout: "half a report", stderr: "it broke\n" });
  assert.deepEqual({ sent, warned }, { sent: [], warned: [["docaxioms start failed: it broke", "warning"]] });
});

test("agent hooks: pi.js hands a failing check back once in a run, and leaves what other extensions add", { skip: !POSIX }, async (t) => {
  const { root, put } = sample(t);
  install(root);
  put("docs/old/note.txt", "changed\n");
  const entry = { type: "custom_message", customType: "docaxioms-check", content: `${REASON}\n\n- ${BROKEN}`, display: true };
  const theirs = { type: "custom", customType: "another extension" };
  const end = { outcome: "completed", entries: [theirs], continue: false };
  const { seen, fire } = await pi(root, record(t, BEFORE));
  // Not a finished run, or one that another extension already continues: the check waits for the end of the work.
  for (const other of [{ outcome: "error" }, { outcome: "aborted" }, { continue: true }]) assert.equal(await fire("agent_before_settle", { ...end, ...other }), undefined);
  // What the user asks for while a check runs is done in the same run, so a check that finds nothing is not the last one.
  put("docs/page.md", "# Page\n");
  assert.equal(await fire("agent_before_settle", end), undefined, "nothing fails");
  put("docs/page.md", "# Page\n\nSee [it](gone.md).\n");
  assert.deepEqual(await fire("agent_before_settle", end), { entries: [theirs, entry], continue: true });
  assert.equal(await fire("agent_before_settle", end), undefined, "again in the same run");
  await fire("agent_settled", {});
  assert.deepEqual(await fire("agent_before_settle", end), { entries: [theirs, entry], continue: true }, "in the next run");
  assert.deepEqual(seen.warned, []);
  // Nothing new, and a session that Pi keeps no file of.
  for (const file of [record(t, BEFORE, BROKEN), undefined]) assert.equal(await (await pi(root, file)).fire("agent_before_settle", end), undefined);
});

test("agent hooks: pi.js warns once in a session when the check fails or takes too long, and hands nothing back", { skip: !POSIX }, async (t) => {
  const { root } = sample(t);
  const end = { outcome: "completed", entries: [], continue: false };
  const ended = async (script, change = (options) => options) => {
    rmSync(join(root, "node_modules"), { recursive: true, force: true });
    install(root, script);
    const { seen, fire } = await pi(root, "x".repeat(1 << 20));
    await withOptions(change, async () => {
      for (let i = 0; i < 2; i++) {
        assert.equal(await fire("agent_before_settle", end), undefined);
        await fire("agent_settled", {});
      }
    });
    return seen.warned;
  };
  // It ends without reading its stdin, which holds more than a pipe does.
  const [[said, kind], ...more] = await ended("echo it broke >&2; exit 1");
  assert.match(said, /^docaxioms check failed: it broke/);
  assert.deepEqual([kind, more], ["warning", []]);
  let given;
  const took = await time(async () => {
    const late = await ended("sleep 20", (options) => { given = options.timeout; return { ...options, timeout: 500 }; });
    assert.deepEqual([given, late.length], [60_000, 1]);
  });
  assert.ok(took > 900 && took < 10_000, `two runs, each ended after its 500 ms: ${took}`);
});

/** dsh.mjs in a stand-in for dsh. A session is one of `session`, with its log in `events`; what the plugin steers and logs is in `seen`. */
async function dsh(config) {
  const { apply, inject } = await import("../src/agent-hooks/dsh.mjs");
  const on = {};
  const seen = { steered: [], warned: [] };
  const busy = {};
  const services = { workingDirectory: { get: ({ folder }) => folder, host: ({ host }) => host } };
  // As in dsh, a plugin has only the services that its `inject` names.
  const named = Object.fromEntries(inject.map((service) => [service, services[service]]));
  // What still runs for a session, as dsh tells: the session's own turn is always in it.
  const waterfall = async (event, { sessionId }, last) => (assert.equal(event, "workspace/session-activity"), [{ kind: "turn" }, ...busy[sessionId] ?? [], ...await last()]);
  apply({ waterfall, on: (event, run) => { on[event] = run; }, logger: { warn: (said) => seen.warned.push(said) }, ...named }, config);
  const live = () => new AbortController().signal;
  return {
    seen,
    session: (folder, { origin, host, running } = {}, events = [], id = randomUUID()) => (busy[id] = running, { id, folder, host, header: { createdAt: BEFORE, origin }, events, readEvents: async () => events }),
    /** The messages that enter a step, after the listener. */
    step: async (session, { step = 2, messages = ["asked"], kind = "enter", signal = live() } = {}) =>
      (await on["agent/pre-step"]({ agent: { session }, messages, turn: 1, step, signal }, async () => ({ kind, messages }))).messages,
    compacted: (session, error) => on["session/event"](session, { type: "compaction/end", data: { turn: 1, error } }),
    /** What is steered enters the session's log with the next step, and never when the user cancels before that. */
    stop: (session, turn, { signal = live(), canceled = false } = {}) => {
      const steer = (data) => {
        seen.steered.push(data.content[0].text);
        if (!canceled) session.events.push({ type: "user/message", data });
      };
      return on["agent/turn-stopping"]({ agent: { session, steer }, turn, signal });
    },
  };
}

test("agent hooks: dsh.mjs adds the report to a step once in a session, and again after a compaction", async (t) => {
  const { root } = sample(t);
  const { session, step, compacted, seen } = await dsh();
  const one = session(root);
  const gave = async (...args) => {
    const [asked, report, ...more] = await step(...args);
    assert.deepEqual([asked, more], ["asked", []]);
    if (report) assert.ok(report.role === "user" && report.source.kind === "docaxioms-start" && report.content[0].text.includes(CARD), JSON.stringify(report));
    return Boolean(report);
  };
  // A first step without messages makes no call, so the report waits.
  assert.deepEqual(await step(one, { step: 1, messages: [] }), []);
  assert.equal(await gave(one, { kind: "reject" }), false);
  assert.deepEqual([await gave(one, { step: 1 }), await gave(one)], [true, false]);
  assert.equal(await gave(session(root)), true, "another session");
  compacted(one, "it broke");
  assert.equal(await gave(one), false, "a compaction that failed");
  compacted(one);
  // In the middle of a turn a step can come without messages.
  const [report, ...more] = await step(one, { messages: [] });
  assert.ok(report.content[0].text.includes(CARD) && !more.length);
  assert.equal(await gave(one), false);
  assert.deepEqual(seen, { steered: [], warned: [] });
});

test("agent hooks: dsh.mjs gives no report to a subagent, on another host or without docaxioms.json, and keeps it after an abort", async (t) => {
  const { root } = sample(t);
  const { session, step, seen } = await dsh();
  for (const other of [session(root, { origin: "subagent" }), session(root, { origin: "side" }), session(root, { host: { id: "other" } }), session(dirname(root))]) assert.deepEqual(await step(other), ["asked"]);
  const one = session(root);
  const stopped = new AbortController();
  const aborted = step(one, { signal: stopped.signal });
  stopped.abort();
  assert.deepEqual(await aborted, ["asked"]);
  assert.deepEqual(seen.warned, []);
  assert.equal((await step(one)).length, 2, "the next step has it");
  // Too late, and not again: the next steps of the session do not wait for it.
  const two = session(root);
  let given;
  assert.deepEqual(await withOptions((options) => { given = options; return { ...options, timeout: 1 }; }, () => step(two)), ["asked"]);
  assert.deepEqual([given.timeout, Boolean(given.signal), seen.warned.length], [30_000, true, 1]);
  assert.match(seen.warned[0], /^docaxioms start failed: /);
  assert.deepEqual(await step(two), ["asked"]);
});

test("agent hooks: dsh.mjs tells each failure of a listed project once, whatever else fails", async (t) => {
  const { root, put } = sample(t);
  mkdirSync(join(root, "node_modules"));
  symlinkSync(REPO, join(root, "node_modules/docaxioms"), "junction");
  put("docs/old/note.txt", "changed\n");
  const { session, stop, seen } = await dsh({ projects: [root] });
  const one = session(root);
  await stop(one, 1);
  put("README.md", "# p\n\n[now](now.md) [page](docs/page.md) [new](new.md)\n");
  await stop(one, 1);
  assert.deepEqual(seen, { steered: [`${REASON}\n\n- ${BROKEN}`], warned: [] }, "once in a turn");
  await stop(one, 2);
  assert.deepEqual(seen.steered.slice(1), [`${REASON}\n\n- README.md: new.md leads to a file that does not exist`], "only what is new");
  await stop(one, 3);
  put("docs/page.md", "# Page\n");
  await stop(one, 4);
  assert.equal(seen.steered.length, 2, "both are left, and then one of them");
  // What the user asks for while a check runs is done in the same turn, so a check that finds nothing is not the last one.
  put("docs/page.md", "# Page\n\nSee [it](lost.md).\n");
  await stop(one, 4);
  assert.deepEqual(seen.steered.slice(2), [`${REASON}\n\n- ${BROKEN.replace("gone", "lost")}`], "later in the same turn");
  await stop(session(root), 1);
  assert.equal(seen.steered.length, 4, "another session");
});

test("agent hooks: dsh.mjs hands back only what the session's own log does not hold", async (t) => {
  const { root, put } = sample(t);
  mkdirSync(join(root, "node_modules"));
  symlinkSync(REPO, join(root, "node_modules/docaxioms"), "junction");
  put("docs/old/note.txt", "changed\n");
  const { session, stop, seen } = await dsh({ projects: [root] });
  // The agent ran the check itself, and left alone what the user's draft broke.
  const ran = { type: "tool/result", data: { message: { role: "tool", content: [{ type: "text", text: `FAIL links (A1): 1\n       ${BROKEN}\n` }] } } };
  await stop(session(root, {}, [ran]), 1);
  assert.deepEqual(seen, { steered: [], warned: [] });
  const one = session(root);
  await stop(one, 1, { canceled: true });
  await stop(one, 2);
  await stop(one, 3);
  assert.deepEqual(seen, { steered: Array(2).fill(`${REASON}\n\n- ${BROKEN}`), warned: [] }, "again after a cancel, and then not");
  // While a subagent is at work the check waits, and it comes when the session stops after that.
  const running = [{ kind: "subagent", items: [{ id: "child" }] }];
  const two = session(root, { running });
  await stop(two, 1);
  assert.equal(seen.steered.length, 2);
  running.length = 0;
  await stop(two, 2);
  assert.equal(seen.steered.length, 3);
});

test("agent hooks: dsh.mjs runs the check only in a listed folder, only the docaxioms installed there, and throws nothing", { skip: !POSIX }, async (t) => {
  const top = temporary(t);
  const trace = join(top, "ran");
  const own = (folder, body) => {
    mkdirSync(join(folder, "node_modules/docaxioms/bin"), { recursive: true });
    writeFileSync(join(folder, "node_modules/docaxioms/bin/docaxioms.mjs"), `import { readFileSync, writeFileSync } from "node:fs";\n${body}\n`);
  };
  const [above, one, below, bare, broken, slow, gone] = ["a", "a/b", "a/b/c", "a/bare", "a/broken", "a/slow", "a/gone"].map((name) => join(top, name));
  const tells = `writeFileSync(${JSON.stringify(trace)}, JSON.stringify([process.cwd(), process.argv.slice(2), readFileSync(0, "utf8")]));`;
  for (const folder of [above, one, below]) own(folder, tells);
  mkdirSync(bare);
  own(broken, "process.exit(1);");
  own(slow, "setInterval(() => {}, 1000);");
  const ended = async (projects, folder, { signal, ...other } = {}) => {
    rmSync(trace, { force: true });
    const { session, stop, seen } = await dsh(projects && { projects });
    await stop(session(folder, other), 1, { signal });
    return { ran: existsSync(trace) && JSON.parse(readFileSync(trace, "utf8")), warned: seen.warned.length };
  };
  const nothing = { ran: false, warned: 0 };
  // One path instead of a list: the path of the folder above is a part of it.
  for (const projects of [[one], one]) {
    assert.deepEqual(await ended(projects, one), { ran: [one, ["check", "--hook", "--root", one], JSON.stringify({ since: BEFORE, told: "[]" })], warned: 0 });
    for (const folder of [above, below]) assert.deepEqual(await ended(projects, folder), nothing, folder);
  }
  for (const projects of [undefined, []]) assert.deepEqual(await ended(projects, one), nothing);
  const subagent = [{ kind: "subagent", items: [{ id: "child" }] }];
  for (const other of [{ origin: "subagent" }, { origin: "side" }, { running: subagent }, { host: { id: "other", cwd: one } }]) assert.deepEqual(await ended([one], one, other), nothing, JSON.stringify(other));
  // A job can be a server that never ends, and a rewound session takes the place of the one it came from.
  for (const other of [{ origin: "rewind" }, { running: [{ kind: "job", items: [{ id: "server" }] }] }]) assert.ok((await ended([one], one, other)).ran, JSON.stringify(other));
  // `bare` has no docaxioms, and the folder above it has one.
  for (const folder of [bare, broken, gone]) assert.deepEqual(await ended([folder], folder), { ...nothing, warned: 1 }, folder);
  const stopped = new AbortController();
  const aborted = ended([slow], slow, { signal: stopped.signal });
  setTimeout(() => stopped.abort(), 300);
  assert.deepEqual(await aborted, nothing, "an abort");
  let given;
  assert.deepEqual(await withOptions((options) => { given = options; return { ...options, timeout: 500 }; }, () => ended([slow], slow)), { ...nothing, warned: 1 }, "too long");
  assert.deepEqual([given.timeout, Boolean(given.signal)], [60_000, true]);
});

/**
 * opencode.js, put into the project at `root`, in a stand-in for opencode. `step` and `idle` return what the plugin
 * added to the session. An error that leaves a hook ends the user's turn in opencode, and the test here.
 */
async function opencode(root) {
  const file = join(root, ".opencode/plugins/docaxioms.js");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, read("opencode.js"));
  const { default: plugin } = await import(pathToFileURL(file));
  const on = {};
  const sessions = new Map();
  const of = ({ sessionID }) => sessions.get(sessionID);
  await plugin.setup({
    // A session can be in a folder below the one that holds .opencode/.
    location: { directory: join(root, "docs") },
    session: {
      hook: async (name, run) => { on[name] = run; },
      get: async (input) => structuredClone(of(input).info ?? assert.fail("Session not found")),
      context: async (input) => of(input).messages,
      synthetic: async ({ sessionID, ...message }) => { sessions.get(sessionID).messages.push(message); },
    },
  });
  const added = async (name, sessionID, event) => {
    const { messages } = sessions.get(sessionID);
    const before = messages.length;
    await on[name]({ sessionID, ...event });
    messages.push(...(event.messages ?? []));
    return messages.slice(before);
  };
  return {
    /** A session in its second prompt: the first one ended at 1, and this one began at 2. */
    session: ({ messages = [], created = BEFORE, ...other } = {}, info = { ...other, time: { created, idle: 1, busy: 2 } }) => {
      sessions.set(`ses_${sessions.size}`, { messages, info });
      return `ses_${sessions.size - 1}`;
    },
    times: (sessionID, time) => Object.assign(sessions.get(sessionID).info.time, time),
    step: (sessionID, first = false) => added("experimental.step", sessionID, { first, messages: [] }),
    idle: (sessionID, ...background) => added("experimental.idle", sessionID, { background }),
    compact: async (sessionID) => {
      await on.compaction({ sessionID });
      sessions.get(sessionID).messages = [{ summary: "what was done" }];
    },
  };
}
/** What opencode does to a session's times when the user stops it, and then sends a prompt or takes back the last one. */
const STOPS = { stopped: { idle: 3 }, "a new prompt runs": { idle: 3, busy: 4 }, "the prompt is taken back": { busy: 1 } };
const NEXT = { idle: 5, busy: 6 };

/** Runs `body` for all entries at once, and waits for each: one that is left running would disturb the next test. */
async function forEach(entries, body) {
  const failed = (await Promise.allSettled(Object.entries(entries).map(body))).find(({ status }) => status === "rejected");
  if (failed) throw failed.reason;
}

test("agent hooks: opencode.js gives a session the report once, and again after a compaction", { skip: !POSIX }, async (t) => {
  const { root } = sample(t);
  install(root);
  const { session, step, compact, times } = await opencode(root);
  const gave = async (...args) => {
    const added = await step(...args);
    for (const { text, ...rest } of added) assert.ok(text.includes(CARD) && rest.description === "docaxioms start", JSON.stringify({ text, ...rest }));
    return added.length;
  };
  const one = session();
  assert.deepEqual([await gave(one, true), await gave(one), await gave(one, true)], [1, 0, 0], "this turn, and the next one");
  await compact(one);
  assert.deepEqual([await gave(one), await gave(one)], [1, 0], "in the middle of a turn");
  assert.deepEqual([await gave(session({ parentID: one }), true), await gave(session(), true)], [0, 1], "a subagent, and another session");
  await forEach(STOPS, async ([stop, time]) => {
    const two = session();
    const late = gave(two, true);
    times(two, time);
    assert.equal(await late, 0, stop);
    times(two, NEXT);
    assert.equal(await gave(two, true), 1, `${stop}, and then the next step`);
  });
});

test("agent hooks: opencode.js runs both commands in the folder that holds .opencode, and says why a report is missing", { skip: !POSIX }, async (t) => {
  const { root } = sample(t);
  install(root, "echo it broke >&2; exit 1");
  t.mock.method(console, "error", () => {});
  const { session, step, idle } = await opencode(root);
  const one = session();
  const ran = [];
  await withOptions((options, command) => { ran.push([command, options]); return options; }, async () => {
    assert.deepEqual(await step(one, true), [{ text: "docaxioms start failed: it broke", description: "docaxioms start failed" }]);
    assert.deepEqual([await step(one), await idle(one)], [[], []], "said once");
  });
  const folder = join(root, "/");
  const npx = ["npx", "--no-install", "--offline", "docaxioms"];
  assert.deepEqual(ran, [
    [[...npx, "start", "--root", folder], { cwd: folder, timeout: 30_000 }],
    [[...npx, "check", "--hook"], { cwd: folder, timeout: 60_000 }],
  ]);
});

test("agent hooks: opencode.js hands a failing check back once for each prompt, and tells each failure once", { skip: !POSIX }, async (t) => {
  const { root, put } = sample(t);
  install(root);
  const { session, step, idle, times } = await opencode(root);
  const page = (...links) => put("docs/page.md", `# Page\n\n${links.map((link) => `[it](${link})`).join(" ")}\n`);
  const back = (link) => ({ text: `${REASON}\n\n- docs/page.md: ${link} leads to a file that does not exist`, description: "docaxioms check" });
  page("gone.md");
  const one = session();
  const [shell, subagent, codemode] = ["shell", "subagent", "codemode"].map((kind) => ({ kind, sessionID: one }));
  // The last one is an agent that a subagent left at work.
  for (const work of [subagent, codemode, { ...subagent, sessionID: "ses_child" }]) assert.deepEqual(await idle(one, shell, work), [], JSON.stringify(work));
  const silent = { "a subagent": { parentID: one }, "nothing changed": { created: AFTER }, "told by an earlier process": { messages: [back("gone.md")] } };
  await forEach(silent, async ([reason, other]) => assert.deepEqual(await idle(session(other)), [], reason));
  assert.deepEqual(await idle(one, shell), [back("gone.md")]);
  page("gone.md", "lost.md");
  await step(one);
  assert.deepEqual(await idle(one), [], "again for the same prompt");
  await step(one, true);
  assert.deepEqual(await idle(one), [back("lost.md")], "the next prompt");
  await step(one, true);
  assert.deepEqual(await idle(one), [], "the session knows both");
  // What the user asks for while a check runs belongs to the same prompt, so a check that finds nothing is not the last one.
  const two = session();
  page();
  assert.deepEqual(await idle(two), [], "nothing fails");
  page("gone.md");
  assert.deepEqual(await idle(two), [back("gone.md")], "later for the same prompt");
  await forEach(STOPS, async ([stop, time]) => {
    const three = session();
    const late = idle(three);
    times(three, time);
    assert.deepEqual(await late, [], stop);
    times(three, NEXT);
    assert.deepEqual(await idle(three), [back("gone.md")], `${stop}, and then the end of the next prompt`);
  });
});

test("agent hooks: no error leaves a hook of opencode.js", { skip: !POSIX }, async (t) => {
  const { root, put } = sample(t);
  put("docs/old/note.txt", "changed\n");
  const said = t.mock.method(console, "error", () => {}).mock;
  const { session, step, idle } = await opencode(root);
  const gone = session({}, null);
  assert.deepEqual([await step(gone, true), await idle(gone)], [[], []]);
  assert.deepEqual(said.calls.map(({ arguments: [text] }) => text), Array(2).fill("docaxioms: Session not found"));
  // It ends without reading its stdin, which holds more than a pipe does.
  install(root, "echo it broke >&2; exit 1");
  assert.deepEqual(await idle(session({ messages: ["x".repeat(1 << 20)] })), []);
  assert.equal(said.calls.at(-1).arguments[0], "docaxioms: it broke");
  rmSync(join(root, "node_modules"), { recursive: true });
  install(root, "sleep 20");
  const took = await time(() => withOptions((options) => ({ ...options, timeout: 500 }), async () => {
    const [{ description }, ...more] = await step(session(), true);
    assert.deepEqual([description, more, await idle(session())], ["docaxioms start failed", [], []]);
  }));
  assert.ok(took > 900 && took < 10_000, `two runs, each ended after its 500 ms: ${took}`);
});
