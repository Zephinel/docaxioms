// The guard against rewriting records: decision rows of the base (gate) and the earlier records of a log (aid), as
// AD-21 and AD-22 decided.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";

const DECISIONS = "a decision row of the base keeps what was asked and decided, and its status only moves forward";
const LOG = "a log keeps its head and its earlier records, adding new ones after or before them";

const PROFILE = {
  entries: ["README.md"],
  decisions: { file: "docs/decisions.md", id: "D-", landedSection: "## Now" },
  log: "docs/log.md",
  history: { dir: "docs/old", banner: "OLD", erratum: "## Erratum ", base: "main" },
};
const TABLE = [
  "# Decisions",
  "",
  "| Id | Asked | Decided |",
  "|---|---|---|",
  "| D-1 | Units | metric, see [the note](a.md) |",
  "",
  "## Now",
  "",
  "| Id | Asked | Decided | Status | Landing |",
  "|---|---|---|---|---|",
  "| D-2 | Cache | on disk, see [design](design.md#cache) | active | [design](design.md#cache) |",
  "| D-3 | Port | 8080 | partly superseded (the default by D-4) | [design](design.md#port) |",
  "| D-4 | Port default | 9090 | withdrawn | - |",
  "| D-5 | Name | weather | superseded by D-2 | - |",
  "",
].join("\n");
const LOGTEXT = "# Log\n\nOne entry per finished step, under its date.\n\n## 2026-12-01\n\n- built the cache, see [design](design.md)\n\n## 2026-12-02\n\n- moved the port\n";

