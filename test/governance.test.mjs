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
function report(change, { files = {}, profile = PROFILE, git: inGit = true } = {}) {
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
    return governanceReport(project(root, now));
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test("without a baseline the report says that it cannot tell", () => {
  const out = report(() => {}, { git: false });
  assert.equal(out.baseline, "none");
  assert.deepEqual(out.notes, ["there is no baseline, so what this batch changed cannot be told"]);
});

test("an unchanged profile reports nothing, and a tighter one nothing either", () => {
  const same = report(() => {});
  assert.deepEqual([same.lines, same.removedCodeExtensions, same.core, same.decisions, same.sameBatch], [[], [], [], [], []]);
  const tighter = report(() => ({ ...PROFILE, budgets: [{ files: "docs/*.md", maxLines: 50 }] }));
  assert.deepEqual(tighter.lines, []);
});

test("each looser setting is a line with the base's value as from", () => {
  const out = report(() => ({ ...PROFILE, ignore: ["build", "vendor"], pathExempt: "^docs/a", budgets: [{ files: "docs/*.md", maxLines: 200 }], gonePaths: ["src/old/"] }));
  assert.deepEqual(out.lines.map((one) => JSON.stringify(one)).sort(), [
    '{"set":"budgets.maxLines","files":"docs/*.md","from":100,"now":200}',
    '{"set":"gonePaths","from":null,"now":"src/old/"}',
    '{"set":"ignore","from":null,"now":"vendor"}',
    '{"set":"pathExempt","from":null,"now":"^docs/a"}',
  ]);
});

test("the base's files a looser setting lets through that this batch changed or deleted are named; gonePaths is exempt", () => {
  const out = report(({ swap, git }) => {
    swap("vendor/v.md", "V", "W");
    swap("docs/a.md", "A", "B");
    git("rm", "-q", "README.md");
    return { ...PROFILE, ignore: ["build", "vendor"], pathExempt: "^docs/a", gonePaths: ["docs/a.md"], entries: ["docs/a.md"] };
  });
  assert.deepEqual(out.sameBatch.map(({ set, paths }) => `${set}: ${paths.join(" ")}`).sort(), [
    "entries: README.md",
    "entries: docs/a.md",
    "ignore: vendor/v.md",
    "pathExempt: docs/a.md",
  ]);
});

test("a file new in this batch is not a file of the base, so no same-batch path", () => {
  const out = report(({ put }) => { put("vendor/new.md", "# N\n"); return { ...PROFILE, ignore: ["build", "vendor"] }; });
  assert.deepEqual(out.sameBatch, []);
});

test("a code extension removed is reported, with a baseline profile", () => {
  const out = report(() => ({ ...PROFILE, codeExtensions: [".js"] }));
  assert.deepEqual(out.removedCodeExtensions, [".py"]);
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

test("onboard returns the report and its exit does not depend on it", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-governance-"));
  try {
    const git = (...args) => execFileSync("git", ["-C", root, ...args], { stdio: "ignore" });
    writeFileSync(join(root, "README.md"), "# p\n");
    const out = await onboard(root, { entries: ["README.md"] });
    assert.equal(out.governance.baseline, "none");
    git("init", "-q");
  } finally { rmSync(root, { recursive: true, force: true }); }
});
