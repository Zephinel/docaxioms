// onboard's suggestions and what the profile turns on beyond the template (W16): read only, never a failure.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { check } from "../src/check.mjs";
import { init, templateProfile } from "../src/manage.mjs";
import { onboard } from "../src/onboard.mjs";
import { stricter } from "../src/relaxations.mjs";

const CLI = fileURLToPath(new URL("../bin/docaxioms.mjs", import.meta.url));

const inProject = (name, run) => test(name, async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-suggest-"));
  const at = (file) => join(root, file);
  const read = (file) => readFileSync(at(file), "utf8");
  const write = (file, text) => {
    mkdirSync(dirname(at(file)), { recursive: true });
    writeFileSync(at(file), text);
  };
  const profile = () => JSON.parse(read("docaxioms.json"));
  const set = (change) => {
    const next = profile();
    change(next);
    write("docaxioms.json", JSON.stringify(next));
  };
  try {
    await run({ root, at, read, write, profile, set, run: () => onboard(root, profile()) });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const fileOf = (message) => / of (\S+); add /.exec(message)[1];
const said = (out, code) => out.suggestions.filter((one) => one.code === code).map((one) => one.message);

inProject("values worked out from the repository are suggested until the profile has them, and are never a failure", async ({ root, write, set, run }) => {
  write("package.json", JSON.stringify({ name: "x", scripts: { test: "node t.mjs" } }));
  write("Makefile", "build:\n\techo\n");
  write("src/a.mjs", "export const a = 1;\n");
  write("src/b.mjs", "export const b = 1;\n");
  write("lib/c.py", "c = 1\n");
  write("lib/data.json", "{}\n");
  write(".github/x.yml", "a: 1\n");
  write("pkg/AGENTS.md", "# Pkg\n\nRules here.\n");
  init(root, null);
  const before = await run();
  assert.deepEqual(said(before, "suggest-code-extensions"), [
    'docaxioms.json: codeExtensions does not hold ".mjs" (2 files), ".py" (1 file), which look like source code; add the endings of the project\'s code, so that the checks read it',
  ]);
  assert.deepEqual(said(before, "suggest-commands"), [
    'docaxioms.json: no rule of commands reads the scripts of package.json; add {"prefix":"npm run","jsonFile":"package.json","key":"scripts"}, so that documents name only scripts that are there',
    'docaxioms.json: no rule of commands reads the make targets of Makefile; add {"prefix":"make","makefile":"Makefile"}, so that documents name only make targets that are there',
  ]);
  // Not the core's folder, not a folder whose name starts with a dot, not one a prefix covers.
  assert.deepEqual(said(before, "suggest-path-prefixes"), [
    'docaxioms.json: pathPrefixes does not cover "lib/", "pkg/", "src/"; add the folders whose paths documents name, so that a path named there must exist',
  ]);
  assert.deepEqual(said(before, "suggest-entries"), [
    'docaxioms.json: entries does not list "pkg/AGENTS.md", where an agent starts reading in that folder; add it (a change to entries is listed for the owner to confirm)',
  ]);
  assert.deepEqual(before.suggestedProfile, {
    codeExtensions: [".mjs", ".py"],
    commands: [
      { prefix: "npm run", jsonFile: "package.json", key: "scripts" },
      { prefix: "make", makefile: "Makefile" },
    ],
    pathPrefixes: ["docs/", "lib/", "pkg/", "src/"],
  });
  // Outside git there is no remote to say what the base is.
  assert.deepEqual(said(before, "suggest-base"), []);
  assert.ok(!before.failing.some((one) => one.code.startsWith("suggest")));
  assert.deepEqual(before.enabled, []);

  set((p) => {
    p.codeExtensions = [".mjs", ".py"];
    p.commands = [{ prefix: "npm run", jsonFile: "package.json", key: "scripts" }, { prefix: "make", makefile: "Makefile" }];
    p.pathPrefixes = [...p.pathPrefixes, "lib/", "pkg/", "src/"];
    p.entries = [...p.entries, "pkg/AGENTS.md"];
  });
  const after = await run();
  assert.deepEqual(after.suggestions, []);
  assert.equal(after.suggestedProfile, null);
  assert.deepEqual(after.enabled, [
    { set: "codeExtensions", now: ".mjs" },
    { set: "codeExtensions", now: ".py" },
    { set: "pathPrefixes", now: "lib/" },
    { set: "pathPrefixes", now: "pkg/" },
    { set: "pathPrefixes", now: "src/" },
    { set: "commands", now: { prefix: "npm run", jsonFile: "package.json", key: "scripts" } },
    { set: "commands", now: { prefix: "make", makefile: "Makefile" } },
  ]);
  // The suggestions changed nothing that fails.
  assert.deepEqual(after.failing.map((one) => one.code), before.failing.map((one) => one.code));
});

inProject("a package.json without scripts suggests no command rule; one that is not JSON says why in a note", async ({ root, write, run }) => {
  write("package.json", JSON.stringify({ name: "x" }));
  init(root, null);
  let out = await run();
  assert.deepEqual(said(out, "suggest-commands"), []);
  write("package.json", "{ not json");
  out = await run();
  assert.deepEqual(said(out, "suggest-commands"), []);
  assert.ok(out.notes.some((one) => one.startsWith("suggested npm commands: not worked out: package.json: ")), out.notes.join("\n"));
});

inProject("each make file is suggested on its own; a package.json that is not JSON, or a rule of another key, does not hide what is there", async ({ root, write, set, run }) => {
  write("package.json", "{ not json");
  write("GNUmakefile", "a:\n");
  write("makefile", "b:\n");
  init(root, null);
  let out = await run();
  assert.deepEqual(said(out, "suggest-commands").map(fileOf), ["GNUmakefile", "makefile"]);
  // A rule that reads package.json under another key reads no script.
  write("package.json", JSON.stringify({ scripts: { test: "x" }, dependencies: { a: "1" } }));
  set((p) => { p.commands = [{ prefix: "dep", jsonFile: "package.json", key: "dependencies" }, { prefix: "all", jsonFile: "package.json" }, { prefix: "make", makefile: "makefile" }]; });
  out = await run();
  assert.deepEqual(said(out, "suggest-commands").map(fileOf), ["package.json", "GNUmakefile"]);
  // Scripts that are not an object of names suggest nothing.
  write("package.json", JSON.stringify({ scripts: ["test"] }));
  out = await run();
  assert.deepEqual(said(out, "suggest-commands").map(fileOf), ["GNUmakefile"]);
});

inProject("package.json: valid JSON with no scripts object suggests nothing and says nothing; JSON that does not parse is a note, even when a rule reads it", async ({ root, write, set, run }) => {
  init(root, null);
  for (const text of ["null", '{"scripts":null}', '{"scripts":{}}', "[]"]) {
    write("package.json", text);
    const out = await run();
    assert.deepEqual(said(out, "suggest-commands"), [], text);
    assert.ok(!out.notes.some((one) => one.startsWith("suggested npm commands")), text);
  }
  write("package.json", "{ not json");
  set((p) => { p.commands = [{ prefix: "npm run", jsonFile: "package.json", key: "scripts" }]; });
  const out = await run();
  assert.ok(out.notes.some((one) => one.startsWith("suggested npm commands: not worked out: package.json: ")), out.notes.join("\n"));
});

inProject("path prefixes: a prefix at a folder, inside it or a start of its name covers it, and the folder that holds the core is not suggested", async ({ root, write, set, run }) => {
  write("src/lib/a.mjs", "export const a = 1;\n");
  write("tools/b.sh", "echo\n");
  write("spec/docaxioms/x.txt", "x\n");
  write("vendor/c.js", "c\n");
  write("lib/d.js", "d\n");
  init(root, null);
  set((p) => { p.pathPrefixes = [...p.pathPrefixes, "src/lib/", "li"]; p.core.dir = "spec/docaxioms"; p.ignore = ["vendor"]; });
  const out = await run();
  assert.deepEqual(said(out, "suggest-path-prefixes"), [
    'docaxioms.json: pathPrefixes does not cover "docaxioms/", "tools/"; add the folders whose paths documents name, so that a path named there must exist',
  ]);
});

inProject("code endings: the core, history, tools' own folders and what is ignored are left out, and an ending is offered as the files spell it", async ({ root, write, set, run }) => {
  write("docs/history/old.py", "x\n");
  write(".opencode/plugins/docaxioms.js", "x\n");
  write("vendor/c.js", "c\n");
  write("src/A.PY", "x\n");
  write("src/b.py", "x\n");
  init(root, null);
  write("docaxioms/tool.py", "x\n");
  set((p) => { p.ignore = ["vendor"]; });
  const out = await run();
  // The checks match codeExtensions by the end of the name as written, so ".py" would not read A.PY.
  assert.deepEqual(said(out, "suggest-code-extensions"), [
    'docaxioms.json: codeExtensions does not hold ".PY" (1 file), ".py" (1 file), which look like source code; add the endings of the project\'s code, so that the checks read it',
  ]);
});

inProject("entries: more than one folder is said in the plural; an AGENTS.md in other letters is left to agent-file-name", async ({ root, write, run }) => {
  write("a/AGENTS.md", "# A\n");
  write("b/AGENTS.md", "# B\n");
  write("c/agents.md", "# C\n");
  write(" d/AGENTS.md", "# D\n");
  init(root, null);
  const out = await run();
  assert.ok(out.failing.some((one) => one.code === "agent-file-name" && one.file === "c/agents.md"));
  assert.deepEqual(said(out, "suggest-entries"), [
    'docaxioms.json: entries does not list "a/AGENTS.md", "b/AGENTS.md", where an agent starts reading in those folders; add them (a change to entries is listed for the owner to confirm)',
    // A path the profile cannot hold is said, not offered.
    '" d/AGENTS.md": an agent starts reading in that folder, but docaxioms.json cannot list the path in entries; rename the folder to list it',
  ]);
});

inProject("an invalid setting leaves that suggestion not worked out, said in a note, and the others still run", async ({ root, write, set, run }) => {
  write("src/a.mjs", "export const a = 1;\n");
  init(root, null);
  set((p) => { p.codeExtensions = 5; });
  const out = await run();
  assert.deepEqual(said(out, "suggest-code-extensions"), []);
  assert.ok(out.notes.some((one) => one.startsWith("suggested codeExtensions: not worked out: docaxioms.json has an invalid setting (codeExtensions)")), out.notes.join("\n"));
  assert.equal(said(out, "suggest-path-prefixes").length, 1);
  assert.equal(out.enabled, null);
});

inProject("with init.docs written, an invalid decisions.file does not stop what is enabled; without it, it does", async ({ root, set, run }) => {
  init(root, null);
  set((p) => { p.codeExtensions = [".py"]; p.decisions.file = 5; });
  let out = await run();
  assert.deepEqual(out.enabled, [{ set: "codeExtensions", now: ".py" }]);
  // A null init.docs is not there either.
  for (const change of [(p) => { delete p.init.docs; }, (p) => { p.init.docs = null; }]) {
    set(change);
    out = await run();
    assert.equal(out.enabled, null);
  }
  assert.ok(out.notes.some((one) => one.startsWith("enabled beyond the template: not worked out: docaxioms.json has an invalid setting (decisions")), out.notes.join("\n"));
});

inProject("each step names what it reads: an invalid one stops only the steps that read it", async ({ root, write, set, run }) => {
  write("package.json", JSON.stringify({ scripts: { test: "x" } }));
  write("Makefile", "a:\n");
  write("src/a.mjs", "x\n");
  write("pkg/AGENTS.md", "# P\n");
  init(root, null);
  const cases = [
    ["commands", (p) => { p.commands = 5; }, ["suggested npm commands", "suggested make commands", "enabled beyond the template"]],
    ["pathPrefixes", (p) => { p.pathPrefixes = 5; }, ["suggested pathPrefixes", "enabled beyond the template"]],
    ["entries", (p) => { p.entries = 5; }, ["suggested entries", "suggested wiring", "document counts"]],
    ["history.base", (p) => { p.history.base = 5; }, ["suggested base"]],
    ["ignore", (p) => { p.ignore = 5; }, ["suggested codeExtensions", "suggested npm commands", "suggested make commands", "suggested pathPrefixes", "suggested entries", "suggested wiring", "document counts", "links to replaced paths"]],
    ["log", (p) => { p.log = 5; }, ["suggested wiring", "document counts", "links to replaced paths"]],
    ["garden", (p) => { p.garden.exempt = 5; }, ["suggested wiring", "document counts", "enabled beyond the template"]],
    ["pathExempt", (p) => { p.pathExempt = "("; }, ["suggested wiring"]],
    ["init.docs", (p) => { p.init.docs = 5; }, ["links to replaced paths", "enabled beyond the template"]],
  ];
  const before = JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8"));
  for (const [name, change, stopped] of cases) {
    const next = structuredClone(before);
    change(next);
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify(next));
    const out = await run();
    const notes = out.notes.filter((one) => one.includes(": not worked out: docaxioms.json has an invalid setting")).map((one) => one.split(":")[0]).sort();
    assert.deepEqual(notes, [...stopped].sort(), name);
    // A step that stops suggests nothing; the code endings read none of these but ignore, and still run.
    if (stopped.includes("suggested pathPrefixes")) assert.deepEqual(said(out, "suggest-path-prefixes"), [], name);
    if (stopped.includes("suggested entries")) assert.deepEqual(said(out, "suggest-entries"), [], name);
    if (name !== "ignore") assert.equal(said(out, "suggest-code-extensions").length, 1, name);
  }
});

inProject("a record of init that cannot be read leaves the links not worked out, said in a note", async ({ root, set, run }) => {
  init(root, null);
  set((p) => { p.init.replaced = 5; });
  const out = await run();
  assert.deepEqual(said(out, "link-to-replaced"), []);
  assert.ok(out.notes.some((one) => one.startsWith("links to replaced paths: not worked out")), out.notes.join("\n"));
});

test("a profile that is not an object gives the whole result: no suggestions, enabled unknown, and a note", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-suggest-"));
  try {
    const out = await onboard(root, []);
    assert.deepEqual(out.suggestions, []);
    assert.equal(out.enabled, null);
    assert.ok(out.notes.includes("suggestions and what is enabled beyond the template: not worked out, as the project could not be read"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

inProject("links to a path where init put a template are listed, Markdown and HTML, until the file that was there is retired", async ({ root, at, read, write, run }) => {
  write("AGENTS.md", '# Ours\n\nSee [the plan](docs/plan.md) and <a href="docs/plan.md">the plan again</a>.\n');
  write("docs/plan.md", "# Plan\n");
  write("docs/README.md", "# Index\n");
  write("README.md", "# X\n\nRead [the rules](AGENTS.md) and [the plan](docs/plan.md).\n\n```\n[not a link](docs/plan.md)\n```\n\nThe [index](docs/).\n");
  init(root, null);
  // The renamed file's Markdown link now leads to the renamed plan; its HTML link was left as written.
  assert.match(read("AGENTS.project.md"), /\[the plan\]\(docs\/plan\.project\.md\)/);
  let out = await run();
  assert.deepEqual(said(out, "link-to-replaced"), [
    "AGENTS.project.md:3: has an HTML link, which init does not rewrite, to docs/plan.md, where init put the template after renaming what was there to docs/plan.project.md: check that the link means the template, or point it at the document that now holds what it needs",
    "README.md:3: links to AGENTS.md, where init put the template after renaming what was there to AGENTS.project.md: check that the link means the template, or point it at the document that now holds what it needs",
    "README.md:3: links to docs/plan.md, where init put the template after renaming what was there to docs/plan.project.md: check that the link means the template, or point it at the document that now holds what it needs",
    "README.md:9: links to docs/README.md, where init put the template after renaming what was there to docs/README.project.md: check that the link means the template, or point it at the document that now holds what it needs",
  ]);
  // The templates link to each other on purpose (CURRENT.md and AGENTS.md lead to the plan and the index): not listed.
  assert.ok(!out.suggestions.some((one) => ["AGENTS.md", "CURRENT.md", "docs/README.md"].includes(one.file)));

  // Once the plan is retired, links to its old path are no longer listed; those to AGENTS.md still are.
  mkdirSync(at("docs/history/onboarding/docs"), { recursive: true });
  renameSync(at("docs/plan.project.md"), at("docs/history/onboarding/docs/plan.project.md"));
  write("docs/history/onboarding/docs/plan.project.md", "# Plan\n\nOut of date.\n");
  out = await run();
  assert.deepEqual(said(out, "link-to-replaced").map((one) => one.split(", where")[0]), ["README.md:3: links to AGENTS.md", "README.md:9: links to docs/README.md"]);
});

inProject("links to a replaced path in every spelling, each on its own line; not in code, and a Markdown image is not a link (HTML src is)", async ({ root, write, run }) => {
  write("docs/plan.md", "# Plan\n");
  write("docs/guide.md", [
    "# Guide", // 1
    "",
    "[a](plan.md#x)", // 3
    "",
    "[b](./plan.md?y=1)", // 5
    "",
    "[c](/docs/plan.md)", // 7
    "",
    '<img src="plan.md">', // 9
    "",
    "> <a", // 11
    '>   href=" plan.md ">d</a>',
    "",
    "- <a", // 14
    '  href="plan.md">e</a>',
    "",
    "`[f](plan.md)` and `<a href=\"plan.md\">g</a>`",
    "",
    "    [h](plan.md) <a href=\"plan.md\">i</a>",
    "",
    "```",
    '<a href="plan.md">j</a>',
    "```",
    "",
    "![k](plan.md)",
    "",
    "[l](plan.md) [m](plan.md#z) <a href=\"plan.md\">n</a>", // 27: one line, one reminder
    "",
  ].join("\n"));
  init(root, null);
  const out = await run();
  const lines = out.suggestions.filter((one) => one.code === "link-to-replaced").map((one) => [one.line, one.message.includes("HTML")]);
  assert.deepEqual(lines, [[3, false], [5, false], [7, false], [9, true], [11, true], [14, true], [27, false]]);
});

inProject("two replaced paths that are now one file keep their own reminders, and a retired one names no other", async ({ root, at, write, run }) => {
  write("AGENTS.md", "# Ours\n");
  write("CLAUDE.md", "# Our bridge\n\nMore.\n");
  write("README.md", "# X\n\n[rules](AGENTS.md) [bridge](CLAUDE.md)\n");
  init(root, null);
  // The bridge the guide allows: a link to the entry.
  rmSync(at("CLAUDE.md"));
  symlinkSync("AGENTS.md", at("CLAUDE.md"));
  let out = await run();
  assert.deepEqual(said(out, "link-to-replaced").map((one) => one.split(", where")[0]), ["README.md:3: links to AGENTS.md", "README.md:3: links to CLAUDE.md"]);
  // The bridge's old file retired: only the link to AGENTS.md is left.
  mkdirSync(at("docs/history/onboarding"), { recursive: true });
  renameSync(at("CLAUDE.project.md"), at("docs/history/onboarding/CLAUDE.project.md"));
  out = await run();
  assert.deepEqual(said(out, "link-to-replaced").map((one) => one.split(", where")[0]), ["README.md:3: links to AGENTS.md"]);
});

inProject("paths are compared as written: a template path made a link to a document does not hide that document, and a link through another path to a replaced file is not listed", async ({ root, at, write, run }) => {
  write("AGENTS.md", "# Ours\n");
  write("docs/guide.md", "# Guide\n\n[rules](../AGENTS.md)\n");
  write("CLAUDE.md", "# Bridge\n\n[rules](AGENTS.md)\n");
  init(root, null);
  // The template CURRENT.md replaced by a link to the guide: the guide is still read.
  rmSync(at("CURRENT.md"));
  symlinkSync("docs/guide.md", at("CURRENT.md"));
  // A folder that is a link to the root: alias/AGENTS.md is the same file, by another path.
  symlinkSync("..", at("docs/alias"));
  write("docs/other.md", "# Other\n\n[rules](alias/AGENTS.md)\n");
  const out = await run();
  assert.deepEqual(said(out, "link-to-replaced").map((one) => one.split(", where")[0]), ["docs/guide.md:3: links to AGENTS.md"]);
});

inProject("without core.dir the steps that leave out the core say so, and the core's folder is not suggested", async ({ root, write, set, run }) => {
  write("src/a.mjs", "x\n");
  write("AGENTS.md", "# Ours\n");
  write("pkg/AGENTS.md", "# P\n\n[rules](../AGENTS.md)\n");
  init(root, null);
  // With core.dir, each of the four steps has something to say.
  let out = await run();
  for (const code of ["suggest-path-prefixes", "suggest-code-extensions", "suggest-entries", "link-to-replaced"]) assert.equal(said(out, code).length, 1, code);
  set((p) => { delete p.core.dir; });
  out = await run();
  for (const code of ["suggest-path-prefixes", "suggest-code-extensions", "suggest-entries", "link-to-replaced"]) assert.deepEqual(said(out, code), [], code);
  const stopped = out.notes.filter((one) => one.includes("sets no core.dir")).map((one) => one.split(":")[0]).sort();
  assert.deepEqual(stopped, ["document counts", "links to replaced paths", "suggested codeExtensions", "suggested entries", "suggested pathPrefixes", "suggested wiring"]);
});

inProject("a renamed file that is gone, or retired where the check does not read it, is still a path to check links to", async ({ root, at, write, run }) => {
  write("docs/plan.md", "# Plan\n");
  write("README.md", "# X\n\n[the plan](docs/plan.md)\n");
  init(root, null);
  rmSync(at("docs/plan.project.md"));
  let out = await run();
  assert.deepEqual(said(out, "link-to-replaced"), [
    "README.md:3: links to docs/plan.md, where init put the template after renaming what was there to docs/plan.project.md: check that the link means the template, or point it at the document that now holds what it needs",
  ]);
  assert.ok(out.failing.some((one) => one.code === "transition-gone"));
  // A link in the archive is not a file the check reads: unread, so not retired.
  mkdirSync(at("docs/history/onboarding/docs"), { recursive: true });
  write("elsewhere.md", "# Plan\n\nOut of date.\n");
  symlinkSync("../../../../elsewhere.md", at("docs/history/onboarding/docs/plan.project.md"));
  out = await run();
  assert.deepEqual(out.replaced.map((one) => one.state), ["unread"]);
  assert.equal(said(out, "link-to-replaced").length, 1);
});

inProject("the old rows of decisions and the log are records, and their links are not listed", async ({ root, write, run }) => {
  write("AGENTS.md", "# Ours\n");
  write("docs/log.md", "# Log\n\n## 2026-01-01\n\nMoved [the rules](../AGENTS.md).\n");
  write("docs/decisions.md", "# Decisions\n\n| ID | Question | Decision | Status | Where |\n|---|---|---|---|---|\n| D-1 | Rules | In [AGENTS](../AGENTS.md) | superseded | [x](../AGENTS.md) |\n| D-2 | Rules | In [AGENTS](../AGENTS.md) | active | [x](../AGENTS.md) |\n| D-3 | Rules | In [AGENTS](../AGENTS.md) | withdrawn | [x](../AGENTS.md) |\n| D-4 | Rules | In [AGENTS](../AGENTS.md) | partly superseded (by D-2) | [x](../AGENTS.md) |\n");
  init(root, null);
  const out = await run();
  assert.deepEqual(said(out, "link-to-replaced").map((one) => one.split(":").slice(0, 2).join(":")), ["docs/decisions.md:6", "docs/decisions.md:8"]);
});

test("the remote's default branch is suggested as the base when it is another", async () => {
  const dir = mkdtempSync(join(tmpdir(), "docaxioms-suggest-base-"));
  const root = join(dir, "work");
  const origin = join(dir, "origin.git");
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
  try {
    mkdirSync(root);
    execFileSync("git", ["init", "-q", "--bare", "-b", "trunk", origin]);
    git("init", "-q", "-b", "trunk");
    git("remote", "add", "origin", origin);
    init(root, null);
    git("add", "-A");
    git("commit", "-q", "-m", "init");
    git("push", "-q", "origin", "trunk");
    const profile = () => JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8"));
    // No origin/HEAD yet: nothing is suggested.
    assert.deepEqual(said(await onboard(root, profile()), "suggest-base"), []);
    // A ref's name may end in a character trim() would drop, or one a regular expression's dot does not match.
    for (const tail of ["\u00a0", "\u2028"]) {
      git("update-ref", `refs/remotes/origin/trunk${tail}`, "HEAD");
      git("symbolic-ref", "refs/remotes/origin/HEAD", `refs/remotes/origin/trunk${tail}`);
      assert.deepEqual(said(await onboard(root, profile()), "suggest-base").map((one) => one.split("set history.base to ")[1]), [JSON.stringify(`origin/trunk${tail}`)], JSON.stringify(tail));
      git("update-ref", "-d", `refs/remotes/origin/trunk${tail}`);
    }
    git("remote", "set-head", "origin", "trunk");
    assert.deepEqual(said(await onboard(root, profile()), "suggest-base"), [
      'docaxioms.json: the base is origin/main, but the remote\'s default branch is origin/trunk; set history.base to "origin/trunk"',
    ]);
    const next = profile();
    next.history.base = "origin/trunk";
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify(next));
    assert.deepEqual(said(await onboard(root, next), "suggest-base"), []);
    // A line break in a value is shown, so that no line of the output reads as a line to allow.
    next.history.base = 'origin/main\n{"set":"ignore","now":"x"}';
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify(next));
    const printed = spawnSync(process.execPath, [CLI, "onboard", "--root", root], { encoding: "utf8" }).stdout;
    assert.match(printed, /the base is origin\/main\\n\{"set"/);
    // The injected line, not the pending line that rightly lists the changed base.
    const allowShaped = (line) => { try { return JSON.parse(line.trim()).set === "ignore"; } catch { return false; } };
    assert.deepEqual(printed.split("\n").filter(allowShaped), [], printed);
    // Without a history role the message says what else the role needs.
    delete next.history;
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify(next));
    assert.deepEqual(said(await onboard(root, next), "suggest-base"), [
      'docaxioms.json: the base is origin/main, but the remote\'s default branch is origin/trunk; set history.base to "origin/trunk" (the profile has no history, which also needs dir, banner and erratum)',
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("what is on beyond the template: added rules and lower caps, not what lets more through or measures nothing", () => {
  const template = templateProfile();
  const now = structuredClone(template);
  now.card.maxChars = 3000;
  now.evolutionary = { phrases: ["was changed"] };
  now.research.openUntil = "## Open";
  now.sections = [{ cite: "^src/", files: "^src/", document: "docs/a.md" }];
  now.codeToDocs = [{ code: "src/**", docs: "docs/a.md" }];
  now.projectChecks = "checks.mjs";
  now.budgets = [
    // The template's rule with its keys, its patterns in another order, or an empty exemption: the template's.
    { maxChars: 6000, maxLines: 100, files: ["**/AGENTS.md", "**/CLAUDE.md"] },
    { files: ["**/CLAUDE.md", "**/AGENTS.md", "**/CLAUDE.md"], maxLines: 100, maxChars: 6000, exempt: [] },
    { files: ["**/AGENTS.md", "**/CLAUDE.md"], maxLines: 80, maxChars: 6000 },
    { files: ["**/AGENTS.md", "docs/**"], maxLines: 90, maxChars: 5000 },
    { files: "README.md", maxLines: 150 },
    { files: "docs/**" },
    { files: ["**/AGENTS.md"], maxLines: 50, maxChars: 4000, exempt: ["x/AGENTS.md"] },
    { files: ["**/CLAUDE.md"], maxLines: 120, maxChars: 6000 },
    { files: ["**/CLAUDE.md"], maxLines: 50 },
  ];
  assert.deepEqual(stricter(template, now), [
    { set: "sections", now: { cite: "^src/", files: "^src/", document: "docs/a.md" } },
    { set: "codeToDocs", now: { code: "src/**", docs: "docs/a.md" } },
    { set: "projectChecks", now: "checks.mjs" },
    { set: "evolutionary", now: { phrases: ["was changed"] } },
    { set: "research.openUntil", now: "## Open" },
    { set: "card.maxChars", template: 4000, now: 3000 },
    { set: "budgets", now: { files: ["**/AGENTS.md", "**/CLAUDE.md"], maxLines: 80, maxChars: 6000 } },
    { set: "budgets", now: { files: ["**/AGENTS.md", "docs/**"], maxLines: 90, maxChars: 5000 } },
    { set: "budgets", now: { files: "README.md", maxLines: 150 } },
  ]);
  // Without phrases the evolutionary aid reads nothing.
  for (const evolutionary of [{}, { phrases: [] }, { exempt: ["x/**"] }]) {
    assert.deepEqual(stricter(template, { ...template, evolutionary }), []);
  }
  assert.deepEqual(stricter(template, template), []);
  // An empty exemption list exempts nothing; a garden exemption of the template taken away audits one more document.
  assert.deepEqual(stricter(template, { ...template, budgets: [{ ...template.budgets[0], exempt: [] }], garden: { exempt: [] } }), [
    { set: "garden.exempt", template: "CLAUDE.md", now: null },
  ]);
  // A value the template has too is not beyond it.
  // Exemptions are a set too; one taken away is not the template's rule.
  const exempting = { ...template, budgets: [{ ...template.budgets[0], exempt: ["b/AGENTS.md", "a/AGENTS.md"] }] };
  assert.deepEqual(stricter(exempting, { ...template, budgets: [{ ...template.budgets[0], exempt: ["a/AGENTS.md", "b/AGENTS.md", "a/AGENTS.md"] }] }), []);
  assert.deepEqual(stricter(exempting, { ...template, budgets: [{ ...template.budgets[0], exempt: ["a/AGENTS.md"] }] }), [
    { set: "budgets", now: { ...template.budgets[0], exempt: ["a/AGENTS.md"] } },
  ]);
  const rich = {
    ...template,
    evolutionary: { phrases: ["was", "used to"] },
    sections: [{ cite: "S(\\d+)", files: "^src/", document: "docs/a.md" }],
    commands: [{ prefix: "make", list: ["build", "test"] }],
    research: { ...template.research, openUntil: "## Open" },
  };
  assert.deepEqual(stricter(rich, {
    ...rich,
    evolutionary: { phrases: ["used to", "was"], exempt: [] },
    sections: [{ cite: "S(\\d+)", files: "^src/", document: "docs/a.md", rowTables: {} }],
    commands: [{ prefix: "make", list: ["test", "build"], exempt: [] }],
  }), []);
});

inProject("the command line prints the suggestions and what is on, and they do not change the exit code", async ({ root, write, set }) => {
  write("src/a.mjs", "export const a = 1;\n");
  init(root, null);
  set((p) => { p.pathPrefixes = [...p.pathPrefixes, "src/"]; });
  const result = spawnSync(process.execPath, [CLI, "onboard", "--root", root], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /\nsuggestions: 1\n  docaxioms\.json: codeExtensions does not hold "\.mjs" \(1 file\)/);
  assert.match(result.stdout, /  suggested keys for docaxioms\.json \(merge after review\):\n    \{\n      "codeExtensions": \[\n        "\.mjs"\n      \]\n    \}\n/);
  assert.match(result.stdout, /\nenabled beyond the template, read only: 1\n  enabled: \{"set":"pathPrefixes","now":"src\/"\}\n/);
  // No line outside "owner to confirm" is one to copy into a docaxioms-allow block.
  assert.ok(!/^\s*\{"set"/m.test(result.stdout), result.stdout);
  assert.match(result.stdout, /mechanical acceptance passed/);
  // Nothing to suggest and nothing enabled: both say 0; enabled not known says so.
  set((p) => { p.pathPrefixes = ["docs/"]; p.codeExtensions = [".mjs"]; });
  let printed = spawnSync(process.execPath, [CLI, "onboard", "--root", root], { encoding: "utf8" }).stdout;
  assert.match(printed, /\nsuggestions: 1\n/);
  write("src/a.mjs", "export const a = 1;\n");
  set((p) => { p.pathPrefixes = ["docs/", "src/"]; p.codeExtensions = []; p.ignore = ["src"]; });
  printed = spawnSync(process.execPath, [CLI, "onboard", "--root", root], { encoding: "utf8" }).stdout;
  assert.match(printed, /\nsuggestions: 0\nenabled beyond the template, read only: 1\n/);
  set((p) => { p.card = 5; });
  printed = spawnSync(process.execPath, [CLI, "onboard", "--root", root], { encoding: "utf8" }).stdout;
  assert.match(printed, /\nenabled beyond the template, read only: unknown \(see the notes\)\n/);
});

test("a conflicted index, which lists a path once per stage, counts each file once and lists each link once", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-suggest-conflict-"));
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
  const write = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
  try {
    git("init", "-q", "-b", "main");
    write("docs/plan.md", "# Plan\n");
    init(root, null);
    write("src/a.py", "a = 0\n");
    write("pkg/AGENTS.md", "# Pkg\n\n[the plan](../docs/plan.md)\n");
    git("add", "-A");
    git("commit", "-q", "-m", "base");
    git("switch", "-q", "-c", "side");
    write("src/a.py", "a = 1\n");
    write("pkg/AGENTS.md", "# Pkg\n\n[the plan](../docs/plan.md)\n\nSide.\n");
    git("commit", "-q", "-am", "side");
    git("switch", "-q", "main");
    write("src/a.py", "a = 2\n");
    write("pkg/AGENTS.md", "# Pkg\n\n[the plan](../docs/plan.md)\n\nMain.\n");
    git("commit", "-q", "-am", "main");
    spawnSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "merge", "-q", "side"]);
    assert.ok(git("ls-files", "--stage", "src/a.py").trim().split("\n").length > 1);
    assert.ok(git("ls-files", "--stage", "pkg/AGENTS.md").trim().split("\n").length > 1);
    const out = await onboard(root, JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")));
    assert.match(said(out, "suggest-code-extensions")[0], /"\.py" \(1 file\)/);
    assert.match(said(out, "suggest-entries")[0], /does not list "pkg\/AGENTS\.md", where/);
    assert.equal(said(out, "link-to-replaced").filter((one) => one.startsWith("pkg/AGENTS.md:3:")).length, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

inProject("the command line: both counts at 0, the parts in order between the notes and owner to confirm, and a failure still exits 1", async ({ root, write, set }) => {
  init(root, null);
  const cli = () => spawnSync(process.execPath, [CLI, "onboard", "--root", root], { encoding: "utf8" });
  let result = cli();
  assert.equal(result.status, 0, result.stdout);
  assert.match(result.stdout, /\nsuggestions: 0\nenabled beyond the template, read only: 0\n/);
  // A note (no base outside git), a suggestion, an enabled line and a pending line.
  write("src/a.mjs", "x\n");
  set((p) => { p.codeExtensions = [".py"]; p.ignore = ["build"]; });
  result = cli();
  const at = (text) => result.stdout.indexOf(text);
  assert.ok(at("\nnote ") !== -1 && at("\nnote ") < at("\nsuggestions: ") && at("\nsuggestions: ") < at("\nenabled beyond the template")
    && at("\nenabled beyond the template") < at("owner to confirm"), result.stdout);
  // Enabled not known, and a failure: exit 1.
  set((p) => { p.card = 5; });
  result = cli();
  assert.match(result.stdout, /\nenabled beyond the template, read only: unknown \(see the notes\)\n/);
  assert.equal(result.status, 1);
});

test("an AGENTS.md that git records but the disk spells otherwise is not suggested as an entry", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-suggest-case-"));
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { encoding: "utf8" });
  try {
    git("init", "-q", "-b", "main");
    init(root, null);
    mkdirSync(join(root, "pkg"));
    writeFileSync(join(root, "pkg/AGENTS.md"), "# P\n");
    git("add", "-A");
    renameSync(join(root, "pkg/AGENTS.md"), join(root, "pkg/agents.md"));
    // Only on a disk that ignores case does git's spelling still lead to the file, under another name in the folder.
    if (!existsSync(join(root, "pkg/AGENTS.md")) || !readdirSync(join(root, "pkg")).includes("agents.md") || !git("ls-files", "pkg").includes("pkg/AGENTS.md")) {
      t.skip("needs a disk that ignores case");
      return;
    }
    const out = await onboard(root, JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")));
    assert.deepEqual(said(out, "suggest-entries"), []);
    assert.ok(out.failing.some((one) => one.code === "agent-file-name"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const wiring = (file, sources) => `${file}: has no pin and is in no codeToDocs mapping, but names ${sources}. If the whole document describes that code, map it in codeToDocs. If only a passage does, pin the lines there: <!-- pin: <file>#L<first>-L<last> -->. If it describes no code, list it in garden.exempt (a change listed for the owner to confirm)`;

inProject("a description that names source files in backticks and is not wired is suggested, with the files that are there", async ({ root, write, set, run }) => {
  write("src/a.mjs", "export const a = 1;\n");
  write("src/b.mjs", "export const b = 1;\n");
  write("lib/c.py", "c = 1\n");
  write("lib/data.json", "{}\n");
  write("true", "x\n");
  write("docs/history/old.py", "x\n");
  write("docs/other.md", "# Other\n\nNo code: `src/`, `src/none.mjs`, `src/*.mjs`, `src/<name>.mjs`, `a.mjs`, `true`, `lib/data.json`, `docs/guide.md`, `docs/history/old.py`.\n\n```\nsrc/a.mjs\n```\n");
  write("docs/guide.md", "# Guide\n\n`src/b.mjs` and `src/a.mjs#L1-L3`, then `./src/a.mjs:12`, `lib/c.py` and `src/b.mjs` again.\n");
  init(root, null);
  // Before pathPrefixes and codeExtensions are set, the files are those that look like source code.
  const before = await run();
  assert.deepEqual(before.suggestions.filter((one) => one.code === "suggest-wiring"),
    [{ code: "suggest-wiring", message: wiring("docs/guide.md", "lib/c.py, src/a.mjs, src/b.mjs"), file: "docs/guide.md" }]);
  assert.ok(!before.failing.some((one) => one.code === "suggest-wiring"));
  // Then they are the project's own.
  set((p) => { p.codeExtensions = [".py", ".json", ".md"]; });
  assert.deepEqual(said(await run(), "suggest-wiring"), [wiring("docs/guide.md", "lib/c.py"), wiring("docs/other.md", "lib/data.json")]);
});

inProject("under balanced, delegated or invalid autonomy, the wiring suggestion does not offer garden.exempt", async ({ root, write, set, run }) => {
  write("src/a.mjs", "export const a = 1;\n");
  write("docs/guide.md", "# Guide\n\nSee `src/a.mjs`.\n");
  init(root, null);
  for (const mode of ["balanced", "delegated"]) {
    set((p) => { p.autonomy = mode; });
    const [message, ...more] = said(await run(), "suggest-wiring");
    assert.deepEqual(more, []);
    assert.doesNotMatch(message, /list it in garden\.exempt/);
    assert.match(message, new RegExp(`If it describes no code, leave it as is \\(the check only reports it as an aid\\), because under ${mode} mode garden\\.exempt cannot list more$`));
  }
  for (const invalid of ["balnced", 5]) {
    set((p) => { p.autonomy = invalid; });
    const [message, ...more] = said(await run(), "suggest-wiring");
    assert.deepEqual(more, []);
    assert.doesNotMatch(message, /list it in garden\.exempt/);
    assert.match(message, /If it describes no code, fix autonomy in docaxioms\.json first \(garden\.exempt can list more only under direct mode; otherwise leave this aid finding as is\)$/);
  }
});

inProject("the wiring is suggested for the descriptions that check calls not wired, and no longer once each is settled", async ({ root, write, read, set, run }) => {
  write("src/a.mjs", "export const a = 1;\n");
  for (const name of ["mapped", "pinned", "anchored", "exempt", "elsewhere", "entry", "cited", "left"]) write(`docs/${name}.md`, `# ${name}\n\nSee \`src/a.mjs\`.\n`);
  // Not descriptions: an agent file, and a file that init renames.
  write("src/AGENTS.md", "# Rules\n\nSee `src/a.mjs`.\n");
  write("docs/plan.md", "# Plan\n\nSee `src/a.mjs`.\n");
  init(root, null);
  const all = ["anchored", "cited", "elsewhere", "entry", "exempt", "left", "mapped", "pinned"].map((name) => `docs/${name}.md`);
  const files = async () => {
    const found = (await run()).suggestions.filter((one) => one.code === "suggest-wiring").map((one) => one.file);
    const aid = (await check(root, JSON.parse(read("docaxioms.json")))).find((one) => one.name.startsWith("code and descriptions are wired"));
    return { found, aid: aid.findings.filter((one) => one.code === "doc-unwired").map((one) => one.file).sort() };
  };
  assert.deepEqual(await files(), { found: all, aid: all });
  write("docs/pinned.md", `${read("docs/pinned.md")}\n<!-- pin: src/a.mjs#L1 -->\n`);
  write("docs/anchored.md", `${read("docs/anchored.md")}\n<!-- pin: docs/left.md#left -->\n`);
  set((p) => {
    p.codeToDocs = [{ code: "src/**", docs: "docs/mapped.md" }];
    p.garden.exempt = [...p.garden.exempt, "docs/exempt.md"];
    p.entries = [...p.entries, "docs/entry.md"];
    p.sections = [{ cite: "S(\\d+)", files: "^src/", document: "docs/cited.md" }];
    // The paths in it are of another project: it is still not wired, but names no file of this one.
    p.pathExempt = "^docs/elsewhere";
  });
  assert.deepEqual(await files(), { found: ["docs/left.md"], aid: ["docs/elsewhere.md", "docs/left.md"] });
});
