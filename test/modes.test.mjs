// W12: the floors forbid under balanced or delegated mode and are aids under direct mode (mode-agreed §3,
// principle-agreed §3); floor 1, the owner's decision of the mode (balanced-agreed §2); leaving a mode; the same-batch
// rule. The comparisons themselves are W7's (floors.test.mjs).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";
import { onboard } from "../src/onboard.mjs";

const CHECKS = {
  budgets: "a size budget of the base is not raised or removed, and exempts nothing more",
  exemptions: "under balanced or delegated mode, no exemption is set or rewritten, and garden.exempt lists nothing more",
  coverage: "what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept",
  roles: "under balanced or delegated mode, the base's card, decisions, research and history settings are kept",
  base: "history.base names a base that resolves, not one counted from HEAD",
  hidden: "no protected document is hidden from the checks by ignore, .gitignore or log",
  unread: "no other Markdown file newly goes unread, left out by ignore or git",
  core: "the core's folder, source and axioms are kept, and a pinned copy changes only with the core version",
  version: "the core version of the base is kept and does not go down, and under balanced or delegated mode it is set",
  code: "the code the base's checks read is still read: no code extension removed, none of it ignored",
  batch: "under balanced or delegated mode, a relaxation the agent records does not come in the change that edits what it lets through",
  mode: "under balanced or delegated mode, an active decision of the owner records the mode, and no other mode is recorded",
  left: "a change that leaves balanced or delegated mode is decided by the owner in a new row that supersedes the delegation",
  rules: "under balanced or delegated mode, a decision says who made it, and the agent decides only under the owner's delegation",
};
const HASH = (digit) => digit.repeat(64);
const GUIDE = "# Guide\n";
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
const MODE = (mode) => JSON.stringify({ set: "autonomy", now: mode });
const block = (...lines) => `\`\`\`docaxioms-allow\n${lines.join("\n")}\n\`\`\`\n`;
// A section mentions D-7 only where a test adds it: a cited decision exists.
const design = (mode = "delegated", vendor = "", other = "Nothing yet.") => `# Design\n\n## Mode\n\nD-1 sets the mode.\n\n${block(MODE(mode))}\n## Vendor\n\n${vendor}\n## Other\n\n${other}\n`;
const HEAD = "| Id | Asked | Decided | Status | Landing | By |\n|---|---|---|---|---|---|\n";
const row = (id, by, status = "active", landing = "[design](design.md#vendor)") => `| ${id} | Q${id} | A${id} | ${status} | ${landing} | ${by} |\n`;
const DELEGATION = row("D-1", "owner", "active", "[design](design.md#mode)");
const table = (...rows) => `# Decisions\n\n## Now\n\n${HEAD}${DELEGATION}${rows.join("")}`;
const FILES = {
  "README.md": "# p\n\n[a](docs/a.md) [log](docs/log.md) [d](docs/decisions.md) [e](docs/design.md)\n",
  "docs/a.md": "# A\n",
  "docs/log.md": "# Log\n",
  "docs/decisions.md": table(),
  "docs/design.md": design(),
  "CURRENT.md": "# Now\n",
  "src/a.mjs": "export const a = 1;\n",
  "vendor/v.md": "# V\n",
  "law/GUIDE.md": GUIDE,
};

/**
 * A repository whose base (main) holds FILES with `files` over them (undefined leaves one out) and `base` as its
 * profile (none when null); `change` edits the branch `work` and returns the profile to check (`base` when it returns
 * nothing). Returns each check's level, codes and notes, every result, and onboard's when asked.
 */
