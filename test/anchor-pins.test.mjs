import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { check, gardenManifest, inspectPins, parseMarkdown, project, syncPins } from "../src/index.mjs";

const pin = (target) => `<!-- pin: ${target} -->`;
function inspect(text, target) {
  const docs = { "x.md": text, "y.md": pin(target) };
  return inspectPins({
    documentStatus: (file) => ({ status: Object.hasOwn(docs, file) ? "current" : "not-current" }),
    currentDocs: Object.keys(docs), markdown: (file) => parseMarkdown(docs[file]),
    inside: () => true, has: () => true, isFile: () => true, read: (file) => docs[file],
  }, (file) => file === "y.md")[0];
}

// Fixed v1 examples. Each spelling in a row has the same digest.
const samples = [
  ["7692c3ad3540", "one", "one\n# Next", "one\n<a id=\"next\"></a>\n# Next", "<a id=\"other\">one</a>", "one <!-- pin: x.md#a -->", "one <!-- pin: x.md#a@v1:12345678 -->", "one\n\n[r]: here", "<!-- pin: x.md#a -->\none", "<!-- pin: x.md#a -->\n\none", "one\n<!-- pin: src/a#L2 -->"],
  ["3fc4ccfe7458", "two"],
  ["21066d108d53", "one\ntwo", "one\n<!-- pin: x.md#a -->\ntwo"],
  ["f1687a1c91e7", "one\n\ntwo", "one\n\n\n\ntwo", "one\n\n<!-- pin: x.md#a -->\n\ntwo"],
  ["68f5b72929bb", "> one\n> two", "> one\n> <!-- pin: x.md#a -->\n> two"],
  ["9e0042ab9000", "- one\n  two", "- one\n  <!-- pin: x.md#a -->\n  two"],
  ["6e9d59fd33cd", "[one](x)", "[one](y)", "[one][r]\n# Next\n[r]: x", "[one][r]\n# Next\n[r]: y"],
  ["600aa751776e", "[two](x)"],
  ["3b316a0e5a8d", "![one](x \"title\")", "![one](y \"title\")"],
  ["6dbb43927423", "<https://one.com>"],
  ["ee6e1650aa54", "<https://two.com>"],
  ["a71a29fdb164", "one\n## Sub\ntwo"],
  ["cf0282673574", "one\n## Another\ntwo"],
  ["62736a9cba0e", "one\n## Sub\none"],
  ["9a65a667b62d", "<!-- one -->"],
  ["08edca3a0378", "<!-- two -->"],
  ["bd6414dd0baa", "<a href=\"x\">one</a>"],
  ["1ae84ac7d4fa", "`<!-- pin: x.md#a -->`"],
  ["8bfd0d0d6b92", "<!-- pin: x.md#a@bad -->"],
  ["9edfc17652b9", "~~~\none\ntwo\n~~~"],
  ["497d73540cdd", "~~~\none\n\ntwo\n~~~"],
  ["cac186bfb826", "~~~\none\n\n\ntwo\n~~~"],
  ["a856f17392f9", "~~~\none \ntwo\n~~~"],
  ["b9fea0a6a25f", "~~~\n<!-- pin: x.md#a -->\n~~~"],
  ["8156fad665d3", "~~~\n<!-- pin: x.md#a@v1:12345678 -->\n~~~"],
];
for (const [digest, ...variants] of samples) {
  for (const body of variants) {
    test(`v1 ${JSON.stringify(body)}`, () => {
      assert.equal(inspect(`# A\n${body}\n`, "x.md#a").actual, digest);
    });
  }
}
for (const [text, name] of [
  ["# A\r\none\r\n# B", "a"], ["\uFEFF# A\none", "a"], ["# Renamed\none", "renamed"],
  ['<a name="alias"></a>\n# A\none', "alias"], ['<a id="a@b"></a>\n\none', "a%40b"],
]) test(`v1 ${name} in ${JSON.stringify(text)}`, () => assert.equal(inspect(text, `x.md#${name}`).actual, "7692c3ad3540"));

