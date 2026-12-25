// The governance report: what a batch changed in the files that govern the checks, against the baseline, and the files
// of the base it changed where a setting changed (principle-agreed section 2, item 11).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { project } from "../src/project.mjs";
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
  // gonePaths not valid lists no path as gone, so it is not exempt: the files this batch changed are named.
  const { gonePaths, ...noGone } = PROFILE;
  const invalidGone = report(({ swap }) => { swap("docs/a.md", "A", "B"); return noGone; }, { invalid: [["gonePaths"]] });
  assert.deepEqual(invalidGone.sameBatch, { sets: ["gonePaths"], paths: ["docs/a.md"] });
});

test("the core is listed, not judged: a version or a copy changed is a line", () => {
  const out = report(() => ({ ...PROFILE, core: { dir: "docaxioms", version: "1.1.0", files: { "GUIDE.md": HASH("b") } } }));
  assert.deepEqual(out.core, [
    { set: "core.version", from: "1.0.0", now: "1.1.0" },
    { set: "core.files", files: "GUIDE.md", from: HASH("a"), now: HASH("b") },
  ]);
  assert.deepEqual(out.lines, []);
});

test("autonomy not written reads as direct: writing direct is no change, and a change of mode is listed", () => {
  assert.deepEqual(report(() => ({ ...PROFILE, autonomy: "direct" })).lines, []);
  assert.deepEqual(report(() => ({ ...PROFILE, autonomy: "balanced" })).lines, [{ set: "autonomy", now: "balanced" }]);
  const back = report(() => ({ ...PROFILE }), { files: { "docaxioms.json": JSON.stringify({ ...PROFILE, autonomy: "delegated" }) } });
  assert.deepEqual(back.lines, [{ set: "autonomy", from: "delegated" }]);
  // In a first onboarding it is compared with the template, which does not write it.
  const first = (autonomy) => report(() => ({ ...PROFILE, autonomy, init: { docs: "docs" } }), { files: { "docaxioms.json": undefined } })
    .lines.filter((one) => one.set === "autonomy");
  assert.deepEqual(first("delegated"), [{ set: "autonomy", now: "delegated" }]);
  assert.deepEqual(first("direct"), []);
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
  // A setting the profile does not write has no now, though differences() fills a default to compare it.
  for (const set of ["log", "reachable"]) {
    const line = out.lines.find((one) => one.set === set);
    assert.ok(line && "from" in line && !("now" in line), JSON.stringify(out.lines));
  }
  // An entry added has no from, as every name added to a set of names.
  const entry = report(() => ({ ...PROFILE, entries: [...PROFILE.entries, "EXTRA.md"], init: { docs: "docs" } }), { files: { "docaxioms.json": undefined } });
  assert.deepEqual(entry.lines.filter((one) => one.set === "entries" && one.now === "EXTRA.md"), [{ set: "entries", now: "EXTRA.md" }]);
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

test("onboard returns the report, and a setting changed in it does not make onboard fail", async () => {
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
    assert.deepEqual(after.governance.lines, [{ set: "pathExempt", now: "^README" }]);
    assert.deepEqual(after.failing.map((one) => one.message), before.failing.map((one) => one.message));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("an invalid setting is unknown, not absent: nothing under it is a line, it is named, and the rest is compared", () => {
  // As the checks read it, the invalid list is dropped; that is not taken as a removal.
  const given = { ...PROFILE, ignore: ["build", "vendor"], codeExtensions: 7, budgets: [{ files: "docs/*.md", maxLines: 200 }, { files: "x/*.md", maxLines: "9" }] };
  const out = report(() => given, { invalid: invalidSettings(given) });
  assert.deepEqual(out.lines, [{ set: "ignore", from: ["build"], now: ["build", "vendor"] }]);
  assert.ok(out.notes.some((one) => /invalid setting \((budgets, codeExtensions|codeExtensions, budgets)\), so whether this batch changed them cannot be told/.test(one)), JSON.stringify(out.notes));
  assert.equal(out.complete, false);
});

test("a key with a dot in its name is one key: it is not read as a path, and nothing outside the profile changes", () => {
  const given = { ...PROFILE, "decisions.id": 1, "constructor.prototype": { polluted: 1 } };
  const out = report(({ swap }) => { swap("docs/decisions.md", "on disk", "in memory"); return given; }, { invalid: invalidSettings(given) });
  assert.deepEqual(out.decisions.map((one) => one.row), ["D-1"]);
  assert.equal({}.polluted, undefined);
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
    assert.match(out, /^  changed: \{"set":"pathExempt","now":"\^README"\}$/m);
    writeFileSync(join(root, "README.md"), "# p, q\n");
    assert.match(run(), /^  base files this batch changed while \["pathExempt"\] changed or are not valid: \["README.md"\]$/m);
    assert.doesNotMatch(out, /nothing changed/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a core folder that changed is a setting that changed for the same batch", () => {
  const out = report(({ put }) => { put("manual/a.md", "# B\n"); return { ...PROFILE, core: { ...PROFILE.core, dir: "manual" } }; }, { files: { "manual/a.md": "# A\n" } });
  assert.deepEqual(out.lines, []);
  assert.deepEqual(out.sameBatch, { sets: ["core.dir"], paths: ["manual/a.md"] });
});

test("project settings whose names share a dotted start are told apart, and absent reads apart from null", () => {
  const was = { ...PROFILE, "x-policy": 1, "x-policy.strict": true };
  const gone = report(() => PROFILE, { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(gone.lines.map((one) => one.set).sort(), ['["x-policy.strict"]', "x-policy"]);
  const added = report(() => ({ ...PROFILE, "x-flag": null }));
  assert.deepEqual(added.lines, [{ set: "x-flag", now: null }]);
  const removed = report(() => PROFILE, { files: { "docaxioms.json": JSON.stringify({ ...PROFILE, "x-flag": null }) } });
  assert.deepEqual(removed.lines, [{ set: "x-flag", from: null }]);
});

test("a log that changed is one line, and ./ is taken away only where the check takes it away", () => {
  const was = { ...PROFILE, log: "docs/log.md", garden: { exempt: ["docs/b.md"] } };
  const out = report(() => ({ ...was, log: "docs/b.md", garden: { exempt: ["./docs/b.md"] } }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(out.lines.map((one) => one.set).sort(), ["garden.exempt", "log"]);
});

test("the invalid-setting note writes a key holding a dot as a list", () => {
  const given = { ...PROFILE, "decisions.id": 1 };
  const out = report(() => given, { invalid: invalidSettings(given) });
  assert.ok(out.notes.some((one) => one.includes('invalid setting (["decisions.id"])')), JSON.stringify(out.notes));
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
  assert.deepEqual(out.lines, [{ set: "garden.exempt", now: ["docs/b.md"] }]);
});

test("a core folder set where the base had none counts for the same batch", () => {
  const { core, ...bare } = PROFILE;
  const out = report(({ put }) => { put("docaxioms/GUIDE.md", "# B\n"); return PROFILE; }, { files: { "docaxioms.json": JSON.stringify(bare), "docaxioms/GUIDE.md": "# A\n" } });
  // The pins came in with the core: they are copies the checks do not read as documents either.
  assert.deepEqual(out.sameBatch, { sets: ["core.dir", "core.files"], paths: ["docaxioms/GUIDE.md"] });
});

test("an unknown key inside decisions leaves the old rows compared", () => {
  const given = { ...PROFILE, decisions: { ...PROFILE.decisions, typo: true } };
  const out = report(({ swap }) => { swap("docs/decisions.md", "on disk", "in memory"); return given; }, { invalid: invalidSettings(given) });
  assert.deepEqual(out.decisions.map((one) => one.row), ["D-1"], JSON.stringify(out));
});

test("a project setting inside a role is compared whole; an empty list, an absent one and a gone folder with or without / read the same", () => {
  const was = { ...PROFILE, garden: {}, commands: [], gonePaths: ["src/legacy/"] };
  const out = report(() => ({ ...PROFILE, garden: { "x-policy": {} }, gonePaths: ["src/legacy"] }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(out.lines, [{ set: "garden.x-policy", now: {} }]);
});

test("a project's own list set to empty is a change", () => {
  const out = report(({ swap }) => { swap("docs/a.md", "A", "B"); return { ...PROFILE, "x-required": [] }; });
  assert.deepEqual(out.lines, [{ set: "x-required", now: [] }]);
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

test("a history role added compares its base with origin/main, and writes only the value the profile has", () => {
  const { history, ...bare } = PROFILE;
  const out = report(() => PROFILE, { files: { "docaxioms.json": JSON.stringify(bare) } });
  assert.ok(out.lines.some((one) => one.set === "history.base" && !("from" in one) && one.now === "main"), JSON.stringify(out.lines));
  // A role added with the default base is no history.base line: the base it compares with is origin/main either way.
  const same = report(() => ({ ...PROFILE, history: { ...PROFILE.history, base: "origin/main" } }), { files: { "docaxioms.json": JSON.stringify(bare) } });
  assert.ok(!same.lines.some((one) => one.set === "history.base"), JSON.stringify(same.lines));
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

test("a valid first onboarding compares its settings with the template", () => {
  const out = report(() => ({ ...PROFILE, init: { docs: "docs" } }), { files: { "docaxioms.json": undefined } });
  assert.equal(out.compared, "template");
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

test("a profile that stops naming its decisions file says so", () => {
  const { decisions, ...bare } = PROFILE;
  const out = report(() => bare);
  assert.ok(out.notes.some((one) => /names no decisions file now/.test(one)), JSON.stringify(out.notes));
});


test("against the base every setting that changed is a line with from and now, not judged looser or stricter", () => {
  const was = { ...PROFILE, pathExempt: "^docs/", ignore: ["build"], card: { file: "CURRENT.md", maxLines: 100 }, "x-policy": { "a.b": 1 } };
  const out = report(() => ({
    ...PROFILE, pathExempt: "^docs/archive/", ignore: ["vendor"], budgets: [{ files: "docs/*.md", maxLines: 200, exempt: ["docs/a.md"] }],
    card: { file: "CURRENT.md", maxLines: 200, maxChars: 90 }, reachable: "^docs/a/", commands: [{ prefix: "npm run", list: ["build"] }],
    codeExtensions: [".js"], "x-policy": { a: { b: 1 } },
  }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(out.lines, [
    { set: "codeExtensions", from: ".py", now: null },
    { set: "budgets", from: PROFILE.budgets, now: [{ files: "docs/*.md", maxLines: 200, exempt: ["docs/a.md"] }] },
    { set: "card.maxChars", now: 90 },
    { set: "card.maxLines", from: 100, now: 200 },
    { set: "commands", now: [{ prefix: "npm run", list: ["build"] }] },
    { set: "ignore", from: ["build"], now: ["vendor"] },
    { set: "pathExempt", from: "^docs/", now: "^docs/archive/" },
    { set: "reachable", now: "^docs/a/" },
    { set: "x-policy", from: { "a.b": 1 }, now: { a: { b: 1 } } },
  ].sort((a, b) => (a.set < b.set ? -1 : 1)).sort((a, b) => (a.set === "codeExtensions" ? -1 : b.set === "codeExtensions" ? 1 : 0)));
  assert.ok(out.lines.every((one) => !("looser" in one)));
});

test("a setting that reads the same to the checks is no line: a default written out, a respelt name, an empty list", () => {
  const was = { ...PROFILE, gonePaths: ["src/old/"], log: "docs/log.md", ignore: ["build", "vendor"] };
  const now = { ...PROFILE, pathExempt: "^$", gonePaths: ["src/old"], log: ["./docs/log.md"], ignore: ["vendor", "build"], commands: [] };
  const out = report(() => now, { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(out.lines, []);
});

test("a history role removed lists its fields, and the record this batch rewrote is named", () => {
  // Without the role the base is origin/main, which this repository has.
  const out = report(({ swap, git }) => { git("update-ref", "refs/remotes/origin/main", "main"); swap("docs/old/h.md", "OLD", "NEW"); const { history, ...bare } = PROFILE; return bare; }, { files: { "docs/old/h.md": "# OLD\n" } });
  assert.deepEqual(out.lines.map((one) => one.set), ["history.banner", "history.base", "history.dir", "history.erratum"]);
  assert.ok(out.lines.every((one) => !("now" in one)), JSON.stringify(out.lines));
  assert.deepEqual(out.sameBatch, { sets: ["history.banner", "history.base", "history.dir", "history.erratum"], paths: ["docs/old/h.md"] });
});

test("a first onboarding lists the settings looser than the template, with the template's value as from", () => {
  const { template } = templateOf({ profile: { init: { docs: "docs" } } });
  const now = { ...template, history: { ...template.history, base: "main" }, ignore: [...(template.ignore ?? []), "vendor"], init: { docs: "docs" } };
  const out = report(() => now, { files: { "docaxioms.json": undefined } });
  assert.equal(out.compared, "template");
  assert.ok(out.lines.some((one) => one.set === "ignore" && !("from" in one) && one.now === "vendor"), JSON.stringify(out.lines));
});

test("a first onboarding: a name added to a set of names the template has is a line with no from, and the core is noted", () => {
  const { template } = templateOf({ profile: { init: { docs: "docs" } } });
  const now = { ...template, garden: { exempt: [...template.garden.exempt, "docs/generated.md"] }, init: { docs: "docs" } };
  const out = report(({ git }) => (git("update-ref", "refs/remotes/origin/main", "main"), now), { files: { "docaxioms.json": undefined } });
  assert.deepEqual(out.lines.filter((one) => one.set === "garden.exempt"), [{ set: "garden.exempt", now: "docs/generated.md" }]);
  assert.ok(out.notes.some((one) => /the core is listed only against a base's docaxioms.json/.test(one)), JSON.stringify(out.notes));
});

test("from and now are what the two files have: a setting added or removed has no side where it is absent", () => {
  const was = { ...PROFILE, reachable: "^docs/a/", history: { ...PROFILE.history, base: "main" } };
  const { log, ...noLog } = PROFILE;
  const { base, ...noBase } = PROFILE.history;
  // Without history.base the base is origin/main, which this repository has.
  const removed = report(({ git }) => (git("update-ref", "refs/remotes/origin/main", "main"), { ...noLog, history: noBase }), { files: { "docaxioms.json": JSON.stringify({ ...was, log: "docs/log.md" }) } });
  assert.deepEqual(removed.lines.filter((one) => ["log", "reachable", "history.base"].includes(one.set)), [
    { set: "history.base", from: "main" }, { set: "log", from: "docs/log.md" }, { set: "reachable", from: "^docs/a/" },
  ]);
  const added = report(() => ({ ...PROFILE, log: "docs/log.md" }), { files: { "docaxioms.json": JSON.stringify(noLog) } });
  assert.deepEqual(added.lines.filter((one) => one.set === "log"), [{ set: "log", now: "docs/log.md" }]);
});

test("every list of names and of rules the profile schema has reads the same in any spelling, order or repeat", () => {
  const was = {
    ...PROFILE, codeExtensions: [".py", ".py"], evolutionary: { phrases: ["was", "used to"], exempt: "docs/a.md" },
    commands: [{ prefix: "npm run ", list: ["build", "test"], exempt: "docs/b.md" }, { prefix: "make ", list: ["all"] }],
    sections: [{ cite: "S(\\d+)", files: "^src/", document: "docs/a.md" }],
    codeToDocs: [{ code: "src/a.mjs", docs: "docs/a.md" }],
  };
  const respelt = report(() => ({
    ...was, codeExtensions: [".py"], evolutionary: { phrases: ["used to", "was"], exempt: ["docs/a.md"] },
    commands: [{ prefix: "make ", list: ["all"], exempt: [] }, { prefix: "npm run ", list: ["test", "build", "test"], exempt: ["docs/b.md"] }],
    sections: [{ cite: "S(\\d+)", files: "^src/", document: "docs/a.md", rowTables: {} }],
    codeToDocs: [{ code: ["src/a.mjs"], docs: ["docs/a.md", "docs/a.md"] }],
  }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(respelt.lines, []);
  // A code extension written twice and removed is one line.
  const gone = report(() => ({ ...was, codeExtensions: [] }), { files: { "docaxioms.json": JSON.stringify(was) } });
  assert.deepEqual(gone.lines, [{ set: "codeExtensions", from: ".py", now: null }]);
});