async function run(change = () => {}, options = {}) {
  const { files = {}, git: inGit = true, withOnboard = false } = options;
  const base = Object.hasOwn(options, "base") ? options.base : PROFILE;
  const root = mkdtempSync(join(tmpdir(), "docaxioms-modes-"));
  try {
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    const drop = (file) => unlinkSync(join(root, file));
    const swap = (file, from, to) => {
      const text = readFileSync(join(root, file), "utf8");
      assert.ok(text.includes(from), `${file} has no "${from}"`);
      put(file, text.replace(from, to));
    };
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    for (const [file, text] of Object.entries({ ...FILES, ...(base && { "docaxioms.json": JSON.stringify(base) }), ...files })) if (text !== undefined) put(file, text);
    if (inGit) {
      git("init", "-q", "-b", "main");
      git("add", "-A");
      git("commit", "-qm", "base");
      git("switch", "-qc", "work");
    }
    const profile = change({ put, drop, swap, git }) ?? base;
    put("docaxioms.json", JSON.stringify(profile));
    const results = await check(root, profile);
    const out = Object.fromEntries(Object.entries(CHECKS).map(([key, name]) => {
      const one = results.find((result) => result.name === name);
      assert.ok(one, `a check named "${name}"`);
      assert.deepEqual(one.errors, [], name);
      return [key, { level: one.level, codes: one.findings.map((finding) => finding.code), notes: one.notes, messages: one.problems }];
    }));
    return { ...out, results, ...(withOnboard && { onboard: await onboard(root, profile) }) };
  } finally { rmSync(root, { recursive: true, force: true }); }
}
const failing = (results) => results.filter((one) => one.level !== "aid" && (one.problems.length || one.errors.length)).map((one) => one.name);
const as = (mode) => ({ ...PROFILE, autonomy: mode });
const direct = (() => { const { autonomy, ...rest } = PROFILE; return rest; })();

test("an untouched delegated project with the owner's delegation fails no gate", async () => {
  const out = await run();
  assert.deepEqual(failing(out.results), []);
  for (const key of ["mode", "left", "exemptions", "roles", "batch"]) assert.deepEqual(out[key].codes, [], key);
});

test("each floor is a gate under balanced and delegated mode, and an aid under direct mode", async () => {
  const floors = ["budgets", "coverage", "hidden", "core", "version", "code"];
  for (const [mode, profile] of [["delegated", PROFILE], ["balanced", as("balanced")], ["direct", direct]]) {
    const files = mode === "balanced" ? { "docs/design.md": design("balanced") } : {};
    const out = await run(() => ({
      ...profile,
      card: { file: "CURRENT.md", maxLines: 60 },
      reachable: "^docs/(?!a\\.md)",
      ignore: ["docs/a.md", "src"],
      core: { ...profile.core, files: { "GUIDE.md": HASH("2") } },
    }), { base: profile, files });
    const level = mode === "direct" ? "aid" : "gate";
    for (const key of floors) assert.equal(out[key].level, level, `${mode} ${key}`);
    assert.deepEqual(out.budgets.codes, ["budget-loosened"], mode);
    assert.deepEqual(out.coverage.codes, ["reachable-narrowed"], mode);
    assert.deepEqual(out.hidden.codes, ["protected-ignored"], mode);
    assert.deepEqual(out.core.codes, ["core-pin-changed"], mode);
    assert.deepEqual(out.code.codes, ["code-ignored"], mode);
    // A Markdown file left out that is not protected is an aid in every mode.
    assert.equal(out.unread.level, "aid", mode);
    const gates = failing(out.results);
    for (const key of floors.filter((one) => out[one].codes.length)) assert.equal(gates.includes(CHECKS[key]), mode !== "direct", `${mode} ${key}`);
    // A base counted from HEAD moves the base itself, so it is looked at on its own.
    const head = await run(() => ({ ...profile, history: { ...profile.history, base: "HEAD~1" } }), { base: profile, files });
    assert.deepEqual([head.base.codes, head.base.level], [["base-from-head"], level], mode);
  }
});

test("a Markdown file newly left out that is not protected stays an aid under delegated mode", async () => {
  const out = await run(({ put }) => { put("notes/n.md", "# N\n"); return { ...PROFILE, ignore: ["notes"] }; });
  assert.deepEqual([out.hidden.codes, out.unread.codes, out.unread.level], [[], ["md-unread"], "aid"]);
  assert.ok(!failing(out.results).includes(CHECKS.unread));
});

test("onboard fails a delegated project on a floor, and not a direct one", async () => {
  const raise = () => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 60 } });
  const delegated = await run(raise, { withOnboard: true });
  const floor = (one) => one.message.startsWith(`${CHECKS.budgets}:`);
  assert.ok(delegated.onboard.failing.some(floor));
  const plain = await run(() => ({ ...direct, card: { file: "CURRENT.md", maxLines: 60 } }), { base: direct, withOnboard: true });
  assert.ok(!plain.onboard.failing.some(floor));
});

// --- Floor 1 ------------------------------------------------------------------------------------------------------