for (const [suffix, status] of [
  ["#a", "unpinned"], ["#a@v1:7692C3AD", "ok"], ["#a@v1:7692c3ad3540", "ok"],
  ["#a@7692c3ad3540", "malformed"], ["#a@v1:", "malformed"], ["#a@v2:7692c3ad", "malformed"],
  ["#a@v1:" + "a".repeat(65), "malformed"], ["#a@v1:1234567", "malformed"], ["#a@b", "malformed"], ["#L1@v1:12345678", "malformed"],
  ["#gone", "missing-anchor"], ["#empty", "empty"], ["#dup", "ambiguous"], ["#a@v1:12345678", "changed"],
]) test(`pin ${suffix} is ${status}`, () => {
  assert.equal(inspect('# A\none\n# Empty\n# Dup\n\n<a id="DUP">other</a>', "x.md" + suffix).status, status);
});
test("code pin x.md", () => assert.equal(inspect("one\ntwo\n", "x.md").actual, "c3f9c8c283a2"));
test("code pin x.md#L1", () => assert.equal(inspect("one\ntwo\n", "x.md#L1").actual, "7692c3ad3540"));
test("code pin x.md#L1-L2", () => assert.equal(inspect("one\ntwo\n", "x.md#L1-L2").actual, "21066d108d53"));
test("code pin x.md#L1-2", () => assert.equal(inspect("one\ntwo\n", "x.md#L1-2").actual, "21066d108d53"));

