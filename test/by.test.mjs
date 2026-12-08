// The By column of the decision table (W11): its form, the read-time gate in every mode, and the rules under balanced
// or delegated mode (mode-agreed §2, balanced-agreed §2).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";
import { onboard } from "../src/onboard.mjs";

const FORM = "a decision row's By cell is empty, owner or agent (<id>), within its table's header";
const FOUNDED = "a decision the agent made names a decision of the owner, not itself";
const RULES = "under balanced or delegated mode, a decision says who made it, and the agent decides only under the owner's delegation";
const GUARD = "a decision row of the base keeps what was asked and decided, and its status only moves forward";
const N = "a difference from the template that is new since the base is recorded by a decision";

const PROFILE = {
  entries: ["README.md"],
  decisions: { file: "docs/decisions.md", id: "D-", landedSection: "## Now" },
  history: { dir: "docs/old", banner: "OLD", erratum: "## Erratum ", base: "main" },
  autonomy: "delegated",
};
const block = (...lines) => `\`\`\`docaxioms-allow\n${lines.join("\n")}\n\`\`\`\n`;
const MODE = (mode) => JSON.stringify({ set: "autonomy", now: mode });
const IGNORE = JSON.stringify({ set: "ignore", now: "vendor" });
const design = (mode = "delegated", cache = "") => [
  "# Design", "", "## Mode", "", "D-1 sets the mode.", "", block(MODE(mode)), "## Cache", "", `D-2 keeps it on disk.`, "", cache,
  "## Port", "", "D-3 and D-4 and D-5 pick a port.", "", "## More", "", "D-4 and D-5 and D-6.", "",
].join("\n");
const TABLE = [
  "# Decisions",
  "",
  "| Id | Asked | Decided |",
  "|---|---|---|",
  "| D-9 | Units | metric |",
  "",
  "## Now",
  "",
  "| Id | Asked | Decided | Status | Landing | By |",
  "|---|---|---|---|---|---|",
  "| D-1 | Mode | delegated | active | [design](design.md#mode) | owner |",
  "| D-2 | Cache | on disk | active | [design](design.md#cache) | agent (D-1) |",
  "| D-3 | Port | 8080 | active | [design](design.md#port) | |",
  "",
].join("\n");

/**
 * A repository whose base (main) holds `files` (a file given as undefined is not there) and `baseProfile` (none when
 * null); `change` edits a branch from it, and the check runs with `profile`. Returns each W11 check's codes,
 * messages and notes, the guard's and N's codes, and, with `withOnboard`, onboard's result.
 */
