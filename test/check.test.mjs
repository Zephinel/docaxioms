// The portability test of the docs check: a project with nothing in common with the one the kit came from (Python, other
// names, other ids). Each check must catch its own fault, and what is allowed must pass. `node --test test/`
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";
import { project, withoutFences } from "../src/project.mjs";
import { gardenManifest } from "../src/garden.mjs";
import { hashSourceSlice, syncPins } from "../src/pins.mjs";
import { profileProblems, usableProfile, withoutNulls } from "../src/profile.mjs";
import { differences } from "../src/relaxations.mjs";

const CLI_PY = "# ADR-2: the cache is kept on disk (design 1.1)\ndef ttl():\n    return 3600\n";
const CLI_PIN = hashSourceSlice(CLI_PY, 2, 3).short;

const FILES = {
  "weather/cli.py": CLI_PY,
  "weather/@scope/mod.py": "MODE = 'strict'\n",
  "weather/empty.py": "",
  "docs/img/diagram.png": "PNG",
  "Makefile": "test:\n\tpytest\nlint fmt:\n\truff\n",
  "README.md": "# weather\n\nSee [docs](docs/index.md). The command lives in `weather/cli.py`. Run `make test` and `make fmt`.\n",
  "docs/index.md": "# Index\n\n[Design](design.md#1-cache) [Decisions](adr.md) [Plan](todo.md) [Log](log.md) [Card](../NOW.md) ![diagram](img/diagram.png)\n",
  "docs/design.md": `# Design\n\n## 1. Cache\n\n<!-- pin: weather/cli.py#L2-L3@${CLI_PIN} -->\n\nOn disk (ADR-2).\n\n### 1.1 Expiry\n\nOne hour.\n`,
  "docs/adr.md": "# Decisions\n\n| Id | What | Decision | Status | Landing |\n|---|---|---|---|---|\n| ADR-1 | Units | metric | withdrawn | - |\n| ADR-2 | Cache | on disk | active | [design](design.md#1-cache) |\n",
  "docs/log.md": "# Log\n\n- 2026-11-23: ran `make legacy-build` before removing it.\n",
  "docs/todo.md": "# To do\n\n- wind: [notes](ideas/wind.md)\n- future command: `make deploy`\n",
  "docs/ideas/wind.md": "# Wind\n\nStatus: open (wind)\n",
  "docs/old/first.md": "# First design\n\n> OUT OF DATE, a record.\n\nOld text, see [plan](../todo.md).\n",
  "docs/old/plain.md": "# Plain\n\n> OUT OF DATE, a record.\n\nNo newline",
  "docs/old/refs.md": "# Refs\n\n> OUT OF DATE, a record.\n\n[Plan][p] and [odd](../todo_(1).md \"A\ntitle\").\n\n```\n[x](../keep.md)\n```\n\n[p]: ../todo.md\n\n> [q](\n> ../todo.md\n> \"Q\")\n\n![a `](../alt.md)`](../img/a.png) [s](../todo.md \"S\")\n",
  "docs/old/label.md": "# Label\n\n> OUT OF DATE, a record.\n\n[`a]: ../todo.md\n\nSee `x` and note]: secret\n",
  "docs/old/span.md": "# Span\n\n> OUT OF DATE, a record.\n\n![`](a.png)\n\n` ](OLD)\n\n> [r](\r> ../todo.md\r> \"R\")\n",
  "docs/old/html.md": "# Html\n\n> OUT OF DATE, a record.\n\n![<span title=\"](OLD)\">](../img/a.png)\n",
  "docs/old/alt.md": "# Alt\n\n> OUT OF DATE, a record.\n\n![a <https://example.com/](OLD)>](../img/a.png) [t](../todo.md)\n",
  "docs/old/crlf.md": "# Crlf\r\n\r\n> OUT OF DATE, a record.\r\n\r\n[c](\r\n../todo.md)\r\n",
  "NOW.md": "# Now\n\nNothing active.\n",
  "law/LAW.md": "locked\n",
};
const PROFILE = {
  core: { dir: "law", files: { "LAW.md": createHash("sha256").update(FILES["law/LAW.md"]).digest("hex") } },
  entries: ["README.md"],
  reachable: "^docs/",
  codeExtensions: [".py"],
  pathPrefixes: ["weather/", "docs/"],
  gonePaths: ["weather/legacy/"],
  decisions: { file: "docs/adr.md", id: "ADR-" },
  log: "docs/log.md",
  sections: [{ cite: "\\bdesign (\\d+(?:\\.\\d+)*)\\b", files: "^weather/", document: "docs/design.md" }],
  commands: [{ prefix: "make ", makefile: "Makefile" }],
  research: { dir: "docs/ideas", items: "docs/todo.md" },
  history: { dir: "docs/old", banner: "OUT OF DATE", erratum: "## Erratum ", base: "main" },
  card: { file: "NOW.md", maxLines: 10, maxChars: 300 },
  budgets: [{ files: "README.md", maxLines: 20, maxChars: 1000 }],
  codeToDocs: [{ code: "weather/**", docs: ["docs/design.md"], base: "main" }],
  evolutionary: { phrases: ["used to", "was replaced by"], exempt: ["README.md"] },
  // The index only links: it describes no code.
  garden: { exempt: ["docs/index.md"] },
};

async function runFixture(change, profile = PROFILE) {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-"));
  try {
    const at = (file) => join(root, file);
    const put = (file, text) => { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), text); };
    for (const [file, text] of Object.entries(FILES)) put(file, text);
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    git("init", "-q", "-b", "main"); git("add", "-A"); git("commit", "-qm", "base"); git("checkout", "-qb", "work");
    const swap = (file, from, to) => { const text = readFileSync(at(file), "utf8"); assert.ok(text.includes(from), `${file} has no "${from}"`); writeFileSync(at(file), text.replace(from, to)); };
    change({ root, at, put, swap, add: (file, text) => appendFileSync(at(file), text), drop: (file) => rmSync(at(file)) });
    return await check(root, profile);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

async function failing(change, profile = PROFILE, { includeAids = false } = {}) {
  const results = await runFixture(change, profile);
  // A check that could not run has no findings to compare; it must not read as a pass.
  assert.deepEqual(results.filter((result) => result.errors.length).map(({ name, errors }) => ({ name, errors })), []);
  return results
    .filter((result) => result.problems.length && (includeAids || result.level !== "aid"))
    .map((result) => result.name);
}

test("a project in order passes (gates and aids)", async () => {
  assert.deepEqual(await failing(() => {}, PROFILE, { includeAids: true }), []);
});

// No other test asserted a clean run with a folder at a tracked path: the invariant tests read three checks only.
test("a tracked file whose path is a folder now, not staged, is not read as a file and no check errors", async () => {
  const folder = (file) => ({ drop, put }) => { drop(file); put(`${file}/inside.txt`, "x\n"); };
  const codes = async (file) => {
    let all;
    const results = await runFixture((fixture) => { folder(file)(fixture); all = project(fixture.root, PROFILE).all; });
    assert.deepEqual(results.filter((one) => one.errors.length).map(({ name, errors }) => ({ name, errors })), []);
    assert.ok(!all.includes(file));
    return results.flatMap((one) => one.findings).filter((one) => one.file === file).map((one) => one.code);
  };
  assert.ok((await codes("docs/todo.md")).includes("file-unreadable"));
  assert.ok((await codes("law/LAW.md")).includes("file-unreadable"));
  assert.deepEqual(await codes("weather/empty.py"), []);
});

/** Stages a submodule at each path: a repository of its own with one commit, mode 160000 in the index. */
const submodule = (root, put, ...paths) => {
  for (const path of paths) {
    put(`${path}/inside.md`, "x\n");
    const sub = (...args) => execFileSync("git", ["-C", join(root, path), "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
    sub("init", "-q"); sub("add", "-A"); sub("commit", "-qm", "sub");
    execFileSync("git", ["-C", root, "update-index", "--add", "--cacheinfo", `160000,${sub("rev-parse", "HEAD").trim()},${path}`]);
  }
};

test("a submodule is a path of the project but not a file: one in the core folder is not a core file, and none is read", async () => {
  let p;
  const paths = ["law/vendor", "docs/spec.md", "docs/old/sub.md", "weather/lib.py"];
  const results = await runFixture(({ root, put }) => { submodule(root, put, ...paths); p = project(root, PROFILE); });
  assert.deepEqual(results.filter((one) => one.errors.length).map(({ name, errors }) => ({ name, errors })), []);
  assert.deepEqual([...p.submodules].sort(), [...paths].sort());
  for (const list of [p.all, p.currentDocs, p.code]) assert.ok(!paths.some((path) => list.includes(path)) && !list.some((file) => file.endsWith("/inside.md")));
  assert.deepEqual(results.find((one) => one.name === "core files are the pinned version").findings.map((one) => one.code), ["core-extra"]);
});

test("a submodule path that is a link now is a link, not a submodule", { skip: process.platform === "win32" }, async () => {
  let p;
  await runFixture(({ root, put }) => {
    submodule(root, put, "law/vendor");
    rmSync(join(root, "law/vendor"), { recursive: true });
    symlinkSync("../docs", join(root, "law/vendor"));
    p = project(root, PROFILE);
  });
  assert.deepEqual([p.submodules, p.all.includes("law/vendor"), p.linked.includes("law/vendor")], [[], false, true]);
});

test("a submodule whose folder is gone, that is a file now, or that is ignored is not listed; one named AGENTS.md is no agent file", async () => {
  let p;
  await runFixture(({ root, put }) => {
    submodule(root, put, "vendor/gone", "vendor/file", "skip/sub", "AGENTS.md");
    rmSync(join(root, "vendor/gone"), { recursive: true });
    rmSync(join(root, "vendor/file"), { recursive: true });
    put("vendor/file", "now a file\n");
    p = project(root, { ...PROFILE, ignore: ["skip"] });
  });
  assert.deepEqual(p.submodules, ["AGENTS.md"]);
  assert.ok(p.all.includes("vendor/file"));
  assert.ok(!p.all.includes("AGENTS.md") && !p.agentFiles.includes("AGENTS.md"));
});

test("a codeToDocs rule that matches only a submodule matches a path of the project", async () => {
  // Committed and compared with HEAD, so no change names it: only the list of the project's paths can.
  const profile = { ...PROFILE, codeToDocs: [{ code: "vendor/**", docs: ["docs/design.md"], base: "HEAD" }] };
  const results = await runFixture(({ root, put }) => {
    submodule(root, put, "vendor/lib");
    execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "sub"]);
  }, profile);
  const aid = results.find((one) => one.name === "code changed, but the documents mapped to it did not");
  assert.deepEqual(aid.errors, []);
  assert.ok(!aid.notes.some((note) => /matches no file/.test(note)), aid.notes.join("\n"));
});

test("a project in a folder of a larger repository finds its submodules by its own paths", async () => {
  let p;
  await runFixture(({ root, put }) => {
    put("app/docaxioms.json", "{}\n");
    submodule(root, put, "app/lib");
    p = project(join(root, "app"), { entries: ["docaxioms.json"] });
  });
  assert.deepEqual(p.submodules, ["lib"]);
});

