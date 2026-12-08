// Interactive init: the mode, then the documents folder, asked on injected streams; refusals before any question;
// flags; what each mode writes.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";
import { ABOUT, DOCS_QUESTION, MODE_QUESTION, Stopped, ask, initAnswers } from "../src/ask.mjs";
import { check } from "../src/check.mjs";
import { init } from "../src/manage.mjs";

// A question that is never answered fails the test instead of hanging it.
const LIMIT = { timeout: 20000 };
const UP = "\x1b[A";
const DOWN = "\x1b[B";
const CTRL_C = "\x03";
const CTRL_D = "\x04";

/** An injected terminal: what was written to it, and a way to type into it once something has been shown. */
function terminal({ columns = 80, env = {}, now } = {}) {
  const input = new PassThrough();
  const output = new PassThrough();
  // Like process.stdout, which a pipe into it never ends.
  output.end = () => output;
  output.columns = columns;
  output.rows = 24;
  let text = "";
  output.on("data", (chunk) => { text += chunk; });
  const shown = () => stripVTControlCharacters(text);
  // What was shown, read as the words it shows: the menu wraps its lines to the width of the window.
  const flat = (words) => words.replace(/\s+/g, " ");
  const has = (what) => flat(shown()).includes(flat(what));
  // Waits until `what` has been shown, at least `times` times, so that keys reach the question meant.
  const until = async (what, times = 1) => {
    for (let waited = 0; flat(shown()).split(flat(what)).length - 1 < times; waited += 5) {
      if (waited > 5000) throw new Error(`never shown: ${what}\n${shown()}`);
      await new Promise((done) => setTimeout(done, 5));
    }
  };
  // No TERM from the machine running the tests: the menu is what is tested unless said.
  return { io: { input, output, env, ...(now ? { now } : {}) }, input, output, raw: () => text, shown, has, until };
}

const settled = (promise) => promise.then((value) => ({ value }), (error) => ({ error }));
const ended = (error, interrupted) => error instanceof Stopped && error.exitCode === (interrupted ? 130 : 1);

const inProject = (name, run) => test(name, LIMIT, async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-ask-"));
  try { await run({ root, at: (file) => join(root, file) }); } finally { rmSync(root, { recursive: true, force: true }); }
});
const files = (root) => readdirSync(root, { recursive: true }).sort().map((file) => [file, statSync(join(root, file)).isFile() ? readFileSync(join(root, file), "utf8") : "/"]);

test("init asks the mode first, then the documents folder, and folds the menu to one line", LIMIT, async () => {
  const term = terminal();
  const answers = ask(term.io, { mode: true, docs: true });
  await term.until("Suits:");
  assert.equal(term.shown().includes(DOCS_QUESTION), false);
  term.input.write(DOWN);
  await term.until(ABOUT.balanced.split("\n")[0]);
  term.input.write("\r");
  await term.until(DOCS_QUESTION);
  term.input.write("notes\r");
  assert.deepEqual(await answers, { mode: "balanced", docs: "notes" });
  assert.ok(term.shown().indexOf(MODE_QUESTION) < term.shown().indexOf(DOCS_QUESTION));
  assert.match(term.shown(), /Mode: balanced\n/);
});

test("Enter takes direct and the default folder; the arrows move the cursor and the explanation with it", LIMIT, async () => {
  const term = terminal();
  const answers = ask(term.io, { mode: true, docs: true });
  await term.until("Suits:");
  // The cursor starts on direct, and is a > whether or not there is colour.
  assert.match(term.shown(), /> direct/);
  assert.ok(term.has(ABOUT.direct.split("\n")[0]));
  assert.equal(term.has(ABOUT.balanced.split("\n")[0]), false);
  term.input.write(DOWN);
  await term.until(ABOUT.balanced.split("\n")[0]);
  term.input.write(DOWN);
  await term.until(ABOUT.delegated.split("\n")[0]);
  term.input.write(UP);
  await term.until(ABOUT.balanced.split("\n")[0], 2);
  term.input.write(UP);
  await term.until(ABOUT.direct.split("\n")[0], 2);
  term.input.write("\r");
  await term.until(DOCS_QUESTION);
  term.input.write("\r");
  assert.deepEqual(await answers, { mode: "direct", docs: undefined });

  const down = terminal();
  const chosen = ask(down.io, { mode: true });
  await down.until("Suits:");
  down.input.write(`${DOWN}${DOWN}\r`);
  assert.deepEqual(await chosen, { mode: "delegated" });
});

