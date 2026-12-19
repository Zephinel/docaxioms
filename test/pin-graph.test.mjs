import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { check, inspectPins, project, syncPins } from "../src/index.mjs";

const pin = (target) => `<!-- pin: ${target} -->`;
function fixture(t, files) {
  const root = mkdtempSync(join(tmpdir(), "pin-graph-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (file, text) => writeFileSync(join(root, file), text);
  const read = (file) => readFileSync(join(root, file), "utf8");
  for (const [file, text] of Object.entries({ "docaxioms.json": "{}", ...files })) put(file, text);
  const run = (command, ...args) => spawnSync(process.execPath, ["bin/docaxioms.mjs", command, "--root", root, ...args], { encoding: "utf8" });
  const write = (...args) => run("pin", "--write", ...args);
  const report = () => {
    const result = run("impact", "--json");
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout).pins;
  };
  return { root, read, put, run, write, report };
}

const chain = {
  "z.md": "# Z\none",
  "b.md": "# B\ntwo\n" + pin("z.md#z"),
  "a.md": "# A\nthree\n" + pin("b.md#b"),
};

test("a review stops at unchanged prose and continues after a prose edit", async (t) => {
  const { write, put, read, report, root } = fixture(t, chain);
  assert.equal(write("--all").status, 0);
  put("z.md", "# Z\nnew");
  assert.deepEqual(report().map(({ file, level, status, waits, review }) => [file, level, status, waits, review]), [
    ["b.md", 0, "changed", [], true], ["a.md", 1, "ok", ["b.md:3"], false],
  ]);
  const aid = (await check(root, {})).find((one) => one.name.startsWith("anchor pins match"));
  assert.equal(aid.findings.length, 1);
  assert.match(aid.problems[0], /--pin b.md:3$/);
  assert.equal(write("--pin", "a.md:3").status, 0);
  assert.equal(write("--file", "b.md").status, 0);
  assert.ok(report().every((one) => !one.review && !one.waits.length));
  put("b.md", read("b.md").replace("two", "edited"));
  assert.equal(write("--file", "b.md").status, 0);
  assert.equal(report().find((one) => one.review).file, "a.md");
});

test("only upstream pins written in this batch settle the chain", (t) => {
  const { write, root, read, report } = fixture(t, chain);
  assert.deepEqual(report().map(({ file, status, review }) => [file, status, review]), [["b.md", "unpinned", true], ["a.md", "unpinned", false]]);
  const only = write("--pin", "a.md:3");
  assert.equal(only.status, 1);
  assert.match(only.stdout, /waits a.md:3 b.md#b: first settle b.md:3/);
  assert.equal(read("a.md"), chain["a.md"]);
  assert.equal(write("--pin", "a.md:3", "--file", "b.md").status, 0);
  assert.deepEqual(inspectPins(project(root, {})).map((one) => one.status), ["ok", "ok"]);
});

test("an unnamed root holds both named pins, also through a matching middle pin", async (t) => {
  const { write, read, put, root } = fixture(t, { ...chain, "z.md": "# Z\none\n" + pin("source"), source: "x" });
  const both = write("--file", "a.md", "--file", "b.md");
  assert.equal(both.status, 1);
  assert.equal(both.stdout.match(/first settle z.md:3/g).length, 2);
  assert.equal(write("--all").status, 0);
  put("source", "y");
  put("b.md", read("b.md").replace("two", "updated"));
  const result = write("--pin", "a.md:3");
  assert.equal(result.status, 1);
  assert.match(result.stdout, /first settle z.md:3/);
  const aid = (await check(root, {})).find((one) => one.name.startsWith("anchor pins match"));
  assert.equal(aid.problems.length, 1);
  assert.match(aid.problems[0], /first settle z.md:3/);
});

test("a passage can have one pin written and another waiting for two roots", (t) => {
  const { write, report, read, run } = fixture(t, {
    ...chain, "b.md": "# B\ntwo\n" + pin("x") + "\n" + pin("y"), x: "x", y: "y",
    "a.md": chain["a.md"] + "\n" + pin("z.md#z"),
  });
  assert.deepEqual(report().find((one) => one.file === "a.md" && one.line === 3).waits, ["b.md:3", "b.md:4"]);
  assert.match(run("impact").stdout, /waiting for b.md:3\na.md#a[\s\S]*waiting for b.md:4\na.md#a/);
  const out = write("--file", "a.md", "--pin", "b.md:3");
  assert.equal(out.status, 1);
  assert.match(out.stdout, /first settle b.md:4/);
  assert.match(read("a.md"), /b.md#b -->\n<!-- pin: z.md#z@v1:/);
});

test("cycles wait only outside, and their downstream waits for the cycle", (t) => {
  const { write, report, put, run } = fixture(t, {
    ...chain, "z.md": "# Z\none\n" + pin("b.md#b") + "\n" + pin("source"), source: "x",
  });
  assert.equal(write("--file", "b.md", "--pin", "z.md:3").status, 1);
  assert.deepEqual(report().map((one) => one.level), [0, 1, 1, 2]);
  assert.ok(report().slice(1).every((one) => one.waits.join() === "z.md:4"));
  assert.equal(write("--all").status, 0);
  put("z.md", "# Z\nedited\n" + pin("b.md#b@v1:3fc4ccfe"));
  const pins = report();
  assert.deepEqual(pins[0].cycle, ["b.md:3", "z.md:3"]);
  assert.ok(pins[0].review && pins[1].review);
  assert.deepEqual(pins[2].waits, ["b.md:3"]);
  assert.match(run("impact").stdout, /review with group/);
  assert.equal(write("--file", "b.md").status, 0);
  assert.ok(report().every((one) => !one.waits.length && !one.review));
});

test("empty passages still form a cycle", (t) => {
  const { report } = fixture(t, { "x.md": "# X\n" + pin("y.md#y"), "y.md": "# Y\n" + pin("x.md#x") });
  for (const one of report()) {
    assert.equal(one.status, "empty");
    assert.deepEqual(one.cycle, ["x.md:2", "y.md:2"]);
    assert.deepEqual(one.waits, []);
  }
});

test("a block includes direct code pins in its file, a heading also includes children, neither includes siblings", (t) => {
  const { report, write } = fixture(t, {
    "x.md": ['# A', '<a id="block">one</a>', '', pin("x.md#L2"), pin("x.md#block"), "## Sub", "two", pin("y"), "# B", pin("y")].join("\n"),
    "p.md": pin("x.md#block") + "\n" + pin("x.md#a"), y: "y",
  });
  const p = report().filter((one) => one.file === "p.md");
  assert.deepEqual(p[0].waits, ["x.md:4"]);
  assert.deepEqual(p[1].waits, ["x.md:4", "x.md:8"]);
  assert.equal(write("--file", "p.md", "--pin", "x.md:4").status, 1);
  assert.match(write("--pin", "p.md:2").stdout, /x.md:5, x.md:8/);
});

test("relocation preserves the hash but follows the new target for waiting", (t) => {
  const { root, read } = fixture(t, {
    ...chain, "b.md": "# B\ntwo\n" + pin("z.md#old@v1:7692C3AD"),
    "z.md": "# Z\none\n" + pin("source@00000000"), source: "x",
  });
  const p = project(root, {});
  p.baseline = () => ({ state: "first", read: () => "# Old\none" });
  const changes = syncPins(p, { write: true, relocate: true, files: ["b.md", "a.md"] });
  assert.match(read("b.md"), /#z@v1:7692C3AD/);
  assert.equal(read("a.md"), chain["a.md"]);
  assert.deepEqual(changes.find((one) => one.file === "a.md").waits, ["z.md:3"]);
});

test("only covered upstream reads can fail a scoped write, before any edits", (t) => {
  const { root, read, put } = fixture(t, {
    ...chain, "b.md": chain["b.md"] + "\n# Other\n" + pin("locked.md#a"),
    "locked.md": "# A\none", "a.md": pin("z.md#z") + "\n" + pin("b.md#b"),
  });
  const run = () => {
    const p = project(root, {});
    const get = p.read;
    p.read = (file) => { if (file === "locked.md") throw new Error("locked"); return get(file); };
    return syncPins(p, { write: true, files: ["a.md"] });
  };
  assert.equal(run()[0].written, true);
  put("a.md", pin("z.md#z") + "\n" + pin("b.md#b"));
  put("b.md", "# B\ntwo\n" + pin("locked.md#a"));
  assert.throws(run, /locked/);
  assert.doesNotMatch(read("a.md"), /@/);
});

test("--all leaves stale and shifted pins, unless named, and fills new pins", (t) => {
  const { write, read } = fixture(t, {
    source: "two\none", "x.md": [pin("source#L1@7692c3ad"), pin("source@00000000"), pin("source")].join("\n"),
  });
  const all = write("--all");
  assert.equal(all.status, 0);
  assert.match(all.stdout, /shift .*#L1.*#L2/);
  assert.match(all.stdout, /stale .*@00000000/);
  assert.match(all.stdout, /pin --relocate/);
  assert.match(all.stdout, /--write --pin <doc>:<line>/);
  assert.match(read("x.md"), /#L1@7692c3ad -->\n.*@00000000 -->\n.*source@/);
  assert.equal(write("--all", "--pin", "x.md:1").status, 0);
  assert.match(read("x.md"), /#L2@7692c3ad -->\n.*@00000000/);
  assert.equal(write("--all", "--file", "x.md").status, 0);
  assert.doesNotMatch(read("x.md"), /00000000/);
});

test("following one check hint leaves the second mismatch alone", async (t) => {
  const { root, read, write } = fixture(t, { source: "one", "x.md": [pin("source@00000000"), pin("source@11111111"), pin("source")].join("\n") });
  const gate = (await check(root, {})).find((one) => one.name.startsWith("pins are"));
  assert.match(gate.problems[2], /--pin x.md:3$/);
  assert.equal(write(...gate.problems[0].split("--write ")[1].split(" ")).status, 0);
  assert.match(read("x.md"), /@11111111/);
  assert.doesNotMatch(read("x.md"), /@00000000/);
});

test("the two sides of a diamond share one root until a batch settles just one side", (t) => {
  const { report, write, read } = fixture(t, {
    source: "one", "z.md": "# Z\nroot\n" + pin("source"),
    "b.md": "# B\nleft\n" + pin("z.md#z") + "\n## Right\nright\n" + pin("z.md#z"),
    "a.md": pin("b.md#b"),
  });
  assert.deepEqual(report().at(-1).waits, ["z.md:3"]);
  const batch = write("--file", "z.md", "--pin", "b.md:3", "--file", "a.md");
  assert.equal(batch.status, 1);
  assert.match(batch.stdout, /first settle b.md:6/);
  assert.equal(read("a.md"), pin("b.md#b"));
  assert.equal(write("--all").status, 0);
  assert.ok(report().every((one) => one.status === "ok"));
});

test("review groups take their deepest level, then file and position", (t) => {
  const { run, report } = fixture(t, {
    source: "one", "z.md": "# Z\none\n" + pin("source#L1@7692c3ad"),
    "b.md": "# B\none\n" + pin("z.md#z@v1:7692c3ad") + "\n" + pin("source#L1@7692c3ad"),
    "a.md": "# A\n" + pin("source") + "\n" + pin("b.md#b"),
    "y.md": "# Y\n" + pin("z.md#z"), "c.md": "# Second\n" + pin("source") + "\n# First\n" + pin("source"),
  });
  assert.deepEqual(report().filter((one) => one.review).map((one) => one.level), [0, 0, 0, 1, 2]);
  const text = run("impact").stdout.split("3. Review now\n")[1].split("\n4.")[0];
  assert.deepEqual(text.split("\n").filter((line) => line && !line.startsWith(" ")), ["c.md#second", "c.md#first", "y.md#y", "a.md#a"]);
});

test("--all leaves a stale root and its waiting new pin alone, but writes an independent new pin", async (t) => {
  const { root, read, write } = fixture(t, {
    ...chain, "b.md": "# B\ntwo\n" + pin("z.md#z@v1:00000000"), "other.md": pin("z.md#z"),
  });
  const gate = (await check(root, {})).find((one) => one.name.startsWith("pins are"));
  assert.match(gate.problems[0], /first settle b.md:3/);
  const result = write("--all");
  assert.equal(result.status, 1);
  assert.match(result.stdout, /stale b.md:3/);
  assert.match(result.stdout, /waits a.md:3/);
  assert.match(read("other.md"), /@v1:/);
  assert.equal(read("a.md"), chain["a.md"]);
  assert.equal(write("--all", "--pin", "b.md:3").status, 0);
  assert.match(read("a.md"), /@v1:/);
});
