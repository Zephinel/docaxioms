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
import { invalidSettings } from "../src/profile.mjs";
import { baseline as templateOf } from "../src/relaxations.mjs";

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
  assert.deepEqual([same.lines, same.core, same.decisions, same.sameBatch, same.notes, same.complete], [[], [], [], null, [], true]);
  const tighter = report(() => ({ ...PROFILE, budgets: [{ files: "docs/*.md", maxLines: 50 }] }));
  assert.deepEqual(tighter.lines, [{ set: "budgets", from: PROFILE.budgets, now: [{ files: "docs/*.md", maxLines: 50 }], looser: false }]);
});

test("any setting that changed is shown, also one the comparison with the template does not judge", () => {
  const out = report(() => ({ ...PROFILE, commands: [{ prefix: "npm run", list: ["build"] }], research: { dir: "docs/research", items: "docs/plan.md", openUntil: "## Done" } }));
  assert.deepEqual(out.lines.map(({ set, looser }) => `${set} ${looser}`).sort(), ["commands false", "research.dir false", "research.items false", "research.openUntil false"]);
  // A base profile without history.base stands for origin/main: setting it explicitly is no change, another one is.
  const bare = JSON.stringify({ ...PROFILE, history: { ...PROFILE.history, base: undefined } });
  const same = report(({ git }) => { git("update-ref", "refs/remotes/origin/main", "main"); return { ...PROFILE, history: { ...PROFILE.history, base: "origin/main" } }; }, { files: { "docaxioms.json": bare } });
  assert.equal(same.baseline, "profile");
  assert.deepEqual(same.lines, []);
  const other = report(() => PROFILE, { files: { "docaxioms.json": bare } });
  assert.deepEqual(other.lines, [{ set: "history.base", from: "origin/main", now: "main", looser: false }]);
});

test("each looser setting is a line with the base's value as from", () => {
  const out = report(() => ({ ...PROFILE, ignore: ["build", "vendor"], pathExempt: "^docs/a", budgets: [{ files: "docs/*.md", maxLines: 200 }], gonePaths: ["src/old/"] }));
  assert.deepEqual(out.lines.map((one) => JSON.stringify(one)).sort(), [
    '{"set":"budgets","from":[{"files":"docs/*.md","maxLines":100}],"now":[{"files":"docs/*.md","maxLines":200}],"looser":false}',
    '{"set":"budgets.maxLines","files":"docs/*.md","from":100,"now":200,"looser":true}',
    '{"set":"gonePaths","from":null,"now":"src/old/","looser":true}',
    '{"set":"ignore","from":null,"now":"vendor","looser":true}',
    '{"set":"pathExempt","from":null,"now":"^docs/a","looser":true}',
  ]);
});

test("the base's files this batch changed are named once beside the settings that changed; gonePaths alone has none", () => {
  const out = report(({ swap, git, put }) => {
    swap("vendor/v.md", "V", "W");
    swap("docs/a.md", "A", "B");
    git("rm", "-q", "README.md");
    put("vendor/new.md", "# N\n");
    return { ...PROFILE, ignore: ["build", "vendor"], pathExempt: "^docs/a", gonePaths: ["docs/a.md"] };
  });
  // A file new in this batch is not a file of the base, and the profile is where the settings changed.
  assert.deepEqual(out.sameBatch, { sets: ["gonePaths", "ignore", "pathExempt"], paths: ["README.md", "docs/a.md", "vendor/v.md"] });
  const gone = report(({ swap }) => { swap("docs/a.md", "A", "B"); return { ...PROFILE, gonePaths: ["docs/a.md"] }; });
  assert.equal(gone.sameBatch, null);
  const untouched = report(() => ({ ...PROFILE, ignore: ["build", "vendor"] }));
  assert.equal(untouched.sameBatch, null);
});