/** A repository whose base (main) holds `files`; `change` edits a branch from it; returns the two guards' results. */
async function guard(change, { files = {}, profile = PROFILE } = {}) {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-rewrite-"));
  try {
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    const swap = (file, from, to) => {
      const text = readFileSync(join(root, file), "utf8");
      assert.ok(text.includes(from), `${file} has no "${from}"`);
      put(file, text.replace(from, to));
    };
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    for (const [file, text] of Object.entries({ "README.md": "# p\n", "docaxioms.json": JSON.stringify(PROFILE), "docs/decisions.md": TABLE, "docs/log.md": LOGTEXT, ...files })) put(file, text);
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("switch", "-qc", "work");
    change({ put, swap, root, git });
    const results = await check(root, profile);
    const pick = (name) => {
      const one = results.find((result) => result.name === name);
      assert.deepEqual(one.errors, []);
      return { codes: one.findings.map((finding) => finding.code), messages: one.problems, notes: one.notes, checked: one.checked };
    };
    return { decisions: pick(DECISIONS), log: pick(LOG) };
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test("an untouched table and log pass, and every base row is looked at", async () => {
  const { decisions, log } = await guard(() => {});
  assert.deepEqual(decisions.codes, []);
  assert.equal(decisions.checked, 5);
  assert.deepEqual(log.codes, []);
  assert.equal(log.checked, 1);
});

for (const [name, from, to] of [
  ["what was asked", "| Cache |", "| Storage |"],
  ["what was decided", "on disk, see", "in memory, see"],
  ["a cell of a row from before the landed section", "| Units | metric", "| Units | imperial"],
  ["what was decided, emptied", "| 8080 |", "| |"],
]) {
  test(`changing ${name} fails`, async () => {
    const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", from, to));
    assert.deepEqual(decisions.codes, ["decision-rewritten"]);
  });
}

for (const [name, from, to] of [
  ["a link target in what was decided", "on disk, see [design](design.md#cache)", "on disk, see [design](arch.md#cache)"],
  ["a link target in a row from before the landed section", "[the note](a.md)", "[the note](notes/a.md)"],
  ["the landing", "| active | [design](design.md#cache) |", "| active | [arch](arch.md#cache) |"],
  ["the padding and the order of rows", "| D-4 | Port default | 9090 | withdrawn | - |\n| D-5 | Name | weather | superseded by D-2 | - |", "| D-5 |   Name | weather | superseded by D-2 | - |\n| D-4 | Port default | 9090 | withdrawn | - |"],
  ["a sixth cell (By comes with W11)", "| 8080 | partly superseded (the default by D-4) | [design](design.md#port) |", "| 8080 | partly superseded (the default by D-4) | [design](design.md#port) | owner |"],
]) {
  test(`changing ${name} passes`, async () => {
    const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", from, to));
    assert.deepEqual(decisions.codes, []);
  });
}

test("a missing cell and an empty one are the same", async () => {
  const files = { "docs/decisions.md": TABLE.replace("| D-4 | Port default | 9090 | withdrawn | - |", "| D-4 | Port default | | withdrawn | - |") };
  const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", "| D-4 | Port default | | withdrawn | - |", "| D-4 | Port default || withdrawn | - |"), { files });
  assert.deepEqual(decisions.codes, []);
});

test("a deleted row fails, and a new one passes", async () => {
  const deleted = await guard(({ swap }) => swap("docs/decisions.md", "| D-5 | Name | weather | superseded by D-2 | - |\n", ""));
  assert.deepEqual(deleted.decisions.codes, ["decision-deleted"]);
  const added = await guard(({ swap }) => swap("docs/decisions.md", "| D-5 | Name |", "| D-6 | Region | eu | active | [design](design.md#cache) |\n| D-5 | Name |"));
  assert.deepEqual(added.decisions.codes, []);
});

// AD-21: forward only.
for (const [row, from, to, allowed] of [
  ["D-2", "| active | [design](design.md#cache) |", "| superseded by D-5 | - |", true],
  ["D-2", "| active | [design](design.md#cache) |", "| withdrawn (2026-12-03, no cache) | - |", true],
  ["D-2", "| active | [design](design.md#cache) |", "| partly superseded (the path by D-5) | [design](design.md#cache) |", true],
  ["D-3", "partly superseded (the default by D-4)", "partly superseded (the default by D-4; the range by D-6)", true],
  ["D-3", "partly superseded (the default by D-4)", "superseded by D-6", true],
  ["D-3", "partly superseded (the default by D-4)", "withdrawn", true],
  ["D-3", "partly superseded (the default by D-4)", "partly superseded (the range by D-6)", false],
  ["D-3", "partly superseded (the default by D-4)", "active", false],
  ["D-4", "| withdrawn | - |", "| withdrawn (2026-12-03, never used) | - |", true],
  ["D-4", "| withdrawn | - |", "| active | [design](design.md#port) |", false],
  ["D-5", "superseded by D-2", "superseded by D-3", false],
  ["D-5", "superseded by D-2", "withdrawn", false],
  ["D-5", "superseded by D-2", "active", false],
]) {
  test(`${row}: "${from.replace(/^\| | \|.*$/g, "")}" to "${to.replace(/^\| | \|.*$/g, "")}" ${allowed ? "passes" : "fails"}`, async () => {
    const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", from, to));
    assert.deepEqual(decisions.codes, allowed ? [] : ["decision-status-moved"]);
  });
}

test("a withdrawal with its when and why is final", async () => {
  const files = { "docs/decisions.md": TABLE.replace("| D-4 | Port default | 9090 | withdrawn | - |", "| D-4 | Port default | 9090 | withdrawn (2026-12-01, unused) | - |") };
  const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", "withdrawn (2026-12-01, unused)", "withdrawn (2026-12-02, unused)"), { files });
  assert.deepEqual(decisions.codes, ["decision-status-moved"]);
});

test("a base status that was not valid may become a valid one", async () => {
  const files = { "docs/decisions.md": TABLE.replace("| D-4 | Port default | 9090 | withdrawn | - |", "| D-4 | Port default | 9090 | dropped | - |") };
  const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", "| dropped |", "| withdrawn (2026-12-03, dropped) |"), { files });
  assert.deepEqual(decisions.codes, []);
});

test("a row written outside a table is guarded as one", async () => {
  const files = { "docs/decisions.md": `${TABLE}\n## Later\n\nText.\n\n| D-7 | Theme | dark | active | [design](design.md#cache) |\n` };
  const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", "| D-7 | Theme | dark |", "| D-7 | Theme | light |"), { files });
  assert.deepEqual(decisions.codes, ["decision-rewritten"]);
});

test("an id written twice is paired in order", async () => {
  const files = { "docs/decisions.md": `${TABLE}| D-5 | Again | twice | active | - |\n` };
  const kept = await guard(({ swap }) => swap("docs/decisions.md", "| D-5 | Again | twice |", "| D-5 | Again | twice |"), { files });
  assert.deepEqual(kept.decisions.codes, []);
  const changed = await guard(({ swap }) => swap("docs/decisions.md", "| D-5 | Again | twice |", "| D-5 | Again | thrice |"), { files });
  assert.deepEqual(changed.decisions.codes, ["decision-rewritten"]);
});

test("a decisions file moved with its profile keeps its rows", async () => {
  const moved = { ...PROFILE, decisions: { ...PROFILE.decisions, file: "docs/adr.md" } };
  const { decisions } = await guard(({ git }) => git("mv", "docs/decisions.md", "docs/adr.md"), { profile: moved });
  assert.deepEqual(decisions.codes, []);
  assert.equal(decisions.checked, 5);
});

test("a decisions file deleted loses every row", async () => {
  const { decisions } = await guard(({ git }) => git("rm", "-q", "docs/decisions.md"));
  assert.deepEqual(decisions.codes, Array(5).fill("decision-deleted"));
});

test("CRLF line endings are no change", async () => {
  const { decisions, log } = await guard(({ put }) => { put("docs/decisions.md", TABLE.replace(/\n/g, "\r\n")); put("docs/log.md", LOGTEXT.replace(/\n/g, "\r\n")); });
  assert.deepEqual(decisions.codes, []);
  assert.deepEqual(log.codes, []);
});

test("without a baseline both guards say so in a note and pass", async () => {
  const profile = { ...PROFILE, history: { ...PROFILE.history, base: "origin/main" } };
  const { decisions, log } = await guard(({ swap }) => { swap("docs/decisions.md", "| Cache |", "| Storage |"); swap("docs/log.md", "built the cache", "built a cache"); }, { profile });
  assert.deepEqual(decisions.codes, []);
  assert.match(decisions.notes.join("\n"), /no baseline/);
  assert.deepEqual(log.codes, []);
  assert.match(log.notes.join("\n"), /no baseline/);
});

// AD-22: the head stays; the base's records stay whole, first or last.
for (const [name, edit, rewritten] of [
  ["a new record at the end", (text) => `${text}\n## 2026-12-03\n\n- ran the tests\n`, false],
  ["a new record before the others", (text) => text.replace("## 2026-12-01", "## 2026-12-03\n\n- ran the tests\n\n## 2026-12-01"), false],
  ["a dated erratum at the end", (text) => `${text}\n## 2026-12-03\n\nErratum: the port moved on 2026-12-01, not 2026-12-02.\n`, false],
  ["a link target in a record", (text) => text.replace("(design.md)", "(arch.md)"), false],
  ["an earlier record changed", (text) => text.replace("moved the port", "moved the port twice"), true],
  ["an earlier record deleted", (text) => text.replace("## 2026-12-02\n\n- moved the port\n", ""), true],
  ["a record put between earlier ones", (text) => text.replace("## 2026-12-02", "## 2026-12-03\n\n- squeezed in\n\n## 2026-12-02"), true],
  ["the head changed", (text) => text.replace("One entry per finished step", "Entries"), true],
]) {
  test(`a log with ${name} ${rewritten ? "is reported" : "passes"}`, async () => {
    const { log } = await guard(({ put }) => put("docs/log.md", edit(LOGTEXT)));
    assert.deepEqual(log.codes, rewritten ? ["log-rewritten"] : []);
  });
}

test("a log without a dated heading is all records: it may only grow at its end, and a first dated heading put before them is reported", async () => {
  const files = { "docs/log.md": "# Log\n\n- 2026-12-01: built it\n" };
  const grown = await guard(({ put }) => put("docs/log.md", "# Log\n\n- 2026-12-01: built it\n- 2026-12-02: ran it\n"), { files });
  assert.deepEqual(grown.log.codes, []);
  // Its title was a record of the base and is now in the head, so the base's records are no longer whole (AD-22).
  const first = await guard(({ put }) => put("docs/log.md", "# Log\n\n## 2026-12-02\n\n- ran it\n\n- 2026-12-01: built it\n"), { files });
  assert.deepEqual(first.log.codes, ["log-rewritten"]);
  const edited = await guard(({ put }) => put("docs/log.md", "# Log\n\n- 2026-12-01: built and ran it\n"), { files });
  assert.deepEqual(edited.log.codes, ["log-rewritten"]);
});

test("a date in a heading of a changelog counts, and its Unreleased section is in the head", async () => {
  const changelog = "# Changelog\n\n## [Unreleased]\n\n- a fix\n\n## [1.0.0] - 2026-11-30\n\n- first\n";
  const profile = { ...PROFILE, log: ["docs/log.md", "CHANGELOG.md"] };
  const released = await guard(({ put }) => put("CHANGELOG.md", "# Changelog\n\n## [Unreleased]\n\n- a fix\n\n## [1.0.1] - 2026-12-03\n\n- a fix\n\n## [1.0.0] - 2026-11-30\n\n- first\n"), { files: { "CHANGELOG.md": changelog }, profile });
  assert.deepEqual(released.log.codes, []);
  assert.equal(released.log.checked, 2);
  const unreleased = await guard(({ put }) => put("CHANGELOG.md", changelog.replace("- a fix", "- a fix\n- another")), { files: { "CHANGELOG.md": changelog }, profile });
  assert.deepEqual(unreleased.log.codes, ["log-rewritten"]);
});

test("a dated heading inside a code block is not where records start", async () => {
  const files = { "docs/log.md": "# Log\n\n```\n## 2026-01-01\n```\n\n## 2026-12-01\n\n- one\n" };
  const { log } = await guard(({ put }) => put("docs/log.md", "# Log\n\n```\n## 2026-01-01\n```\n\n## 2026-12-02\n\n- two\n\n## 2026-12-01\n\n- one\n"), { files });
  assert.deepEqual(log.codes, []);
});

test("a log that the base does not have is not compared", async () => {
  const profile = { ...PROFILE, log: ["docs/log.md", "docs/log-2.md"] };
  const { log } = await guard(({ put }) => put("docs/log-2.md", "# Log 2\n"), { profile });
  assert.deepEqual(log.codes, []);
  assert.equal(log.checked, 1);
});
