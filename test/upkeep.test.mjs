// W15: the questions to ask the owner first, printed once by onboard in the change where balanced or delegated mode
// takes effect (mode-agreed §1); gardening falling due (principle-agreed §2, item 4; GARDEN.md); a decision new since
// the base named in the log (principle-agreed §2, item 7); and what onboard gives for line 5 of the acceptance sheet
// (mode-agreed §5).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";
import { onboard } from "../src/onboard.mjs";

const GARDEN = "gardening is not due: fewer than 10 commits touched code since the log's latest Garden: line, and no check reported findings for 3 or more codeToDocs mappings";
const LOGGED = "a decision new since the base is named in the log";
const GUIDE = "# Guide\n";
const BIN = new URL("../bin/docaxioms.mjs", import.meta.url).pathname;
const VERSION = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const PROFILE = {
  entries: ["README.md"],
  reachable: "^docs/",
  pathPrefixes: ["docs/"],
  codeExtensions: [".mjs"],
  log: "docs/log.md",
  history: { dir: "docs/old", banner: "OLD", erratum: "## Erratum ", base: "main" },
  card: { file: "CURRENT.md", maxLines: 45 },
  decisions: { file: "docs/decisions.md", id: "D-", landedSection: "## Now" },
  core: { dir: "law", version: VERSION, files: { "GUIDE.md": createHash("sha256").update(GUIDE).digest("hex") } },
  init: { docs: "docs" },
  autonomy: "delegated",
};
const { autonomy: _, ...DIRECT } = PROFILE;
const as = (mode) => ({ ...PROFILE, autonomy: mode });
const MODE = (mode) => JSON.stringify({ set: "autonomy", now: mode });
const block = (...lines) => `\`\`\`docaxioms-allow\n${lines.join("\n")}\n\`\`\`\n`;
const design = (mode = "delegated", other = "") => `# Design\n\n## Mode\n\nD-1 sets the mode.\n\n${block(MODE(mode))}\n## Other\n\n${other || "Nothing yet.\n"}`;
const HEAD = "| Id | Asked | Decided | Status | Landing | By |\n|---|---|---|---|---|---|\n";
const row = (id, by, status = "active", landing = "[design](design.md#other)") => `| ${id} | Q${id} | A${id} | ${status} | ${landing} | ${by} |\n`;
const DELEGATION = row("D-1", "owner", "active", "[design](design.md#mode)");
const table = (...rows) => `# Decisions\n\n## Now\n\n${HEAD}${rows.join("")}`;
const FILES = {
  "README.md": "# p\n\n[a](docs/a.md) [log](docs/log.md) [d](docs/decisions.md) [e](docs/design.md)\n",
  "docs/a.md": "# A\n",
  "docs/log.md": "# Log\n\n## 2026-12-01\n\n- D-1 decided.\n",
  "docs/decisions.md": table(DELEGATION),
  "docs/design.md": design(),
  "CURRENT.md": "# Now\n",
  "src/a.mjs": "export const a = 1;\n",
  "law/GUIDE.md": GUIDE,
};

/**
 * A repository whose base (main) holds FILES with `files` over them (undefined leaves one out) and `base` as its
 * profile (none when null), and a branch `work` that `change` edits; it returns the profile to read (`base` when it
 * returns nothing). Returns the checks' results and, when asked, onboard's.
 */
async function run(change = () => {}, options = {}) {
  const { files = {}, git: inGit = true, withOnboard = false, cli = false } = options;
  const base = Object.hasOwn(options, "base") ? options.base : PROFILE;
  const root = mkdtempSync(join(tmpdir(), "docaxioms-upkeep-"));
  try {
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    // `count` commits, each touching `file` (a new line each time).
    const commits = (count, file = "src/a.mjs") => {
      for (let one = 0; one < count; one += 1) {
        put(file, `${readFileSync(join(root, file), "utf8")}// ${one}\n`);
        git("add", "-A");
        git("commit", "-qm", `${file} ${one}`);
      }
    };
    for (const [file, text] of Object.entries({ ...FILES, ...(base && { "docaxioms.json": JSON.stringify(base) }), ...files })) if (text !== undefined) put(file, text);
    if (inGit) {
      git("init", "-q", "-b", "main");
      git("add", "-A");
      git("commit", "-qm", "base");
      git("switch", "-qc", "work");
    }
    const profile = change({ put, git, commits, root }) ?? base;
    if (profile) put("docaxioms.json", JSON.stringify(profile));
    const results = await check(root, profile);
    const pick = (name) => {
      const one = results.find((result) => result.name === name);
      assert.ok(one, `a check named "${name}"`);
      assert.deepEqual(one.errors, [], name);
      return { level: one.level, codes: one.findings.map((finding) => finding.code), notes: one.notes, messages: one.problems };
    };
    // The command prints what onboard finds; it exits 1 while something fails.
    const printed = () => {
      try { return execFileSync(process.execPath, [BIN, "onboard", "--root", root], { encoding: "utf8" }); } catch (error) { return error.stdout; }
    };
    return { garden: pick(GARDEN), logged: pick(LOGGED), ...(withOnboard && { onboard: await onboard(root, profile) }), ...(cli && { printed: printed() }) };
  } finally { rmSync(root, { recursive: true, force: true }); }
}

