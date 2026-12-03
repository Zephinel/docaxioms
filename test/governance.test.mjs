// The governance report: what a batch changed in the files that govern the checks, against the baseline, and the files
// of the base it changed where a looser setting applies (principle-agreed section 2, item 11).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { project } from "../src/check.mjs";
import { governanceReport } from "../src/governance.mjs";
import { onboard } from "../src/onboard.mjs";

const HASH = (letter) => letter.repeat(64);
const PROFILE = {
  entries: ["README.md"],
  ignore: ["build"],
  codeExtensions: [".js", ".py"],
  decisions: { file: "docs/decisions.md", id: "D-", landedSection: "## Now" },
  history: { dir: "docs/old", banner: "OLD", erratum: "## Erratum ", base: "main" },
  budgets: [{ files: "docs/*.md", maxLines: 100 }],
  core: { dir: "docaxioms", version: "1.0.0", files: { "GUIDE.md": HASH("a") } },
};
const TABLE = "# Decisions\n\n## Now\n\n| Id | Asked | Decided | Status | Landing |\n|---|---|---|---|---|\n| D-1 | Cache | on disk | active | - |\n";

/** A repository whose base (main) holds `files`; `change` edits a branch from it; returns the report. */
function report(change, { files = {}, profile = PROFILE, git: inGit = true, invalid = [] } = {}) {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-governance-"));
  try {
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    const swap = (file, from, to) => put(file, readFileSync(join(root, file), "utf8").replace(from, to));
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    const all = { "README.md": "# p\n", "docaxioms.json": JSON.stringify(PROFILE), "docs/decisions.md": TABLE, "docs/a.md": "# A\n", "vendor/v.md": "# V\n", ...files };
    for (const [file, text] of Object.entries(all)) if (text !== undefined) put(file, text);
    if (inGit) {
      git("init", "-q", "-b", "main");
      git("add", "-A");
      git("commit", "-qm", "base");
      git("switch", "-qc", "work");
    }
    const now = change({ put, swap, git }) ?? profile;
    put("docaxioms.json", JSON.stringify(now));
    return governanceReport(project(root, now), invalid);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test("without a baseline the report says that it cannot tell", () => {
  const out = report(() => {}, { git: false });
  assert.equal(out.baseline, "none");
  assert.equal(out.notes[0], "there is no baseline, so what this batch changed cannot be told");
  assert.equal(out.complete, false);
});

test("an unchanged profile reports nothing; a tighter one is a change, not a looser line", () => {
  const same = report(() => {});
  assert.deepEqual([same.lines, same.core, same.decisions, same.sameBatch, same.notes, same.complete], [[], [], [], [], [], true]);
  const tighter = report(() => ({ ...PROFILE, budgets: [{ files: "docs/*.md", maxLines: 50 }] }));
  assert.deepEqual(tighter.lines, [{ set: "budgets", from: PROFILE.budgets, now: [{ files: "docs/*.md", maxLines: 50 }], looser: false }]);
});

test("any setting that changed is shown, also one the comparison with the template does not judge", () => {
  const out = report(() => ({ ...PROFILE, commands: [{ prefix: "npm run", list: ["build"] }], research: { dir: "docs/research", items: "docs/plan.md", openUntil: "## Done" } }));
  assert.deepEqual(out.lines.map(({ set, looser }) => `${set} ${looser}`).sort(), ["commands false", "research.dir false", "research.items false", "research.openUntil false"]);
  const base = report(() => ({ ...PROFILE, history: { ...PROFILE.history, base: "origin/main" } }), { files: { "docaxioms.json": JSON.stringify({ ...PROFILE, history: { ...PROFILE.history, base: undefined } }) } });
  assert.deepEqual(base.lines, []);
});

test("each looser setting is a line with the base's value as from", () => {
  const out = report(() => ({ ...PROFILE, ignore: ["build", "vendor"], pathExempt: "^docs/a", budgets: [{ files: "docs/*.md", maxLines: 200 }], gonePaths: ["src/old/"] }));
  assert.deepEqual(out.lines.map((one) => JSON.stringify(one)).sort(), [
    '{"set":"budgets.maxLines","files":"docs/*.md","from":100,"now":200,"looser":true}',
    '{"set":"gonePaths","from":null,"now":"src/old/","looser":true}',
    '{"set":"ignore","from":null,"now":"vendor","looser":true}',
    '{"set":"pathExempt","from":null,"now":"^docs/a","looser":true}',
  ]);
});

test("the base's files a looser setting lets through that this batch changed or deleted are named; gonePaths is exempt", () => {
  const out = report(({ swap, git }) => {
    swap("vendor/v.md", "V", "W");
    swap("docs/a.md", "A", "B");
    git("rm", "-q", "README.md");
    return { ...PROFILE, ignore: ["build", "vendor"], pathExempt: "^docs/a", gonePaths: ["docs/a.md"], entries: ["docs/a.md"] };
  });
  // An entry can reach further than one file: every file this batch touched, but the profile, is named for it.
  assert.deepEqual(out.sameBatch.map(({ set, paths }) => `${set}: ${paths.join(" ")}`).sort(), [
    "entries: README.md docs/a.md vendor/v.md",
    "entries: README.md docs/a.md vendor/v.md",
    "ignore: vendor/v.md",
    "pathExempt: docs/a.md",
  ]);
});

test("a file new in this batch is not a file of the base, so no same-batch path", () => {
  const out = report(({ put }) => { put("vendor/new.md", "# N\n"); return { ...PROFILE, ignore: ["build", "vendor"] }; });
  assert.deepEqual(out.sameBatch, []);
});

test("a code extension removed is a looser line, and the base's files with it that this batch changed are named", () => {
  const out = report(({ put }) => { put("src/task.py", "x = 2\n"); return { ...PROFILE, codeExtensions: [".js"] }; }, { files: { "src/task.py": "x = 1\n" } });
  assert.deepEqual(out.lines, [{ set: "codeExtensions", from: ".py", now: null, looser: true }]);
  assert.deepEqual(out.sameBatch.map(({ set, paths }) => [set, paths]), [["codeExtensions", ["src/task.py"]]]);
});

test("the core is listed, not judged: a version or a copy changed is a line", () => {
  const out = report(() => ({ ...PROFILE, core: { dir: "docaxioms", version: "1.1.0", files: { "GUIDE.md": HASH("b") } } }));
  assert.deepEqual(out.core, [
    { set: "core.version", from: "1.0.0", now: "1.1.0" },
    { set: "core.files", files: "GUIDE.md", from: HASH("a"), now: HASH("b") },
  ]);
  assert.deepEqual(out.lines, []);
});

test("a decision row of the base changed or removed is listed; a new row is not", () => {
  const changed = report(({ swap }) => swap("docs/decisions.md", "| active | - |", "| withdrawn | - |\n| D-2 | New | yes | active | - |"));
  assert.deepEqual(changed.decisions, [{ set: "decisions", row: "D-1", from: "D-1 | Cache | on disk | active | -", now: "D-1 | Cache | on disk | withdrawn | -" }]);
  const gone = report(({ swap }) => swap("docs/decisions.md", "| D-1 | Cache | on disk | active | - |\n", ""));
  assert.deepEqual(gone.decisions, [{ set: "decisions", row: "D-1", from: "D-1 | Cache | on disk | active | -", now: null }]);
});

test("a first onboarding is compared with the template, and says so", () => {
  const out = report(() => ({ ...PROFILE, init: { docs: "docs" } }), { files: { "docaxioms.json": undefined } });
  assert.equal(out.baseline, "first");
  assert.ok(out.notes.some((one) => /first onboarding: compared with the template/.test(one)));
  assert.ok(out.lines.some((one) => one.set === "ignore" && one.now === "build"));
});

test("a base profile that is not usable leaves what was loosened unknown, and says so", () => {
  const out = report(() => ({ ...PROFILE, ignore: ["build", "vendor"] }), { files: { "docaxioms.json": "{ broken" } });
  assert.equal(out.baseline, "unusable");
  assert.deepEqual(out.lines, []);
  assert.ok(out.notes.some((one) => /cannot be told/.test(one)));
});

test("the report never throws: what it could not make is a note, with every list empty", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-governance-"));
  try {
    execFileSync("git", ["-C", root, "init", "-q", "-b", "main"], { stdio: "ignore" });
    writeFileSync(join(root, "README.md"), "# p\n");
    execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-qam", "x", "--allow-empty"], { stdio: "ignore" });
    const p = project(root, { entries: ["README.md"], history: { dir: "docs/old", banner: "OLD", erratum: "## E ", base: "main" } });
    const broken = new Proxy(p, { get: (target, key) => { if (key === "root") throw new Error("cannot read"); return target[key]; } });
    const out = governanceReport(broken);
    assert.equal(out.baseline, "unread");
    assert.deepEqual([out.lines, out.core, out.decisions, out.sameBatch], [[], [], [], []]);
    assert.match(out.notes[0], /could not be made: cannot read/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("onboard returns the report, and a looser setting in it does not make onboard fail", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-governance-"));
  try {
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    const base = { entries: ["README.md"], reachable: "^README", history: { dir: "docs/old", banner: "OLD", erratum: "## E ", base: "main" } };
    writeFileSync(join(root, "README.md"), "# p\n");
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify(base));
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("switch", "-qc", "work");
    const before = await onboard(root, base);
    const looser = { ...base, pathExempt: "^README" };
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify(looser));
    const after = await onboard(root, looser);
    assert.deepEqual(after.governance.lines, [{ set: "pathExempt", from: null, now: "^README", looser: true }]);
    assert.deepEqual(after.failing.map((one) => one.message), before.failing.map((one) => one.message));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("an invalid setting counts as unchanged and is named; the rest is still compared", () => {
  // The checks read the profile without the invalid setting: here it is the base's value again.
  const out = report(() => ({ ...PROFILE, ignore: ["build", "vendor"], codeExtensions: [] }), { invalid: ["codeExtensions"] });
  assert.deepEqual(out.lines, [{ set: "ignore", from: null, now: "vendor", looser: true }]);
  assert.ok(out.notes.some((one) => /invalid setting \(codeExtensions\)/.test(one)));
  assert.equal(out.complete, false);
});

test("each kind of setting names the changed base files the check reads with it", () => {
  const files = {
    "docs/old/h.md": "# OLD\n", "docs/agents.md": "# A\n", "src/x.js": "// # D-1\n", "notes/n.md": "# N\n", "docs/b.md": "# B\n",
  };
  const cases = [
    ["history.banner", (one) => ({ ...one, history: { ...one.history, banner: "ARCHIVE" } }), "docs/old/h.md"],
    ["budgets", (one) => ({ ...one, budgets: [{ files: "docs/*.md", maxLines: 100 }, { files: "**/AGENTS.md", maxLines: 300 }] }), "docs/agents.md"],
    ["decisions.id", (one) => ({ ...one, decisions: { ...one.decisions, id: "AD-" } }), "src/x.js"],
    ["reachable", (one) => ({ ...one, reachable: "^notes/" }), "docs/b.md"],
    ["log", (one) => ({ ...one, log: "docs/b.md" }), "docs/b.md"],
    ["garden.exempt", (one) => ({ ...one, garden: { exempt: ["docs/b.md"] } }), "docs/b.md"],
  ];
  const base = { ...PROFILE, budgets: [{ files: "docs/*.md", maxLines: 100 }, { files: "**/AGENTS.md", maxLines: 100 }] };
  for (const [set, change, path] of cases) {
    const out = report(({ swap }) => { swap(path, "#", "##"); return change(base); }, { files: { ...files, "docaxioms.json": JSON.stringify(base) } });
    assert.ok(out.sameBatch.some((one) => one.set.startsWith(set.split(".")[0]) && one.paths.includes(path)), `${set}: ${JSON.stringify(out)}`);
  }
});

test("a change committed on the branch, a staged change undone in the work tree, and a rename's old path are in the batch", () => {
  const looser = { ...PROFILE, ignore: ["build", "vendor", "docs"] };
  const committed = report(({ swap, git }) => { swap("vendor/v.md", "V", "W"); git("commit", "-qam", "w"); return looser; });
  assert.ok(committed.sameBatch.some((one) => one.paths.includes("vendor/v.md")));
  const staged = report(({ swap, git }) => { swap("vendor/v.md", "V", "W"); git("add", "vendor/v.md"); swap("vendor/v.md", "W", "V"); return looser; });
  assert.ok(staged.sameBatch.some((one) => one.paths.includes("vendor/v.md")));
  const renamed = report(({ git }) => { git("mv", "docs/a.md", "docs/z.md"); return looser; });
  assert.deepEqual(renamed.sameBatch.find((one) => one.now === "docs").paths, ["docs/a.md"]);
});

test("in a project inside a larger repository, paths are the project's and a file outside it is not named", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-governance-"));
  try {
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    const base = { ...PROFILE, decisions: { ...PROFILE.decisions } };
    for (const [file, text] of Object.entries({ "sub/README.md": "# p\n", "sub/docaxioms.json": JSON.stringify(base), "sub/docs/decisions.md": TABLE, "sub/vendor/v.md": "# V\n", "vendor/v.md": "# outside\n" })) put(file, text);
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("switch", "-qc", "work");
    put("sub/vendor/v.md", "# W\n");
    put("vendor/v.md", "# changed\n");
    const looser = { ...base, ignore: ["build", "vendor"] };
    put("sub/docaxioms.json", JSON.stringify(looser));
    const out = governanceReport(project(join(root, "sub"), looser));
    assert.deepEqual(out.sameBatch.map(({ set, paths }) => [set, paths]), [["ignore", ["vendor/v.md"]]]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a decisions file or id prefix changed is one note, not every row", () => {
  const out = report(() => ({ ...PROFILE, decisions: { ...PROFILE.decisions, id: "AD-" } }));
  assert.deepEqual(out.decisions, []);
  assert.ok(out.notes.some((one) => /id prefix changed/.test(one)));
});

test("a branch commit undone by a staged restoration is still in the batch", () => {
  const out = report(({ swap, git }) => {
    swap("vendor/v.md", "V", "W");
    git("commit", "-qam", "w");
    swap("vendor/v.md", "W", "V");
    git("add", "vendor/v.md");
    return { ...PROFILE, ignore: ["build", "vendor"] };
  });
  assert.ok(out.sameBatch.some((one) => one.set === "ignore" && one.paths.includes("vendor/v.md")), JSON.stringify(out));
});

test("a core pin change is listed beside an invalid setting elsewhere", () => {
  const out = report(() => ({ ...PROFILE, core: { ...PROFILE.core, files: { ...PROFILE.core.files, "GUIDE.md": HASH("c") } } }), { invalid: ["budgets.0.maxLines"] });
  assert.ok(out.core.some((one) => one.files === "GUIDE.md"), JSON.stringify(out));
});

test("an invalid key named like decisions leaves the old rows compared", () => {
  const out = report(({ swap }) => { swap("docs/decisions.md", "on disk", "in memory"); }, { invalid: ["decisionss"] });
  assert.deepEqual(out.decisions.map((one) => one.row), ["D-1"]);
});

test("a comparison not made leaves the report incomplete", () => {
  const gone = report(({ git }) => { git("rm", "-q", "docs/decisions.md"); });
  assert.equal(gone.complete, false);
  assert.ok(gone.notes.some((one) => /no decisions file now/.test(one)));
});

test("the CLI prints what the report compared with, and nothing changed only when it compared all", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-governance-"));
  try {
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    const base = { entries: ["README.md"], history: { dir: "docs/old", banner: "OLD", erratum: "## E ", base: "main" } };
    writeFileSync(join(root, "README.md"), "# p\n");
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify(base));
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("switch", "-qc", "work");
    const run = () => {
      try { return execFileSync("node", [join(dirname(new URL(import.meta.url).pathname), "..", "bin", "docaxioms.mjs"), "onboard"], { cwd: root, encoding: "utf8" }); } catch (error) { return error.stdout; }
    };
    assert.match(run(), /governance report, read only \(against the base; from is its value\): nothing changed/);
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify({ ...base, pathExempt: "^README" }));
    const out = run();
    assert.match(out, /^  looser: \{"set":"pathExempt","from":null,"now":"\^README"\}$/m);
    assert.doesNotMatch(out, /nothing changed/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
