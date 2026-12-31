import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/index.mjs";

const history = { dir: "old", banner: "Old", erratum: "Correction", base: "main" };
const decisions = { file: "d.md", id: "D-" };
const pin = (target) => `<!-- pin: ${target} -->`;
const decision = "| D-1 | why | yes | active | [here](a.md) |\n";
function fixture(t, profile, files) {
  const root = mkdtempSync(join(tmpdir(), "impact-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (file, text) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  const configure = (settings) => put("docaxioms.json", JSON.stringify(settings));
  const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" });
  git("init", "-q", "-b", "main");
  const commit = () => {
    git("add", "-A");
    git("-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "base");
  };
  configure(profile);
  for (const [file, text] of Object.entries(files)) put(file, text);
  commit();
  const run = (...args) => spawnSync(process.execPath, ["bin/docaxioms.mjs", "impact", "--root", root, ...args], { encoding: "utf8" });
  const output = (...args) => {
    const result = run(...args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  const report = (...args) => JSON.parse(output("--json", ...args));
  return { root, put, configure, git, commit, run, output, report };
}

test("every column distinguishes a clean comparison from changes, with stable output and no writes", async (t) => {
  const profile = {
    history, decisions, codeExtensions: [".js"], core: { dir: "law" }, ignore: ["ignored"],
    codeToDocs: [{ code: "mapped.js", docs: "guide.md" }],
  };
  const { root, put, report, output, git } = fixture(t, profile, {
    "d.md": decision, "mapped.js": "1", "guide.md": "guide", "gone.js": "1", "used.js": "one",
    "a.md": "# A\none\n" + pin("used.js#L1@7692c3ad"), "b.md": pin("a.md#a@v1:7692c3ad"),
  });
  const clean = report();
  assert.equal(clean.header.head, git("rev-parse", "HEAD").trim());
  assert.equal(clean.header.dirty, false);
  assert.equal(clean.header.defaultBase.base, clean.header.head);
  assert.equal(clean.header.workingTree, true);
  assert.equal(clean.header.defaultBase.degraded, null);
  assert.deepEqual(clean.header.defaultBase.notes, []);
  assert.ok(clean.pins.every((one) => !one.action && !one.review && !one.waits.length));
  for (const key of ["decisions", "maintenance", "unregistered", "lastPinRemoved"]) assert.deepEqual(clean[key], { compared: true, items: [] });
  assert.deepEqual(clean.mappings, { compared: true, findings: [], notes: [] });

  rmSync(join(root, "gone.js"));
  for (const file of ["new.js", "law/l.js", "old/o.js", "ignored/i.js", "mapped.js", "used.js"]) put(file, "two");
  put("d.md", decision.replace("yes", "no") + decision.replace("D-1", "D-2"));
  put("a.md", "# A\none\n" + pin("used.js#L1@00000000"));
  put("broken.md", pin("lost"));
  const tree = () => [git("status", "--porcelain"), git("diff"), readFileSync(join(root, "broken.md"), "utf8")];
  const before = tree();
  const json = output("--json");
  const text = output();
  assert.equal(output(), text);
  assert.equal(output("--json"), json);
  assert.deepEqual(tree(), before);
  const result = JSON.parse(json);
  assert.equal(result.header.dirty, true);
  assert.equal(result.pins.find((one) => one.file === "broken.md").action, "manual");
  assert.deepEqual(result.pins[0], {
    file: "a.md", line: 3, target: "used.js#L1", status: "changed", passage: { anchor: "a", first: 1, last: 3 },
    level: 0, cycle: null, waits: [], action: null, review: true,
  });
  assert.deepEqual(result.pins.at(-1).waits, ["a.md:3"]);
  assert.deepEqual(result.pins.at(-1).passage, { anchor: null, first: 1, last: 1 });
  assert.deepEqual(result.decisions.items.map(({ id, change, targets }) => [id, change, targets]), [
    ["D-1", "changed", ["a.md"]], ["D-2", "added", ["a.md"]],
  ]);
  const aid = (await check(root, profile)).find((one) => one.name.startsWith("code changed"));
  assert.deepEqual(result.mappings.findings, aid.findings);
  assert.equal(aid.findings.length, 1);
  assert.deepEqual(result.unregistered.items, ["gone.js", "new.js"]);
  assert.doesNotMatch(text, /gone\.js|new\.js/);
  assert.match(text, /6\. [^\n]+\n2\n/);
  assert.deepEqual(result.maintenance.items, [{ file: "a.md", anchor: "a", line: 1, change: "hash" }]);
});

test("direct prose compares the root, references defined elsewhere, repeated targets and hashes, ignoring shifts and renamed sections", (t) => {
  const page = [
    pin("a"), "# Links", "[one][r] [two][s]", "## Nested", "unchanged", pin("a"), pin("a"),
    "# Shift", pin("a#L1@7692c3ad"), "# Changed", "old", pin("a"), "# Old", pin("a"), "# Definitions", "[r]: x", "[s]: y",
  ].join("\n");
  const { put, report } = fixture(t, { history }, { "a.md": page, a: "one" });
  put("a", "two\none");
  assert.equal(report().pins.find((one) => one.status === "moved").action, "relocate");
  put("a.md", page.replace(pin("a"), pin("b")).replace("[r]: x", "[r]: y").replace("[s]: y", "[s]: x")
    .replace(pin("a") + "\n" + pin("a"), pin("a")).replace("#L1", "#L2").replace("old\n" + pin("a"), "new\n" + pin("b"))
    .replace("# Old\n" + pin("a"), "# New\n" + pin("b")));
  assert.deepEqual(report().maintenance.items.map(({ anchor, change }) => [anchor, change]),
    [[null, "target"], ["links", "target"], ["nested", "target"]]);
});

test("mapping bases are independent and --base overrides all but rename detection", (t) => {
  const mapping = { code: "a.js", docs: "guide.md", base: "main" };
  const { configure, put, report, run, output, git, commit } = fixture(t,
    { decisions, codeToDocs: [mapping] }, { "a.js": "1", "d.md": decision, "x.md": "# Other\none" });
  git("switch", "-qc", "work");
  put("x.md", "# Old\none");
  commit();
  put("x.md", "# New\none");
  put("y.md", pin("x.md#old@v1:7692c3ad"));
  put("a.js", "2");
  put("d.md", decision.replace("active", "withdrawn"));
  const missing = report();
  assert.equal(missing.renames.compared, false);
  assert.equal(missing.header.defaultBase.ref, "origin/main");
  assert.ok(missing.header.mappingBases[0].base);
  assert.equal(missing.mappings.findings[0].code, "mapped-doc-missing");
  for (const key of ["decisions", "maintenance", "unregistered", "lastPinRemoved"]) assert.equal(missing[key].compared, false);
  assert.match(output(), /Heading renames not compared/);
  configure({ history, decisions, codeToDocs: [{ ...mapping, base: "missing" }] });
  const normal = report();
  assert.ok(normal.renames.compared && normal.decisions.compared);
  assert.equal(normal.mappings.compared, false);
  assert.match(normal.mappings.notes[0], /missing/);
  assert.equal(normal.unregistered.compared, false);
  assert.equal(normal.decisions.items[0].change, "changed");
  const override = report("--base", "HEAD");
  assert.equal(override.header.comparison.base, override.header.head);
  assert.notEqual(override.header.defaultBase.base, override.header.head);
  assert.equal(override.header.mappingBases[0].base, override.header.head);
  assert.equal(override.mappings.findings.length, 1);
  assert.equal(override.pins[0].action, "manual");
  assert.doesNotMatch(output("--base", "HEAD"), /docaxioms pin --relocate/);
  assert.equal(run("--base", "missing").status, 1);
  configure({ history: { ...history, base: "HEAD" } });
  assert.equal(report().pins[0].action, "relocate");
  assert.match(output(), /docaxioms pin --relocate/);
});

for (const settings of [{ history }, { history, decisions }]) test(`missing baseline decisions: ${JSON.stringify(settings)}`, (t) => {
  const { put, configure, report } = fixture(t, settings, {});
  configure({ history, decisions });
  put("d.md", decision);
  const result = report();
  assert.equal(result.header.defaultBase.decisionNotes.length, settings.decisions ? 1 : 0);
  assert.equal(result.decisions.compared, false);
  assert.deepEqual(result.decisions.items, []);
  assert.match(result.decisions.reason, /decision/);
});

test("a piped JSON report includes the last pin even beyond one output buffer", (t) => {
  const { report } = fixture(t, { history }, { "a.md": (pin("missing") + "\n").repeat(1000) });
  assert.equal(report().pins.at(-1).line, 1000);
});

test("a renamed file also counts as its old path gone", (t) => {
  const { git, report } = fixture(t, { history, codeExtensions: [".js"], codeToDocs: [{ code: "src/**", docs: "a.md" }] },
    { "a.md": "# A", "src/gone.js": "one\ntwo\nthree\n", "src/kept.js": "1", "lib/x.js": "2" });
  git("mv", "src/gone.js", "lib/gone.js");
  const { mappings, unregistered } = report();
  assert.equal(mappings.findings.length, 1);
  assert.match(mappings.findings[0].message, /src\/gone\.js/);
  assert.deepEqual(unregistered.items, ["lib/gone.js"]);
});

test("prose after a quote or a list item that holds a heading still belongs to the section around it", (t) => {
  const page = "# A\n\n> ## Quoted\n> in\n\nsee [x](old)\n\n# B\n\n- ## Listed\n  in\n\n" + pin("a@00000000") + "\n";
  const { put, report } = fixture(t, { history }, { "a.md": page, a: "one" });
  put("a.md", page.replace("(old)", "(new)").replace("00000000", "11111111"));
  assert.deepEqual(report().maintenance.items.map(({ anchor, line, change }) => [anchor, line, change]), [["a", 1, "target"], ["b", 8, "hash"]]);
  put("a.md", page.replace("see [x](old)", "read [x](new)"));
  assert.deepEqual(report().maintenance.items, []);
});

test("a pin to a renamed heading passes on what its new target waits for; an ambiguous move names its places", (t) => {
  const { put, report, output } = fixture(t, { history }, {
    "x.md": "# Old\none", "y.md": "# Y\ntwo\n" + pin("x.md#old@v1:7692c3ad"), "z.md": "# Z\nthree\n" + pin("y.md#y"),
    s: "two\none\ntwo\none", "m.md": pin("s#L1@7692c3ad"),
  });
  put("x.md", "# New\none\n" + pin("s@00000000"));
  const pins = report().pins;
  assert.equal(pins.find((one) => one.file === "y.md").action, "relocate");
  assert.deepEqual(pins.find((one) => one.file === "z.md").waits, ["x.md:3"]);
  assert.match(output(), /m\.md:1 .*more than one place \(L2, L4\)/);
});

test("dirty includes untracked files even when status hides them", (t) => {
  const { git, put, report } = fixture(t, { history }, {});
  git("config", "status.showUntrackedFiles", "no");
  put("new/file", "one");
  assert.equal(report().header.dirty, true);
});

test("a file whose last code pin is gone since the base is listed, also when the prose changed with it", (t) => {
  const page = (...pins) => pins.map((one, index) => `# S${index}\n\ntext\n\n${pin(one)}\n`).join("\n");
  const { root, put, report, output } = fixture(t, { history, codeToDocs: [{ code: "src/**", docs: "doc/a.md" }] }, {
    "src/lost.js": "1", "src/moved.js": "1", "src/twice.js": "1", "src/deleted.js": "1", "src/page.js": "1", "src/old.js": "1", "src/kept.js": "1\n2\n",
    "doc/a.md": page("src/lost.js@00000000", "../src/moved.js#L1@00000000", "src/twice.js", "src/deleted.js", "src/kept.js#L1"),
    "doc/b.md": page("src/twice.js#L1", "doc/a.md#s0", "/abs.js", "../../out.js", "src/lost.js#L1#L2", "src/lost.js@zz"),
    "doc/page.md": page("./../src/page.js"),
    "old/o.md": page("src/old.js"),
  });
  assert.deepEqual(report().lastPinRemoved, { compared: true, items: [] });

  // The prose of each section changes with its pin, and one pin moves to another document, section and range.
  put("doc/a.md", "# New\n\nother words\n\n" + pin("src/kept.js#L2@11111111") + "\n");
  put("doc/b.md", page("src/twice.js", "src/moved.js"));
  rmSync(join(root, "src/deleted.js"));
  rmSync(join(root, "doc/page.md"));
  const { lastPinRemoved, maintenance } = report();
  assert.deepEqual(lastPinRemoved, { compared: true, items: [
    { file: "src/deleted.js", exists: false }, { file: "src/lost.js", exists: true }, { file: "src/page.js", exists: true },
  ] });
  assert.ok(!maintenance.items.some((one) => one.file === "doc/a.md"));
  assert.match(output(), /\n8\. Last code pin removed\nsrc\/deleted\.js \(not in the working tree\)\nsrc\/lost\.js\nsrc\/page\.js\n$/);
});

test("a document that is no longer current takes its code pins with it, though its text is as it was", (t) => {
  const { root, put, configure, git, report, output } = fixture(t, { history }, { "a.js": "1", "b.js": "1", "x/a.md": pin("a.js"), "b.md": "# B\n\n" + pin("b.js") });
  configure({ history, ignore: ["x"] });
  assert.deepEqual(report().lastPinRemoved.items, [{ file: "a.js", exists: true }]);
  configure({ history });
  put("old/keep", "");
  git("mv", "b.md", "old/b.md");
  assert.deepEqual(report().lastPinRemoved.items, [{ file: "b.js", exists: true }]);
  // While a current document is not checked out (skip-worktree), working-tree pin removal cannot be proved complete (A6);
  // once profile ignore leaves that document out, every remaining current document is in the working tree and is compared.
  git("mv", "old/b.md", "b.md");
  git("update-index", "--skip-worktree", "x/a.md");
  rmSync(join(root, "x/a.md"));
  put("b.md", "# B\n");
  assert.deepEqual(report().lastPinRemoved, { compared: false, reason: "x/a.md not checked out (skip-worktree)", items: [] });
  assert.match(output(), /\n8\. Last code pin removed\nnot compared: x\/a\.md not checked out \(skip-worktree\)\n$/);
  configure({ history, ignore: ["x"] });
  assert.deepEqual(report().lastPinRemoved, { compared: true, items: [{ file: "a.js", exists: true }, { file: "b.js", exists: true }] });
});

test("--path lists what describes a file, without a change or a base, and keeps mentions apart", (t) => {
  const profile = { decisions: { ...decisions, citeExempt: "^exempt" }, codeExtensions: [".js"], codeToDocs: [{ code: "other/**", docs: "a.md" }, { code: "src/**", docs: ["doc/b.md", "a.md"] }] };
  const { root, put, run, output, report } = fixture(t, profile, {
    "d.md": decision, "doc/b.md": "# B\n",
    "a.md": `# A\n\n## Part\n\n${pin("src/x.js#L1-L2@7692c3ad")}\n`,
    "src/x.js": "// D-1, D-9 and MD-1\n// D-1: see doc/b.md\n// D-1 doc/gone.md\n", "src/y.js": "1", "exempt.js": "// D-1\n", "free.js": "1",
  });
  rmSync(join(root, ".git"), { recursive: true, force: true });
  const { files, missed } = report("--path", "src/x.js", "--path", "./src/x.js", "--path", "free.js");
  assert.equal(missed, null);
  assert.deepEqual(files.map((one) => one.file), ["src/x.js", "free.js"]);
  const [x, free] = files;
  assert.deepEqual(x.pins.map(({ file, line, target, status, passage }) => [file, line, target, status, passage.anchor]), [["a.md", 5, "src/x.js#L1-L2", "changed", "part"]]);
  assert.deepEqual(x.mappings, [{ index: 1, docs: ["doc/b.md", "a.md"] }]);
  assert.deepEqual(x.mentions, {
    decisions: [{ id: "D-1", lines: [1, 2, 3], row: true, status: "active", landing: "[here](a.md)" }, { id: "D-9", lines: [1], row: false, status: null, landing: null }],
    documents: [{ path: "doc/b.md", lines: [2] }, { path: "doc/gone.md", lines: [3] }],
  });
  assert.deepEqual([free.pins, free.mappings, free.mentions], [[], [], { decisions: [], documents: [] }]);
  assert.deepEqual(report("--path", "exempt.js").files[0].mentions.decisions, []);
  assert.equal(output("--path", "src/x.js"), [
    "src/x.js", "Registered", "  a.md:5 a.md#part pins src/x.js#L1-L2 (changed)", "  doc/b.md, a.md by codeToDocs[1]",
    "Only mentioned in the file", "  D-1 (L1, L2, L3) active, [here](a.md)", "  D-9 (L1) has no row", "  doc/b.md (L2)", "  doc/gone.md (L3)", "",
  ].join("\n"));
  assert.match(output("--path", "free.js"), /no pin and no codeToDocs mapping names this file\nOnly mentioned in the file\n  none\n$/);
  for (const [args, message] of [[["--path", "none.js"], /--path none\.js: no such file/], [["--path", "src"], /--path src: no such file/],
    [["--path", "../x.js"], /--path \.\.\/x\.js: no such file/], [["--path", "free.js", "--base", "main"], /cannot go with --base/]]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, message);
  }
  put("docaxioms.json", JSON.stringify({ ...profile, codeToDocs: [{ code: "src/**" }] }));
  assert.match(run("--path", "free.js").stderr, /codeToDocs\[0\]\.docs is required/);
});

test("--path finds a document that the file names from its own folder", (t) => {
  const { report } = fixture(t, { codeExtensions: [".js"] }, {
    "doc/b.md": "# B\n", "x.js": "// ./doc/b.md\n", "src/y.js": "// ../doc/b.md\n// ../none/b.md\n",
  });
  const { files } = report("--path", "x.js", "--path", "src/y.js");
  assert.deepEqual(files.map((one) => one.mentions.documents), [[{ path: "./doc/b.md", lines: [1] }], [{ path: "../doc/b.md", lines: [1] }]]);
});

test("--path tells a row without a status or landing from no row, and says when the table or a folder was not read", { skip: process.platform === "win32" || process.getuid?.() === 0 }, (t) => {
  const { root, put, output } = fixture(t, { decisions: { ...decisions, landedSection: "## Now" }, codeExtensions: [".js"] }, {
    "d.md": `# D\n\n| Id | Asked | Decided |\n|---|---|---|\n| D-1 | a | b |\n\n## Now\n\n| Id | Asked | Decided | Status | Landing |\n|---|---|---|---|---|\n| D-2 | a | b | active |  |\n`,
    "x.js": "// D-1 D-2 D-3\n", "y.js": "// see doc/a.md\n", "doc/a.md": "# A\n",
  });
  assert.match(output("--path", "x.js"), /  D-1 \(L1\) no status, no landing\n  D-2 \(L1\) active, no landing\n  D-3 \(L1\) has no row\n/);
  chmodSync(join(root, "doc"), 0);
  try { assert.match(output("--path", "y.js"), /Only mentioned in the file\n  none, as far as could be read\n/); } finally { chmodSync(join(root, "doc"), 0o755); }
  rmSync(join(root, "d.md"));
  assert.match(output("--path", "x.js"), /  D-1 \(L1\) not looked up: d\.md does not exist\n/);
});