// --- The questions to ask the owner first --------------------------------------------------------------------------

const asks = async (change, options) => (await run(change, { ...options, withOnboard: true })).onboard;

test("onboard prints the questions to ask first in the change where balanced or delegated mode takes effect", async () => {
  // This change adds the owner's row and sets the mode.
  let out = await asks(({ put }) => { put("docs/decisions.md", table(DELEGATION)); put("docs/design.md", design()); return PROFILE; },
    { base: DIRECT, files: { "docs/decisions.md": table(), "docs/design.md": design("delegated").replace(/```docaxioms-allow[^`]*```\n/, "") } });
  assert.equal(out.askFirst?.mode, "delegated");
  assert.match(out.askFirst.text, /stop and ask the owner/);
  // The owner's row was at the base already, and this change sets the value: written direct at the base, and not written.
  for (const base of [as("direct"), DIRECT]) {
    out = await asks(() => PROFILE, { base });
    assert.equal(out.askFirst?.mode, "delegated", JSON.stringify(base.autonomy));
  }
  // The value was the same at the base, but no valid row of the owner recorded it there; this change adds the row.
  out = await asks(({ put }) => put("docs/decisions.md", table(DELEGATION)), { files: { "docs/decisions.md": table(row("D-1", "", "active", "[design](design.md#mode)")) } });
  assert.equal(out.askFirst?.mode, "delegated");
  // A first onboarding: the base has no profile.
  out = await asks(() => PROFILE, { base: null });
  assert.equal(out.askFirst?.mode, "delegated");
  // Balanced also asks before an architectural choice.
  out = await asks(() => as("balanced"), { base: DIRECT, files: { "docs/design.md": design("balanced") } });
  assert.equal(out.askFirst?.mode, "balanced");
  assert.match(out.askFirst.text, /architectural choice/);
});

test("onboard does not print the questions again once the mode is in effect, under direct mode, or before the owner records it", async () => {
  // In effect at the base already.
  let out = await asks();
  assert.equal(out.askFirst, null);
  assert.ok(!out.notes.some((one) => /ask the owner first/.test(one)), out.notes.join("\n"));
  // Direct mode.
  out = await asks(() => DIRECT, { base: DIRECT });
  assert.equal(out.askFirst, null);
  // Set, but no row of the owner records it: the check fails, and nothing takes effect.
  out = await asks(({ put }) => put("docs/decisions.md", table()), { base: DIRECT });
  assert.equal(out.askFirst, null);
});

test("without a base, whether the mode takes effect in this change is not known: a note points to the questions, every time", async () => {
  for (let time = 0; time < 2; time += 1) {
    const out = await asks(() => PROFILE, { git: false });
    assert.equal(out.askFirst, null);
    assert.equal(out.notes.filter((one) => /whether delegated mode takes effect in this change is not known/.test(one)).length, 1, out.notes.join("\n"));
  }
});

test("the command prints the questions once the mode takes effect, and line 5 in every mode", async () => {
  let { printed } = await run(() => PROFILE, { base: DIRECT, cli: true });
  assert.match(printed, /^delegated mode takes effect in this change\. Ask the owner first, as the entry says:\n  If `docaxioms\.json` sets `autonomy`/m);
  assert.match(printed, /^checks loosened or changed, for line 5 of the acceptance sheet \(to confirm, and new since the base\): \d+$/m);
  ({ printed } = await run(() => {}, { cli: true }));
  assert.doesNotMatch(printed, /takes effect in this change/);
});

// --- Line 5 of the acceptance sheet --------------------------------------------------------------------------------

const LOOSE = { set: "card.maxLines", template: 45, now: 60 };
const LOOSER = { set: "card.maxLines", template: 45, now: 80 };
const OTHER = { set: "ignore", now: "gen" };

test("line 5: with a base profile, what still waits for the owner and what this change set anew, each once", async () => {
  // The base allowed 60 by the owner; this change raises it to 80 and records that by the owner too, and sets a value
  // nobody records.
  const allowed = (line) => design("delegated", `D-2 allows it.\n\n${block(line)}`);
  const out = (await run(({ put }) => {
    put("docs/design.md", allowed(JSON.stringify(LOOSER)));
    return { ...PROFILE, card: { file: "CURRENT.md", maxLines: 80 }, ignore: ["gen"] };
  }, { withOnboard: true, base: { ...PROFILE, card: { file: "CURRENT.md", maxLines: 60 } }, files: { "docs/decisions.md": table(DELEGATION, row("D-2", "owner")), "docs/design.md": allowed(JSON.stringify(LOOSE)) } })).onboard;
  assert.equal(out.changedChecks.base, true);
  const lines = out.changedChecks.lines.map((one) => JSON.parse(one));
  assert.equal(lines.filter((one) => one.set === "card.maxLines").length, 1);
  assert.ok(lines.some((one) => one.set === "card.maxLines" && one.now === 80));
  assert.ok(lines.some((one) => one.set === "ignore"), JSON.stringify(lines));
  assert.equal(new Set(out.changedChecks.lines).size, out.changedChecks.lines.length);
  // An allowance the base had already, unchanged, is not this change's.
  const kept = (await run(() => {}, { withOnboard: true, base: { ...PROFILE, card: { file: "CURRENT.md", maxLines: 60 } }, files: { "docs/decisions.md": table(DELEGATION, row("D-2", "owner")), "docs/design.md": allowed(JSON.stringify(LOOSE)) } })).onboard;
  assert.deepEqual(kept.changedChecks, { base: true, lines: kept.pending });
  assert.ok(!kept.pending.some((one) => JSON.parse(one).set === "card.maxLines"));
});

test("line 5: without a base profile, what waits for the owner and what the agent records, and that there was no base", async () => {
  const both = design("delegated", `D-2 allows it.\n\n${block(JSON.stringify(LOOSE))}\n## More\n\nD-3 allows it.\n\n${block(JSON.stringify(OTHER))}`);
  const out = (await run(() => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 60 }, ignore: ["gen", "tmp"] }), {
    withOnboard: true, base: null,
    files: { "docs/decisions.md": table(DELEGATION, row("D-2", "agent (D-1)"), row("D-3", "owner", "active", "[design](design.md#more)")), "docs/design.md": both },
  })).onboard;
  assert.equal(out.changedChecks.base, false);
  // What is pending, tmp too, then the agent's maxLines; the owner's gen is not the agent's.
  assert.ok(out.pending.includes(JSON.stringify({ set: "ignore", now: "tmp" })));
  assert.deepEqual(out.changedChecks.lines, [...out.pending, JSON.stringify(LOOSE)]);
});