test("a code extension removed is a looser line", () => {
  const out = report(({ put }) => { put("src/task.py", "x = 2\n"); return { ...PROFILE, codeExtensions: [".js"] }; }, { files: { "src/task.py": "x = 1\n" } });
  assert.deepEqual(out.lines, [{ set: "codeExtensions", from: ".py", now: null, looser: true }]);
  assert.deepEqual(out.sameBatch, { sets: ["codeExtensions"], paths: ["src/task.py"] });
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
  assert.ok(out.notes.some((one) => /first onboarding: settings compared with the template/.test(one)));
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
    assert.deepEqual([out.lines, out.core, out.decisions, out.sameBatch], [[], [], [], null]);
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

test("an invalid setting is unknown, not absent: nothing under it is a line, it is named, and the rest is compared", () => {
  // As the checks read it, the invalid list is dropped; that is not taken as a removal.
  const given = { ...PROFILE, ignore: ["build", "vendor"], codeExtensions: 7, budgets: [{ files: "docs/*.md", maxLines: 200 }, { files: "x/*.md", maxLines: "9" }] };
  const out = report(() => given, { invalid: invalidSettings(given) });
  assert.deepEqual(out.lines, [{ set: "ignore", from: null, now: "vendor", looser: true }]);
  assert.ok(out.notes.some((one) => /invalid setting \((budgets, codeExtensions|codeExtensions, budgets)\)/.test(one)), JSON.stringify(out.notes));
  assert.equal(out.complete, false);
});

test("a key with a dot in its name is one key: it is not read as a path, and nothing outside the profile changes", () => {
  const given = { ...PROFILE, "decisions.id": 1, "constructor.prototype": { polluted: 1 } };
  const out = report(({ swap }) => { swap("docs/decisions.md", "on disk", "in memory"); return given; }, { invalid: invalidSettings(given) });
  assert.deepEqual(out.decisions.map((one) => one.row), ["D-1"]);
  assert.equal({}.polluted, undefined);
});

test("every added and removed member of a setting is shown, and a setting changed both ways is not looser", () => {
  const out = report(() => ({ ...PROFILE, ignore: ["vendor"] }));
  assert.deepEqual(out.lines, [
    { set: "ignore", from: null, now: "vendor", looser: false },
    { set: "ignore", from: ["build"], now: ["vendor"], looser: false },
  ]);
  const both = { ...PROFILE, ignore: ["build", "vendor"] };
  const reordered = report(() => ({ ...PROFILE, ignore: ["vendor", "build"] }), { files: { "docaxioms.json": JSON.stringify(both) } });
  assert.deepEqual(reordered.lines, []);
});

test("a scope that changed is a change, not a looser line; a project's own setting is compared whole", () => {
  const out = report(() => ({ ...PROFILE, reachable: "^docs/a/", "x-policy": { a: { b: 1 } } }), { files: { "docaxioms.json": JSON.stringify({ ...PROFILE, "x-policy": { "a.b": 1 } }) } });
  assert.deepEqual(out.lines.map(({ set, looser }) => `${set} ${looser}`), ["reachable false", "x-policy false"]);
});

test("a base that cannot be found is no baseline, says why, and is not complete", () => {
  const far = { ...PROFILE, history: { ...PROFILE.history, base: "nowhere" } };
  const out = report(() => far, { files: { "docaxioms.json": JSON.stringify(far) } });
  assert.equal(out.baseline, "none");
  assert.ok(out.notes.some((one) => /"nowhere" was not found/.test(one)), JSON.stringify(out.notes));
  assert.equal(out.complete, false);
});

test("a first onboarding tighter than the template has no line for it, and is complete", () => {
  const { template } = templateOf({ profile: { init: { docs: "docs" } } });
  const tighter = { ...template, card: { ...template.card, maxLines: template.card.maxLines - 5 }, history: { ...template.history, base: "main" }, init: { docs: "docs" } };
  const out = report(() => tighter, { files: { "docaxioms.json": undefined } });
  assert.equal(out.baseline, "first");
  // The history base had to differ for this repository; the lower card cap is no line.
  assert.deepEqual([out.lines.map((one) => one.set), out.complete], [["history.base"], true], JSON.stringify(out));
});

test("a change committed on the branch, a staged change undone in the work tree, and a rename's old path are in the batch", () => {
  const looser = { ...PROFILE, ignore: ["build", "vendor", "docs"] };
  const committed = report(({ swap, git }) => { swap("vendor/v.md", "V", "W"); git("commit", "-qam", "w"); return looser; });
  assert.deepEqual(committed.sameBatch?.paths, ["vendor/v.md"]);
  const staged = report(({ swap, git }) => { swap("vendor/v.md", "V", "W"); git("add", "vendor/v.md"); swap("vendor/v.md", "W", "V"); return looser; });
  assert.deepEqual(staged.sameBatch?.paths, ["vendor/v.md"]);
  const renamed = report(({ git }) => { git("mv", "docs/a.md", "docs/z.md"); return looser; });
  assert.deepEqual(renamed.sameBatch?.paths, ["docs/a.md"]);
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
    assert.deepEqual(out.sameBatch, { sets: ["ignore"], paths: ["vendor/v.md"] });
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
  assert.deepEqual(out.sameBatch?.paths, ["vendor/v.md"], JSON.stringify(out));
});

test("a core pin change is listed beside an invalid setting elsewhere", () => {
  const out = report(() => ({ ...PROFILE, core: { ...PROFILE.core, files: { ...PROFILE.core.files, "GUIDE.md": HASH("c") } } }), { invalid: [["budgets"]] });
  assert.ok(out.core.some((one) => one.files === "GUIDE.md"), JSON.stringify(out));
});

test("an invalid key named like decisions leaves the old rows compared", () => {
  const out = report(({ swap }) => { swap("docs/decisions.md", "on disk", "in memory"); }, { invalid: [["decisionss"]] });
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
    writeFileSync(join(root, "README.md"), "# p, q\n");
    assert.match(run(), /^  base files this batch changed while \["pathExempt"\] changed: \["README.md"\]$/m);
    assert.doesNotMatch(out, /nothing changed/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a core folder that changed is a setting that changed for the same batch", () => {
  const out = report(({ put }) => { put("manual/a.md", "# B\n"); return { ...PROFILE, core: { ...PROFILE.core, dir: "manual" } }; }, { files: { "manual/a.md": "# A\n" } });
  assert.deepEqual(out.lines, []);
  assert.deepEqual(out.sameBatch, { sets: ["core.dir"], paths: ["manual/a.md"] });
});

test("an exemption pattern put in place of another, or a landed section moved, is a change, not a looser line", () => {
  const was = { ...PROFILE, pathExempt: "^docs/", decisions: { ...PROFILE.decisions, landedSection: "## Landed" } };
  const out = report(() => ({ ...was, pathExempt: "^docs/archive/", decisions: { ...was.decisions, landedSection: "## Now" } }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(out.lines.map(({ set, looser }) => `${set} ${looser}`).sort(), ["decisions.landedSection false", "pathExempt false"]);
  const added = report(() => ({ ...PROFILE, pathExempt: "^docs/" }));
  assert.deepEqual(added.lines.map(({ set, looser }) => `${set} ${looser}`), ["pathExempt true"]);
});

test("project settings whose names share a dotted start are told apart, and absent reads apart from null", () => {
  const was = { ...PROFILE, "x-policy": 1, "x-policy.strict": true };
  const gone = report(() => PROFILE, { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(gone.lines.map((one) => one.set).sort(), ['["x-policy.strict"]', "x-policy"]);
  const added = report(() => ({ ...PROFILE, "x-flag": null }));
  assert.deepEqual(added.lines, [{ set: "x-flag", now: null, looser: false }]);
  const removed = report(() => PROFILE, { files: { "docaxioms.json": JSON.stringify({ ...PROFILE, "x-flag": null }) } });
  assert.deepEqual(removed.lines, [{ set: "x-flag", from: null, looser: false }]);
});

test("a log that changed is one line, and ./ is taken away only where the check takes it away", () => {
  const was = { ...PROFILE, log: "docs/log.md", garden: { exempt: ["docs/b.md"] } };
  const out = report(() => ({ ...was, log: "docs/b.md", garden: { exempt: ["./docs/b.md"] } }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(out.lines.map((one) => one.set).sort(), ["garden.exempt", "garden.exempt", "log"]);
  assert.ok(out.lines.some((one) => one.set === "garden.exempt" && one.looser === false), JSON.stringify(out.lines));
});

test("the invalid-setting note writes a key holding a dot as a list", () => {
  const given = { ...PROFILE, "decisions.id": 1 };
  const out = report(() => given, { invalid: invalidSettings(given) });
  assert.ok(out.notes.some((one) => one.includes('invalid setting (["decisions.id"])')), JSON.stringify(out.notes));
});

test("a budget whose pattern changed while a rule is left is a change, not a looser line", () => {
  const out = report(() => ({ ...PROFILE, budgets: [{ files: "**/*.md", maxLines: 100 }] }));
  assert.ok(out.lines.every((one) => !(one.set === "budgets" && one.looser)), JSON.stringify(out.lines));
  const none = report(() => ({ ...PROFILE, budgets: [] }));
  assert.ok(none.lines.some((one) => one.set === "budgets" && one.looser && one.now === null), JSON.stringify(none.lines));
});

test("a core folder set in a first onboarding counts for the same batch", () => {
  const { template } = templateOf({ profile: { init: { docs: "docs" } } });
  const now = { ...template, history: { ...template.history, base: "main" }, core: { ...template.core, dir: "manual" }, init: { docs: "docs" } };
  const out = report(({ put }) => { put("manual/a.md", "# B\n"); return now; }, { files: { "docaxioms.json": undefined, "manual/a.md": "# A\n" } });
  assert.equal(out.baseline, "first");
  assert.ok(out.sameBatch?.sets.includes("core.dir") && out.sameBatch.paths.includes("manual/a.md"), JSON.stringify(out));
});

test("an invalid core field leaves the other core fields compared", () => {
  const given = { ...PROFILE, core: { ...PROFILE.core, dir: "manual", version: 7 } };
  const out = report(({ put }) => { put("manual/a.md", "# B\n"); return given; }, { files: { "manual/a.md": "# A\n" }, invalid: invalidSettings(given) });
  assert.deepEqual(out.core.map((one) => one.set), ["core.dir"]);
  // The invalid field may have changed too, so it is named beside the folder.
  assert.deepEqual(out.sameBatch, { sets: ["core.dir", "core.version"], paths: ["manual/a.md"] });
});

test("an empty object or an empty set of names reads as none", () => {
  const was = { ...PROFILE, garden: {}, gonePaths: [] };
  const out = report(() => ({ ...PROFILE, garden: { exempt: ["docs/b.md"] } }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(out.lines, [{ set: "garden.exempt", from: null, now: "docs/b.md", looser: true }]);
});

test("a core folder set where the base had none counts for the same batch", () => {
  const { core, ...bare } = PROFILE;
  const out = report(({ put }) => { put("docaxioms/GUIDE.md", "# B\n"); return PROFILE; }, { files: { "docaxioms.json": JSON.stringify(bare), "docaxioms/GUIDE.md": "# A\n" } });
  // The pins came in with the core: they are copies the checks do not read as documents either.
  assert.deepEqual(out.sameBatch, { sets: ["core.dir", "core.files"], paths: ["docaxioms/GUIDE.md"] });
});

test("a budget cap raised beside another rule that may cover the same files is a change, not a looser line", () => {
  const out = report(() => ({ ...PROFILE, budgets: [{ files: "docs/*.md", maxLines: 200 }, { files: "**/*.md", maxLines: 80 }] }));
  assert.ok(out.lines.some((one) => one.set === "budgets.maxLines"), JSON.stringify(out.lines));
  assert.ok(out.lines.every((one) => !one.set.startsWith("budgets") || !one.looser), JSON.stringify(out.lines));
});

test("an unknown key inside decisions leaves the old rows compared", () => {
  const given = { ...PROFILE, decisions: { ...PROFILE.decisions, typo: true } };
  const out = report(({ swap }) => { swap("docs/decisions.md", "on disk", "in memory"); return given; }, { invalid: invalidSettings(given) });
  assert.deepEqual(out.decisions.map((one) => one.row), ["D-1"], JSON.stringify(out));
});

test("a project setting inside a role is compared whole; an empty list, an absent one and a gone folder with or without / read the same", () => {
  const was = { ...PROFILE, garden: {}, commands: [], gonePaths: ["src/legacy/"] };
  const out = report(() => ({ ...PROFILE, garden: { "x-policy": {} }, gonePaths: ["src/legacy"] }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(out.lines, [{ set: "garden.x-policy", now: {}, looser: false }]);
});

test("a list or a budget rule's exemptions that both gained and lost names this batch is a change, not a looser line", () => {
  const was = { ...PROFILE, ignore: ["vendor"], budgets: [{ files: "docs/*.md", maxLines: 100, exempt: ["docs/*.md"] }], pathPrefixes: ["docs/api/"], codeExtensions: [".d.ts"] };
  const out = report(() => ({ ...was, ignore: ["vendor/generated"], budgets: [{ files: "docs/*.md", maxLines: 100, exempt: ["docs/a.md"] }], pathPrefixes: ["docs/"], codeExtensions: [".ts"] }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.ok(out.lines.length && out.lines.every((one) => !one.looser), JSON.stringify(out.lines));
  const added = report(() => ({ ...was, ignore: ["vendor", "build"] }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(added.lines, [{ set: "ignore", from: null, now: "build", looser: true }]);
});

test("a project's own list set to empty is a change", () => {
  const out = report(({ swap }) => { swap("docs/a.md", "A", "B"); return { ...PROFILE, "x-required": [] }; });
  assert.deepEqual(out.lines, [{ set: "x-required", now: [], looser: false }]);
  assert.deepEqual(out.sameBatch, { sets: ["x-required"], paths: ["docs/a.md"] });
});

test("a project's own setting in the core, and a pinned copy added, count for the same batch", () => {
  const out = report(({ swap }) => {
    swap("docs/a.md", "A", "B");
    return { ...PROFILE, core: { ...PROFILE.core, "x-policy": false, files: { ...PROFILE.core.files, "docs/a.md": HASH("d") } } };
  }, { files: { "docaxioms.json": JSON.stringify({ ...PROFILE, core: { ...PROFILE.core, "x-policy": true } }) } });
  assert.deepEqual(out.core.map((one) => one.set), ["core.x-policy", "core.files"]);
  assert.deepEqual(out.sameBatch, { sets: ["core.files", "core.x-policy"], paths: ["docs/a.md"] });
  const hash = report(({ swap }) => { swap("docs/a.md", "A", "B"); return { ...PROFILE, core: { ...PROFILE.core, files: { "GUIDE.md": HASH("e") } } }; });
  assert.equal(hash.sameBatch, null);
});

test("in a first onboarding a list changed both ways is not looser, and a pinned copy added counts for the same batch", () => {
  const { template } = templateOf({ profile: { init: { docs: "docs" } } });
  const now = { ...template, history: { ...template.history, base: "main" }, entries: ["docs/README.md", "docs/guide.md"], core: { files: { "docs/a.md": HASH("f") } }, init: { docs: "docs" } };
  const out = report(({ swap }) => { swap("docs/a.md", "A", "B"); return now; }, { files: { "docaxioms.json": undefined } });
  assert.equal(out.baseline, "first");
  assert.deepEqual(out.lines.filter((one) => one.set === "entries").map(({ from, now, looser }) => [from, now, looser]).sort(), [
    ["AGENTS.md", null, false], ["README.md", null, false], [null, "docs/guide.md", false],
  ].sort(), JSON.stringify(out.lines));
  assert.ok(out.sameBatch?.sets.includes("core.files") && out.sameBatch.paths.includes("docs/a.md"), JSON.stringify(out));
});

test("two base rules over one pattern leave its exemptions unjudged, in either order", () => {
  for (const order of [[0, 1], [1, 0]]) {
    const rules = [{ files: "docs/*.md", maxLines: 100, exempt: ["docs/a.md"] }, { files: "docs/*.md", maxLines: 100, exempt: ["docs/*.md"] }];
    const was = { ...PROFILE, budgets: order.map((one) => rules[one]) };
    const out = report(() => ({ ...PROFILE, budgets: [rules[0]] }), { files: { "docaxioms.json": JSON.stringify(was) } });
    const exempt = out.lines.filter((one) => one.set === "budgets.exempt");
    assert.ok(exempt.length && exempt.every((one) => !one.looser), JSON.stringify(out.lines));
  }
});

test("a gone path changed beside another setting is named with it", () => {
  const out = report(({ swap }) => { swap("vendor/v.md", "V", "W"); return { ...PROFILE, ignore: ["build", "vendor"], gonePaths: ["src/older"] }; });
  assert.deepEqual(out.sameBatch, { sets: ["gonePaths", "ignore"], paths: ["vendor/v.md"] });
});

test("an invalid history setting leaves the base unknown, and nothing is compared", () => {
  const given = { ...PROFILE, history: { ...PROFILE.history, banner: 7 }, card: { maxLines: 60 } };
  const out = report(() => given, { invalid: invalidSettings(given) });
  assert.equal(out.baseline, "none");
  assert.deepEqual([out.lines, out.complete], [[], false]);
  assert.match(out.notes[0], /history setting is not valid/);
});

test("in a first onboarding with an invalid documents folder, the template is not known", () => {
  const given = { ...PROFILE, init: { docs: 7 } };
  const out = report(() => given, { files: { "docaxioms.json": undefined }, invalid: invalidSettings(given) });
  assert.equal(out.baseline, "first");
  assert.deepEqual([out.lines, out.complete], [[], false]);
  assert.ok(out.notes.some((one) => /which template to compare with is not known/.test(one)), JSON.stringify(out.notes));
  assert.equal(out.compared, null);
  assert.ok(!out.notes.some((one) => /compared with the template/.test(one)), JSON.stringify(out.notes));
});

test("a history role added compares its base with origin/main", () => {
  const { history, ...bare } = PROFILE;
  const out = report(() => PROFILE, { files: { "docaxioms.json": JSON.stringify(bare) } });
  assert.ok(out.lines.some((one) => one.set === "history.base" && one.from === "origin/main" && one.now === "main"), JSON.stringify(out.lines));
});

test("a pin named like an object's own property is compared as a pin", () => {
  const was = { ...PROFILE, core: { ...PROFILE.core, files: {} } };
  const out = report(() => ({ ...PROFILE, core: { ...PROFILE.core, files: { toString: HASH("a") } } }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(out.core, [{ set: "core.files", files: "toString", from: null, now: HASH("a") }]);
});

test("a base profile without decisions leaves the old rows uncompared, and says so", () => {
  const { decisions, ...bare } = PROFILE;
  const out = report(({ swap }) => { swap("docs/decisions.md", "| active |", "| withdrawn |"); return PROFILE; }, { files: { "docaxioms.json": JSON.stringify(bare) } });
  assert.equal(out.complete, false);
  assert.ok(out.notes.some((one) => /base profile sets no decisions file/.test(one)), JSON.stringify(out.notes));
});

test("a budget rule written another way the checks read the same is no change", () => {
  const out = report(({ swap }) => { swap("docs/a.md", "A", "B"); return { ...PROFILE, budgets: [{ files: ["docs/*.md"], maxLines: 100, exempt: [] }] }; });
  assert.deepEqual([out.lines, out.sameBatch], [[], null]);
});

test("a history role removed is one looser line, and the record this batch rewrote is named", () => {
  // Without the role the base is origin/main, which this repository has.
  const out = report(({ swap, git }) => { git("update-ref", "refs/remotes/origin/main", "main"); swap("docs/old/h.md", "OLD", "NEW"); const { history, ...bare } = PROFILE; return bare; }, { files: { "docs/old/h.md": "# OLD\n" } });
  assert.deepEqual(out.lines.map(({ set, now, looser }) => [set, now, looser]), [["history", null, true]], JSON.stringify(out.lines));
  assert.deepEqual(out.sameBatch, { sets: ["history"], paths: ["docs/old/h.md"] });
});

test("an entry removed is a change, not a looser line", () => {
  const was = { ...PROFILE, entries: ["README.md", "docs/a.md"] };
  const out = report(() => PROFILE, { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(out.lines, [{ set: "entries", from: "docs/a.md", now: null, looser: false }]);
});

test("a pin named like an object's own property, removed, is compared as a pin", () => {
  const was = { ...PROFILE, core: { ...PROFILE.core, files: { toString: HASH("a") } } };
  const out = report(() => ({ ...PROFILE, core: { ...PROFILE.core, files: {} } }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(out.core, [{ set: "core.files", files: "toString", from: HASH("a"), now: null }]);
});

test("an invalid history.base alone leaves the base unknown", () => {
  const given = { ...PROFILE, history: { ...PROFILE.history, base: 7 } };
  const out = report(() => given, { invalid: invalidSettings(given) });
  assert.deepEqual([out.baseline, out.compared, out.complete], ["none", null, false]);
});

test("a budget cap raised while its rule lost an exemption is a change, not a looser line", () => {
  for (const exempt of [undefined, ["docs/a.md"]]) {
    const was = { ...PROFILE, budgets: [{ files: "docs/*.md", maxLines: 100, exempt: ["docs/*.md"] }] };
    const out = report(({ swap }) => { swap("docs/a.md", "A", "B"); return { ...PROFILE, budgets: [{ files: "docs/*.md", maxLines: 200, ...(exempt && { exempt }) }] }; }, { files: { "docaxioms.json": JSON.stringify(was) } });
    const cap = out.lines.find((one) => one.set === "budgets.maxLines");
    assert.deepEqual([cap?.from, cap?.now, cap?.looser], [100, 200, false], JSON.stringify(out.lines));
    assert.deepEqual(out.sameBatch?.paths, ["docs/a.md"]);
  }
});

test("a valid first onboarding compares its settings with the template", () => {
  const out = report(() => ({ ...PROFILE, init: { docs: "docs" } }), { files: { "docaxioms.json": undefined } });
  assert.equal(out.compared, "template");
});

test("a budget rule over more files, or a card with a new cap, is a change; an exemption added alone is looser", () => {
  const out = report(({ put }) => {
    put("notes/final.md", "# F2\n");
    return { ...PROFILE, budgets: [{ files: ["docs/*.md", "notes/*.md"], maxLines: 100, exempt: "notes/draft.md" }], card: { file: "CURRENT.md", maxLines: 200, maxChars: 90 } };
  }, { files: { "notes/final.md": "# F\n", "docaxioms.json": JSON.stringify({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 100 } }) } });
  assert.ok(out.lines.some((one) => one.set === "budgets.exempt") && out.lines.some((one) => one.set === "card.maxLines"), JSON.stringify(out.lines));
  assert.ok(out.lines.every((one) => !/^(budgets|card)\./.test(one.set) || !one.looser), JSON.stringify(out.lines));
  assert.ok(out.sameBatch?.paths.includes("notes/final.md"), JSON.stringify(out.sameBatch));
  const added = report(() => ({ ...PROFILE, budgets: [{ files: "docs/*.md", maxLines: 100, exempt: ["docs/a.md"] }] }));
  assert.deepEqual(added.lines.filter((one) => one.set === "budgets.exempt").map((one) => one.looser), [true]);
  const raised = report(() => ({ ...PROFILE, budgets: [{ files: "docs/*.md", maxLines: 100, maxChars: 900 }] }), { files: { "docaxioms.json": JSON.stringify({ ...PROFILE, budgets: [{ files: "docs/*.md", maxLines: 100, maxChars: 500 }] }) } });
  assert.deepEqual(raised.lines.filter((one) => one.set === "budgets.maxChars").map((one) => one.looser), [true]);
});

test("an invalid budget rule beside a valid one still names the files this batch changed", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-governance-"));
  try {
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    const base = { entries: ["README.md"], history: { dir: "docs/old", banner: "OLD", erratum: "## E ", base: "main" }, budgets: [{ files: "docs/*.md", maxLines: 100 }, { files: "notes/*.md", maxLines: 100 }] };
    mkdirSync(join(root, "docs"));
    writeFileSync(join(root, "README.md"), "# p\n");
    writeFileSync(join(root, "docs/a.md"), "# A\n");
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify(base));
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("switch", "-qc", "work");
    writeFileSync(join(root, "docs/a.md"), "# A\n\nmore\n");
    const given = { ...base, budgets: [{ files: "docs/*.md", maxLines: 200 }, { files: "notes/*.md", maxLines: "100" }] };
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify(given));
    const out = (await onboard(root, given)).governance;
    assert.deepEqual(out.sameBatch, { sets: ["budgets"], paths: ["docs/a.md"] }, JSON.stringify(out));
    assert.equal(out.complete, false);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("an exemption pattern written as its default is no change", () => {
  const out = report(() => ({ ...PROFILE, pathExempt: "^$", codeDocExempt: "^$", decisions: { ...PROFILE.decisions, citeExempt: "^$" } }));
  assert.deepEqual(out.lines, []);
});

test("a budget rule narrowed to fewer files, or a card moved, beside a raised cap is a change", () => {
  const was = { ...PROFILE, budgets: [{ files: ["docs/*.md", "notes/*.md"], maxLines: 100 }], card: { file: "CURRENT.md", maxLines: 100 } };
  const out = report(() => ({ ...PROFILE, budgets: [{ files: "docs/*.md", maxLines: 200 }], card: { file: "STAGE.md", maxLines: 200 } }), { files: { "docaxioms.json": JSON.stringify(was) } });
  const caps = out.lines.filter((one) => one.set === "budgets.maxLines" || one.set === "card.maxLines");
  assert.ok(caps.length && caps.every((one) => !one.looser), JSON.stringify(out.lines));
  const card = report(() => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 200 } }), { files: { "docaxioms.json": JSON.stringify({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 100 } }) } });
  assert.deepEqual(card.lines, [{ set: "card.maxLines", from: 100, now: 200, looser: true }]);
});

test("a profile that stops naming its decisions file says so", () => {
  const { decisions, ...bare } = PROFILE;
  const out = report(() => bare);
  assert.ok(out.notes.some((one) => /names no decisions file now/.test(one)), JSON.stringify(out.notes));
});

test("an exemption pattern that was its default and is now a real one is looser", () => {
  const out = report(() => ({ ...PROFILE, pathExempt: "^docs/" }), { files: { "docaxioms.json": JSON.stringify({ ...PROFILE, pathExempt: "^$" }) } });
  assert.deepEqual(out.lines, [{ set: "pathExempt", from: "^$", now: "^docs/", looser: true }]);
  const gone = report(() => PROFILE, { files: { "docaxioms.json": JSON.stringify({ ...PROFILE, pathExempt: "^$" }) } });
  assert.deepEqual(gone.lines, []);
});