test("the \\n of a \\r\\n that chose the mode does not answer the folder, in one chunk or two; a \\n that comes later does", LIMIT, async () => {
  // A clock that stands still: every key comes at once, as readline reads a \r\n.
  for (const split of [false, true]) {
    const term = terminal({ now: () => 0 });
    const answers = ask(term.io, { mode: true, docs: true });
    await term.until("Suits:");
    if (split) {
      term.input.write("\r");
      await term.until(DOCS_QUESTION);
      term.input.write("\n");
      await term.until(DOCS_QUESTION, 2);
    } else {
      term.input.write("\r\n");
      await term.until(DOCS_QUESTION);
    }
    term.input.write("notes\r");
    assert.deepEqual(await answers, { mode: "direct", docs: "notes" }, `split: ${split}`);
  }
  // A clock on which each key comes a second after the last: the \n is an Enter of its own.
  let at = 0;
  const late = terminal({ now: () => (at += 1000) });
  const answers = ask(late.io, { mode: true, docs: true });
  await late.until("Suits:");
  late.input.write("\r");
  await late.until(DOCS_QUESTION);
  late.input.write("\n");
  assert.deepEqual(await answers, { mode: "direct", docs: undefined });
});

test("an answer and the end of the input in one moment: the answer counts", LIMIT, async () => {
  const menu = terminal();
  const mode = ask(menu.io, { mode: true });
  await menu.until("Suits:");
  menu.input.end(`${DOWN}\r`);
  assert.deepEqual(await mode, { mode: "balanced" });
  const folder = terminal();
  const docs = ask(folder.io, { docs: true });
  await folder.until(DOCS_QUESTION);
  folder.input.end("notes\r");
  assert.deepEqual(await docs, { docs: "notes" });
});

test("Ctrl-C stops either question with 130, and the end of the input with 1; the folder is not asked after the menu stops", LIMIT, async () => {
  for (const [key, interrupted] of [[CTRL_C, true], [CTRL_D, false], [null, false]]) {
    const term = terminal();
    const answers = settled(ask(term.io, { mode: true, docs: true }));
    await term.until("Suits:");
    if (key === null) term.input.end(); else term.input.write(key);
    const { error } = await answers;
    assert.ok(ended(error, interrupted), `${JSON.stringify(key)} at the menu: ${error?.message}`);
    assert.equal(term.shown().includes(DOCS_QUESTION), false);

    const second = terminal();
    const both = settled(ask(second.io, { mode: true, docs: true }));
    await second.until("Suits:");
    second.input.write("\r");
    await second.until(DOCS_QUESTION);
    second.input.write("not");
    await second.until("not");
    if (key === null) second.input.end(); else second.input.write(key === CTRL_D ? `\x15${key}` : key);
    const stopped = await both;
    assert.ok(ended(stopped.error, interrupted), `${JSON.stringify(key)} at the folder: ${stopped.error?.message}`);
  }
});

// The library draws again only at the next key, not when the window is resized.
test("a narrow window wraps the menu to its width, and after a resize the next drawing uses the new width", LIMIT, async () => {
  const term = terminal({ columns: 30 });
  const answers = ask(term.io, { mode: true });
  await term.until("Suits:");
  const widest = () => Math.max(...term.shown().split(/\r?\n/).map((line) => line.length));
  assert.ok(widest() <= 30, `${widest()}`);
  term.output.columns = 50;
  const before = term.raw().length;
  term.input.write(DOWN);
  await term.until("the stack is new to you");
  const after = stripVTControlCharacters(term.raw().slice(before)).split(/\r?\n/).map((line) => line.length);
  assert.ok(Math.max(...after) <= 50 && Math.max(...after) > 30, `${Math.max(...after)}`);
  term.input.write("\r");
  assert.deepEqual(await answers, { mode: "balanced" });
});