// --- Gardening falls due -------------------------------------------------------------------------------------------

test("gardening is due after 10 commits that touch code, counted since the log's latest Garden: line", async () => {
  // Without a Garden: line, from the first commit on, which touches code too: 1 and 8 are not due, 1 and 9 are.
  let out = await run(({ commits }) => commits(8));
  assert.deepEqual(out.garden.codes, []);
  assert.equal(out.garden.level, "aid");
  out = await run(({ commits }) => commits(9));
  assert.deepEqual(out.garden.codes, ["garden-due-commits"]);
  // A Garden: line after 5 commits: 9 more are not due, 10 are.
  const audited = (more) => ({ put, git, commits, root }) => {
    commits(5);
    put("docs/log.md", `${readFileSync(join(root, "docs/log.md"), "utf8")}\n## 2026-12-10\n\n- Garden: descriptions and the stage card; 1 findings; by the owner\n`);
    git("commit", "-qam", "garden");
    commits(more);
  };
  out = await run(audited(9));
  assert.deepEqual(out.garden.codes, []);
  out = await run(audited(10));
  assert.deepEqual(out.garden.codes, ["garden-due-commits"]);
  // A Garden: line not committed yet: the audit is now.
  out = await run(({ put, commits, root }) => { commits(12); put("docs/log.md", `${readFileSync(join(root, "docs/log.md"), "utf8")}\nGarden: all; 0 findings; by the owner\n`); });
  assert.deepEqual(out.garden.codes, []);
});