test("without git only regular files are listed: a named pipe is not read", { skip: process.platform === "win32" }, () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-nogit-"));
  try {
    mkdirSync(join(root, "docs"));
    writeFileSync(join(root, "README.md"), "# p\n");
    execFileSync("mkfifo", [join(root, "docs/pipe.md")]);
    const p = project(root, { entries: ["README.md"] });
    assert.deepEqual(p.all, ["README.md"]);
    assert.equal(p.inCheckout("README.md"), undefined);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

const FAULTS = [
  ["core files", ({ add }) => add("law/LAW.md", "x")],
  ["core files", ({ drop }) => drop("law/LAW.md")],
  ["core files", ({ put }) => put("law/extra.md", "# Extra\n")],
  ["core files", () => {}, { ...PROFILE, core: { ...PROFILE.core, version: "0.0.1" } }],
  ["core files", () => {}, { ...PROFILE, core: { ...PROFILE.core, commit: "0".repeat(40) } }],
  ["links and anchors", ({ swap }) => swap("docs/index.md", "#1-cache", "#1-cash")],
  ["links and anchors", ({ swap }) => swap("docs/index.md", "(todo.md)", "(gone.md)")],
  ["links and anchors", ({ add }) => add("docs/index.md", "\n![missing](img/missing.png)\n")],
  ["links and anchors", ({ add }) => add("docs/index.md", "\n![missing][img]\n\n[img]: img/missing.png\n")],
  ["decision numbers", ({ add }) => add("weather/cli.py", "# ADR-9\n")],
  ["decision numbers", ({ add }) => add("docs/design.md", "\n<!-- see ADR-99 -->\n")],
  ["decision numbers", ({ add }) => add("docs/adr.md", "| ADR-2 | again | x | withdrawn | - |\n")],
  ["cited sections", ({ swap }) => swap("weather/cli.py", "design 1.1", "design 4.2")],
  ["documents named in code", ({ add }) => add("weather/cli.py", "# see docs/ideas/rain.md\n")],
  ["paths named", ({ swap }) => swap("README.md", "weather/cli.py", "weather/main.py")],
  ["paths named", ({ put }) => put("weather/legacy/a.py", "")],
  ["pins are valid", ({ swap }) => swap("weather/cli.py", "3600", "7200")],
  ["pins are valid", ({ add }) => add("docs/design.md", "\n<!-- pin: weather/missing.py@000000000000 -->\n")],
  ["pins are valid", ({ add }) => add("docs/design.md", "\n<!-- pin: weather/cli.py#L1-L99@000000000000 -->\n")],
  ["pins are valid", ({ add }) => add("docs/design.md", "\n<!-- pin: weather/cli.py#L2-L3 -->\n")],
  ["pins are valid", ({ add }) => add("docs/design.md", "\n<!-- pin weather/cli.py -->\n")],
  ["pins are valid", ({ add }) => add("docs/design.md", "\n<!-- pin: weather/a b.py -->\n")],
  ["pins are valid", ({ add }) => add("docs/design.md", "\n<!-- pin: ../../outside.py@000000000000 -->\n")],
  ["pins are valid", ({ add }) => add("docs/design.md", "\n<!-- pin: weather/empty.py#L1@000000000000 -->\n")],
  ["commands named", ({ add }) => add("README.md", "\nRun `make deploy`.\n")],
  ["commands named", ({ put }) => put("pkg.json", "{bad json"), { ...PROFILE, commands: [{ prefix: "run ", jsonFile: "pkg.json", key: "scripts" }] }],
  ["open research", ({ swap }) => swap("docs/ideas/wind.md", "open (wind)", "built")],
  ["open research", ({ swap }) => swap("docs/ideas/wind.md", "Status: open (wind)", "\uFEFFStatus: open (wind)")],
  ["open research", ({ swap }) => swap("docs/todo.md", "[notes](ideas/wind.md)", "notes")],
  ["open research", ({ swap }) => swap("docs/old/first.md", "OUT OF DATE", "Fine")],
  ["every current document", ({ put }) => put("docs/lost.md", "# Lost\n")],
  ["a decision links", ({ swap }) => swap("docs/design.md", "On disk (ADR-2).", "On disk.")],
  ["a decision links", ({ swap }) => swap("docs/adr.md", "| active |", "| done |")],
  ["a decision links", ({ swap }) => { swap("docs/todo.md", "- wind:", "- <a id=\"wind\"></a>wind:\n- other (ADR-2)\n- more:"); swap("docs/adr.md", "design.md#1-cache", "todo.md#wind"); }],
  ["a decision links", ({ swap }) => { swap("docs/todo.md", "- wind:", "- <a data-id=\"wind\"></a>wind (ADR-2):"); swap("docs/adr.md", "design.md#1-cache", "todo.md#wind"); }],
  ["the stage card", ({ add }) => add("NOW.md", "line\n".repeat(12))],
  ["documents with a size budget", ({ add }) => add("README.md", "line\n".repeat(25))],
  ["a history file", ({ swap }) => swap("docs/old/first.md", "Old text,", "New text,")],
  ["a history file", ({ swap }) => swap("docs/old/first.md", "Old text,", "Extra.\n\nOld text,")],
  ["a history file", ({ add }) => add("docs/old/first.md", "\nnot an erratum\n")],
  ["a history file", ({ drop }) => drop("docs/old/first.md")],
];
// Review of 2026-11-23: what ordinary faults passed.
FAULTS.push(
  ["links and anchors", ({ add }) => add("docs/index.md", "\n[Rain]\n\n[rain]: <rain.md> \"Title\"\n")],
  ["links and anchors", ({ add }) => add("docs/index.md", "\n[Rain][rain]\n\n[rain]: rain.md\n")],
  ["documents named in code", ({ add }) => add("weather/cli.py", "# see docs/gone.md\n")],
  ["a decision links", ({ add }) => add("docs/adr.md", "\n## Later\n\n| ADR-4 | x | y | done | - |\n"), { ...PROFILE, decisions: { ...PROFILE.decisions, landedSection: "# Decisions" } }],
  ["a decision links", ({ add }) => add("docs/adr.md", "\n## Second\n\n| ADR-4 | x | y | active | [here](#nowhere) |\n")],
  ["a decision links", ({ add }) => add("docs/adr.md", "\n## Now\n\n| ADR-4 | x | y | active | [d](design.md#1-cache) |\n\n## Then\n\n| ADR-5 | x | y | done | - |\n"), { ...PROFILE, decisions: { ...PROFILE.decisions, landedSection: "## Now" } }],
  ["cited sections", ({ add, swap }) => { add("docs/design.md", "\n### 1.2 Rows\n\n| 1 | a |\n\n### 1.3 Other\n\n| 2 | b |\n"); swap("weather/cli.py", "design 1.1", "design 1.2-2"); }, "rows"],
  ["a history file", ({ add, swap }) => { add("docs/old/first.md", "\n## Erratum 2026-11-23\n\nIt was two hours.\n"); swap("docs/old/first.md", "Old text,", "It was two hours.\n\nOld text,"); }],
  ["a history file", ({ swap }) => swap("docs/old/first.md", "Old text,", "New text,")],
);
// W3: a reference link made into text is a change, though relabeling one with its definition is not.
FAULTS.push(
  ["a history file", ({ swap }) => swap("docs/old/refs.md", "[Plan][p]", "[Plan][]")],
  ["a history file", ({ swap }) => swap("docs/old/refs.md", "[p]: ../todo.md", "[plan]: ../todo.md")],
);
// The iteration reference of 2026-11-26, first batch: checks that did not hold what they say.
FAULTS.push(
  ["the profile", () => {}, { ...PROFILE, commmands: PROFILE.commands }],
  ["the profile", () => {}, { ...PROFILE, card: { ...PROFILE.card, maxLines: "10" } }],
  ["the profile", () => {}, { ...PROFILE, research: { dir: "docs/ideas" } }],
  ["the profile", () => {}, { ...PROFILE, pathExempt: "(" }],
  ["the profile", () => {}, { ...PROFILE, commands: [{ prefix: "make " }] }],
  ["the profile", () => {}, { ...PROFILE, decisions: { ...PROFILE.decisions, idd: "X-" } }],
  ["paths named", ({ add }) => add("NOW.md", "`weather/gone.py`\n")],
  ["paths named", ({ add }) => add("README.md", "\nSee `weather/gone.py#L10`.\n")],
  ["links and anchors", ({ add }) => add("docs/index.md", "\n[out](../../outside.md)\n")],
  ["links and anchors", ({ add }) => add("docs/index.md", "\n[out](../../outside.md#a)\n")],
  ["a decision links", ({ swap }) => swap("docs/adr.md", "design.md#1-cache", "../../outside.md#a")],
  ["a history file", ({ swap }) => swap("docs/old/refs.md", "A\ntitle", "A\nnew title")],
  ["a history file", ({ swap }) => swap("docs/old/refs.md", "[x](../keep.md)", "[x](../other.md)")],
  ["decision numbers", ({ drop }) => drop("docs/adr.md")],
  ["cited sections", () => {}, { ...PROFILE, sections: [{ ...PROFILE.sections[0], document: "docs/nope.md" }] }],
  ["open research", ({ drop }) => drop("docs/todo.md")],
  ["open research", () => {}, { ...PROFILE, research: { ...PROFILE.research, openUntil: "## Done" } }],
  ["open research", ({ swap, add }) => { swap("docs/todo.md", "[notes](ideas/wind.md)", "notes"); add("docs/todo.md", "\n## Done (old)\n\n- wind: [notes](ideas/wind.md)\n"); }, { ...PROFILE, research: { ...PROFILE.research, openUntil: "## Done (old)" } }],
  ["commands named", ({ add }) => add("README.md", "\nRun `make -s deploy`.\n")],
);
// Review of 2026-11-27 of the first batch.
FAULTS.push(
  ["the profile", () => {}, { ...PROFILE, toString: true }],
  ["the profile", () => {}, { ...PROFILE, decisions: { ...PROFILE.decisions, constructor: 1 } }],
  ["the profile", () => {}, { ...PROFILE, core: { ...PROFILE.core, files: { "LAW.md": ["a".repeat(64)] } } }],
  ["a history file", ({ swap }) => swap("docs/old/refs.md", "../alt.md", "../other.md")],
  ["a history file", ({ swap }) => swap("docs/old/refs.md", "\"S\"", "\"New\"")],
  ["the profile", () => {}, { ...PROFILE, research: { ...PROFILE.research, dir: "docs/ideas/" } }],
  ["the profile", () => {}, { ...PROFILE, commmands: null }],
  ["the profile", () => {}, { ...PROFILE, history: { ...PROFILE.history, dir: "docs//old" } }],
  ["the profile", () => {}, { ...PROFILE, research: { ...PROFILE.research, dir: "docs/./ideas" } }],
  ["the profile", () => {}, { ...PROFILE, commands: [{ prefix: "make ", makefile: "" }] }],
  ["a history file", ({ swap }) => swap("docs/old/html.md", "(OLD)", "(NEW)")],
  ["paths named", ({ add }) => add("README.md", "\nSee `docs/gone.md#one#two`.\n")],
  ["pins are valid", ({ add }) => add("docs/design.md", "\n<!-- pin: docs -->\n")],
  ["the profile", () => {}, { ...PROFILE, history: { ...PROFILE.history, dir: "  " } }],
  ["the profile", () => {}, { ...PROFILE, card: { ...PROFILE.card, file: "C:/NOW.md" } }],
  ["the profile", () => {}, { ...PROFILE, core: { ...PROFILE.core, files: { "../LAW.md": PROFILE.core.files["LAW.md"] } } }],
  ["the profile", () => {}, { ...PROFILE, entries: ["../README.md"] }],
  ["the profile", () => {}, { ...PROFILE, pathPrefixes: ["weather/", ""] }],
  ["the profile", () => {}, { ...PROFILE, decisions: { ...PROFILE.decisions, landedSection: "  " } }],
  ["the profile", () => {}, { ...PROFILE, sections: [{ ...PROFILE.sections[0], rowTables: { 1.2: "" } }] }],
  ["a decision links", ({ swap }) => swap("docs/adr.md", "design.md#1-cache", "https://example.com/design.md")],
  ["a decision links", ({ swap }) => swap("docs/adr.md", "design.md#1-cache", "//example.com/design.md")],
  ["links and anchors", ({ add }) => add("docs/index.md", "\n[d](/docs#nope)\n")],
  ["links and anchors", ({ put, add }) => { put("docs/sub.md/x.txt", "x"); add("docs/index.md", "\n[x](sub.md#a)\n"); }],
  ["paths named", ({ add }) => add("README.md", "\nSee `docs/#gone`.\n")],
  ["every current document is reachable", () => {}, { ...PROFILE, entries: ["READ.md"] }],
  ["every current document is reachable", () => {}, { ...PROFILE, entries: ["docs"] }],
  ["the stage card", () => {}, { ...PROFILE, card: { ...PROFILE.card, file: "docs" } }],
  ["decision numbers", () => {}, { ...PROFILE, decisions: { ...PROFILE.decisions, file: "docs" } }],
  ["core files", ({ swap }) => swap("law/LAW.md", "locked", "changed"), { ...PROFILE, core: { ...PROFILE.core, foo: 1 } }],
  ["the profile", () => {}, { ...PROFILE, budgets: [{ files: [""], maxLines: 10 }] }],
  ["the profile", () => {}, { ...PROFILE, budgets: [{ files: [], maxLines: 10 }] }],
  ["the profile", () => {}, { ...PROFILE, garden: { exempt: [""] } }],
  ["the profile", () => {}, { ...PROFILE, ignore: ["docs/"] }],
  ["the profile", () => {}, { ...PROFILE, ".oops": 1, "": 2 }],
  ["the profile", () => {}, { ...PROFILE, gonePaths: ["./weather/legacy/"] }],
  ["a history file", ({ swap }) => swap("docs/old/alt.md", "(OLD)", "(NEW)")],
  ["a history file", ({ swap }) => swap("docs/old/span.md", "(OLD)", "(NEW)")],
  ["the profile", () => {}, { ...PROFILE, history: { ...PROFILE.history, banner: "" } }],
  ["the profile", () => {}, { ...PROFILE, budgets: [{ files: "README.md" }] }],
  ["the profile", () => {}, { ...PROFILE, ignore: "docs" }],
  ["a history file", ({ add }) => add("docs/old/first.md", "\nhttps://example.com/added\n")],
  ["a history file", ({ swap }) => swap("docs/old/label.md", "secret", "other")],
  ["links and anchors", ({ add }) => add("docs/index.md", "\n[x](/docs/gone.md)\n")],
  ["links and anchors", ({ add }) => add("docs/index.md", "\n[x](/docs/design.md#nope)\n")],
  ["a decision links", ({ swap }) => swap("docs/adr.md", "design.md#1-cache", "/")],
  ["a decision links", ({ swap }) => swap("docs/adr.md", "design.md#1-cache", "img/diagram.png")],
  ["paths named", ({ add }) => add("README.md", "\nSee `docs/gone.md#1-cache`.\n")],
  ["paths named", ({ add }) => add("README.md", "\nSee `docs/../../outside.md`.\n")],
  ["the stage card", () => {}, { ...PROFILE, card: { ...PROFILE.card, file: "GONE.md" } }],
  ["commands named", () => {}, { ...PROFILE, commands: [{ prefix: "make ", makefile: "Makfile" }] }],
  ["open research", ({ add }) => add("docs/todo.md", "\n## Done (later)\n\n- rain\n"), { ...PROFILE, research: { ...PROFILE.research, openUntil: "## Done" } }],
);
// Defect 8: research is linked by a real link from an open item, not by its file name appearing there.
const plan = (item) => ({ swap }) => swap("docs/todo.md", "[notes](ideas/wind.md)", item);
const DONE = { ...PROFILE, research: { ...PROFILE.research, openUntil: "## Done" } };
FAULTS.push(
  ["open research", plan("wind.md")],
  ["open research", plan("[other](ideas/headwind.md) ideas/headwind.md")],
  ["open research", plan("<!-- [notes](ideas/wind.md) -->")],
  ["open research", plan("`[notes](ideas/wind.md)`")],
  ["open research", plan("[ideas](ideas) [ideas](ideas/)")],
  ["open research", plan("![notes](ideas/wind.md)")],
  ["open research", plan("notes\n\n[n]: ideas/wind.md")],
  ["open research", (p) => { plan("[n]: ideas/wind.md")(p); p.add("docs/todo.md", "\n## Done\n\nSee [notes][n].\n"); }, DONE],
  ["open research", ({ put, add }) => { put("docs/ideas/sub/README.md", "# Sub\n\nStatus: open (sub)\n"); add("docs/index.md", "\n[s](ideas/sub/README.md)\n"); }],
);
// A pin is a comment where HTML reads one: `<!--` in a quoted value opens none, so it hides no pin after it.
FAULTS.push(["pins are valid", ({ add }) => add("docs/design.md", '\n<div title="<!--">\n<!-- pin: weather/cli.py@000000000000 -->\n</div>\n')]);
FAULTS.push(["pins are valid", ({ add }) => add("docs/design.md", "\r\n> <div>\r\n> text\r\n> <!-- pin: weather/cli.py@000000000000 -->\r\n> </div>\r\n")]);
// The `>` of a quote is no part of the HTML in it, so a tag written over several of its lines ends where it says.
for (const value of ["<script>", "<!--"]) FAULTS.push(["pins are valid", ({ add }) => add("docs/design.md", `\n> <div\n> title="${value}">\n> <!-- pin: weather/cli.py@000000000000 -->\n> </div>\n`)]);
// A tab after `>`, or before what a list item holds, is partly prefix: the rest of its width is read as spaces.
for (const [open, next, eol] of [[">\t", ">\t", "\n"], ["> ", ">\t", "\r\n"], ["- ", "\t", "\n"]]) {
  FAULTS.push(["pins are valid", ({ add }) => add("docs/design.md", ["", `${open}<div`, `${next}title="<script>">`, `${next}<!-- pin: weather/cli.py@000000000000 -->`, `${next}</div>`, ""].join(eol))]);
}
// A NUL in a quote, which the parser reads as another character, leaves the prefix blanked all the same.
FAULTS.push(["pins are valid", ({ add }) => add("docs/design.md", '\n> <div\n> title="<script>\0">\n> <!-- pin: weather/cli.py@000000000000 -->\n> </div>\n')]);
// A pin written over several lines of a quote is read without the `>` of each.
FAULTS.push(["pins are valid", ({ add }) => add("docs/design.md", "\n> <!--\n> pin: weather/cli.py@000000000000\n> -->\n")]);
// A comment that is never closed is no pin, even when what it says matches.
FAULTS.push(["pins are valid", ({ add }) => add("docs/design.md", `\n<!-- pin: weather/cli.py@${hashSourceSlice(CLI_PY).short}\n`)]);
// A decision withdrawn with no replacement says when and why in its status.
FAULTS.push(["a decision links", ({ add }) => add("docs/adr.md", "| ADR-3 | x | y | withdrawn () | - |\n")]);
// A log that names a file that is there is that file only: `[1]` in its name is not a set of characters.
FAULTS.push(["paths named", ({ put, add }) => { put("docs/log[1].md", "# L\n"); put("docs/log1.md", "# One\n\n`weather/old.py`\n"); add("docs/index.md", "\n[l](log%5B1%5D.md) [o](log1.md)\n"); }, { ...PROFILE, log: ["docs/log.md", "docs/log[1].md"] }]);
const rows = (profile) => (profile === "rows" ? { ...PROFILE, sections: [{ ...PROFILE.sections[0], cite: "\\bdesign (\\d+(?:\\.\\d+)*(?:-\\d+)?)\\b", rowTables: { 1.2: "### 1.2", 2: "## 2" } }] } : profile);
// A case that changes only the profile is labelled by the settings it changes; one that changes files, by its code.
const label = (change, profile) => (change.toString() === "() => {}" && profile && profile !== "rows"
  ? JSON.stringify(Object.fromEntries(Object.entries(profile).filter(([key, value]) => PROFILE[key] !== value))).slice(0, 90)
  : change.toString().slice(change.toString().indexOf("=>") + 3, 90));
for (const [name, change, profile] of FAULTS) test(`caught: ${name} (${label(change, profile)})`, async () => {
  assert.ok((await failing(change, rows(profile))).some((one) => one.startsWith(name)));
});

const ALLOWED = [
  ["a dated erratum", ({ add }) => add("docs/old/first.md", "\n## Erratum 2026-11-23\n\nIt was two hours.\n")],
  ["a link target fixed in history", ({ swap }) => swap("docs/old/first.md", "../todo.md", "../design.md")],
  ["a new file in history", ({ put }) => put("docs/old/second.md", "# Second\n\n> OUT OF DATE, a record.\n")],
  ["a withdrawn decision without a landing", ({ add }) => add("docs/adr.md", "| ADR-3 | x | y | withdrawn | - |\n")],
  ["a landing at an explicit id anchor", ({ swap }) => { swap("docs/todo.md", "- wind:", "- <a id=\"wind\"></a>wind (ADR-2):"); swap("docs/adr.md", "design.md#1-cache", "todo.md#wind"); }],
  ["a landing at an explicit name anchor", ({ swap }) => { swap("docs/todo.md", "- wind:", "- <a name=\"wind\"></a>wind (ADR-2):"); swap("docs/adr.md", "design.md#1-cache", "todo.md#wind"); }],
  ["a made-up document path in a fixture", ({ add }) => add("weather/cli.py", "# a fixture: made/up/notes.md\n")],
  ["a partly superseded decision with its landing", ({ swap }) => swap("docs/adr.md", "| active |", "| partly superseded (expiry by ADR-1) |")],
  ["a pin example inside a fenced code block", ({ add }) => add("docs/design.md", "\n```md\n<!-- pin: weather/missing.py@000000000000 -->\n```\n")],
  ["a command placeholder in inline code", ({ add }) => add("README.md", "\nRun `make <target>`.\n")],
  ["a whole-file code pin", ({ add }) => add("docs/design.md", `\n<!-- pin: weather/cli.py@${hashSourceSlice(CLI_PY).short} -->\n`)],
  ["a pin whose path contains @", ({ add }) => add("docs/design.md", `\n<!-- pin: weather/@scope/mod.py#L1@${hashSourceSlice(FILES["weather/@scope/mod.py"], 1, 1).short} -->\n`)],
  ["a whole-file pin on an empty file", ({ add }) => add("docs/design.md", `\n<!-- pin: weather/empty.py@${hashSourceSlice("").short} -->\n`)],
  ["an ordinary prose comment starting with pin", ({ add }) => add("docs/design.md", "\n<!-- pin the version here -->\n")],
  ["a fake decision row inside an HTML comment", ({ add }) => add("docs/adr.md", "\n<!-- | ADR-2 | commented | x | invalid | - | -->\n")],
];
const landing = (target) => ({ swap }) => swap("docs/adr.md", "design.md#1-cache", target);
ALLOWED.push(
  ["text in brackets before a colon", ({ add }) => add("docs/index.md", "\n[Note]: see below\n\n[1]: first option\n\n[TODO]: later\n")],
  ["a footnote and a reference to a site", ({ add }) => add("docs/index.md", "\nA[^1] [b][b]\n\n[^1]: gone.md is a name\n[b]: https://example.com/x.md\n")],
  ["a landing past a comment in a code block", ({ swap }) => swap("docs/design.md", "On disk (ADR-2).", "```bash\n# a comment\n```\n\nOn disk (ADR-2).")],
  ["a landing at an encoded heading", (p) => { p.swap("docs/design.md", "### 1.1 Expiry", "### 缓存\n\nADR-2\n\n### 1.1 Expiry"); landing(`design.md#${encodeURIComponent("缓存")}`)(p); }],
  ["a landing at the second of two headings", (p) => { p.add("docs/design.md", "\n## Limits\n\nNone.\n\n## Limits\n\nADR-2\n"); landing("design.md#limits-1")(p); }],
  ["a landing in the decisions themselves", (p) => { p.add("docs/adr.md", "\n## Notes\n\nADR-2\n"); landing("#notes")(p); }],
  ["a row of a section of level two", ({ add, swap }) => { add("docs/design.md", "\n## 2. Rows\n\n| 1 | a |\n"); swap("weather/cli.py", "design 1.1", "design 2-1"); }, "rows"],
  ["an erratum after a file with no newline at its end", ({ add }) => add("docs/old/plain.md", "\n\n## Erratum 2026-11-23\n\nx\n")],
  ["a second erratum", ({ add }) => add("docs/old/first.md", "\n## Erratum 2026-11-23\n\nx\n\n## Erratum 2026-11-24\n\ny\n")],
  ["a folder the profile ignores by its path", ({ put }) => put("docs/tmp/lost.md", "# Lost\n\n[x](gone.md)\n"), { ...PROFILE, ignore: ["docs/tmp"] }],
);
ALLOWED.push(
  ["a project's own x- key", () => {}, { ...PROFILE, "x-mine": { any: 1 } }],
  ["a log, a plan and research that name paths that do not exist", ({ add }) => { add("docs/log.md", "- 2026-11-24: removed `weather/old.py`.\n"); add("docs/todo.md", "- later: `weather/wind.py`\n"); add("docs/ideas/wind.md", "\nIn `weather/wind.py`.\n"); }],
  ["a path with a line fragment", ({ add }) => add("README.md", "\nSee `weather/cli.py#L2-L3`.\n")],
  ["a command after an option", ({ add }) => add("README.md", "\nRun `make -s test`.\n")],
  ["a link from the repository root", ({ add }) => add("docs/index.md", "\n[design](/docs/design.md#1-cache)\n")],
  ["a reference definition fixed in history", ({ swap }) => swap("docs/old/refs.md", "[p]: ../todo.md", "[p]: ../design.md")],
  ["a target with parentheses fixed in history", ({ swap }) => swap("docs/old/refs.md", "../todo_(1).md", "../plan_(1)/x.md")],
  ["a target on its own line in a block quote fixed in history", ({ swap }) => swap("docs/old/refs.md", "> ../todo.md", "> ../design.md")],
  ["a target after a CRLF line ending fixed in history", ({ swap }) => swap("docs/old/crlf.md", "\r\n../todo.md)", "\r\n../design.md)")],
  ["a history file whose image target changes, with inline code in the image text", ({ swap }) => swap("docs/old/refs.md", "../img/a.png", "../img/b.png")],
  ["optional profile keys set to null", () => {}, { ...PROFILE, core: { ...PROFILE.core, source: null }, sections: [{ ...PROFILE.sections[0], rowTables: null }], history: { ...PROFILE.history, base: null } }],
  ["a link to another site that starts with //", ({ add }) => add("docs/index.md", "\n[x](//example.com/a.md)\n")],
  ["a history file whose image target changes, with HTML in the image text", ({ swap }) => swap("docs/old/html.md", "../img/a.png", "../img/b.png")],
  ["a history file whose link target changes after a lone CR in a block quote", ({ swap }) => swap("docs/old/span.md", "> ../todo.md", "> ../design.md")],
  ["a history file whose link target changes to one in angle brackets", ({ swap }) => swap("docs/old/alt.md", "[t](../todo.md)", "[t](<../to do.md>)")],
  ["a link to the repository root, which reaches README.md", ({ add }) => add("NOW.md", "[home](/)\n"), { ...PROFILE, entries: ["NOW.md"], reachable: "^(README\\.md|docs/)" }],
  ["a landing with a query", ({ swap }) => swap("docs/adr.md", "design.md#1-cache", "design.md?plain=1#1-cache")],
  ["a link to a heading of a folder's README", ({ put, add }) => { put("docs/README.md", "# Docs\n\n## Here\n"); add("docs/index.md", "\n[d](/docs#here)\n"); }],
  ["a path with a placeholder in its fragment", ({ add }) => add("README.md", "\nSee `weather/gone.py#<line>`.\n")],
  ["a path under a gone folder, written with ./", ({ add }) => add("README.md", "\nOnce `weather/./legacy/a.py`.\n")],
  ["open research whose status line comes first, after a byte order mark", (p) => { p.put("docs/ideas/marked.md", "\uFEFFStatus: open (marked)\n\n# Marked\n"); p.add("docs/todo.md", "\n[m](ideas/marked.md)\n"); p.add("docs/index.md", "\n[m](ideas/marked.md)\n"); }],
  ["a word that starts with a command prefix that has no trailing space", ({ add }) => add("README.md", "\nThe `makefile` is plain.\n"), { ...PROFILE, commands: [{ prefix: "make", makefile: "Makefile" }] }],
  ["a link with a query", ({ add }) => add("docs/index.md", "\n[d](design.md?plain=1#1-cache)\n")],
  ["a history file whose definition target changes, with a backtick in its label", ({ swap }) => swap("docs/old/label.md", "../todo.md", "../design.md")],
  ["open items that end at a heading with parentheses", ({ add }) => add("docs/todo.md", "\n## Done (old)\n\n- rain\n"), { ...PROFILE, research: { ...PROFILE.research, openUntil: "## Done (old)" } }],
);
// A log given as a glob is a log too: what it names in the past is not checked as the present.
ALLOWED.push(
  ["a log matched by a glob that names past paths, commands and changes", ({ put, add }) => { put("docs/journal/a.md", "# A\n\nThe old `weather/old.py` used to run with `make legacy`.\n"); add("docs/index.md", "\n[A](journal/a.md)\n"); }, { ...PROFILE, log: ["docs/log.md", "docs/journal/*.md"] }],
  ["a log written with a leading ./", () => {}, { ...PROFILE, log: "./docs/log.md" }],
  ["a log whose name has glob characters", ({ put, add }) => { put("docs/log[1].md", "# A\n\n`weather/old.py`\n"); add("docs/index.md", "\n[A](log%5B1%5D.md)\n"); }, { ...PROFILE, log: ["docs/log.md", "docs/log[1].md"] }],
);
ALLOWED.push(
  ["research linked from the repository root, with a query and an anchor", ({ swap }) => swap("docs/todo.md", "(ideas/wind.md)", "(/docs/ideas/wind.md?plain=1#wind)")],
  ["research linked with an encoded name", (p) => { p.put("docs/ideas/big wind.md", "# Big\n\nStatus: open (big)\n"); p.add("docs/todo.md", "\n[big](ideas/big%20wind.md)\n"); p.add("docs/index.md", "\n[b](ideas/big%20wind.md)\n"); }],
  ["research linked by reference, defined after the open items", (p) => { p.swap("docs/todo.md", "[notes](ideas/wind.md)", "[notes][n]"); p.add("docs/todo.md", "\n## Done\n\n[n]: ideas/wind.md\n"); }, { ...PROFILE, research: { ...PROFILE.research, openUntil: "## Done" } }],
  ["an index of the research folder needs no status", ({ put, add }) => { put("docs/ideas/README.md", "# Ideas\n"); add("docs/index.md", "\n[i](ideas/README.md)\n"); }],
);
ALLOWED.push(
  ["a decision withdrawn with when and why, its landing passage gone", ({ add }) => add("docs/adr.md", "| ADR-3 | x | y | withdrawn (2026-11-28: the feature was dropped) | - |\n")],
);
ALLOWED.push(
  ["a heading inside a list item does not end the open items", (p) => { p.swap("docs/todo.md", "- wind:", "- note\n\n  ## Done\n\n- wind:"); p.add("docs/todo.md", "\n## Done\n\n- rain\n"); }, { ...PROFILE, research: { ...PROFILE.research, openUntil: "## Done" } }],
);
ALLOWED.push(
  ["a history file's reference link relabeled, its definition with it", ({ swap }) => { swap("docs/old/refs.md", "[Plan][p]", "[Plan][plan]"); swap("docs/old/refs.md", "[p]: ../todo.md", "[plan]: ../todo.md"); }],
);
for (const [name, change, profile] of ALLOWED) test(`allowed: ${name}`, async () => assert.deepEqual(await failing(change, rows(profile)), []));

test("B1 regression: pin --write inside indented list and blockquote HTML blocks preserves markdown intact", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-b1-"));
  try {
    const at = (file) => join(root, file);
    for (const [file, text] of Object.entries(FILES)) {
      mkdirSync(dirname(at(file)), { recursive: true });
      writeFileSync(at(file), text);
    }
    const blockDoc = [
      "# Nested",
      "",
      "- item",
      "  <details>",
      "  <summary>s</summary>",
      "  <!-- pin: weather/cli.py#L2-L3 -->",
      "  </details>",
      "",
      "> <details>",
      "> <summary>q</summary>",
      "> <!-- pin: weather/cli.py#L2-L3 -->",
      "> </details>",
      "",
    ].join("\n");
    writeFileSync(at("docs/nested.md"), blockDoc);
    appendFileSync(at("docs/index.md"), "\n[Nested](nested.md)\n");

    const dry = syncPins(project(root, PROFILE), { write: false });
    const nestedChanges = dry.filter((c) => c.file === "docs/nested.md");
    assert.deepEqual(nestedChanges.map((c) => c.line), [6, 11]);

    syncPins(project(root, PROFILE), { write: true, files: ["docs/nested.md"] });
    const written = readFileSync(at("docs/nested.md"), "utf8");
    assert.equal(written, blockDoc.replaceAll("<!-- pin: weather/cli.py#L2-L3 -->", `<!-- pin: weather/cli.py#L2-L3@${CLI_PIN} -->`));
    const after = await check(root, PROFILE);
    assert.equal(after.find((r) => r.name.startsWith("pins are valid")).problems.length, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("B2 + N1 regression: shifted lines fail gate closed, relocate safely, and 1-line collisions never silently pass", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-b2-"));
  try {
    const at = (file) => join(root, file);
    for (const [file, text] of Object.entries(FILES)) {
      mkdirSync(dirname(at(file)), { recursive: true });
      writeFileSync(at(file), text);
    }
    // Insert unrelated imports above the pinned function
    writeFileSync(at("weather/cli.py"), `import os\nimport sys\n${CLI_PY}`);

    const shifted = await check(root, PROFILE);
    const gate = shifted.find((r) => r.name.startsWith("pins are valid"));
    assert.equal(gate.problems.length, 1);
    assert.match(gate.problems[0], /#L2-L3 moved to #L4-L5/);

    // Relocate updates line numbers ONLY, keeping the exact same hash, and now gate passes
    syncPins(project(root, PROFILE), { relocate: true });
    assert.match(readFileSync(at("docs/design.md"), "utf8"), new RegExp(`<!-- pin: weather/cli\\.py#L4-L5@${CLI_PIN} -->`));
    const relocated = await check(root, PROFILE);
    assert.equal(relocated.find((r) => r.name.startsWith("pins are valid")).problems.length, 0);

    // N1: 1-line pin whose line is edited while another function happens to contain the old line MUST fail gate
    const twoFns = "def a():\n    return 0\n\ndef b():\n    return 0\n";
    const ret0Pin = hashSourceSlice(twoFns, 2, 2).short;
    writeFileSync(at("weather/fns.py"), twoFns.replace("def a():\n    return 0", "def a():\n    return 1"));
    appendFileSync(at("docs/design.md"), `\n<!-- pin: weather/fns.py#L2@${ret0Pin} -->\n`);
    const n1 = await check(root, PROFILE);
    assert.equal(n1.find((r) => r.name.startsWith("pins are valid")).problems.length, 1);
    assert.match(n1.find((r) => r.name.startsWith("pins are valid")).problems[0], /#L2 moved to #L5/);

    // Insert 3 more lines above AND mutate the function body: gate MUST fail
    writeFileSync(at("weather/cli.py"), `import a\nimport b\nimport c\nimport os\nimport sys\n${CLI_PY.replace("3600", "999")}`);
    const mutated = await check(root, PROFILE);
    assert.equal(mutated.find((r) => r.name.startsWith("pins are valid")).problems.length, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("B2 edge: ambiguous move (duplicate identical windows) fails gate closed", async () => {
  const dup = await runFixture(({ put }) => put("weather/cli.py", `import os\n${CLI_PY}${CLI_PY}`));
  const gate = dup.find((r) => r.name.startsWith("pins are valid"));
  assert.equal(gate.problems.length, 1);
  assert.match(gate.problems[0], /now matches more than one place/);
});

test("review aid: codeToDocs warns without failing gates, clears on doc edit, and reports missing base (A6)", async () => {
  const withCodeOnly = await runFixture(({ put }) => put("weather/new.py", "# helper\n"));
  assert.deepEqual(withCodeOnly.filter((r) => r.level === "gate" && r.problems.length), []);
  const aid = withCodeOnly.find((r) => r.name.startsWith("code changed"));
  assert.equal(aid.level, "aid");
  assert.equal(aid.problems.length, 1);

  const withDocUpdated = await runFixture(({ put, add }) => {
    put("weather/new.py", "# helper\n");
    add("docs/design.md", "\nHelper note.\n");
  });
  assert.equal(withDocUpdated.find((r) => r.name.startsWith("code changed")).problems.length, 0);

  const degraded = await runFixture(() => {}, {
    ...PROFILE,
    codeToDocs: [{ code: "weather/**", docs: ["docs/design.md"], base: "origin/missing" }],
  });
  const codeToDocsResult = degraded.find((r) => r.name.startsWith("code changed"));
  assert.deepEqual(codeToDocsResult.problems, []);
  assert.equal(codeToDocsResult.notes.length, 1);
  assert.match(codeToDocsResult.notes[0], /base "origin\/missing" was not found/);
});

test("a check that throws an error reports it, and the other checks still run (A6)", async () => {
  const results = await runFixture(() => {}, { ...PROFILE, projectChecks: "nope.mjs" });
  const load = results.find((r) => r.name === "project checks load");
  assert.equal(load.errors.length, 1);
  assert.equal(load.errors[0], "nope.mjs (projectChecks in docaxioms.json) does not exist");
  assert.ok(results.filter((r) => r.name !== "project checks load").every((r) => Array.isArray(r.errors) && !r.errors.length));
  const thrown = await runFixture(({ put }) => put("own.mjs", "export default [{ name: \"own\", axioms: \"A6\", run: () => { throw new Error(\"boom\"); } }];\n"), { ...PROFILE, projectChecks: "own.mjs" });
  assert.deepEqual(thrown.find((r) => r.name === "own").errors, ["boom"]);
});

test("a link that leads outside the repository fails, and the file there is not read (A2, A4)", async () => {
  // Each run makes its own fixture, so its own file beside it: every one is removed.
  const made = [];
  const run = (change) => runFixture((tools) => {
    const outside = `${tools.root}-outside.md`;
    made.push(outside);
    const name = outside.split(/[\\/]/).pop();
    writeFileSync(outside, `# A\n\n[back](${tools.root.split(/[\\/]/).pop()}/docs/orphan.md)\n`);
    tools.put("docs/orphan.md", "# Orphan\n");
    change(tools, `../../${name}`);
  });
  try {
    const named = (results, start) => results.find((r) => r.name.startsWith(start)).problems;
    const linked = await run(({ add }, target) => add("docs/index.md", `\n[out](${target}#a)\n`));
    assert.deepEqual(named(linked, "links and anchors").filter((one) => /outside/.test(one)).length, 1);
    assert.ok(named(linked, "every current document is reachable").some((one) => one.includes("docs/orphan.md")));
    const landed = await run(({ swap }, target) => swap("docs/adr.md", "design.md#1-cache", `${target}#a`));
    assert.ok(named(landed, "a decision links").some((one) => /leads outside the repository/.test(one)));
  } finally { for (const outside of made) rmSync(outside, { force: true }); }
});

test("a target starting with // or with a scheme of two or more characters is not checked; ./ makes one with : in its first part a path, as the guide says", async () => {
  const links = async (body) => (await runFixture(({ add }) => add("docs/index.md", body))).find((r) => r.name.startsWith("links and anchors")).problems;
  const found = await links("\n[a](//nowhere/missing.md) [b](notes:missing.md) [c](./gone.md)\n");
  assert.equal(found.length, 1, found.join("\n"));
  assert.match(found[0], /gone\.md/);
  assert.ok((await links("\n[b](./notes:missing.md)\n")).some((one) => one.includes("notes:missing.md")));
});

test("the command name is the first word after the prefix that is not an option", async () => {
  const results = await runFixture(({ add }) => add("README.md", "\nRun `make -s deploy`.\n"));
  const found = results.find((r) => r.name.startsWith("commands named")).problems;
  assert.equal(found.length, 1);
  assert.match(found[0], /\bdeploy\b/);
  assert.doesNotMatch(found[0], /-s\b/);
});

test("a link through a symbolic link that leads outside the repository fails, and the target is not read (A2, A4)", async () => {
  let outside;
  try {
    const results = await runFixture(({ root, add }) => {
      outside = mkdtempSync(join(tmpdir(), "docaxioms-out-"));
      writeFileSync(join(outside, "a.md"), "# A\n");
      symlinkSync(outside, join(root, "external"));
      add("docs/index.md", "\n[x](/external/a.md#a)\n");
    });
    assert.ok(results.find((r) => r.name.startsWith("links and anchors")).problems.some((one) => /external\/a\.md#a leads outside/.test(one)));
  } finally { if (outside) rmSync(outside, { recursive: true, force: true }); }
});

test("an invalid profile setting is ignored and the other checks run; only a profile that is not an object stops them (A6, A7)", async () => {
  const none = await runFixture(() => {}, []);
  assert.match(none[0].problems.join("\n"), /the profile must be a JSON object/);
  assert.ok(none.slice(1).every((r) => r.errors.length === 1 && !r.problems.length));
  const one = await runFixture(({ add }) => add("docs/index.md", "\n[x](gone.md)\n"), { ...PROFILE, codeExtensions: ".py", foo: 1 });
  assert.match(one[0].problems.join("\n"), /codeExtensions must be a list of strings/);
  assert.match(one[0].problems.join("\n"), /foo is not a key/);
  assert.deepEqual(one.filter((r) => r.errors.length).map((r) => r.name), []);
  assert.ok(one.find((r) => r.name.startsWith("links and anchors")).problems.some((x) => /gone\.md/.test(x)));
  assert.equal(project(process.cwd(), { ignore: 1, entries: ["README.md"] }).profile.ignore, undefined);
  assert.throws(() => project(process.cwd(), null), /the profile must be a JSON object/);
});

test("reachability does not follow a folder's README.md that links outside the repository (A2, A4)", async () => {
  const outside = mkdtempSync(join(tmpdir(), "docaxioms-readme-"));
  try {
    writeFileSync(join(outside, "README.md"), "# Out\n\n[o](orphan.md)\n");
    const results = await runFixture(({ root, put, add }) => {
      put("docs/orphan.md", "# Orphan\n");
      symlinkSync(join(outside, "README.md"), join(root, "docs/README.md"));
      add("README.md", "\n[d](docs)\n");
    });
    assert.ok(results.find((r) => r.name.startsWith("every current document is reachable")).problems.includes("docs/orphan.md"));
  } finally { rmSync(outside, { recursive: true, force: true }); }
});

test("an entry that links outside the repository, or a broken link, is not followed (A2, A4)", async () => {
  const outside = mkdtempSync(join(tmpdir(), "docaxioms-entry-"));
  try {
    writeFileSync(join(outside, "START.md"), "# Out\n\n[o](docs/orphan.md)\n");
    const results = await runFixture(({ root, put, add }) => {
      put("docs/orphan.md", "# Orphan\n");
      symlinkSync(join(outside, "START.md"), join(root, "START.md"));
      symlinkSync(join(outside, "nothing"), join(root, "external"));
      add("docs/index.md", "\n[x](/external/missing.md)\n");
    }, { ...PROFILE, entries: ["README.md", "START.md"] });
    assert.ok(results.find((r) => r.name.startsWith("every current document is reachable")).problems.includes("docs/orphan.md"));
    assert.ok(results.find((r) => r.name.startsWith("links and anchors")).problems.some((one) => /external\/missing\.md leads outside/.test(one)));
  } finally { rmSync(outside, { recursive: true, force: true }); }
});

test("project checks whose export is not a list of checks are refused, and none of them runs", async () => {
  for (const exported of ["{}", "[null]", "new Set([{ name: \"own\", axioms: \"A6\", run: () => [\"ran\"] }])"]) {
    const results = await runFixture(({ put }) => put("own.mjs", `export default ${exported};\n`), { ...PROFILE, projectChecks: "own.mjs" });
    assert.match(results.find((r) => r.name === "project checks load").errors[0], /not a list of checks/);
    assert.equal(results.find((r) => r.name === "own"), undefined);
  }
});

test("pin --write with a scope does not read the pins of other documents", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-scope2-"));
  try {
    const at = (file) => join(root, file);
    for (const [file, text] of Object.entries(FILES)) { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), text); }
    writeFileSync(at("docs/other.md"), "# Other\n\n<!-- pin: docs -->\n");
    const scoped = syncPins(project(root, PROFILE), { write: true, files: ["docs/design.md"] });
    assert.deepEqual(scoped, []);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a file named in the profile that links outside the repository is reported, not read (A2, A4)", async () => {
  const outside = mkdtempSync(join(tmpdir(), "docaxioms-core-"));
  try {
    writeFileSync(join(outside, "LAW.md"), FILES["law/LAW.md"]);
    const results = await runFixture(({ root, drop }) => { drop("law/LAW.md"); symlinkSync(join(outside, "LAW.md"), join(root, "law/LAW.md")); });
    const core = results.find((r) => r.name.startsWith("core files"));
    assert.deepEqual(core.errors, []);
    assert.ok(core.problems.some((one) => one.startsWith("law/LAW.md")), core.problems.join("\n"));
  } finally { rmSync(outside, { recursive: true, force: true }); }
});

test("an invalid setting drops only that setting, or the one list item that holds it", async () => {
  const results = await runFixture(() => {}, { ...PROFILE, "commands.foo": 1, commands: [...PROFILE.commands, { prefix: "" }] });
  assert.equal(results[0].problems.length, 3);
  assert.deepEqual(results.filter((r) => r.errors.length).map((r) => r.name), []);
  const bad = await runFixture(({ add }) => add("README.md", "\nRun `make deploy`.\n"), { ...PROFILE, "commands.foo": 1, commands: [{ prefix: "make", makefile: "Makefile" }, { prefix: "" }] });
  assert.deepEqual(bad.find((r) => r.name.startsWith("commands named")).problems, ["README.md:5: `make deploy` is not a defined command"]);
});

test("project checks load only from a file inside the repository, and a sparse array is refused", async () => {
  const outside = mkdtempSync(join(tmpdir(), "docaxioms-own-"));
  try {
    writeFileSync(join(outside, "own.mjs"), "export default [{ name: \"ext\", axioms: \"A6\", run: () => [\"ran\"] }];\n");
    const linked = await runFixture(({ root }) => symlinkSync(join(outside, "own.mjs"), join(root, "own.mjs")), { ...PROFILE, projectChecks: "own.mjs" });
    assert.match(linked.find((r) => r.name === "project checks load").errors[0], /is not a file|leads outside the repository/);
    assert.equal(linked.find((r) => r.name === "ext"), undefined);
  } finally { rmSync(outside, { recursive: true, force: true }); }
  const holes = await runFixture(({ put }) => put("own.mjs", "export default [,];\n"), { ...PROFILE, projectChecks: "own.mjs" });
  assert.match(holes.find((r) => r.name === "project checks load").errors[0], /not a list of checks/);
});

test("scoped pin --write opens no other document, and accepts a full path to a file whose name starts with ..", { skip: process.platform === "win32" || process.getuid?.() === 0 }, () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-scope3-"));
  try {
    const at = (file) => join(root, file);
    for (const [file, text] of Object.entries(FILES)) { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), text); }
    writeFileSync(at("docs/..notes.md"), "# Notes\n\n<!-- pin: weather/cli.py#L2-L3@000000000000 -->\n");
    writeFileSync(at("docs/locked.md"), "# Locked\n");
    chmodSync(at("docs/locked.md"), 0o000);
    const changes = syncPins(project(root, PROFILE), { write: true, files: [at("docs/..notes.md")] });
    assert.deepEqual(changes.map((one) => [one.file, one.status]), [["docs/..notes.md", "updated"]]);
    chmodSync(at("docs/locked.md"), 0o644);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("an invalid setting that limits its object, such as core.dir or an exempt list, drops the whole object", async () => {
  const results = await runFixture(() => {}, { ...PROFILE, core: { ...PROFILE.core, dir: "law/" } });
  assert.match(results[0].problems.join("\n"), /core\.dir/);
  // Left with core.files but no core.dir, the check would look for LAW.md at the root and count law/ as current.
  assert.deepEqual(results.filter((r) => r.name !== results[0].name && (r.problems.length || r.errors.length)).map((r) => r.name), []);
  assert.equal(usableProfile({ evolutionary: { phrases: ["used to"], exempt: [""] } }).evolutionary, undefined);
});

test("autonomy takes only direct, balanced or delegated; any other value is dropped, so direct is read", () => {
  for (const value of ["direct", "balanced", "delegated", null]) assert.deepEqual(profileProblems({ autonomy: value }), []);
  for (const value of ["Balanced", "autonomous", "", " direct", 1, true, ["balanced"]]) {
    assert.deepEqual(profileProblems({ autonomy: value }), ['docaxioms.json: autonomy must be one of "direct", "balanced" or "delegated"'], JSON.stringify(value));
    assert.deepEqual(usableProfile({ autonomy: value }), {});
    assert.deepEqual(differences({}, usableProfile({ autonomy: value })), differences({}, {}));
  }
});

test("autonomy is a difference only when it is above the template's, which is direct when not written", () => {
  const line = (template, now) => differences(template, now).filter((one) => one.set === "autonomy");
  assert.deepEqual(line({}, {}), []);
  assert.deepEqual(line({}, { autonomy: "direct" }), []);
  assert.deepEqual(line({}, { autonomy: "balanced" }), [{ set: "autonomy", now: "balanced" }]);
  assert.deepEqual(line({ autonomy: "balanced" }, { autonomy: "balanced" }), []);
  assert.deepEqual(line({ autonomy: "balanced" }, { autonomy: "delegated" }), [{ set: "autonomy", now: "delegated" }]);
  assert.deepEqual(line({ autonomy: "delegated" }, { autonomy: "balanced" }), []);
  assert.deepEqual(line({ autonomy: "balanced" }, { autonomy: "direct" }), []);
});

test("a project's own x- values are passed on unchanged, even ones that cannot be copied", () => {
  const helper = () => true;
  assert.equal(usableProfile({ "x-helper": helper })["x-helper"], helper);
});

test("garden lists no stage card when the card names a folder", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-gardencard-"));
  try {
    for (const [file, text] of Object.entries(FILES)) { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); }
    assert.equal(gardenManifest(root, { ...PROFILE, card: { file: "docs", maxLines: 10 } }).stageCard, null);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a symbolic link to a folder inside the repository is treated as that folder, for anchors and for code pins", async () => {
  const results = await runFixture(({ root, put, add }) => {
    put("docs/sub/README.md", "# Sub\n\n## Here\n");
    symlinkSync(join(root, "docs/sub"), join(root, "docs/alias"));
    add("docs/index.md", "\n[s](sub#here) [a](alias#missing)\n\n<!-- pin: docs/alias -->\n");
  });
  assert.deepEqual(results.filter((r) => r.errors.length).map((r) => r.name), []);
  assert.ok(results.find((r) => r.name.startsWith("links and anchors")).problems.some((one) => /alias#missing names a heading/.test(one)));
  assert.ok(results.find((r) => r.name.startsWith("pins are valid")).problems.some((one) => /docs\/alias/.test(one)));
});

test("a sparse array in the profile is not valid", () => {
  assert.equal(usableProfile({ budgets: [{ files: new Array(1), maxLines: 1 }] }).budgets.length, 0);
});

test("withoutNulls keeps a project's own x- data as it is", () => {
  assert.deepEqual(withoutNulls({ a: null, b: { c: null }, "x-own": { d: null }, "x-none": null }), { b: {}, "x-own": { d: null }, "x-none": null });
});

test("a code pin through a symbolic link out of the repository is not read (A2, A4)", async () => {
  const outside = mkdtempSync(join(tmpdir(), "docaxioms-pinout-"));
  try {
    writeFileSync(join(outside, "secret.txt"), "one\ntwo\n");
    const results = await runFixture(({ root, add }) => {
      symlinkSync(join(outside, "secret.txt"), join(root, "docs/secret.txt"));
      add("docs/design.md", "\n<!-- pin: docs/secret.txt#L1-L2 -->\n");
    });
    const pins = results.find((r) => r.name.startsWith("pins are valid")).problems;
    assert.ok(pins.some((one) => /leads outside the repository/.test(one)), pins.join("\n"));
  } finally { rmSync(outside, { recursive: true, force: true }); }
});

test("scoped pin --write reports only its scope, and writes nothing if part of the scope matches no pin", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-scope-"));
  try {
    const at = (file) => join(root, file);
    for (const [file, text] of Object.entries(FILES)) { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), text); }
    writeFileSync(at("docs/other.md"), "# Other\n\n<!-- pin: weather/gone.py#L1@000000000000 -->\n");
    writeFileSync(at("docs/stale.md"), "# Stale\n\n<!-- pin: weather/cli.py#L2-L3@000000000000 -->\n");
    const scoped = syncPins(project(root, PROFILE), { write: true, files: ["/docs/stale.md"] });
    writeFileSync(at("docs/stale.md"), "# Stale\n\n<!-- pin: weather/cli.py#L2-L3@000000000000 -->\n");
    const onMachine = syncPins(project(root, PROFILE), { write: true, files: [at("docs/stale.md")] });
    assert.deepEqual(onMachine.map((one) => [one.file, one.status, one.written]), [["docs/stale.md", "updated", true]]);
    assert.deepEqual(scoped.map((one) => [one.file, one.status, one.written]), [["docs/stale.md", "updated", true]]);
    writeFileSync(at("docs/stale.md"), "# Stale\n\n<!-- pin: weather/cli.py#L2-L3@000000000000 -->\n");
    const typo = syncPins(project(root, PROFILE), { write: true, files: ["docs/stale.md", "docs/typo.md"] });
    assert.deepEqual(typo.map((one) => one.status), ["no-match"]);
    assert.match(readFileSync(at("docs/stale.md"), "utf8"), /@000000000000/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a check that throws something other than an Error is still reported, and the next check runs", async () => {
  const results = await runFixture(({ put }) => put("own.mjs", "export default [{ name: \"first\", axioms: \"A6\", run: () => { throw null; } }, { name: \"second\", axioms: \"A6\", run: () => [] }];\n"), { ...PROFILE, projectChecks: "own.mjs" });
  assert.deepEqual(results.find((r) => r.name === "first").errors, ["null"]);
  const bare = await runFixture(({ put }) => put("own.mjs", "export default [{ name: \"first\", axioms: \"A6\", run: () => { throw Object.create(null); } }, { name: \"second\", axioms: \"A6\", run: () => [] }];\n"), { ...PROFILE, projectChecks: "own.mjs" });
  assert.equal(bare.find((r) => r.name === "first").errors.length, 1);
  assert.deepEqual(bare.find((r) => r.name === "second").errors, []);
  assert.deepEqual(results.find((r) => r.name === "second").errors, []);
});

test("history gate says when its base is missing, and does not compare against HEAD instead (A6)", async () => {
  const history = (results) => results.find((r) => r.name.startsWith("a history file"));
  const found = history(await runFixture(() => {}));
  assert.deepEqual(found.notes, []);
  const missing = history(await runFixture(() => {}, { ...PROFILE, history: { ...PROFILE.history, base: "origin/missing" } }));
  assert.deepEqual(missing.problems, []);
  assert.equal(missing.notes.length, 1);
  assert.match(missing.notes[0], /base "origin\/missing" was not found/);
  const changed = history(await runFixture(({ swap }) => swap("docs/old/first.md", "Old text,", "New text,"), { ...PROFILE, history: { ...PROFILE.history, base: "origin/missing" } }));
  assert.deepEqual(changed.problems, []);
  assert.equal(changed.notes.length, 1);
  assert.match(changed.notes[0], /there is no baseline/);
  const unset = history(await runFixture(() => {}, { ...PROFILE, history: { ...PROFILE.history, base: null } }));
  assert.match(unset.notes[0], /base "origin\/main" was not found/);
});

test("history gate says when there is no commit to compare with", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-nocommit-"));
  try {
    mkdirSync(join(root, "docs/old"), { recursive: true });
    writeFileSync(join(root, "docs/old/a.md"), "# A\n\n> OUT OF DATE\n");
    execFileSync("git", ["-C", root, "init", "-q"], { stdio: "ignore" });
    const results = await check(root, { history: { dir: "docs/old", banner: "OUT OF DATE", erratum: "## Erratum ", base: "main" } });
    const gate = results.find((r) => r.name.startsWith("a history file"));
    assert.deepEqual(gate.problems, []);
    assert.match(gate.notes[0], /no commit to compare with/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("review aid: evolutionary phrasing reports exact line inside multi-line paragraph and skips exempt/fences", async () => {
  const flagged = await runFixture(({ add }) => add("docs/design.md", "\nLine one of paragraph.\nLine two used to live in memory.\n"));
  assert.deepEqual(flagged.filter((r) => r.level === "gate" && r.problems.length), []);
  const aid = flagged.find((r) => r.name.startsWith("current descriptions"));
  assert.equal(aid.level, "aid");
  assert.equal(aid.problems.length, 1);
  assert.match(aid.problems[0], /docs\/design\.md:14:/);

  const exempt = await runFixture(({ add }) => {
    add("README.md", "\nThis project used to have a flag.\n");
    add("docs/design.md", "\n```txt\nThis used to apply.\n```\n");
  });
  assert.equal(exempt.find((r) => r.name.startsWith("current descriptions")).problems.length, 0);
});

test("gardenManifest includes README and stageCard, ignores evolutionary.exempt, and honours garden.exempt", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-garden-"));
  try {
    const at = (file) => join(root, file);
    for (const [file, text] of Object.entries(FILES)) {
      mkdirSync(dirname(at(file)), { recursive: true });
      writeFileSync(at(file), text);
    }
    const manifest = gardenManifest(root, { ...PROFILE, garden: { exempt: ["docs/index.md"] } });
    assert.ok(manifest.descriptions.some((item) => item.file === "README.md"));
    assert.equal(manifest.descriptions.some((item) => item.file === "docs/index.md"), false);
    assert.equal(manifest.stageCard.file, "NOW.md");
    const design = manifest.descriptions.find((item) => item.file === "docs/design.md");
    assert.equal(design.pins, 1);
    assert.deepEqual(design.mappedCode, ["weather/**"]);
    assert.equal(manifest.descriptions.some((item) => item.file === "docs/adr.md"), false);
    assert.equal(manifest.descriptions.some((item) => item.file === "docs/log.md"), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("withoutFences strips fenced blocks while preserving 4-space indented code", () => {
  const src = "def f():\n    return 1\n```\nignored\n```\n    return 2\n";
  const out = withoutFences(src);
  assert.match(out, /return 1/);
  assert.match(out, /return 2/);
  assert.doesNotMatch(out, /ignored/);
});

test("the core holds none of the listed names: a machine's path, an address, another tool, another script; the axioms do not name docaxioms either", async () => {
  const core = ["GUIDE.md", "GARDEN.md", "AXIOMS.lock.md"].map((file) => readFileSync(new URL(`../core/${file}`, import.meta.url), "utf8"));
  // A line number in a pin is not a project identifier.
  for (const text of core) assert.doesNotMatch(text.replace(/`#L\d+`/g, ""), /\/(?:Users|home)\/|@\w+\.\w|https?:|\b(?:Claude|Codex|Gemini|GPT|npm|cargo|pip|git)\b|\p{Script=Han}|\b[A-Z]{1,3}\d{2,}\b|\bAD-/u);
  // The guide and the garden page may name docaxioms' own commands and profile; the axioms name nothing of it (AD-15).
  assert.doesNotMatch(core[2], /docaxioms/i);
});

// A git that fails on purpose: a script ahead of git on PATH that exits 128 for the named subcommand, and runs the
// real git otherwise. It is switched on only while the check runs, after the fixture's own commits.
function failingGit(subcommand) {
  const dir = mkdtempSync(join(tmpdir(), "docaxioms-git-"));
  const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
  writeFileSync(join(dir, "git"), `#!/bin/sh\nfor a in "$@"; do [ "$a" = "${subcommand}" ] && { echo "fatal: failed on purpose" >&2; exit 128; }; done\nexec "${real}" "$@"\n`);
  chmodSync(join(dir, "git"), 0o755);
  const path = process.env.PATH;
  return {
    on: () => { process.env.PATH = `${dir}:${path}`; },
    off: () => { process.env.PATH = path; rmSync(dir, { recursive: true, force: true }); },
  };
}

test("a git command that fails is an error, not an empty result (A6)", { skip: process.platform === "win32" }, async () => {
  const run = async (subcommand, change = () => {}) => {
    const git = failingGit(subcommand);
    try { return await runFixture((tools) => { change(tools); git.on(); }); } finally { git.off(); }
  };
  const listing = await run("ls-files");
  assert.ok(listing.length > 1 && listing.every((r) => /^not run: git ls-files .*failed/.test(r.errors[0])), JSON.stringify(listing[0]));
  const diff = await run("diff");
  assert.match(diff.find((r) => r.name.startsWith("a history file")).errors[0], /git diff .*failed/);
  assert.match(diff.find((r) => r.name.startsWith("code changed")).errors[0], /git diff .*failed/);
  const show = await run("show", ({ add }) => add("docs/old/first.md", "\n## Erratum 2026-11-23\n\nTwo hours.\n"));
  assert.match(show.find((r) => r.name.startsWith("a history file")).errors[0], /git show .*failed/);
  const base = await run("merge-base");
  assert.match(base.find((r) => r.name.startsWith("a history file")).errors[0], /git merge-base .*failed/);
});

test("a project check must return findings as a list of text, or { problems, notes } (A6)", async () => {
  const returned = async (value) => {
    const results = await runFixture(({ put }) => put("own.mjs", `export default [{ name: "own", axioms: "A6", run: () => (${value}) }];\n`), { ...PROFILE, projectChecks: "own.mjs" });
    return results.find((r) => r.name === "own");
  };
  for (const bad of ["undefined", "{}", "{ problems: 'x' }", "[1]", "{ problems: [], notes: 'x' }"]) {
    const own = await returned(bad);
    assert.equal(own.errors.length, 1, `${bad} should be an error`);
    assert.match(own.errors[0], /list of findings/);
  }
  for (const good of ["[]", "['found']", "{ problems: [] }", "{ problems: [], notes: ['said'] }"]) {
    assert.deepEqual((await returned(good)).errors, [], `${good} should be accepted`);
  }
});

test("a configured rule that matches nothing says so in a note (A6)", async () => {
  const notesOf = (results, prefix) => results.find((r) => r.name.startsWith(prefix)).notes;
  const results = await runFixture(() => {}, {
    ...PROFILE,
    budgets: [...PROFILE.budgets, { files: "nowhere/*.md", maxLines: 5 }],
    sections: [...PROFILE.sections, { ...PROFILE.sections[0], files: "^nowhere/" }],
    codeToDocs: [...PROFILE.codeToDocs, { code: "nowhere/**", docs: ["docs/design.md"], base: "main" }],
  });
  assert.deepEqual(notesOf(results, "documents with a size budget"), ['budget files "nowhere/*.md" match no current document or agent file that is not exempt, as measured under the name it stands for, so nothing was measured']);
  assert.deepEqual(notesOf(results, "cited sections"), ['section files "^nowhere/" match no code file, so nothing was searched for citations']);
  assert.deepEqual(notesOf(results, "code changed"), ['codeToDocs code "nowhere/**" matches no file, so no change can be noticed']);
  const plain = await runFixture(() => {});
  for (const prefix of ["documents with a size budget", "cited sections", "code changed"]) assert.deepEqual(notesOf(plain, prefix), []);
});

test("pin --write shows the lines a whole-file pin now covers", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-whole-"));
  try {
    const at = (file) => join(root, file);
    for (const [file, text] of Object.entries(FILES)) { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), text); }
    writeFileSync(at("docs/whole.md"), "# Whole\n\n<!-- pin: weather/cli.py -->\n");
    const [change] = syncPins(project(root, PROFILE), { write: true, files: ["docs/whole.md"] });
    assert.equal(change.written, true);
    assert.deepEqual(change.preview.lines.map((one) => one.line), [1, 2, 3]);
    assert.equal(change.preview.lines[1].text, "def ttl():");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("an empty document has no lines", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-empty-"));
  try {
    const at = (file) => join(root, file);
    for (const [file, text] of Object.entries(FILES)) { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), text); }
    writeFileSync(at("docs/blank.md"), "");
    writeFileSync(at("NOW.md"), "");
    const manifest = gardenManifest(root, PROFILE);
    assert.equal(manifest.descriptions.find((one) => one.file === "docs/blank.md").lines, 0);
    assert.equal(manifest.stageCard.lines, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a repository git cannot read, or a git that is not there, is an error; a git hook's repository is not read (A6)", { skip: process.platform === "win32" }, async () => {
  // A commit object that is gone: HEAD still names it, but it cannot be read.
  const lost = await runFixture(({ root }) => {
    const id = execFileSync("git", ["-C", root, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    rmSync(join(root, ".git/objects", id.slice(0, 2), id.slice(2)));
  });
  assert.match(lost.find((r) => r.name.startsWith("a history file")).errors[0], /git rev-parse .*\^\{commit\} failed/);
  // git missing from PATH, in a repository.
  const path = process.env.PATH;
  const empty = mkdtempSync(join(tmpdir(), "docaxioms-nopath-"));
  try {
    const missing = await runFixture(() => { process.env.PATH = empty; });
    assert.ok(missing.every((r) => /git was not found/.test(r.errors[0])), JSON.stringify(missing[0]));
  } finally { process.env.PATH = path; rmSync(empty, { recursive: true, force: true }); }
  // A hook sets GIT_DIR and GIT_INDEX_FILE to its own repository; the check still reads the one it is given.
  const hook = mkdtempSync(join(tmpdir(), "docaxioms-hook-"));
  try {
    execFileSync("git", ["-C", hook, "init", "-q"], { stdio: "ignore" });
    const results = await runFixture(() => { process.env.GIT_DIR = join(hook, ".git"); process.env.GIT_INDEX_FILE = join(hook, ".git/index"); });
    assert.deepEqual(results.filter((r) => r.errors.length || (r.level === "gate" && r.problems.length)).map((r) => r.name), []);
  } finally { delete process.env.GIT_DIR; delete process.env.GIT_INDEX_FILE; rmSync(hook, { recursive: true, force: true }); }
});

test("a project in a folder of a larger repository compares its own paths", async () => {
  const outer = mkdtempSync(join(tmpdir(), "docaxioms-outer-"));
  try {
    const root = join(outer, "sub");
    for (const [file, text] of Object.entries(FILES)) { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); }
    const git = (...args) => execFileSync("git", ["-C", outer, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    git("init", "-q", "-b", "main"); git("add", "-A"); git("commit", "-qm", "base"); git("checkout", "-qb", "work");
    const history = async () => (await check(root, PROFILE)).find((r) => r.name.startsWith("a history file"));
    appendFileSync(join(root, "docs/old/first.md"), "\n## Erratum 2026-11-23\n\nTwo hours.\n");
    assert.deepEqual(await history(), { ...(await history()), problems: [], errors: [] });
    writeFileSync(join(root, "docs/old/first.md"), readFileSync(join(root, "docs/old/first.md"), "utf8").replace("Old text,", "New text,"));
    const changed = await history();
    assert.deepEqual([changed.errors, changed.problems.length], [[], 1]);
    assert.match(changed.problems[0], /^docs\/old\/first\.md: /);
    const aid = (await check(root, { ...PROFILE, codeToDocs: [{ code: "weather/**", docs: ["docs/design.md"], base: "main" }] })).find((r) => r.name.startsWith("code changed"));
    assert.deepEqual(aid.problems, []);
    appendFileSync(join(root, "weather/cli.py"), "# more\n");
    const touched = (await check(root, { ...PROFILE, codeToDocs: [{ code: "weather/**", docs: ["docs/design.md"], base: "main" }] })).find((r) => r.name.startsWith("code changed"));
    assert.match(touched.problems[0], /^docs\/design\.md: code it describes changed \(weather\/cli\.py\)/);
  } finally { rmSync(outer, { recursive: true, force: true }); }
});

test("a note for a rule that matches nothing is not given when a matching file was deleted, and is given when every match is exempt", async () => {
  const aidOf = (results) => results.find((r) => r.name.startsWith("code changed"));
  const deleted = aidOf(await runFixture(({ drop }) => drop("weather/empty.py"), { ...PROFILE, codeToDocs: [{ code: "weather/empty.py", docs: ["docs/design.md"], base: "main" }] }));
  assert.deepEqual(deleted.notes, []);
  assert.equal(deleted.problems.length, 1);
  const exempt = (await runFixture(() => {}, { ...PROFILE, budgets: [{ files: "README.md", exempt: ["README.md"], maxLines: 1 }] })).find((r) => r.name.startsWith("documents with a size budget"));
  assert.deepEqual(exempt.notes, ['budget files "README.md" match no current document or agent file that is not exempt, as measured under the name it stands for, so nothing was measured']);
});

test("a check result of null, or with a hole in a list, is an error", async () => {
  for (const bad of ["null", "[,]", "{ problems: [,] }"]) {
    const results = await runFixture(({ put }) => put("own.mjs", `export default [{ name: "own", axioms: "A6", run: () => (${bad}) }];\n`), { ...PROFILE, projectChecks: "own.mjs" });
    assert.equal(results.find((r) => r.name === "own").errors.length, 1, bad);
  }
});

test("a whole-file pin previews at most its first lines, and an empty file previews none", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-whole2-"));
  try {
    const at = (file) => join(root, file);
    for (const [file, text] of Object.entries(FILES)) { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), text); }
    writeFileSync(at("weather/long.py"), Array.from({ length: 20 }, (_, index) => `x${index} = ${index}`).join("\n") + "\n");
    writeFileSync(at("docs/whole.md"), "# Whole\n\n<!-- pin: weather/long.py -->\n\n<!-- pin: weather/empty.py -->\n");
    const [long, empty] = syncPins(project(root, PROFILE), { write: true, files: ["docs/whole.md"] });
    assert.deepEqual([long.preview.lines.length, long.preview.truncated, long.preview.lines.at(-1).line], [12, 8, 12]);
    assert.deepEqual(empty.preview, { lines: [], truncated: 0 });
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a project in a folder its repository ignores is checked file by file; a .git that git cannot read is an error; a tag base is its commit", async () => {
  const outer = mkdtempSync(join(tmpdir(), "docaxioms-ignored-"));
  try {
    const root = join(outer, "scratch/p");
    for (const [file, text] of Object.entries(FILES)) { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); }
    writeFileSync(join(outer, ".gitignore"), "scratch/\n");
    const git = (...args) => execFileSync("git", ["-C", outer, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    git("init", "-q", "-b", "main"); git("add", "-A"); git("commit", "-qm", "base");
    appendFileSync(join(root, "docs/index.md"), "\n[gone](gone.md)\n");
    const links = (await check(root, PROFILE)).find((r) => r.name === "links and anchors resolve");
    assert.deepEqual(links.problems.map((one) => one.split(":")[0]), ["docs/index.md"]);
    // A .git file that points nowhere: git cannot read the repository above.
    const broken = join(outer, "broken");
    mkdirSync(broken);
    writeFileSync(join(broken, ".git"), "gitdir: /nowhere/at/all\n");
    assert.ok((await check(broken, {})).every((r) => /^not run: git .*failed/.test(r.errors[0])));
  } finally { rmSync(outer, { recursive: true, force: true }); }
  const tagged = await runFixture(({ root }) => {
    execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "tag", "-a", "v1", "-m", "t", "main"], { stdio: "ignore" });
  }, { ...PROFILE, history: { ...PROFILE.history, base: "v1" } });
  const history = tagged.find((r) => r.name.startsWith("a history file"));
  assert.deepEqual([history.notes, history.errors], [[], []]);
});

// Defect 33: a pin is written where its comment is, in a document that starts with a byte order mark too.
test("a pin is written in place in a document that starts with a byte order mark", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-"));
  try {
    const at = (file) => join(root, file);
    for (const [file, text] of Object.entries(FILES)) {
      mkdirSync(dirname(at(file)), { recursive: true });
      writeFileSync(at(file), text);
    }
    const doc = "\uFEFF# Marked\n\n<!-- pin: weather/cli.py#L2-L3 -->\n";
    writeFileSync(at("docs/marked.md"), doc);
    appendFileSync(at("docs/index.md"), "\n[Marked](marked.md)\n");
    syncPins(project(root, PROFILE), { write: true, files: ["docs/marked.md"] });
    assert.equal(readFileSync(at("docs/marked.md"), "utf8"), doc.replace("#L2-L3 -->", `#L2-L3@${CLI_PIN} -->`));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("without the heading that ends the open items, research linked from the plan still counts as unlinked", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "until-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "ideas"));
  writeFileSync(join(root, "plan.md"), "# Plan\n\n- wind: [notes](ideas/wind.md)\n");
  writeFileSync(join(root, "ideas/wind.md"), "# Wind\n\nStatus: open (wind)\n");
  const codes = async (openUntil) => (await check(root, { research: { dir: "ideas", items: "plan.md", openUntil } }))
    .find((one) => one.name.startsWith("open research")).findings.map((one) => one.code);
  assert.deepEqual(await codes("## Done"), ["items-heading-missing", "research-unlinked"]);
  assert.deepEqual(await codes(undefined), []);
});

test("a clean checkout needs link and image targets, folders and the README used for a heading", async () => {
  const results = await runFixture(({ at, root, add, put }) => {
    put(".gitignore", "local/\nfull/*\nbook/README.md\n");
    put("local/a.png", "x");
    put("full/a", "x");
    put("book/index", "x");
    put("book/README.md", "# Here\n");
    mkdirSync(at("empty"));
    put("nested/a", "x");
    execFileSync("git", ["-C", root, "init", "-q", "nested"]);
    add("README.md", "\n[a](local/a.png) ![i](local/a.png) [l](local) [f](full) [e](empty) [b](book#here) [n](nested) [a](nested/a)\n");
  });
  const links = results.find(r => r.name === "links and anchors resolve");
  assert.deepEqual(links.findings.map(f => f.code), Array(8).fill("link-unlisted"));
  assert.match(links.problems.join("\n"), /book\/README.md/);
});

test("a clean checkout needs each symbolic link and what it leads to", { skip: process.platform === "win32" }, async () => {
  const results = await runFixture(({ root, at, put, add }) => {
    put(".gitignore", "hidden\nlocal\n");
    put("local/a", "x");
    symlinkSync("weather", at("hidden"));
    symlinkSync("local", at("alias"));
    symlinkSync("alias/a", at("through"));
    symlinkSync("weather", at("ok"));
    symlinkSync("loop/more", at("loop"));
    assert.equal(project(root, PROFILE).inCheckout("loop"), undefined);
    execFileSync("git", ["-C", root, "add", "alias", "through"]);
    add("README.md", "\n[x](hidden/cli.py) [y](alias/a) [z](through) [ok](ok/cli.py)\n");
  });
  assert.deepEqual(results.find(r => r.name === "links and anchors resolve").findings.map(f => f.code), Array(3).fill("link-unlisted"));
});

test("a clean checkout needs decision landings", async () => {
  const results = await runFixture(({ put, swap }) => {
    put(".gitignore", "local.md\n");
    put("docs/local.md", "# Here\n\nADR-2\n");
    swap("docs/adr.md", "design.md#1-cache", "local.md#here");
  });
  assert.ok(results.flatMap(r => r.findings).some(f => f.code === "landing-unlisted"));
});

test("a clean checkout needs both kinds of pin target and pin --write leaves them alone", async () => {
  await runFixture(({ root, at, put }) => {
    put(".gitignore", "local.*\n");
    put("local.py", "x");
    put("local.md", "# Here\n\nx\n");
    const text = "<!-- pin: local.py -->\n\n<!-- pin: local.md#here -->\n";
    put("pins.md", text);
    const pins = syncPins(project(root, PROFILE), { write: true, files: ["pins.md"] });
    assert.deepEqual(pins.map(p => p.status), ["missing", "missing"]);
    for (const pin of pins) {
      assert.ok(!("path" in pin));
      assert.match(pin.detail, /clean checkout/);
    }
    assert.equal(readFileSync(at("pins.md"), "utf8"), text);
  });
});

test("a clean checkout counts tracked, new and re-included files before profile ignore", async () => {
  await runFixture(({ root, put }) => {
    put(".gitignore", "weather/cli.py\napp/*\n!app/new\n");
    put("app/new", "x");
    put("app/local", "x");
    put("new", "x");
    submodule(root, put, "skip/sub");
    execFileSync("git", ["-C", root, "update-index", "--skip-worktree", "weather/cli.py"]);
    const p = project(root, { ...PROFILE, ignore: ["skip", "app"] });
    for (const file of [".", "weather/cli.py", "app", "app/new", "new"]) assert.equal(p.inCheckout(file), true, file);
    for (const file of ["skip/sub", "skip/sub/inside.md", "NEW"]) assert.equal(p.inCheckout(file), undefined, file);
    rmSync(join(root, "weather/cli.py"));
    assert.equal(project(root, PROFILE).inCheckout("weather/cli.py"), true);
    const app = project(join(root, "app"), {});
    assert.equal(app.inCheckout("new"), true);
    assert.equal(app.inCheckout("local"), false);
  });
});

for (const git of [true, false]) {
  const files = ["build/a.md", "docs/build/guide.md", "docs/tmp/x.md", "docs/a.md", "app/[id]/a.md", "app/i/a.md"];
  for (const [entry, leftOut] of [
    ["build", [0]], ["**/build", [0, 1]], ["build/**", [0]], ["docs/*", [1, 2, 3]],
    ["docs/tmp", [2]], ["app/[[]id[]]", [4]],
  ]) test(`root ignore ${entry} ${git ? "with" : "without"} git`, async t => {
    const root = mkdtempSync(join(tmpdir(), "ignore-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    if (git) execFileSync("git", ["init", "-q", root]);
    for (const file of [...files, ...(git ? [".git/x.md"] : []), "pkg/.git/x.md", "node_modules/a.md", "pkg/node_modules/b.md"]) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), file === files[1] ? "[bad](gone.md)\n" : "# A\n");
    }
    const profile = { ignore: [entry] };
    const p = project(root, profile);
    assert.deepEqual(p.all.sort(), files.filter((_, i) => !leftOut.includes(i)).sort());
    if (entry === "build") {
      const links = (await check(root, profile)).find(one => one.name.startsWith("links and anchors"));
      assert.match(links.problems.join("\n"), /docs\/build\/guide\.md.*gone\.md/);
    }
  });
}

test("root ignore rejects a leading !", async () => {
  const results = await runFixture(() => {}, { ignore: ["!build"] });
  assert.match(results.find(one => one.name.startsWith("the profile")).problems.join("\n"), /ignore.*!/);
});