test("TERM=dumb gets a numbered list and lines the terminal reads itself, and asks again after an answer that is no mode", LIMIT, async () => {
  const dumb = () => terminal({ env: { TERM: "dumb" } });
  const term = dumb();
  const answers = ask(term.io, { mode: true, docs: true });
  await term.until("Mode, 1-3");
  for (const [index, mode] of ["direct", "balanced", "delegated"].entries()) assert.match(term.shown(), new RegExp(`(?:^|\\n)${index + 1}\\. ${mode}\\n`));
  // Every explanation is shown at once, every line is shorter than a window of 80 columns, and nothing is drawn.
  for (const about of Object.values(ABOUT)) assert.ok(term.has(about));
  assert.ok(term.shown().split("\n").every((line) => line.length < 80));
  term.input.write("9\n");
  await term.until("Mode, 1-3", 2);
  assert.match(term.shown(), /"9" is not one of/);
  term.input.write("2\n");
  await term.until(DOCS_QUESTION);
  term.input.write("\n");
  assert.deepEqual(await answers, { mode: "balanced", docs: undefined });
  assert.doesNotMatch(term.raw(), /\x1b/);

  for (const [typed, mode] of [["\n", "direct"], ["delegated\n", "delegated"]]) {
    const again = dumb();
    const one = ask(again.io, { mode: true });
    await again.until("Mode, 1-3");
    again.input.write(typed);
    assert.deepEqual(await one, { mode }, typed);
  }
  // There Ctrl-C reaches the process as a signal, and Ctrl-D ends the input.
  for (const [stop, interrupted] of [[() => process.emit("SIGINT"), true], [(input) => input.end(), false]]) {
    for (const [at, before] of [["Mode, 1-3", ""], [DOCS_QUESTION, "2\n"]]) {
      const stopped = dumb();
      const result = settled(ask(stopped.io, { mode: true, docs: true }));
      await stopped.until("Mode, 1-3");
      if (before) stopped.input.write(before);
      await stopped.until(at);
      stop(stopped.input);
      assert.ok(ended((await result).error, interrupted), `${interrupted} at ${at}`);
      if (!before) assert.equal(stopped.shown().includes(DOCS_QUESTION), false);
    }
  }
  assert.equal(process.listenerCount("SIGINT"), 0);
});