test("floor 1: under balanced or delegated mode, the mode needs an active row of the owner that records it", async () => {
  // No row records it.
  let out = await run(({ put }) => put("docs/decisions.md", "# Decisions\n\n## Now\n\n" + HEAD + row("D-1", "owner", "active", "[design](design.md#other)")));
  assert.deepEqual(out.mode.codes, ["mode-unauthorized"]);
  assert.equal(out.mode.level, "gate");
  // Recorded by a row whose By is empty: not the owner written.
  out = await run(({ swap }) => swap("docs/decisions.md", DELEGATION, row("D-1", "", "active", "[design](design.md#mode)")));
  assert.deepEqual(out.mode.codes, ["mode-unauthorized"]);
  // The owner allowed balanced; the agent set delegated.
  out = await run(() => PROFILE, { base: as("balanced"), files: { "docs/design.md": design("balanced") } });
  assert.deepEqual(out.mode.codes, ["mode-unauthorized", "mode-other"]);
  // Superseded, the row records nothing.
  out = await run(({ swap }) => swap("docs/decisions.md", DELEGATION, row("D-1", "owner", "withdrawn (2026-12-08, by owner: done)", "[design](design.md#mode)")));
  assert.ok(out.mode.codes.includes("mode-unauthorized"));
  // Under direct mode there is nothing to authorize.
  out = await run(({ put }) => put("docs/decisions.md", "# Decisions\n\n## Now\n\n" + HEAD), { base: direct });
  assert.deepEqual(out.mode.codes, []);
});

test("floor 1 holds in a first onboarding and without a base", async () => {
  // The base's row records only what it held at the base: here balanced.
  const first = await run(() => PROFILE, { base: null, files: { "docs/design.md": design("balanced") } });
  assert.deepEqual(first.mode.codes, ["mode-unauthorized", "mode-other"]);
  const fine = await run(() => PROFILE, { base: null });
  assert.deepEqual(fine.mode.codes, []);
  const loose = await run(({ put }) => put("docs/design.md", design("balanced")), { git: false });
  assert.deepEqual(loose.mode.codes, ["mode-unauthorized", "mode-other"]);
});

// --- Floor 3 and the role settings ---------------------------------------------------------------------------------

test("floor 3: under balanced or delegated mode an exemption is not set or rewritten, and garden.exempt lists nothing more", async () => {
  let out = await run(() => ({ ...PROFILE, pathExempt: "^vendor/", garden: { exempt: ["docs/a.md"] } }));
  assert.deepEqual(out.exemptions.codes, ["exemption-written", "garden-exempt-added"]);
  assert.match(out.exemptions.messages[0], /takes the project out of delegated mode in the same change/);
  // Narrower is a rewrite too.
  out = await run(() => ({ ...PROFILE, codeDocExempt: "^a$" }), { base: { ...PROFILE, codeDocExempt: "^a|b$" } });
  assert.deepEqual(out.exemptions.codes, ["exemption-written"]);
  // "^$" exempts nothing; a pattern removed exempts nothing more; a member the base listed is kept.
  out = await run(() => ({ ...PROFILE, pathExempt: "^$", garden: { exempt: ["docs/a.md"] } }), { base: { ...PROFILE, codeDocExempt: "^x", garden: { exempt: ["docs/a.md"] } } });
  assert.deepEqual(out.exemptions.codes, []);
  // Under direct mode N shows it, and this check has nothing to say.
  out = await run(() => ({ ...direct, pathExempt: "^vendor/" }), { base: direct });
  assert.deepEqual([out.exemptions.codes, out.exemptions.notes], [[], []]);
});

test("floor 4: under balanced or delegated mode a role setting of the base is not removed or changed; one added is not a change", async () => {
  let out = await run(() => ({ ...PROFILE, history: { ...PROFILE.history, dir: "docs/past" }, card: { file: "NOW.md", maxLines: 45 } }));
  assert.deepEqual(out.roles.codes, ["role-changed", "role-changed"]);
  assert.deepEqual(out.roles.messages.map((one) => one.split(" ")[1]), ["card.file", "history.dir"]);
  out = await run(() => ({ ...PROFILE, research: { dir: "docs/research", items: "docs/plan.md" } }));
  assert.deepEqual(out.roles.codes, []);
  out = await run(() => ({ ...direct, history: { ...PROFILE.history, dir: "docs/past" } }), { base: direct });
  assert.deepEqual(out.roles.codes, []);
});