test("commits that touch only documents, the core or ignored code are not counted", async () => {
  let out = await run(({ commits }) => { commits(4, "docs/a.md"); commits(4, "law/x.mjs"); commits(4, "gen/g.mjs"); commits(8); },
    { files: { "law/x.mjs": "x\n", "gen/g.mjs": "g\n" }, base: { ...PROFILE, ignore: ["gen"] } });
  assert.deepEqual(out.garden.codes, []);
});

test("without a log, outside git or before the first commit, commits are not counted, and a note says so", async () => {
  let out = await run(() => { const { log, ...rest } = PROFILE; return rest; });
  assert.deepEqual(out.garden.codes, []);
  assert.ok(out.garden.notes.some((one) => /commits that touch code were not counted/.test(one)), out.garden.notes.join("\n"));
  out = await run(() => PROFILE, { git: false });
  assert.ok(out.garden.notes.some((one) => /commits that touch code were not counted/.test(one)), out.garden.notes.join("\n"));
});

test("gardening is due when one check reports findings for 3 or more codeToDocs mappings", async () => {
  const mapped = (count) => ({ ...PROFILE, codeToDocs: Array.from({ length: count }, (_, at) => ({ code: `src/m${at}.mjs`, docs: ["docs/a.md"] })) });
  const files = Object.fromEntries([0, 1, 2].map((at) => [`src/m${at}.mjs`, "export {};\n"]));
  const touch = (count) => ({ put }) => { for (let at = 0; at < count; at += 1) put(`src/m${at}.mjs`, "export const x = 1;\n"); };
  let out = await run(touch(2), { base: mapped(3), files });
  assert.deepEqual(out.garden.codes, []);
  out = await run(touch(3), { base: mapped(3), files });
  assert.deepEqual(out.garden.codes, ["garden-due-mappings"]);
});

// --- A new decision is named in the log ----------------------------------------------------------------------------

test("a decision new since the base that no log names is reported; named, or only its status changed, it is not", async () => {
  let out = await run(({ put }) => { put("docs/decisions.md", table(DELEGATION, row("D-2", "owner"))); put("docs/design.md", design("delegated", "D-2 here.\n")); });
  assert.deepEqual(out.logged.codes, ["decision-not-logged"]);
  assert.equal(out.logged.level, "aid");
  out = await run(({ put }) => {
    put("docs/decisions.md", table(DELEGATION, row("D-2", "owner")));
    put("docs/design.md", design("delegated", "D-2 here.\n"));
    put("docs/log.md", `${FILES["docs/log.md"]}\n## 2026-12-12\n\n- Decided D-2.\n`);
  });
  assert.deepEqual(out.logged.codes, []);
  // A row of the base whose status alone changes is not new.
  out = await run(({ put }) => { put("docs/decisions.md", table(DELEGATION, row("D-2", "owner", "withdrawn (2026-12-12, by owner: no)"))); put("docs/design.md", design("delegated", "D-2 here.\n")); },
    { files: { "docs/decisions.md": table(DELEGATION, row("D-2", "owner")), "docs/design.md": design("delegated", "D-2 here.\n"), "docs/log.md": "# Log\n" } });
  assert.deepEqual(out.logged.codes, []);
});

test("in a first onboarding, without a base or without a log, new decisions are not looked for in the log: a note", async () => {
  const added = ({ put }) => { put("docs/decisions.md", table(DELEGATION, row("D-2", "owner"))); put("docs/design.md", design("delegated", "D-2 here.\n")); };
  for (const options of [{ base: null }, { git: false }]) {
    const out = await run((tools) => { added(tools); return PROFILE; }, options);
    assert.deepEqual(out.logged.codes, [], JSON.stringify(options));
    assert.ok(out.logged.notes.length, JSON.stringify(options));
  }
  const out = await run((tools) => { added(tools); const { log, ...rest } = PROFILE; return rest; });
  assert.deepEqual(out.logged.codes, []);
  assert.ok(out.logged.notes.some((one) => /no log/.test(one)), out.logged.notes.join("\n"));
});