test("with NO_COLOR the menu has no colour and still shows its cursor", LIMIT, () => {
  const script = `
    import { PassThrough } from "node:stream";
    import { ask } from ${JSON.stringify(new URL("../src/ask.mjs", import.meta.url).href)};
    const input = new PassThrough(), output = new PassThrough();
    output.end = () => output;
    let text = "";
    output.on("data", (chunk) => { text += chunk; });
    let step = 0;
    output.on("data", () => {
      // A key is typed once what it answers is shown, after the drawing is done.
      if (step === 0 && text.includes("Suits:")) { step = 1; setImmediate(() => input.write("\\x1b[B")); }
      if (step === 1 && text.includes("new to you")) { step = 2; setImmediate(() => input.write("\\r")); }
    });
    const answers = ask({ input, output, env: {} }, { mode: true });
    console.log(JSON.stringify({ answers: await answers, text }));`;
  const run = (env) => JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", script], { encoding: "utf8", env: { ...process.env, FORCE_COLOR: undefined, NO_COLOR: undefined, NODE_DISABLE_COLORS: undefined, ...env } }));
  const colour = /\x1b\[(?:3\d|9\d|1|2)m/;
  const plain = run({ NO_COLOR: "1", TERM: "xterm-256color" });
  assert.deepEqual(plain.answers, { mode: "balanced" });
  assert.doesNotMatch(plain.text, colour);
  assert.match(stripVTControlCharacters(plain.text), /> balanced/);
  // The same terminal without NO_COLOR has colour, so the first run tells something.
  assert.match(run({ TERM: "xterm-256color" }).text, colour);
});

inProject("init refuses before any question, and asks only for what no flag names", async ({ root, at }) => {
  const asked = async (values, terminalToo = true) => {
    const term = terminal();
    const said = [];
    const result = settled(initAnswers(root, values, { terminal: terminalToo, io: term.io, say: (line) => said.push(line) }));
    // Whatever is asked is answered with Enter, once it is shown.
    let done = false;
    result.then(() => { done = true; });
    const answered = new Set();
    for (let waited = 0; !done; waited += 5) {
      if (waited > 5000) throw new Error(`no answer after 5 s: ${term.shown()}`);
      for (const question of [MODE_QUESTION, DOCS_QUESTION]) {
        if (!answered.has(question) && term.has(question)) { answered.add(question); term.input.write("\r"); }
      }
      await new Promise((wait) => setTimeout(wait, 5));
    }
    return { ...(await result), shown: term.shown(), said, answered: answered.size };
  };
  // Refused: nothing is shown, nothing asked.
  for (const [values, pattern] of [
    [{ mode: "loose" }, /--mode is direct, balanced or delegated, not "loose"/],
    [{ mode: "Direct" }, /not "Direct"/],
    [{ docs: "../out" }, /documents folder/],
    [{ core: "a b" }, /core folder/],
    // The default folder cannot go with this core folder, so it is not offered.
    [{ core: "docs" }, /cannot be in docs\//],
    [{ defaults: true, mode: "direct" }, /-d takes direct/],
    [{ defaults: true, docs: "docs" }, /-d takes the default folder/],
  ]) {
    const { error, shown, said } = await asked(values);
    assert.match(error?.message ?? "", pattern, JSON.stringify(values));
    assert.equal(shown, "", JSON.stringify(values));
    assert.deepEqual(said, []);
  }
  writeFileSync(at("docaxioms.json"), "{}\n");
  const refused = await asked({});
  assert.match(refused.error.message, /already has a docaxioms\.json/);
  assert.equal(refused.shown, "");
  rmSync(at("docaxioms.json"));

  // At a terminal: each flag skips its own question; -d skips both.
  const cases = [
    [{}, 2, { mode: "direct", docs: undefined }],
    [{ mode: "delegated" }, 1, { mode: "delegated", docs: undefined }],
    [{ docs: "notes" }, 1, { mode: "direct", docs: "notes" }],
    [{ mode: "balanced", docs: "notes" }, 0, { mode: "balanced", docs: "notes" }],
    [{ defaults: true }, 0, { mode: "direct", docs: undefined }],
  ];
  for (const [values, count, expected] of cases) {
    const { value, answered, shown, said } = await asked(values);
    assert.deepEqual(value, { ...expected, core: "docaxioms" }, JSON.stringify(values));
    assert.equal(answered, count, JSON.stringify(values));
    assert.equal(shown.includes(MODE_QUESTION), values.mode === undefined && !values.defaults, JSON.stringify(values));
    assert.deepEqual(said, []);
  }
  // With no terminal: nothing is asked or waited for, and what was taken is said, unless -d asks for quiet.
  for (const [values, lines] of [[{}, ["mode", "documents folder"]], [{ mode: "balanced" }, ["documents folder"]], [{ docs: "notes" }, ["mode"]], [{ defaults: true }, []]]) {
    const { value, shown, said } = await asked(values, false);
    assert.equal(shown, "");
    assert.deepEqual(said.map((line) => line.split(":")[0]), lines, JSON.stringify(values));
    assert.equal(value.mode, values.mode ?? "direct");
  }
});

inProject("each mode writes only its autonomy, and leaves the decisions as the template has them", async ({ root, at }) => {
  const made = {};
  for (const mode of ["direct", "balanced", "delegated"]) {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(root);
    made[mode] = init(root, "c1", { mode });
    const profile = JSON.parse(readFileSync(at("docaxioms.json"), "utf8"));
    assert.equal(profile.autonomy, mode === "direct" ? undefined : mode);
    assert.equal(readFileSync(at("docs/decisions.md"), "utf8"), readFileSync(new URL("../templates/docs/decisions.md", import.meta.url), "utf8"));
    // Until the owner records the mode, a project outside direct fails on purpose: no decision takes it in.
    const failing = (await check(root, profile)).filter((one) => one.level !== "aid" && one.problems.length).map((one) => one.name);
    assert.equal(failing.some((name) => /mode/i.test(name)), mode !== "direct", `${mode}: ${failing}`);
  }
  assert.deepEqual(made.balanced, made.direct);
  assert.deepEqual(made.delegated, made.direct);
  assert.throws(() => init(root, "c1", { mode: "loose" }), /not "loose"/);
});

inProject("a project's own decisions stay word for word, and a refused or failed init writes nothing, in any mode", async ({ root, at }) => {
  mkdirSync(at("docs"));
  const own = "# Decisions\n\n| Id | What was asked | What was decided | Status | Landing |\n|---|---|---|---|---|\n| D-1 | Ours | Kept | active | [x](x.md) |\n";
  for (const mode of ["direct", "balanced", "delegated"]) {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(at("docs"), { recursive: true });
    writeFileSync(at("docs/decisions.md"), own);
    init(root, "c1", { mode });
    assert.equal(readFileSync(at("docs/decisions.md"), "utf8"), own, mode);
    assert.equal(JSON.parse(readFileSync(at("docaxioms.json"), "utf8")).autonomy, mode === "direct" ? undefined : mode);
  }

  for (const mode of ["direct", "balanced", "delegated"]) {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(at("docs/README.md"), { recursive: true });
    const before = files(root);
    assert.throws(() => init(root, "c1", { mode }), /is a folder, but init would make a file there/);
    assert.deepEqual(files(root), before, mode);
    if (process.platform === "win32" || process.getuid?.() === 0) continue; // a read-only folder must stop the writing
    rmSync(root, { recursive: true, force: true });
    mkdirSync(at("docs/history"), { recursive: true });
    const locked = files(root);
    chmodSync(at("docs/history"), 0o555);
    try {
      assert.throws(() => init(root, "c1", { mode }), /EACCES|permission/);
      assert.deepEqual(files(root), locked, mode);
    } finally { chmodSync(at("docs/history"), 0o755); }
  }
});

test("the CLI takes --mode, says how the mode takes effect, and refuses it with -d or for update", LIMIT, () => {
  const base = mkdtempSync(join(tmpdir(), "docaxioms-cli-mode-"));
  try {
    const pkg = join(base, "pkg");
    for (const part of ["bin", "src", "core", "templates", "package.json"]) cpSync(new URL(`../${part}`, import.meta.url), join(pkg, part), { recursive: true });
    symlinkSync(fileURLToPath(new URL("../node_modules", import.meta.url)), join(pkg, "node_modules"));
    const run = (...args) => execFileSync(process.execPath, [join(pkg, "bin/docaxioms.mjs"), ...args], { cwd: base, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const failed = (...args) => { try { run(...args); } catch (error) { return error; } assert.fail(args.join(" ")); };
    for (const name of ["one", "two", "three", "four"]) mkdirSync(join(base, name));
    const said = run("init", "one", "--mode", "balanced");
    assert.equal(JSON.parse(readFileSync(join(base, "one/docaxioms.json"), "utf8")).autonomy, "balanced");
    assert.match(said, /^documents folder: docs\//m);
    assert.doesNotMatch(said, /^mode: direct/m);
    assert.doesNotMatch(said, /run: /);
    assert.match(said, /mode balanced is written in docaxioms\.json and takes effect once a decision of the owner records it; until then the check fails\. How: cd \.\/one && npx --no-install docaxioms onboard --guide/);
    const plain = run("init", "two");
    assert.match(plain, /^mode: direct \(nothing to ask with no terminal; choose another with --mode/m);
    assert.match(plain, /run: cd \.\/two && npx --no-install docaxioms check/);
    assert.equal(JSON.parse(readFileSync(join(base, "two/docaxioms.json"), "utf8")).autonomy, undefined);
    for (const args of [["init", "three", "--mode", "loose"], ["init", "three", "-d", "--mode", "direct"], ["update", "one", "--mode", "direct"]]) {
      const error = failed(...args);
      assert.equal(error.status, 1);
      assert.equal(error.stdout, "", args.join(" "));
      assert.match(error.stderr, /not "loose"|-d takes direct|only for init/, args.join(" "));
    }
    assert.deepEqual(readdirSync(join(base, "three")), []);
    // With -d: direct and docs/, and nothing said about either.
    const quiet = run("init", "four", "-d");
    assert.doesNotMatch(quiet, /^mode:|documents folder/m);
    assert.equal(existsSync(join(base, "four/docs/README.md")), true);
  } finally { rmSync(base, { recursive: true, force: true }); }
});