function fixture(t, files) {
  const root = mkdtempSync(join(tmpdir(), "anchor-pins-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(files)) writeFileSync(join(root, file), text);
  return root;
}

for (const [why, before, now, moves] of [
  ["unique including aliases", '<a id="first"></a>\n# Old\none', '<a id="second"></a>\n# New\none', true],
  ["ambiguous before", '# Old\none\n# Other\n<a id="old">two</a>', "# New\none"],
  ["no baseline", null, "# New\none"],
  ["old still there", "# Old\none", "# Old\ntwo\n# New\none"],
  ["wrong old passage", "# Old\ntwo\n# Other\none", "# New\none"],
  ["twice before", "# Old\none\n# Other\none", "# New\none"],
  ["twice now", "# Old\none", "# New\none\n# Other\none"],
  ["ambiguous new name", "# Old\none", '# New\none\n# Other\n<a id="new">two</a>'],
  ["name reused", "# Old\none\n# New\ntwo", "# New\none"],
  ["changed", "# Old\none", "# New\ntwo"],
]) test(`relocate: ${why}`, (t) => {
  const original = pin("x.md#old@v1:7692c3ad");
  const root = fixture(t, { "x.md": now, "y.md": original });
  const p = project(root, {});
  p.baseline = () => before === null ? { state: "none" } : { state: "first", read: (file) => file === "x.md" ? before : undefined };
  const [change] = syncPins(p, { relocate: true });
  assert.equal(change.status, moves ? "moved" : why === "old still there" ? "updated" : "missing-anchor");
  assert.equal(readFileSync(join(root, "y.md"), "utf8"), moves ? original.replace("#old", "#new") : original);
});

test("gate, review, garden and wiring count the right pins", async (t) => {
  const root = fixture(t, {
    "x.md": "# A\none", "y.md": ["x.md#a@v1:00000000", "x.md#a", "gone.md#a", "s.js#a", "x.md#gone", "x.md#L2@00000000"].map(pin).join("\n"),
    "s.js": "x",
  });
  const profile = { codeExtensions: [".js"] };
  const results = await check(root, profile);
  const gate = results.find((one) => one.name.startsWith("pins are"));
  assert.equal(gate.level, "gate");
  assert.deepEqual(gate.findings.map((one) => one.code), ["pin-unpinned", "pin-missing", "pin-not-current", "pin-missing-anchor", "pin-changed"]);
  const aid = results.find((one) => one.name.startsWith("anchor pins match"));
  assert.equal(aid.level, "aid");
  assert.deepEqual(aid.findings.map((one) => one.line), [1]);
  assert.equal(gardenManifest(root, profile).descriptions.find((one) => one.file === "y.md").pins, 6);
});

test("a paragraph pinning a block in its own section makes no cycle", async (t) => {
  const root = fixture(t, { "x.md": `# A\n<a id="one">one</a>\n\ntwo ${pin("x.md#one")}` });
  const cycles = (await check(root, {})).find((one) => one.name.includes("cycle"));
  assert.equal(cycles.checked, 1);
  assert.equal(cycles.findings.length, 0);
});

test("two blocks pinning each other in one section make one cycle", async (t) => {
  const root = fixture(t, {
    "x.md": `# A\n<a id="one">one</a> ${pin("x.md#two")}\n\n<a id="two">two</a> ${pin("x.md#one")}`,
  });
  const cycles = (await check(root, {})).find((one) => one.name.includes("cycle"));
  assert.equal(cycles.findings.length, 1);
  assert.match(cycles.problems[0], /x.md:2.*x.md:4/);
});

test("a block and a subsection of its section that pin each other make one cycle", async (t) => {
  const root = fixture(t, {
    "x.md": `# A\n<a id="one">one</a>\n\n${pin("x.md#child")}\n\n## Child\ntwo\n\n${pin("x.md#one")}`,
  });
  const cycles = (await check(root, {})).find((one) => one.name.includes("cycle"));
  assert.equal(cycles.findings.length, 1);
  assert.match(cycles.problems[0], /x.md:4.*x.md:9/);
});

test("check and pin suggest relocation only for a hashed missing anchor before trying it", async (t) => {
  const root = fixture(t, { "x.md": "# New\none", "y.md": pin("x.md#old@v1:7692c3ad") + "\n" + pin("x.md#gone") });
  const gate = (await check(root, {})).find((one) => one.name.startsWith("pins are"));
  const p = project(root, {});
  for (const messages of [gate.problems, syncPins(p).map((change) => change.detail)]) {
    assert.match(messages[0], /docaxioms pin --relocate.*renamed heading.*base.*same passage/);
    assert.doesNotMatch(messages[1], /--relocate/);
  }
  assert.doesNotMatch(syncPins(p, { relocate: true })[0].detail, /--relocate/);
});

test("one aid per cycle including a child pinning its parent and a block with a sibling pin", async (t) => {
  const root = fixture(t, {
    "b.md": `# B\nb\n${pin("a.md#block")}\n`,
    "a.md": `# A\n<a id="block">one</a>\n\n${pin("b.md#b")}\n## Child\nx\n${pin("a.md#a")}\n`,
    "c.md": `${pin("c.md#c")}\n# C\nc\n${pin("c.md#child")}\n## Child\ny`,
  });
  const cycles = (await check(root, {})).find((one) => one.name.includes("cycle"));
  assert.equal(cycles.level, "aid");
  assert.equal(cycles.findings.length, 2);
  assert.match(cycles.problems[0], /a.md:4.*b.md:3/);
  assert.match(cycles.problems[1], /a.md:7/);
});

for (const scope of [["--file", "y.md"], ["--pin", "y.md:2"], ["--all"]]) test(`write ${scope}`, (t) => {
  const original = "\uFEFF# Y\r\n" + pin("x.md#a") + "\r\n" + pin("x.md#a@v1:00000000") + "\r\n";
  const root = fixture(t, { "docaxioms.json": "{}", "x.md": "# A\r\none\r\n# B", "y.md": original });
  const out = execFileSync(process.execPath, ["bin/docaxioms.mjs", "pin", "--root", root, "--write", ...scope], { encoding: "utf8" });
  assert.match(out, /x.md#a.*@v1:7692c3ad3540/);
  assert.match(out, /2 \| one/);
  const expected = original.replace("#a ", "#a@v1:7692c3ad3540 ");
  assert.equal(readFileSync(join(root, "y.md"), "utf8"), scope[0] !== "--file" ? expected : expected.replace("00000000", "7692c3ad3540"));
});

test("only current documents can supply passages, even when a code pin can read the file", (t) => {
  const root = fixture(t, { "y.md": ["old/x.md#a", "law/x.md#a", "law/x.md#L2", "old/x.md"].map(pin).join("\n") });
  for (const dir of ["old", "law"]) {
    mkdirSync(join(root, dir));
    writeFileSync(join(root, dir, "x.md"), "# A\none");
  }
  const p = project(root, { history: { dir: "old", banner: "Old", erratum: "Correction" }, core: { dir: "law" } });
  assert.deepEqual(inspectPins(p).map((one) => one.status), ["not-current", "not-current", "unpinned", "unpinned"]);
});

test("an empty passage cannot be filled and a missing document remains a missing path", (t) => {
  const text = "# Empty\n" + pin("x.md#empty") + "\n" + pin("gone.md#a");
  const root = fixture(t, { "x.md": text });
  const changes = syncPins(project(root, {}), { write: true, all: true });
  assert.deepEqual(changes.map((one) => one.status), ["empty", "missing"]);
  assert.equal(readFileSync(join(root, "x.md"), "utf8"), text);
});

test("pins alone can form a cycle even when there is no text to hash", async (t) => {
  const root = fixture(t, { "x.md": "# A\n" + pin("x.md#b") + "\n# B\n" + pin("x.md#a") });
  const results = await check(root, {});
  assert.equal(results.find((one) => one.name.includes("cycle")).findings.length, 1);
});

test("a line-like name never displaces a line range", () => {
  for (const suffix of ["L10", "L10-L30", "L10-30"]) {
    const { pin } = inspect(`<a id="${suffix}">one</a>`, "x.md#" + suffix);
    assert.equal(pin.startLine, 10);
    assert.equal(pin.endLine, suffix === "L10" ? 10 : 30);
  }
});