async function run(change = () => {}, { files = {}, profile = PROFILE, baseProfile = profile, withOnboard = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-by-"));
  try {
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    const swap = (file, from, to) => {
      const text = readFileSync(join(root, file), "utf8");
      assert.ok(text.includes(from), `${file} has no "${from}"`);
      put(file, text.replace(from, to));
    };
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    const all = { "README.md": "# p\n\n[d](docs/decisions.md) [e](docs/design.md)\n", "docs/decisions.md": TABLE, "docs/design.md": design(), ...files };
    if (baseProfile !== null) all["docaxioms.json"] = JSON.stringify(baseProfile);
    for (const [file, text] of Object.entries(all)) if (text !== undefined) put(file, text);
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("switch", "-qc", "work");
    put("docaxioms.json", JSON.stringify(profile));
    change({ put, swap });
    const results = await check(root, profile);
    const pick = (name, level) => {
      const one = results.find((result) => result.name === name);
      assert.deepEqual(one.errors, [], name);
      assert.equal(one.level, level);
      return { codes: one.findings.map((finding) => finding.code), messages: one.problems, notes: one.notes };
    };
    return {
      form: pick(FORM, "aid"),
      founded: pick(FOUNDED, "gate"),
      rules: pick(RULES, "gate"),
      guard: pick(GUARD, "gate").codes,
      // N is a gate under balanced or delegated mode (W13).
      n: pick(N, ["balanced", "delegated"].includes(profile.autonomy) ? "gate" : "aid").codes,
      ...(withOnboard && { onboard: await onboard(root, profile) }),
    };
  } finally { rmSync(root, { recursive: true, force: true }); }
}
const row = (id, by, status = "active", landing = "[design](design.md#more)") => `| ${id} | Q${id} | A${id} | ${status} | ${landing} | ${by} |\n`;
const addRow = (...rows) => ({ swap }) => swap("docs/decisions.md", "| D-3 | Port | 8080 | active | [design](design.md#port) | |\n", `| D-3 | Port | 8080 | active | [design](design.md#port) | |\n${rows.join("")}`);

test("an untouched delegated table passes every W11 check, with nothing to note", async () => {
  const out = await run();
  for (const one of [out.form, out.founded, out.rules]) assert.deepEqual([one.codes, one.notes], [[], []]);
  assert.deepEqual(out.guard, []);
});

test("By reads as text: empty, owner in any case or formatting, or agent (<id>); anything else is reported, as an aid", async () => {
  for (const by of ["OWNER", "**owner**", "<!-- the owner said so -->owner", " Owner ", "agent (D-1)", "[agent (D-1)](design.md)"]) {
    const out = await run(addRow(row("D-4", by)));
    assert.deepEqual([out.form.codes, out.founded.codes, out.rules.codes], [[], [], []], by);
  }
  for (const by of ["agent(D-1)", "Agent (D-1)", "agent (1)", "the owner", "agent (X-1)"]) {
    const out = await run(addRow(row("D-4", by)));
    assert.deepEqual(out.form.codes, ["decision-by-invalid"], by);
    // A new row that names nobody it may name has written no By.
    assert.deepEqual(out.rules.codes, ["decision-by-missing"], by);
  }
});

test("a row wider than its header is reported: the header has no By column", async () => {
  const five = "| Id | Asked | Decided | Status | Landing |\n|---|---|---|---|---|\n";
  const table = (rows) => `# Decisions\n\n## Now\n\n${five}${rows}`;
  const files = { "docs/decisions.md": table("| D-1 | Mode | delegated | active | [design](design.md#mode) |\n") };
  const direct = { ...PROFILE, autonomy: undefined };
  for (const [name, extra] of [["owner", " owner |"], ["an empty sixth cell a formatter wrote", "  |"]]) {
    const out = await run(({ put }) => put("docs/decisions.md", table(`| D-1 | Mode | delegated | active | [design](design.md#mode) |${extra}\n`)), { files, profile: direct });
    assert.deepEqual(out.form.codes, ["decision-by-unheaded"], name);
    assert.match(out.form.messages[0], /the header has no By column/);
  }
  // Rows outside any table have no header to be wider than.
  const out = await run(({ put }) => put("docs/decisions.md", "# Decisions\n\n## Now\n\n| D-1 | Mode | delegated | active | [design](design.md#mode) | owner |\n"), { files, profile: direct });
  assert.deepEqual(out.form.codes, []);
});

test("in a direct project, five-cell rows and an empty By are the owner's and find nothing; an agent row is still checked as read", async () => {
  const direct = { ...PROFILE, autonomy: undefined };
  const five = "| Id | Asked | Decided | Status | Landing |\n|---|---|---|---|---|\n";
  const files = { "docs/decisions.md": `# Decisions\n\n## Now\n\n${five}| D-1 | Mode | x | active | [design](design.md#mode) |\n| D-3 | Port | 8080 | active | [design](design.md#port) |\n` };
  let out = await run(({ put }) => put("docs/decisions.md", `${files["docs/decisions.md"]}| D-4 | Q | A | active | [design](design.md#more) |\n`), { files, profile: direct });
  for (const one of [out.form, out.founded, out.rules]) assert.deepEqual([one.codes, one.notes], [[], []]);
  const add = (...rows) => addRow(...rows);
  for (const [by, code] of [["agent (D-7)", "decision-agent-unknown"], ["agent (D-4)", "decision-agent-self"], ["agent (D-2)", "decision-agent-unowned"]]) {
    out = await run(add(row("D-4", by)), { profile: direct, baseProfile: direct });
    assert.deepEqual(out.founded.codes, [code], by);
    assert.deepEqual(out.rules.codes, [], by);
  }
  // An empty By is the owner's.
  out = await run(add(row("D-4", "agent (D-3)")), { profile: direct, baseProfile: direct });
  assert.deepEqual(out.founded.codes, []);
});

test("the guard: By is kept, with empty, missing and owner as one value", async () => {
  const d2 = "| D-2 | Cache | on disk | active | [design](design.md#cache) | agent (D-1) |";
  for (const [to, codes] of [
    ["| D-2 | Cache | on disk | active | [design](design.md#cache) | owner |", ["decision-by-changed"]],
    ["| D-2 | Cache | on disk | active | [design](design.md#cache) | agent (D-3) |", ["decision-by-changed"]],
    ["| D-2 | Cache | on disk | active | [design](design.md#cache) |", ["decision-by-changed"]],
    ["| D-2 | Cache | on disk | active | [design](design.md#cache) | *agent (D-1)* |", []],
  ]) {
    const out = await run(({ swap }) => swap("docs/decisions.md", d2, to));
    assert.deepEqual(out.guard, codes, to);
  }
  for (const [from, to] of [
    ["| D-3 | Port | 8080 | active | [design](design.md#port) | |", "| D-3 | Port | 8080 | active | [design](design.md#port) | Owner |"],
    ["| D-1 | Mode | delegated | active | [design](design.md#mode) | owner |", "| D-1 | Mode | delegated | active | [design](design.md#mode) |"],
    // A row from before the landed section compares every other cell, and its By by value too.
    ["| D-9 | Units | metric |", "| D-9 | Units | metric | | | owner |"],
  ]) {
    const out = await run(({ swap }) => swap("docs/decisions.md", from, to));
    assert.deepEqual(out.guard, [], to);
  }
  const out = await run(({ swap }) => swap("docs/decisions.md", "| D-9 | Units | metric |", "| D-9 | Units | metric | | | agent (D-1) |"));
  assert.deepEqual(out.guard, ["decision-by-changed"]);
});

test("with a base profile, a new row says who made it, and a row of the agent names the current delegation", async () => {
  for (const [by, codes] of [
    ["", ["decision-by-missing"]],
    ["owner", []],
    ["agent (D-1)", []],
    // D-3 is the owner's, so the read-time gate passes; it is no delegation.
    ["agent (D-3)", ["decision-agent-undelegated"]],
  ]) {
    const out = await run(addRow(row("D-4", by)));
    assert.deepEqual(out.rules.codes, codes, by);
    assert.deepEqual(out.founded.codes, [], by);
  }
  // A row of the base only changing its status or landing is not new or changed: it keeps its By.
  const out = await run(({ swap }) => swap("docs/decisions.md", "| D-3 | Port | 8080 | active | [design](design.md#port) | |", "| D-3 | Port | 8080 | active | [elsewhere](design.md#more) | |"));
  assert.deepEqual(out.rules.codes, []);
});

test("the delegation is the owner's active row recording the current mode: switch the value or supersede it, and the agent's rows are undelegated", async () => {
  // The owner allowed delegated; the value now says balanced.
  let out = await run(addRow(row("D-4", "agent (D-1)")), { profile: { ...PROFILE, autonomy: "balanced" } });
  assert.deepEqual(out.rules.codes, ["decision-agent-undelegated"]);
  out = await run((tools) => {
    tools.swap("docs/decisions.md", "| D-1 | Mode | delegated | active |", "| D-1 | Mode | delegated | superseded by D-4 |");
    addRow(row("D-4", "owner", "active", "[design](design.md#more)"), row("D-5", "agent (D-1)"))(tools);
  });
  assert.deepEqual(out.rules.codes, ["decision-agent-undelegated"]);
});

test("a mode is recorded only by a row whose By is written owner, and one delegation at most is active", async () => {
  const twice = design("delegated", "").replace("D-4 and D-5 and D-6.", `D-4 and D-5 and D-6.\n\n${block(MODE("delegated"))}`);
  let out = await run((tools) => { tools.put("docs/design.md", twice); addRow(row("D-4", "owner"))(tools); });
  assert.deepEqual(out.rules.codes, ["decision-delegation-many"]);
  // A mode no row of the owner records, held by a row of the agent; the same line the owner records is not reported.
  const unowned = design("delegated", "").replace("D-4 and D-5 and D-6.", `D-4 and D-5 and D-6.\n\n${block(MODE("balanced"))}`);
  out = await run((tools) => { tools.put("docs/design.md", unowned); addRow(row("D-4", "agent (D-1)"))(tools); });
  assert.deepEqual(out.rules.codes, ["decision-mode-unowned"]);
  out = await run((tools) => { tools.put("docs/design.md", twice); addRow(row("D-4", "agent (D-1)"))(tools); });
  assert.deepEqual(out.rules.codes, []);
});

test("under balanced, a row of the agent under the delegation records no allowed line; under delegated it does, as the agent's", async () => {
  const balanced = { ...PROFILE, autonomy: "balanced", ignore: ["vendor"] };
  const table = TABLE.replace("| D-1 | Mode | delegated |", "| D-1 | Mode | balanced |");
  // Untouched since the base, and still not allowed; and nothing records the line, so N sees it once it is new.
  let out = await run(() => {}, { profile: balanced, files: { "docs/design.md": design("balanced", block(IGNORE)), "docs/decisions.md": table } });
  assert.deepEqual(out.rules.codes, ["decision-agent-relaxes"]);
  out = await run(() => {}, { profile: balanced, baseProfile: { ...balanced, ignore: undefined }, files: { "docs/design.md": design("balanced", block(IGNORE)), "docs/decisions.md": table } });
  assert.deepEqual([out.rules.codes, out.n], [["decision-agent-relaxes"], ["difference-unrecorded"]]);

  const delegated = { ...PROFILE, ignore: ["vendor"] };
  out = await run(({ put }) => put("docs/design.md", design("delegated", block(IGNORE))), { profile: delegated, baseProfile: PROFILE, withOnboard: true });
  // D-2 is a row of the base: it records only what its landing held at the base.
  assert.deepEqual(out.n, ["difference-unrecorded"]);
  out = await run(() => {}, { profile: delegated, baseProfile: delegated, files: { "docs/design.md": design("delegated", block(IGNORE)) }, withOnboard: true });
  assert.deepEqual([out.rules.codes, out.n], [[], []]);
  const line = out.onboard.recordedLines.find((one) => one.line === IGNORE);
  assert.deepEqual(line, { line: IGNORE, decisions: [{ name: "D-2", by: "agent (D-1)" }], agent: true });
  assert.deepEqual(out.onboard.recordedLines.find((one) => one.line === MODE("delegated")), { line: MODE("delegated"), decisions: [{ name: "D-1", by: "owner" }], agent: false });
});

test("after the owner leaves delegation, the agent's allowed lines go back to the owner to confirm", async () => {
  const delegated = { ...PROFILE, ignore: ["vendor"] };
  const direct = { ...delegated, autonomy: undefined };
  const files = { "docs/design.md": design("delegated", block(IGNORE)) };
  const out = await run(() => {}, { profile: direct, baseProfile: direct, files, withOnboard: true });
  assert.ok(out.onboard.pending.includes(IGNORE));
  assert.equal(out.onboard.recordedLines.some((one) => one.line === IGNORE), false);
  // The agent's row stays valid as read.
  assert.deepEqual(out.founded.codes, []);
});

test("a row of the base newly superseded: by a row new in this change, and one of the owner by a row whose By is written owner", async () => {
  const supersede = (target, status, rows) => (tools) => {
    addRow(...rows)(tools);
    tools.swap("docs/decisions.md", target.from, target.to(status));
  };
  const d3 = { from: "| D-3 | Port | 8080 | active |", to: (status) => `| D-3 | Port | 8080 | ${status} |` };
  const d2 = { from: "| D-2 | Cache | on disk | active |", to: (status) => `| D-2 | Cache | on disk | ${status} |` };
  for (const [name, target, status, rows, codes] of [
    ["an owner row by a new owner row", d3, "superseded by D-4", [row("D-4", "owner")], []],
    ["an owner row by a new agent row", d3, "superseded by D-4", [row("D-4", "agent (D-1)")], ["decision-superseded-unowned"]],
    ["an owner row, in part, by a new agent row", d3, "partly superseded (the default by D-4)", [row("D-4", "agent (D-1)")], ["decision-superseded-unowned"]],
    ["an owner row by a row of the base", d3, "superseded by D-2", [], ["decision-superseded-by-old"]],
    ["an agent row by a new agent row", d2, "superseded by D-4", [row("D-4", "agent (D-1)")], []],
    ["a chain of new rows", d3, "superseded by D-4", [row("D-4", "owner", "superseded by D-5"), row("D-5", "owner")], []],
  ]) {
    const out = await run(supersede(target, status, rows));
    assert.deepEqual(out.rules.codes, codes, name);
  }
});

test("a row of the base newly withdrawn: the owner's says the owner withdrew it, the agent's needs its delegation now", async () => {
  const d3 = (status) => ({ swap }) => swap("docs/decisions.md", "| D-3 | Port | 8080 | active |", `| D-3 | Port | 8080 | ${status} |`);
  assert.deepEqual((await run(d3("withdrawn"))).rules.codes, ["decision-withdrawn-unowned"]);
  assert.deepEqual((await run(d3("withdrawn (2026-12-07, no longer needed)"))).rules.codes, ["decision-withdrawn-unowned"]);
  assert.deepEqual((await run(d3("withdrawn (2026-12-07, by owner: no longer needed)"))).rules.codes, []);
  const d2 = ({ swap }) => swap("docs/decisions.md", "| D-2 | Cache | on disk | active |", "| D-2 | Cache | on disk | withdrawn |");
  assert.deepEqual((await run(d2)).rules.codes, []);
  // With the delegation superseded in the same change, the agent's row can only be superseded by a new row.
  const out = await run((tools) => {
    d2(tools);
    tools.swap("docs/decisions.md", "| D-1 | Mode | delegated | active |", "| D-1 | Mode | delegated | superseded by D-4 |");
    addRow(row("D-4", "owner"))(tools);
  });
  assert.deepEqual(out.rules.codes, ["decision-withdrawn-undelegated"]);
});

test("leaving delegation is in scope: the base's mode is delegated, so a new row still says who made it", async () => {
  const direct = { ...PROFILE, autonomy: undefined };
  const out = await run(addRow(row("D-4", "")), { profile: direct, baseProfile: PROFILE });
  assert.deepEqual(out.rules.codes, ["decision-by-missing"]);
  assert.match(out.rules.messages[0], /the base's delegated mode/);
});

test("without a base profile, rows without a By are the owner's and only noted; a mode and superseding an owner row still need By: owner", async () => {
  // A first onboarding: the base has no profile and no decisions file.
  const files = { "docs/decisions.md": undefined, "docs/design.md": undefined };
  const table = TABLE.replace("| D-1 | Mode | delegated | active | [design](design.md#mode) | owner |", "| D-1 | Mode | delegated | active | [design](design.md#mode) | |");
  let out = await run(({ put }) => { put("docs/decisions.md", table); put("docs/design.md", design()); }, { files, baseProfile: null });
  assert.deepEqual(out.rules.codes, ["decision-mode-unowned"]);
  assert.match(out.rules.notes.join("\n"), /there is no base profile.*rows without a By are read as the owner's: D-9, D-1, D-3$/);
  out = await run(({ put }) => {
    put("docs/decisions.md", `${TABLE.replace("| D-3 | Port | 8080 | active | [design](design.md#port) | |", "| D-3 | Port | 8080 | superseded by D-4 | - | owner |")}${row("D-4", "")}`);
    put("docs/design.md", design());
  }, { files, baseProfile: null });
  assert.deepEqual(out.rules.codes, ["decision-superseded-unowned"]);
});

test("a direct project on both sides runs none of the mode's By rules", async () => {
  const direct = { ...PROFILE, autonomy: undefined };
  const out = await run(addRow(row("D-4", "")), { profile: direct, baseProfile: direct });
  assert.deepEqual([out.rules.codes, out.rules.notes], [[], []]);
});

test("a status names who supersedes it only as superseded or partly superseded: a withdrawal's reason names nobody", async () => {
  const d3 = (status) => ({ swap }) => swap("docs/decisions.md", "| D-3 | Port | 8080 | active |", `| D-3 | Port | 8080 | ${status} |`);
  let out = await run((tools) => { addRow(row("D-4", "agent (D-1)"))(tools); d3("withdrawn (2026-12-07, by owner: replaced by D-4)")(tools); });
  assert.deepEqual(out.rules.codes, []);
  out = await run(d3("withdrawn (2026-12-07, by owner: made moot by D-2)"));
  assert.deepEqual(out.rules.codes, []);
});

test("a partial supersession becoming whole names its rows again: by a row of the base, it fails", async () => {
  const files = { "docs/decisions.md": TABLE.replace("| D-3 | Port | 8080 | active |", "| D-3 | Port | 8080 | partly superseded (the default by D-2) |") };
  let out = await run(({ swap }) => swap("docs/decisions.md", "partly superseded (the default by D-2)", "superseded by D-2"), { files });
  assert.deepEqual(out.rules.codes, ["decision-superseded-by-old"]);
  // Adding a part keeps the part already given.
  out = await run(({ swap }) => swap("docs/decisions.md", "(the default by D-2) | [design](design.md#port) | |\n", `(the default by D-2, the range by D-4) | [design](design.md#port) | |\n${row("D-4", "owner")}`), { files });
  assert.deepEqual(out.rules.codes, []);
});

test("a new row of the owner superseded in the same change is superseded by a row of the owner too", async () => {
  const out = await run((tools) => {
    addRow(row("D-4", "owner", "superseded by D-5"), row("D-5", "agent (D-1)"))(tools);
    tools.swap("docs/decisions.md", "| D-3 | Port | 8080 | active |", "| D-3 | Port | 8080 | superseded by D-4 |");
  });
  assert.deepEqual(out.rules.codes, ["decision-superseded-unowned"]);
  assert.match(out.rules.messages[0], /^D-4: /);
});

test("a row of the agent never records a mode line, also where it lands beside the delegation", async () => {
  const files = { "docs/decisions.md": `${TABLE}`.replace("| D-3 | Port | 8080 | active | [design](design.md#port) | |", "| D-3 | Port | 8080 | active | [design](design.md#port) | |\n| D-4 | Mode too | x | active | [design](design.md#mode) | agent (D-1) |"), "docs/design.md": design().replace("D-1 sets the mode.", "D-1 sets the mode, and D-4 follows.") };
  // The owner's row records it, so the agent's row beside it holds nothing it should not.
  const out = await run(() => {}, { files, withOnboard: true });
  assert.deepEqual(out.rules.codes, []);
  assert.deepEqual(out.onboard.recordedLines.find((one) => one.line === MODE("delegated")).decisions, [{ name: "D-1", by: "owner" }]);
});

test("By reads with the document's definitions: a reference link and a footnote", async () => {
  const defined = ({ swap }) => swap("docs/decisions.md", "| D-9 | Units | metric |\n", "| D-9 | Units | metric |\n\n[p]: design.md\n\n[^1]: The owner said so.\n");
  for (const by of ["[agent (D-1)][p]", "owner[^1]"]) {
    const out = await run((tools) => { addRow(row("D-4", by))(tools); defined(tools); });
    assert.deepEqual([out.form.codes, out.founded.codes, out.rules.codes], [[], [], []], by);
  }
  // The same maker written another way is no change.
  const out = await run((tools) => {
    defined(tools);
    tools.swap("docs/decisions.md", "| agent (D-1) |", "| [agent (D-1)][p] |");
  });
  assert.deepEqual(out.guard, []);
});

test("leaving delegation, a new row of the agent is told that the owner decides now", async () => {
  const direct = { ...PROFILE, autonomy: undefined };
  const out = await run(addRow(row("D-4", "agent (D-1)")), { profile: direct, baseProfile: PROFILE });
  assert.deepEqual(out.rules.codes, ["decision-agent-undelegated"]);
  assert.match(out.rules.messages[0], /the mode is now direct, where the owner decides.*write owner in its By cell/);
});

test("an id prefix such as # reads in By and in a status", async () => {
  const hash = (text) => text.replace(/D-(\d)/g, "#$1");
  const profile = { ...PROFILE, decisions: { ...PROFILE.decisions, id: "#" } };
  const files = { "docs/decisions.md": hash(TABLE), "docs/design.md": hash(design()) };
  let out = await run(({ swap }) => swap("docs/decisions.md", "| #3 | Port | 8080 | active | [design](design.md#port) | |\n", `| #3 | Port | 8080 | superseded by #4 | - | |\n${hash(row("D-4", "agent (#1)"))}`), { profile, files });
  assert.deepEqual([out.form.codes, out.founded.codes, out.rules.codes], [[], [], ["decision-superseded-unowned"]]);
  out = await run(({ swap }) => swap("docs/decisions.md", "| #3 | Port | 8080 | active | [design](design.md#port) | |\n", `| #3 | Port | 8080 | active | [design](design.md#port) | |\n${hash(row("D-4", "agent (#3)"))}`), { profile, files });
  assert.deepEqual(out.rules.codes, ["decision-agent-undelegated"]);
});

test("a base profile that is not usable, or no base at all: rows are not told new from old, and the base's notes are said", async () => {
  let out = await run(addRow(row("D-4", "")), { baseProfile: null, files: { "docaxioms.json": "{" } });
  assert.deepEqual(out.rules.codes, []);
  assert.match(out.rules.notes.join("\n"), /there is no base profile/);
  const nowhere = { ...PROFILE, history: { ...PROFILE.history, base: "nowhere" } };
  out = await run(addRow(row("D-4", "")), { profile: nowhere, baseProfile: nowhere });
  assert.deepEqual(out.rules.codes, []);
  assert.match(out.rules.notes.join("\n"), /nowhere/);
  // Direct now and the base's mode not known: said, with why.
  const direct = { ...nowhere, autonomy: undefined };
  out = await run(() => {}, { profile: direct, baseProfile: direct });
  assert.match(out.rules.notes.join("\n"), /nowhere[\s\S]*the base's mode is not known/);
});

test("a setting recorded() reads that is not valid leaves the By rules unchecked, with a note", async () => {
  const out = await run(addRow(row("D-4", "")), { profile: { ...PROFILE, ignore: "vendor" } });
  assert.deepEqual(out.rules.codes, []);
  assert.match(out.rules.notes.join("\n"), /ignore is not valid, so the By rules were not checked/);
});

test("a row wider than a six-cell header has cells outside the table", async () => {
  const out = await run(addRow(row("D-4", "owner").replace(/\n$/, " extra |\n")));
  assert.deepEqual(out.form.codes, ["decision-by-unheaded"]);
  assert.match(out.form.messages[0], /has 6, so the cells past the header are not part of the table/);
});

test("a row whose By is of no form records nothing", async () => {
  const direct = { ...PROFILE, autonomy: undefined, ignore: ["vendor"] };
  const files = { "docs/decisions.md": TABLE.replace("| D-3 | Port | 8080 | active | [design](design.md#port) | |", "| D-3 | Port | 8080 | active | [design](design.md#cache) | the boss |"), "docs/design.md": design("delegated", block(IGNORE)).replace("D-2 keeps it on disk.", "D-2 and D-3 keep it on disk.") };
  const out = await run(() => {}, { profile: direct, baseProfile: direct, files, withOnboard: true });
  assert.ok(out.onboard.pending.includes(IGNORE));
});

test("a changed row of the agent names the current delegation; a line held by the owner and the agent is the agent's too", async () => {
  let out = await run(({ swap }) => swap("docs/decisions.md", "| agent (D-1) |", "| agent (D-3) |"));
  assert.deepEqual([out.guard, out.rules.codes], [["decision-by-changed"], ["decision-agent-undelegated"]]);
  const delegated = { ...PROFILE, ignore: ["vendor"] };
  const files = { "docs/decisions.md": TABLE.replace("| D-3 | Port | 8080 | active | [design](design.md#port) | |", "| D-3 | Port | 8080 | active | [design](design.md#cache) | |"), "docs/design.md": design("delegated", block(IGNORE)).replace("D-2 keeps it on disk.", "D-2 and D-3 keep it on disk.") };
  out = await run(() => {}, { profile: delegated, files, withOnboard: true });
  assert.deepEqual(out.onboard.recordedLines.find((one) => one.line === IGNORE), { line: IGNORE, decisions: [{ name: "D-2", by: "agent (D-1)" }, { name: "D-3", by: "" }], agent: true });
});

test("a delegation of the base whose landing now holds another mode records only what it held: the agent has no delegation", async () => {
  const balanced = { ...PROFILE, autonomy: "balanced" };
  const out = await run((tools) => { tools.put("docs/design.md", design("balanced")); addRow(row("D-4", "agent (D-1)"))(tools); }, { profile: balanced, baseProfile: PROFILE });
  assert.deepEqual(out.rules.codes, ["decision-agent-undelegated"]);
});

test("round 2: messages and branches", async () => {
  // A By of only a comment reads as empty, and is listed as having none.
  const files = { "docs/decisions.md": undefined, "docs/design.md": undefined };
  const table = TABLE.replace("| D-3 | Port | 8080 | active | [design](design.md#port) | |", "| D-3 | Port | 8080 | active | [design](design.md#port) | <!-- later --> |");
  let out = await run(({ put }) => { put("docs/decisions.md", table); put("docs/design.md", design()); }, { files, baseProfile: null });
  assert.match(out.rules.notes.join("\n"), /read as the owner's: D-9, D-3$/);

  // A row wider than a three-column header has cells outside the table, not a missing By column.
  out = await run(({ swap }) => swap("docs/decisions.md", "| D-9 | Units | metric |", "| D-9 | Units | metric | more |"));
  assert.match(out.form.messages[0], /header has 3, so the cells past the header are not part of the table/);

  // A changed By of no form is printed as written; a new row's By of no form is said to be one.
  const boss = { "docs/decisions.md": TABLE.replace("| D-3 | Port | 8080 | active | [design](design.md#port) | |", "| D-3 | Port | 8080 | active | [design](design.md#port) | the boss |") };
  out = await run(({ swap }) => swap("docs/decisions.md", "| the boss |", "| the *owner* |"), { files: boss });
  assert.deepEqual(out.guard, ["decision-by-changed"]);
  out = await run(addRow(row("D-4", "the boss")));
  assert.match(out.rules.messages[0], /its By "the boss" is not one of the forms/);

  // Under balanced, the agent's row records no allowed line, with no base profile too.
  const balanced = { ...PROFILE, autonomy: "balanced", ignore: ["vendor"] };
  out = await run(({ put }) => {
    put("docs/decisions.md", TABLE.replace("| D-1 | Mode | delegated |", "| D-1 | Mode | balanced |"));
    put("docs/design.md", design("balanced", block(IGNORE)));
  }, { profile: balanced, baseProfile: null, files });
  assert.deepEqual(out.rules.codes, ["decision-agent-relaxes"]);

  // Two delegations with different modes are two delegations.
  const other = design().replace("D-4 and D-5 and D-6.", `D-4 and D-5 and D-6.\n\n${block(MODE("balanced"))}`);
  out = await run((tools) => { tools.put("docs/design.md", other); addRow(row("D-4", "owner"))(tools); });
  assert.deepEqual(out.rules.codes, ["decision-delegation-many"]);

  // An invalid mode leaves the rules unchecked, and says so.
  out = await run(() => {}, { profile: { ...PROFILE, autonomy: "delegatd" }, baseProfile: { ...PROFILE, autonomy: undefined } });
  assert.match(out.rules.notes.join("\n"), /autonomy is not valid, so whether the By rules/);
});
