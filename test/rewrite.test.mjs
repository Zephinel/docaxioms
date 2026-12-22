// The guard against rewriting records: decision rows of the base (gate) and the earlier records of a log (aid), as
// AD-21 and AD-22 decided.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";
import { parseDecisionRows } from "../src/decisions.mjs";
import { parseMarkdown } from "../src/markdown.mjs";

const DECISIONS = "a decision row of the base keeps what was asked and decided, and its status only moves forward";
const LOG = "a log keeps its head and its earlier records, adding new ones after or before them";
const LANDING = "a decision links, while active or partly superseded, to a passage outside history that mentions it";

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

/**
 * A repository whose base (main) holds `files` and the profile; `change` edits a branch from it. Returns the two
 * guards' results and the status and landing check's, and holds that the guards have their levels and, unless
 * `notes` is set, nothing to note, so that a guard that could not compare cannot pass for one that found nothing.
 */
async function guard(change, { files = {}, profile = PROFILE, notes = false, base = () => {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-rewrite-"));
  try {
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    const swap = (file, from, to) => {
      const text = readFileSync(join(root, file), "utf8");
      assert.ok(text.includes(from), `${file} has no "${from}"`);
      put(file, text.replace(from, to));
    };
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    // A file given as undefined is not in the base.
    for (const [file, text] of Object.entries({ "README.md": "# p\n", "docaxioms.json": JSON.stringify(PROFILE), "docs/decisions.md": TABLE, "docs/log.md": LOGTEXT, ...files })) if (text !== undefined) put(file, text);
    const link = (file, target) => symlinkSync(target, join(root, file));
    base({ put, root, link });
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("switch", "-qc", "work");
    change({ put, swap, root, git, link });
    const results = await check(root, profile);
    const pick = (name, level) => {
      const one = results.find((result) => result.name === name);
      assert.deepEqual(one.errors, []);
      assert.equal(one.level, level);
      if (!notes && name !== LANDING) assert.deepEqual(one.notes, []);
      return { codes: one.findings.map((finding) => finding.code), messages: one.problems, notes: one.notes, checked: one.checked };
    };
    return { decisions: pick(DECISIONS, "gate"), log: pick(LOG, "aid"), landing: pick(LANDING, "gate") };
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
  ["a sixth cell that says owner, the By an empty one reads as", "| 8080 | partly superseded (the default by D-4) | [design](design.md#port) |", "| 8080 | partly superseded (the default by D-4) | [design](design.md#port) | owner |"],
]) {
  test(`changing ${name} passes`, async () => {
    const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", from, to));
    assert.deepEqual(decisions.codes, []);
  });
}

test("a missing cell and an empty one are the same", async () => {
  // Rows compared whole: a cell missing on one side and written empty on the other, inside the row and at its end.
  const written = (row) => parseDecisionRows(parseMarkdown(`| Id | A | B | C |\n|---|---|---|---|\n${row}\n`), { id: "D-" })[0];
  assert.deepEqual([written("| D-1 | Units |").width, written("| D-1 | Units | |").width], [2, 3]);
  for (const [base, now] of [["| D-1 | Units |", "| D-1 | Units | |"], ["| D-1 | Units | metric |", "| D-1 | Units | metric | |"]]) {
    const files = { "docs/decisions.md": TABLE.replace("| D-1 | Units | metric, see [the note](a.md) |", base) };
    const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", base, now), { files });
    assert.deepEqual(decisions.codes, []);
  }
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
  ["D-3", "partly superseded (the default by D-4)", "partly superseded (the default by D-40)", false],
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
  const kept = await guard(({ swap }) => swap("docs/decisions.md", "| D-5 | Again | twice |", "| D-6 | New | one | active | - |\n| D-5 | Again | twice |"), { files });
  assert.deepEqual(kept.decisions.codes, []);
  const swapped = await guard(({ swap }) => { swap("docs/decisions.md", "| D-5 | Name | weather | superseded by D-2 | - |\n", ""); swap("docs/decisions.md", "| D-5 | Again | twice | active | - |\n", "| D-5 | Again | twice | active | - |\n| D-5 | Name | weather | superseded by D-2 | - |\n"); }, { files });
  assert.deepEqual(swapped.decisions.codes, ["decision-rewritten", "decision-rewritten"]);
  const changed = await guard(({ swap }) => swap("docs/decisions.md", "| D-5 | Again | twice |", "| D-5 | Again | thrice |"), { files });
  assert.deepEqual(changed.decisions.codes, ["decision-rewritten"]);
});

test("a decisions file moved with its profile keeps its rows", async () => {
  const moved = { ...PROFILE, decisions: { ...PROFILE.decisions, file: "docs/adr.md" } };
  const { decisions } = await guard(({ git, put }) => { git("mv", "docs/decisions.md", "docs/adr.md"); put("docaxioms.json", JSON.stringify(moved)); }, { profile: moved });
  assert.deepEqual(decisions.codes, []);
  assert.equal(decisions.checked, 5);
});

test("a decisions file deleted is one finding that names it; one that is a folder now is the decision numbers check's to report", async () => {
  const { decisions } = await guard(({ git }) => git("rm", "-q", "docs/decisions.md"));
  assert.deepEqual(decisions.codes, ["decision-file-deleted"]);
  assert.match(decisions.messages[0], /^docs\/decisions\.md: .* 5 rows, is gone/);
  const folder = await guard(({ git, put }) => { git("rm", "-q", "docs/decisions.md"); put("docs/decisions.md/x.md", "x\n"); });
  assert.deepEqual(folder.decisions.codes, []);
});

test("an id prefix changed: each side's status is read with its own prefix, and the rows it no longer names are gone", async () => {
  const files = { "docs/decisions.md": `${TABLE}| D-12 | Mode | fast | superseded by D-2 | - |\n` };
  const renamed = { ...PROFILE, decisions: { ...PROFILE.decisions, id: "D-1" } };
  const { decisions } = await guard(({ swap, put }) => { swap("docs/decisions.md", "| D-12 | Mode | fast | superseded by D-2 |", "| D-12 | Mode | fast | active |"); put("docaxioms.json", JSON.stringify(renamed)); }, { files, profile: renamed });
  assert.deepEqual(decisions.codes.sort(), [...Array(5).fill("decision-deleted"), "decision-status-moved"]);
  assert.match(decisions.messages.find((one) => one.startsWith("D-2:")), /the decisions file or its id prefix changed/);
});

test("a status that is not valid, in a row with no landing cell, is the status check's to report", async () => {
  const files = { "docs/decisions.md": TABLE.replace("| D-4 | Port default | 9090 | withdrawn | - |", "| D-4 | Port default | 9090 | dropped | - |") };
  const { decisions, landing } = await guard(({ swap }) => swap("docs/decisions.md", "| D-4 | Port default | 9090 | dropped | - |", "| D-4 | Port default | 9090 | typo |"), { files });
  assert.deepEqual(decisions.codes, []);
  assert.ok(landing.codes.includes("decision-status"));
});

test("a missing landedSection heading fails even with no landed rows", async () => {
  const compare = (landedSection) => guard(() => {}, {
    profile: { ...PROFILE, decisions: { ...PROFILE.decisions, landedSection } },
    files: { "docs/decisions.md": TABLE.replace("## Now", "## Decisions since docaxioms"), "docs/design.md": "## Cache\n\nD-2\n\n## Port\n\nD-3\n" },
  });
  assert.deepEqual((await compare("Decisions since docaxioms")).landing.codes, ["landed-heading-missing"]);
  assert.deepEqual((await compare("## Decisions since docaxioms")).landing.codes, []);
});

test("rows now above the landed section are one finding, not a status move each", async () => {
  const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", "## Now", "## Earlier\n\nText.\n\n## Now"), { profile: { ...PROFILE, decisions: { ...PROFILE.decisions, landedSection: "## Later" } }, notes: true });
  assert.deepEqual(decisions.codes, ["decision-unlanded"]);
  assert.match(decisions.messages[0], /these rows were in the landed section in the base \(from ## Now on\) and are not now \(from ## Later on\)/);
});

test("in a first onboarding or with an unusable base profile, the base's rows are read with the current settings", async () => {
  for (const profileText of [undefined, "{ broken"]) {
    const { decisions } = await guard(({ swap, put }) => { swap("docs/decisions.md", "| Cache |", "| Storage |"); put("docaxioms.json", JSON.stringify(PROFILE)); }, {
      files: { "docaxioms.json": profileText }, notes: true,
    });
    assert.deepEqual(decisions.codes, ["decision-rewritten"]);
  }
});

test("a base with no decision rows where the current table has some says so", async () => {
  const files = { "docs/decisions.md": "# Decisions\n" };
  const { decisions } = await guard(({ put }) => put("docs/decisions.md", TABLE), { files, notes: true });
  assert.deepEqual(decisions.codes, []);
  assert.match(decisions.notes.join("\n"), /no decision rows in docs\/decisions\.md/);
});

test("a reference link whose label changed, or whose definition is elsewhere, is a link target change", async () => {
  const files = { "docs/decisions.md": TABLE.replace("| 8080 |", "| 8080, see [port][p] |").concat("\n[p]: design.md#port\n") };
  const relabeled = await guard(({ swap }) => { swap("docs/decisions.md", "[port][p]", "[port][q]"); swap("docs/decisions.md", "[p]: design.md#port", "[q]: arch.md#port"); }, { files });
  assert.deepEqual(relabeled.decisions.codes, []);
  const text = await guard(({ swap }) => swap("docs/decisions.md", "[port][p]", "[harbour][p]"), { files });
  assert.deepEqual(text.decisions.codes, ["decision-rewritten"]);
});

test("a cell is read as table text: what would start a block alone is compared as written", async () => {
  const files = { "docs/decisions.md": TABLE.replace("| 8080 |", "| [policy]: old |") };
  const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", "[policy]: old", "[policy]: new"), { files });
  assert.deepEqual(decisions.codes, ["decision-rewritten"]);
});

test("CRLF line endings are no change", async () => {
  const { decisions, log } = await guard(({ put }) => { put("docs/decisions.md", TABLE.replace(/\n/g, "\r\n")); put("docs/log.md", LOGTEXT.replace(/\n/g, "\r\n")); });
  assert.deepEqual(decisions.codes, []);
  assert.deepEqual(log.codes, []);
});

test("without a baseline both guards say so in a note and pass", async () => {
  const profile = { ...PROFILE, history: { ...PROFILE.history, base: "origin/main" } };
  const { decisions, log } = await guard(({ swap }) => { swap("docs/decisions.md", "| Cache |", "| Storage |"); swap("docs/log.md", "built the cache", "built a cache"); }, { profile, notes: true });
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
]) {
  test(`a log with ${name} ${rewritten ? "is reported" : "passes"}`, async () => {
    const { log } = await guard(({ put }) => put("docs/log.md", edit(LOGTEXT)));
    assert.deepEqual(log.codes, rewritten ? ["log-rewritten"] : []);
  });
}

test("a changed head is reported separately when the earlier records stay first or last", async () => {
  const changed = LOGTEXT.replace("One entry per finished step", "Entries");
  for (const text of [changed, changed.replace("## 2026-12-01", "## 2026-12-03\n\n- new\n\n## 2026-12-01"), `${changed}\n## 2026-12-03\n\n- new\n`]) {
    const { log } = await guard(({ put }) => put("docs/log.md", text));
    assert.deepEqual(log.codes, ["log-head-changed"]);
  }
});

test("a log without a dated heading is all records, kept first or last; a first dated heading put after its title moves the title into the head", async () => {
  const files = { "docs/log.md": "# Log\n\n- 2026-12-01: built it\n" };
  const grown = await guard(({ put }) => put("docs/log.md", "# Log\n\n- 2026-12-01: built it\n- 2026-12-02: ran it\n"), { files });
  assert.deepEqual(grown.log.codes, []);
  const dated = await guard(({ put }) => put("docs/log.md", "# Log\n\n- 2026-12-01: built it\n\n## 2026-12-02\n\n- ran it\n"), { files });
  assert.deepEqual(dated.log.codes, []);
  const before = await guard(({ put }) => put("docs/log.md", "- 2026-12-02: ran it\n\n# Log\n\n- 2026-12-01: built it\n"), { files });
  assert.deepEqual(before.log.codes, []);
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
  assert.deepEqual(unreleased.log.codes, ["log-head-changed"]);
  // A line added to the last released record too: the base's text is still there, but that record did change.
  const late = await guard(({ put }) => put("CHANGELOG.md", `${changelog.replace("- a fix", "- a fix\n- another")}- late\n`), { files: { "CHANGELOG.md": changelog }, profile });
  assert.deepEqual(late.log.codes, ["log-head-changed"]);
  assert.match(late.log.messages[0], /; the base's records are still there\. Leave it if/);
  assert.doesNotMatch(late.log.messages[0], /did not/);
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

for (const [name, base, now] of [
  ["a last line that ends in spaces, then a new record", "# Log\n\n## 2026-12-01\n\n- built the cache  \n", "# Log\n\n## 2026-12-01\n\n- built the cache  \n\n## 2026-12-02\n\n- ran it\n"],
  ["a blank line before the records, and a new record at the end", "# Log\n\nIntro.\n\n## 2026-12-01\n\n- one\n", "# Log\n\nIntro.\n\n\n## 2026-12-01\n\n- one\n\n## 2026-12-02\n\n- two\n"],
  ["records in a quote, and a new one first", "# Log\n\n> ## 2026-12-01\n>\n> - one\n", "# Log\n\n> ## 2026-12-02\n>\n> - two\n>\n> ## 2026-12-01\n>\n> - one\n"],
  ["a setext dated heading, and a new record at the end", "# Log\n\n2026-12-01\n----------\n\n- one\n", "# Log\n\n2026-12-01\n----------\n\n- one\n\n2026-12-02\n----------\n\n- two\n"],
  ["a byte order mark added", "# Log\n\n## 2026-12-01\n\n- one\n", "\uFEFF# Log\n\n## 2026-12-01\n\n- one\n"],
  ["a reference relabeled in a record", "# Log\n\n## 2026-12-01\n\n- see [notes][a]\n\n[a]: a.md\n", "# Log\n\n## 2026-12-01\n\n- see [notes][b]\n\n[b]: b.md\n"],
]) {
  test(`a log with ${name} passes`, async () => {
    const { log } = await guard(({ put }) => put("docs/log.md", now), { files: { "docs/log.md": base } });
    assert.deepEqual(log.codes, []);
  });
}

test("a log of the base that is deleted or moved is reported; each log a glob matches is compared", async () => {
  const deleted = await guard(({ git }) => git("rm", "-q", "docs/log.md"));
  assert.deepEqual(deleted.log.codes, ["log-deleted"]);
  const moved = await guard(({ git }) => git("mv", "docs/log.md", "docs/log-old.md"), { profile: { ...PROFILE, log: "docs/log*.md" } });
  assert.deepEqual(moved.log.codes, ["log-deleted"]);
  const files = { "docs/log-2025.md": "# 2025\n\n## 2025-12-01\n\n- old\n" };
  const several = await guard(({ swap }) => swap("docs/log-2025.md", "- old", "- older"), { files, profile: { ...PROFILE, log: "docs/log*.md" } });
  assert.deepEqual(several.log.codes, ["log-rewritten"]);
  assert.equal(several.log.checked, 2);
});

test("a working reference link made into text is a change, in a decision cell", async () => {
  const files = { "docs/decisions.md": `${TABLE.replace("| 8080 |", "| 8080, see [Map][p] |")}\n[p]: design.md#port\n` };
  const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", "[Map][p]", "[Map][]"), { files });
  assert.deepEqual(decisions.codes, ["decision-rewritten"]);
});

test("a decisions file or a log made into a link is reported, while the base still has the file", async () => {
  const decisions = await guard(({ git, link }) => { git("mv", "docs/decisions.md", "docs/adr.md"); link("docs/decisions.md", "adr.md"); });
  assert.deepEqual(decisions.decisions.codes, ["decision-file-linked"]);
  const log = await guard(({ git, link }) => { git("mv", "docs/log.md", "docs/old-log.md"); link("docs/log.md", "old-log.md"); });
  assert.deepEqual(log.log.codes, ["log-deleted"]);
});

test("a decisions path that leads outside the repository is not read as rows deleted; a profile that no longer names one is one finding", async () => {
  const profile = { ...PROFILE, decisions: { ...PROFILE.decisions, file: "docs/out/decisions.md" } };
  const outside = await guard(({ link }) => link("docs/out", tmpdir()), { profile });
  assert.deepEqual(outside.decisions.codes, []);
  const { decisions: _, ...unset } = PROFILE;
  const gone = await guard(() => {}, { profile: unset });
  assert.deepEqual(gone.decisions.codes, ["decisions-unset"]);
});

test("a log in an ignored folder is not compared; one deleted outside it is", async () => {
  const profile = { ...PROFILE, ignore: ["vendor"], log: "**/CHANGELOG.md" };
  const files = { "vendor/pkg/CHANGELOG.md": "# C\n\n## 2026-12-01\n\n- a\n", "CHANGELOG.md": "# C\n\n## 2026-12-01\n\n- b\n" };
  const { log } = await guard(({ swap, git }) => { swap("vendor/pkg/CHANGELOG.md", "- a", "- z"); git("rm", "-q", "CHANGELOG.md"); }, { files, profile });
  assert.deepEqual(log.codes, ["log-deleted"]);
  assert.equal(log.checked, 1);
});

test("a log named by a file of the base stays that file when it is deleted, not a pattern", async () => {
  const profile = { ...PROFILE, log: "docs/log[1].md" };
  const files = { "docs/log[1].md": "# L\n\n## 2026-12-01\n\n- a\n", "docs/log1.md": "# L1\n\n## 2026-12-01\n\n- b\n" };
  const { log } = await guard(({ git, swap }) => { git("rm", "-q", "--", ":(literal)docs/log[1].md"); swap("docs/log1.md", "- b", "- c"); }, { files, profile });
  assert.deepEqual(log.codes, ["log-deleted"]);
});

for (const [name, base, now] of [
  ["a reference whose definition is in the head relabeled, and a new record first", "# Log\n\n[p]: plan.md\n\n## 2026-12-01\n\nSee [Plan][p]\n", "# Log\n\n[q]: plan.md\n\n## 2026-12-03\n\nNew.\n\n## 2026-12-01\n\nSee [Plan][q]\n"],
  ["an indented dated heading, and a new record before it", "# Log\n\n  ## 2026-12-01\n\nOld.\n", "# Log\n\n## 2026-12-02\n\nNew.\n\n  ## 2026-12-01\n\nOld.\n"],
]) {
  test(`a log with ${name} passes`, async () => {
    const { log } = await guard(({ put }) => put("docs/log.md", now), { files: { "docs/log.md": base } });
    assert.deepEqual(log.codes, []);
  });
}

test("a row moved above the landed section is reported; its status is read as the status check reads it", async () => {
  const above = (status) => ({ swap }) => {
    swap("docs/decisions.md", "| D-2 | Cache | on disk, see [design](design.md#cache) | active | [design](design.md#cache) |\n", "");
    swap("docs/decisions.md", "## Now", `| D-2 | Cache | on disk, see [design](design.md#cache) | ${status} | [design](design.md#cache) |\n\n## Now`);
  };
  const emphasis = await guard(above("**withdrawn**"));
  assert.deepEqual(emphasis.decisions.codes, ["decision-unlanded"]);
  const typo = await guard(above("typo"));
  assert.deepEqual(typo.decisions.codes, ["decision-unlanded"]);
  const back = await guard(above("superseded by D-1"));
  assert.deepEqual(back.decisions.codes, ["decision-unlanded"]);
});

test("the status check names a landed row with no status cell as such", async () => {
  const { landing } = await guard(({ swap }) => swap("docs/decisions.md", "| D-4 | Port default | 9090 | withdrawn | - |", "| D-4 | Port default | 9090 |"), { notes: true });
  assert.ok(landing.messages.some((one) => /D-4: it has no status cell/.test(one)));
});

test("a missing cell inside a row reads as an empty one; a written one is a change", async () => {
  // A row from the landed section whose Decided cell is missing in the base, its status after it.
  const written = (row) => parseDecisionRows(parseMarkdown(`| Id | A | B | C |\n|---|---|---|---|\n${row}\n`), { id: "D-" })[0];
  assert.deepEqual([written("| D-6 | Mode |").width, written("| D-6 | Mode | | active |").width], [2, 4]);
  const files = { "docs/decisions.md": `${TABLE}| D-6 | Mode |\n` };
  const empty = await guard(({ swap }) => swap("docs/decisions.md", "| D-6 | Mode |", "| D-6 | Mode | | active |"), { files, notes: true });
  assert.deepEqual(empty.decisions.codes, []);
  const filled = await guard(({ swap }) => swap("docs/decisions.md", "| D-6 | Mode |", "| D-6 | Mode | fast | active |"), { files, notes: true });
  assert.deepEqual(filled.decisions.codes, ["decision-rewritten"]);
});

test("a shortcut or collapsed reference made into text, by renaming its definition, is a change", async () => {
  for (const use of ["[Map]", "[Map][]"]) {
    const files = { "docs/decisions.md": `${TABLE.replace("| 8080 |", `| 8080, see ${use} |`)}\n[Map]: design.md#port\n` };
    const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", "[Map]: design.md#port", "[Other]: design.md#port"), { files });
    assert.deepEqual(decisions.codes, ["decision-rewritten"], use);
  }
  const logged = await guard(({ put }) => put("docs/log.md", "# Log\n\n## 2026-12-01\n\n- see [Map]\n\n[Other]: plan.md\n"), { files: { "docs/log.md": "# Log\n\n## 2026-12-01\n\n- see [Map]\n\n[Map]: plan.md\n" } });
  assert.deepEqual(logged.log.codes, ["log-rewritten"]);
});

test("an empty link destination filled is a target change; text that imitates a mark is not a link", async () => {
  const files = { "docs/decisions.md": `${TABLE.replace("| 8080 |", "| 8080, see [Guide]() or [Map][p] |")}\n[p]: design.md#port\n` };
  const filled = await guard(({ swap }) => swap("docs/decisions.md", "[Guide]()", "[Guide](guide.md)"), { files });
  assert.deepEqual(filled.decisions.codes, []);
  const imitated = await guard(({ swap }) => swap("docs/decisions.md", "[Map][p]", "[Map][\u0001]"), { files });
  assert.deepEqual(imitated.decisions.codes, ["decision-rewritten"]);
});

test("a folder on the way to the decisions file or a log made into a link is reported; a file that was a link in the base is not", async () => {
  const folder = await guard(({ git, link }) => { git("mv", "docs", "archive"); link("docs", "archive"); });
  assert.deepEqual(folder.decisions.codes, ["decision-file-linked"]);
  assert.deepEqual(folder.log.codes, ["log-deleted"]);
  const always = await guard(() => {}, {
    files: { "docs/decisions.md": undefined, "docs/adr.md": TABLE },
    base: ({ link }) => link("docs/decisions.md", "adr.md"),
    notes: true,
  });
  assert.deepEqual(always.decisions.codes, []);
});

test("a row moved above the landed section with its status cell unchanged is reported", async () => {
  const files = { "docs/decisions.md": TABLE.replace("| D-2 | Cache | on disk, see [design](design.md#cache) | active |", "| D-2 | Cache | on disk, see [design](design.md#cache) | dropped |") };
  const { decisions } = await guard(({ swap }) => {
    swap("docs/decisions.md", "| D-2 | Cache | on disk, see [design](design.md#cache) | dropped | [design](design.md#cache) |\n", "");
    swap("docs/decisions.md", "## Now", "| D-2 | Cache | on disk, see [design](design.md#cache) | dropped | [design](design.md#cache) |\n\n## Now");
  }, { files });
  assert.deepEqual(decisions.codes, ["decision-unlanded"]);
});

test("a log named by a file of the base stays that file when it is ignored and deleted", async () => {
  const profile = { ...PROFILE, log: "docs/log[1].md", ignore: ["docs/log[[]1[]].md"] };
  const files = { "docs/log[1].md": "# L\n\n## 2026-12-01\n\n- a\n", "docs/log1.md": "# L1\n\n## 2026-12-01\n\n- b\n" };
  const { log } = await guard(({ git, swap }) => { git("rm", "-q", "--", ":(literal)docs/log[1].md"); swap("docs/log1.md", "- b", "- c"); }, { files, profile });
  assert.deepEqual(log.codes, []);
});

test("a reference link whose title changes through its definition is a change; the same title written inline is not", async () => {
  const defs = '\n[p]: guide.md "Required"\n[q]: guide.md "Optional"\n';
  const files = { "docs/decisions.md": `${TABLE.replace("| 8080 |", "| 8080, see [Guide][p] |")}${defs}` };
  const retitled = await guard(({ swap }) => swap("docs/decisions.md", "[Guide][p]", "[Guide][q]"), { files });
  assert.deepEqual(retitled.decisions.codes, ["decision-rewritten"]);
  const inline = await guard(({ swap }) => swap("docs/decisions.md", "[Guide][p]", '[Guide](guide.md "Required")'), { files });
  assert.deepEqual(inline.decisions.codes, []);
});

test("a title and the text beside a nested image do not trade places unseen", async () => {
  const files = { "docs/decisions.md": TABLE.replace("| 8080 |", '| 8080, [![a](i.png "B")C](u.md) |') };
  const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", '[![a](i.png "B")C](u.md)', '[![a](i.png)B](u.md "C")'), { files });
  assert.deepEqual(decisions.codes, ["decision-rewritten"]);
});

test("a footnote call made into text, by renaming its definition, is a change; renamed with it, it is not", async () => {
  const files = { "docs/decisions.md": `${TABLE.replace("| 8080 |", "| 8080, see [^limit] |")}\n[^limit]: Applies to imports.\n` };
  const lost = await guard(({ swap }) => swap("docs/decisions.md", "[^limit]: Applies", "[^other]: Applies"), { files });
  assert.deepEqual(lost.decisions.codes, ["decision-rewritten"]);
  const renamed = await guard(({ swap }) => { swap("docs/decisions.md", "[^limit] |", "[^other] |"); swap("docs/decisions.md", "[^limit]: Applies", "[^other]: Applies"); }, { files });
  assert.deepEqual(renamed.decisions.codes, []);
});

test("text written as the marks a link becomes is not that link", async () => {
  const files = { "docs/decisions.md": TABLE.replace("| 8080 |", "| 8080, see [Map](a.md) |") };
  const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", "[Map](a.md)", '\u0001[Map\u0001"\u0001]'), { files });
  assert.deepEqual(decisions.codes, ["decision-rewritten"]);
});

test("a profile moved to name a link to the base's decisions file is reported", async () => {
  const moved = { ...PROFILE, decisions: { ...PROFILE.decisions, file: "docs/adr.md" } };
  const { decisions } = await guard(({ link, put }) => { link("docs/adr.md", "decisions.md"); put("docaxioms.json", JSON.stringify(moved)); }, { profile: moved });
  assert.deepEqual(decisions.codes, ["decision-file-linked"]);
});

test("the decisions file and the log put in a submodule are reported", async () => {
  const { decisions, log } = await guard(({ git, root }) => {
    git("rm", "-r", "-q", "--cached", "docs");
    const sub = (...args) => execFileSync("git", ["-C", join(root, "docs"), "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    sub("init", "-q");
    sub("add", "-A");
    sub("commit", "-qm", "docs");
    git("add", "docs");
  });
  assert.deepEqual(decisions.codes, ["decision-file-linked"]);
  assert.deepEqual(log.codes, ["log-deleted"]);
});

test("an inline link keeps its own title, not that of a definition its text happens to name", async () => {
  const files = { "docs/decisions.md": `${TABLE.replace("| 8080 |", "| 8080, see [design](design.md) |")}\n[design]: other.md "T"\n` };
  const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", "[design](design.md)", '[design](design.md "T")'), { files });
  assert.deepEqual(decisions.codes, ["decision-rewritten"]);
});

test("a title compares as it reads: character references and escapes are read once, wherever it is written", async () => {
  const files = { "docs/decisions.md": `${TABLE.replace("| 8080 |", '| 8080, see [Guide](u.md "R&amp;D") |')}\n[p]: u.md "R&amp;D"\n[q]: u.md "A&#10;&#10;B"\n` };
  const moved = await guard(({ swap }) => swap("docs/decisions.md", '[Guide](u.md "R&amp;D")', "[Guide][p]"), { files });
  assert.deepEqual(moved.decisions.codes, []);
  const literal = await guard(({ swap }) => swap("docs/decisions.md", '[Guide](u.md "R&amp;D")', '[Guide](u.md "R\\&amp;D")'), { files });
  assert.deepEqual(literal.decisions.codes, ["decision-rewritten"]);
  const lines = { "docs/decisions.md": files["docs/decisions.md"].replace('[Guide](u.md "R&amp;D")', "[Guide][q]") };
  const changed = await guard(({ swap }) => swap("docs/decisions.md", "A&#10;&#10;B", "A&#10;&#10;C"), { files: lines });
  assert.deepEqual(changed.decisions.codes, ["decision-rewritten"]);
});

test("a reference finds its definition as the parser does: a no-break space is part of a label", async () => {
  const files = { "docs/decisions.md": `${TABLE.replace("| 8080 |", "| 8080, see [Guide][p] |")}\n[p]: u.md "First"\n[ p]: u.md "Second"\n` };
  const { decisions } = await guard(({ swap }) => swap("docs/decisions.md", "[Guide][p]", "[Guide][ p]"), { files });
  assert.deepEqual(decisions.codes, ["decision-rewritten"]);
});

test("a footnote call is a reference: pointed at another footnote it reads the same; a footnote outside the rows is outside the decisions gate, one in a log is compared there", async () => {
  const files = { "docs/decisions.md": `${TABLE.replace("| 8080 |", "| 8080, see [^disk] |")}\n[^disk]: kept on <https://old.example/>\n[^mem]: kept in memory\n` };
  const repointed = await guard(({ swap }) => swap("docs/decisions.md", "[^disk] |", "[^mem] |"), { files });
  assert.deepEqual(repointed.decisions.codes, []);
  const logged = await guard(({ put }) => put("docs/log.md", "# Log\n\n## 2026-12-01\n\n- see [^s]\n\n[^s]: at <https://new.example/>\n"), { files: { "docs/log.md": "# Log\n\n## 2026-12-01\n\n- see [^s]\n\n[^s]: at <https://old.example/>\n" } });
  assert.deepEqual(logged.log.codes, []);
});

test("a link at a file the base's profile did not name as its decisions file is no lost decisions file", async () => {
  const { decisions: _, ...without } = PROFILE;
  const named = { ...PROFILE, decisions: { ...PROFILE.decisions, file: "docs/adr.md" } };
  const { decisions } = await guard(({ git, link, put }) => { git("mv", "docs/adr.md", "docs/adr-text.md"); link("docs/adr.md", "adr-text.md"); put("docaxioms.json", JSON.stringify(named)); }, {
    files: { "docaxioms.json": JSON.stringify(without), "docs/adr.md": TABLE }, profile: named, notes: true,
  });
  assert.deepEqual(decisions.codes, []);
});

test("a decisions file the profile spells in another case than git does is not the repository's own file", async (t) => {
  const probe = mkdtempSync(join(tmpdir(), "docaxioms-case-"));
  writeFileSync(join(probe, "a"), "");
  const ignoresCase = existsSync(join(probe, "A"));
  rmSync(probe, { recursive: true, force: true });
  if (!ignoresCase) return t.skip("this volume tells case apart");
  const spelled = { ...PROFILE, decisions: { ...PROFILE.decisions, file: "Docs/decisions.md" } };
  const { decisions } = await guard(({ put }) => put("docaxioms.json", JSON.stringify(spelled)), { profile: spelled, notes: true });
  assert.deepEqual(decisions.codes, ["decision-file-linked"]);
});

test("a decisions file git has stays the repository's own when .gitignore names it, and is not once git no longer has it", async () => {
  const { decisions } = await guard(({ put }) => put(".gitignore", "docs/decisions.md\n"));
  assert.deepEqual(decisions.codes, []);
  const untracked = await guard(({ put, git }) => { put(".gitignore", "docs/decisions.md\n"); git("rm", "-q", "--cached", "docs/decisions.md"); });
  assert.deepEqual(untracked.decisions.codes, ["decision-file-linked"]);
});

test("a multi-line title is the same title with other line endings", async () => {
  const files = { "docs/decisions.md": `${TABLE.replace("| 8080 |", "| 8080, see [Guide][p] |")}\n[p]: guide.md "A\ntitle"\n` };
  const { decisions } = await guard(({ put }) => put("docs/decisions.md", files["docs/decisions.md"].replace(/\n/g, "\r\n")), { files });
  assert.deepEqual(decisions.codes, []);
});

test("a folder on the way renamed and replaced by a link, not yet staged, is reported", async () => {
  const { decisions, log } = await guard(({ root, link }) => { renameSync(join(root, "docs"), join(root, "archive")); link("docs", "archive"); });
  assert.deepEqual(decisions.codes, ["decision-file-linked"]);
  assert.deepEqual(log.codes, ["log-deleted"]);
});

test("a landed row's status made invalid is reported once, by the status check", async () => {
  const { decisions, landing } = await guard(({ swap }) => swap("docs/decisions.md", "| on disk, see [design](design.md#cache) | active |", "| on disk, see [design](design.md#cache) | typo |"));
  assert.deepEqual(decisions.codes, []);
  assert.ok(landing.codes.includes("decision-status"));
});