// --- Floor 5 and floor 7 -------------------------------------------------------------------------------------------

test("floor 5: under balanced or delegated mode the project is in git, and an explicit base resolves before the first commit", async () => {
  let out = await run(() => PROFILE, { git: false });
  assert.deepEqual([out.base.codes, out.base.level], [["not-in-git"], "gate"]);
  out = await run(() => direct, { git: false, base: direct });
  assert.deepEqual(out.base.codes, []);
  // A repository with no commit: the explicit base "main" does not resolve.
  out = await run(({ git }) => { git("init", "-q", "-b", "main"); }, { git: false });
  assert.deepEqual(out.base.codes, ["base-unresolved"]);
  out = await run(({ git }) => { git("init", "-q", "-b", "main"); return direct; }, { git: false, base: direct });
  assert.deepEqual(out.base.codes, []);
});

test("floor 7: under balanced or delegated mode a core sets its version, with a base or without one", async () => {
  const { version, ...unversioned } = PROFILE.core;
  let out = await run(() => ({ ...PROFILE, core: unversioned }), { base: { ...PROFILE, core: unversioned } });
  assert.deepEqual([out.version.codes, out.version.level], [["core-version-missing"], "gate"]);
  out = await run(() => ({ ...PROFILE, core: unversioned }), { git: false });
  assert.deepEqual(out.version.codes, ["core-version-missing"]);
  // Removed since the base: said once.
  out = await run(() => ({ ...PROFILE, core: unversioned }));
  assert.deepEqual(out.version.codes, ["core-version-removed"]);
  out = await run(() => ({ ...direct, core: unversioned }), { base: { ...direct, core: unversioned } });
  assert.deepEqual(out.version.codes, []);
});

// --- A first onboarding ----------------------------------------------------------------------------------------------

test("a first onboarding under delegated mode compares floors 2 to 4 with the template as gates; floor 6 only reports", async () => {
  // As init writes it from the template, then changed.
  const written = { ...PROFILE, card: { file: "CURRENT.md", maxLines: 45, maxChars: 4000 }, budgets: [{ files: ["**/AGENTS.md", "**/CLAUDE.md"], maxLines: 100, maxChars: 6000 }], garden: { exempt: ["CLAUDE.md"] } };
  assert.deepEqual((await run(() => written, { base: null })).budgets.codes, []);
  let out = await run(() => ({ ...written, card: { ...written.card, maxLines: 60 }, garden: { exempt: ["CLAUDE.md", "docs/a.md"] } }), { base: null });
  assert.deepEqual([out.budgets.codes, out.budgets.level], [["budget-loosened"], "gate"]);
  assert.deepEqual(out.exemptions.codes, ["garden-exempt-added"]);
  assert.ok(out.budgets.notes.some((one) => /template stands for the base's profile/.test(one)));
  out = await run(() => ({ ...written, ignore: ["docs/a.md"] }), { base: null });
  assert.deepEqual([out.hidden.codes, out.hidden.level], [["protected-ignored"], "aid"]);
  // Under direct mode what init wrote is not a change.
  out = await run(() => ({ ...direct, card: { file: "CURRENT.md", maxLines: 60 } }), { base: null });
  assert.deepEqual(out.budgets.codes, []);
});

// --- Leaving a mode ------------------------------------------------------------------------------------------------

test("leaving balanced or delegated mode needs a new row of the owner, and the base's delegation superseded", async () => {
  // To direct, with nothing recorded.
  let out = await run(() => direct);
  assert.deepEqual(out.left.codes, ["mode-left-unowned", "mode-left-unsuperseded"]);
  assert.equal(out.left.level, "gate");
  // A new row of the owner that supersedes the delegation.
  const leave = (mode) => ({ swap, put }) => {
    swap("docs/decisions.md", DELEGATION, row("D-1", "owner", "superseded by D-7", "[design](design.md#mode)") + row("D-7", "owner", "active", mode === "direct" ? "[design](design.md#other)" : "[design](design.md#mode)"));
    put("docs/design.md", mode === "direct" ? design("delegated", "", "D-7 leaves the mode.") : design(mode).replace("D-1 sets the mode.", "D-1 and D-7 set the mode."));
    return mode === "direct" ? direct : as(mode);
  };
  for (const mode of ["direct", "balanced"]) {
    out = await run(leave(mode));
    assert.deepEqual(out.left.codes, [], mode);
    assert.deepEqual(out.rules.codes, [], mode);
    assert.deepEqual(out.mode.codes, [], mode);
  }
  // A new row of the owner, the delegation left active.
  out = await run(({ swap, put }) => { swap("docs/decisions.md", DELEGATION, DELEGATION + row("D-7", "owner")); put("docs/design.md", design("delegated", "D-7 leaves the mode.")); return direct; });
  assert.deepEqual(out.left.codes, ["mode-left-unsuperseded"]);
  // Superseded by a row of the agent: no new row of the owner (the By rules report the row too).
  out = await run(({ swap, put }) => { swap("docs/decisions.md", DELEGATION, row("D-1", "owner", "superseded by D-7", "[design](design.md#mode)") + row("D-7", "agent (D-1)")); put("docs/design.md", design("delegated", "D-7 leaves the mode.")); return direct; });
  assert.deepEqual(out.left.codes, ["mode-left-unowned"]);
  assert.ok(out.rules.codes.includes("decision-superseded-unowned"));
  // Into a mode, or staying in it, is not leaving it.
  out = await run(() => PROFILE, { base: direct });
  assert.deepEqual(out.left.codes, []);
});

test("without a base, whether a change leaves a mode is not known: a note", async () => {
  const out = await run(() => direct, { git: false });
  assert.deepEqual(out.left.codes, []);
  assert.ok(out.left.notes.some((one) => /no commit/.test(one)), out.left.notes.join("\n"));
});

// --- The same-batch rule -------------------------------------------------------------------------------------------

test("same batch: a relaxation the agent records fails when this change also edits a file of the base it reaches", async () => {
  const IGNORE = JSON.stringify({ set: "ignore", now: "vendor" });
  const relax = (edit, by = "agent (D-1)", line = IGNORE, ignore = ["vendor"]) => ({ swap, put }) => {
    swap("docs/decisions.md", DELEGATION, DELEGATION + row("D-7", by));
    put("docs/design.md", design("delegated", `D-7 lets it through.\n\n${block(line)}`));
    edit({ put });
    return { ...PROFILE, ignore, ...(line.includes("gonePaths") && { ignore: undefined, gonePaths: ["vendor/v.md"] }) };
  };
  let out = await run(relax(({ put }) => put("vendor/v.md", "# V, changed\n")));
  assert.deepEqual([out.batch.codes, out.batch.level], [["same-batch-relaxed"], "gate"]);
  assert.match(out.batch.messages[0], /D-7/);
  assert.match(out.batch.messages[0], /vendor\/v\.md/);
  // Another file of the base: the relaxation does not reach it.
  out = await run(relax(({ put }) => put("docs/a.md", "# A, changed\n")));
  assert.deepEqual(out.batch.codes, []);
  // Recorded by the owner: not held to it.
  out = await run(relax(({ put }) => put("vendor/v.md", "# V, changed\n"), "owner"));
  assert.deepEqual(out.batch.codes, []);
  // A path newly listed as gone is not held to it.
  out = await run(relax(({ put }) => put("vendor/v.md", "# V, changed\n"), "agent (D-1)", JSON.stringify({ set: "gonePaths", now: "vendor/v.md" })));
  assert.deepEqual(out.batch.codes, []);
  // A setting whose reach cannot be told from its value reaches every file.
  out = await run(({ swap, put }) => {
    swap("docs/decisions.md", DELEGATION, DELEGATION + row("D-7", "agent (D-1)"));
    put("docs/design.md", design("delegated", `D-7 adds an entry.\n\n${block(JSON.stringify({ set: "entries", template: null, now: "docs/a.md" }))}`));
    return { ...PROFILE, entries: ["README.md", "docs/a.md"] };
  });
  assert.deepEqual(out.batch.codes, ["same-batch-relaxed"]);
});

test("where no check can run, a level that depends on the project is reported as a gate, with the error", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-modes-"));
  try {
    const results = await check(root, "not an object");
    for (const one of results) assert.equal(typeof one.level, "string", one.name);
    assert.equal(results.find((one) => one.name === CHECKS.budgets).level, "gate");
  } finally { rmSync(root, { recursive: true, force: true }); }
});
