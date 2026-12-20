// W12: the floors forbid under balanced or delegated mode and are aids under direct mode (mode-agreed §3,
// principle-agreed §3); floor 1, the owner's decision of the mode (balanced-agreed §2); leaving a mode; the same-batch
// rule. The comparisons themselves are W7's (floors.test.mjs). W13: N, a difference from the template new since the
// base that no decision records, fails under balanced or delegated mode (balanced-agreed §3).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";
import { templateProfile } from "../src/manage.mjs";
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
  n: "a difference from the template that is new since the base is recorded by a decision",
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

// --- Round 1 ---------------------------------------------------------------------------------------------------------

/** A profile as init writes it from the template for `folder`, delegated, with the fixture's core and base. */
const fromTemplate = (folder = "docs", core = PROFILE.core) => {
  const template = templateProfile(folder);
  return { ...template, core, init: { docs: folder }, autonomy: "delegated", history: { ...template.history, base: "main" } };
};

test("a first onboarding under delegated mode: what init wrote from the template passes floors 2 to 4, and weakening floor 4 fails", async () => {
  const written = fromTemplate();
  let out = await run(() => written, { base: null });
  for (const key of ["budgets", "exemptions", "coverage", "roles"]) assert.deepEqual([out[key].codes, out[key].level], [[], "gate"], key);
  out = await run(() => ({ ...written, reachable: "^docs/(?!a\\.md)", history: { ...written.history, dir: "docs/past" } }), { base: null });
  assert.deepEqual(out.coverage.codes, ["reachable-narrowed"]);
  assert.deepEqual(out.roles.codes, ["role-changed"]);
});

test("a first onboarding does not count init.docs as changed, also where the template's folder cannot be inferred", async () => {
  // A documents folder named like the default core folder, with the core elsewhere.
  const out = await run(() => fromTemplate("docaxioms", { ...PROFILE.core, dir: "law" }), { base: null });
  assert.ok(!out.coverage.codes.includes("init-docs-changed"), out.coverage.messages.join("\n"));
  assert.ok(out.coverage.notes.some((one) => /init recorded, and is no change/.test(one)));
});

test("a first onboarding whose template cannot be told (init.docs not valid) compares nothing with it", async () => {
  const out = await run(() => ({ ...fromTemplate(), history: { ...PROFILE.history }, init: { docs: "../bad" } }), { base: null });
  for (const key of ["roles", "budgets", "hidden"]) {
    assert.deepEqual(out[key].codes, [], key);
    assert.ok(out[key].notes.some((one) => /init\.docs is not valid/.test(one)), `${key}: ${out[key].notes.join("\n")}`);
  }
});

test("floor 7: under delegated mode a version that is not SemVer, empty too, is not a version", async () => {
  for (const version of ["", "latest"]) {
    const core = { ...PROFILE.core, version };
    const out = await run(() => ({ ...PROFILE, core }), { base: { ...PROFILE, core: { dir: "law", files: PROFILE.core.files } } });
    assert.deepEqual(out.version.codes, ["core-version-missing"], JSON.stringify(version));
  }
});

test("a floor's finding as a gate gives the owner's way out; as an aid, it asks to show a meant change", async () => {
  const raise = (profile) => () => ({ ...profile, card: { file: "CURRENT.md", maxLines: 60 } });
  const gate = await run(raise(PROFILE));
  assert.match(gate.budgets.messages[0], /the owner takes the project out of delegated mode in the same change/);
  const aid = await run(raise(direct), { base: direct });
  assert.match(aid.budgets.messages[0], /show it to the owner with the reason/);
});

test("same batch: an ignore entry reaches only what it names, and a budget reaches an agent file in other letters", async () => {
  const relax = (line, profile, edit) => ({ swap, put }) => {
    swap("docs/decisions.md", DELEGATION, DELEGATION + row("D-7", "agent (D-1)"));
    put("docs/design.md", design("delegated", `D-7 lets it through.\n\n${block(line)}`));
    edit(put);
    return profile;
  };
  for (const [now, codes] of [["build", []], ["**/build", ["same-batch-relaxed"]]]) {
    const file = "docs/build/guide.md";
    const change = relax(JSON.stringify({ set: "ignore", now }), { ...PROFILE, ignore: [now] }, put => put(file, "# Changed\n"));
    const result = await run(change, { files: { [file]: "# Guide\n" } });
    assert.deepEqual(result.batch.codes, codes, now);
  }
  const files = { "node_modules/x/README.md": "# X\n", "pkg/agents.md": "# Agents\n" };
  let out = await run(relax(JSON.stringify({ set: "ignore", now: "vendor" }), { ...PROFILE, ignore: ["vendor"] }, (put) => put("node_modules/x/README.md", "# X, changed\n")), { files });
  assert.deepEqual(out.batch.codes, []);
  const budget = { files: ["**/AGENTS.md"], maxLines: 200 };
  const line = JSON.stringify({ set: "budgets.maxLines", files: "**/AGENTS.md", template: 100, now: 200 });
  out = await run(relax(line, { ...PROFILE, budgets: [budget] }, (put) => put("pkg/agents.md", "# Agents, changed\n")), { files });
  assert.deepEqual(out.batch.codes, ["same-batch-relaxed"]);
  assert.match(out.batch.messages[0], /pkg\/agents\.md/);
});

test("leaving a mode: decisions not valid is unknown, a delegation partly superseded is superseded, and a base landing that was not current records nothing", async () => {
  // A landedSection that is not text leaves decisions not valid.
  let out = await run(() => ({ ...direct, decisions: { ...PROFILE.decisions, landedSection: 5 } }));
  assert.deepEqual(out.left.codes, []);
  assert.ok(out.left.notes.some((one) => /decisions/.test(one) && /not valid/.test(one)), out.left.notes.join("\n"));
  out = await run(({ swap, put }) => {
    swap("docs/decisions.md", DELEGATION, row("D-1", "owner", "partly superseded (mode by D-7)", "[design](design.md#mode)") + row("D-7", "owner"));
    put("docs/design.md", design("delegated", "D-7 leaves the mode."));
    return direct;
  });
  assert.deepEqual(out.left.codes, []);
  // At the base, D-1 landed in history, which is no current document: it was no delegation.
  const old = "# Old\n\n## Mode\n\nD-1 sets the mode.\n\n" + block(MODE("delegated"));
  const files = { "docs/old/mode.md": old, "docs/decisions.md": table().replace("[design](design.md#mode)", "[old](old/mode.md#mode)") };
  out = await run(({ swap, put }) => {
    swap("docs/decisions.md", "| D-1 |", row("D-7", "owner").trimEnd() + "\n| D-1 |");
    put("docs/design.md", design("delegated", "D-7 leaves the mode."));
    return direct;
  }, { files });
  assert.deepEqual(out.left.codes, []);
});

test("floor 4: a role setting the base set and this change removed fails", async () => {
  const research = { dir: "docs/research", items: "docs/plan.md" };
  const out = await run(() => PROFILE, { base: { ...PROFILE, research } });
  assert.deepEqual(out.roles.codes, ["role-changed", "role-changed"]);
  assert.match(out.roles.messages[0], /research\.dir went from "docs\/research" to null/);
});

test("an autonomy that is not valid is read as direct: the floors are aids, and the mode checks say why they did not run", async () => {
  const out = await run(() => ({ ...PROFILE, autonomy: "delegatd", card: { file: "CURRENT.md", maxLines: 60 } }));
  for (const key of ["budgets", "coverage", "hidden", "core", "version", "code"]) assert.equal(out[key].level, "aid", key);
  assert.deepEqual(out.budgets.codes, ["budget-loosened"]);
  for (const key of ["mode", "left"]) assert.ok(out[key].notes.some((one) => /autonomy is not valid/.test(one)), key);
  // N reads autonomy too: an aid that compares nothing, and says why (W13).
  assert.deepEqual([out.n.level, out.n.codes], ["aid", []]);
  assert.ok(out.n.notes.some((one) => /autonomy is not valid/.test(one)), out.n.notes.join("\n"));
});

test("under delegated mode with a base profile that is not usable, the floors note as gates, and the version is still judged", async () => {
  const { version, ...unversioned } = PROFILE.core;
  // The base's only profile is not JSON, so there is no earlier usable one to take.
  const out = await run(() => ({ ...PROFILE, core: unversioned }), { base: null, files: { "docaxioms.json": "{ not json" } });
  for (const key of ["budgets", "coverage", "core", "code"]) {
    assert.deepEqual([out[key].codes, out[key].level], [[], "gate"], key);
    assert.ok(out[key].notes.length, key);
  }
  assert.deepEqual(out.version.codes, ["core-version-missing"]);
  // N is not worked out without a usable base profile: a gate that only notes (W13).
  assert.deepEqual([out.n.level, out.n.codes], ["gate", []]);
  assert.ok(out.n.notes.some((one) => /no usable docaxioms\.json/.test(one)), out.n.notes.join("\n"));
});

test("floor 6's notes are said once: with the protected row when compared, with both when nothing was", async () => {
  // The base's last profile is not JSON, so the one before it is taken, with a note.
  let out = await run(({ put, git }) => {
    git("switch", "-q", "main");
    put("docaxioms.json", "{ not json");
    git("commit", "-qam", "broken");
    git("switch", "-q", "work");
    git("merge", "-q", "main");
  });
  assert.ok(out.hidden.notes.length, "the protected row has a note");
  assert.deepEqual(out.unread.notes, []);
  out = await run(() => PROFILE, { git: false });
  assert.ok(out.hidden.notes.length && out.unread.notes.length);
});

// --- Round 2 ---------------------------------------------------------------------------------------------------------

test("leaving a mode from a base whose profile is not usable is not known: a note", async () => {
  const out = await run(() => direct, { base: null, files: { "docaxioms.json": "{ not json" } });
  assert.deepEqual(out.left.codes, []);
  assert.ok(out.left.notes.some((one) => /no usable docaxioms\.json/.test(one)), out.left.notes.join("\n"));
});

test("same batch: the card's caps reach the card, an exempt member reaches what it exempts, and a setting of unknown reach is the owner's", async () => {
  const relax = (line, profile, edit) => ({ swap, put }) => {
    swap("docs/decisions.md", DELEGATION, DELEGATION + row("D-7", "agent (D-1)"));
    put("docs/design.md", design("delegated", `D-7 lets it through.\n\n${block(line)}`));
    edit(put);
    return profile;
  };
  const files = { "pkg/AGENTS.md": "# Agents\n" };
  const card = JSON.stringify({ set: "card.maxChars", template: 3500, now: 5000 });
  const capped = { ...PROFILE, card: { file: "CURRENT.md", maxLines: 45, maxChars: 5000 } };
  const base = { ...PROFILE, card: { file: "CURRENT.md", maxLines: 45, maxChars: 4000 } };
  let out = await run(relax(card, capped, (put) => put("CURRENT.md", "# Now, changed\n")), { base, files });
  assert.deepEqual(out.batch.codes, ["same-batch-relaxed"]);
  assert.match(out.batch.messages[0], /in a change of its own/);
  out = await run(relax(card, capped, (put) => put("docs/a.md", "# A, changed\n")), { base, files });
  assert.deepEqual(out.batch.codes, []);
  const budgets = [{ files: ["**/AGENTS.md"], maxLines: 100, maxChars: 6000 }];
  const exempt = JSON.stringify({ set: "budgets.exempt", files: "**/AGENTS.md", now: "pkg/AGENTS.md" });
  const withExempt = { ...PROFILE, budgets: [{ ...budgets[0], exempt: ["pkg/AGENTS.md"] }] };
  out = await run(relax(exempt, withExempt, (put) => put("pkg/AGENTS.md", "# Agents, changed\n")), { base: { ...PROFILE, budgets }, files });
  assert.deepEqual(out.batch.codes, ["same-batch-relaxed"]);
  out = await run(relax(exempt, withExempt, (put) => put("docs/a.md", "# A, changed\n")), { base: { ...PROFILE, budgets }, files });
  assert.deepEqual(out.batch.codes, []);
  // Unknown reach: the message gives the owner's way only.
  out = await run(({ swap, put }) => {
    swap("docs/decisions.md", DELEGATION, DELEGATION + row("D-7", "agent (D-1)"));
    put("docs/design.md", design("delegated", `D-7 adds an entry.\n\n${block(JSON.stringify({ set: "entries", template: null, now: "docs/a.md" }))}`));
    return { ...PROFILE, entries: ["README.md", "docs/a.md"] };
  });
  assert.match(out.batch.messages[0], /only the owner records it/);
});

test("the checks that run only under balanced or delegated mode are aids under direct mode, where they find nothing", async () => {
  const out = await run(() => direct, { base: direct });
  for (const key of ["exemptions", "roles", "batch"]) assert.deepEqual([out[key].level, out[key].codes], ["aid", []], key);
});

// --- W13: N as a gate ----------------------------------------------------------------------------------------------

const TIGHTER = JSON.stringify({ set: "card.maxLines", template: 45, now: 50 });
const at60 = (profile) => ({ ...profile, card: { file: "CURRENT.md", maxLines: 60 } });
const at50 = (profile) => ({ ...profile, card: { file: "CURRENT.md", maxLines: 50 } });
const modeFiles = (mode) => (mode === "balanced" ? { "docs/design.md": design("balanced") } : {});

test("N alone: a value tightened since the base but still looser than the template, not recorded, fails under balanced and delegated, and is an aid under direct", async () => {
  for (const [mode, profile] of [["delegated", PROFILE], ["balanced", as("balanced")], ["direct", direct]]) {
    const out = await run(() => at50(profile), { base: at60(profile), files: modeFiles(mode), withOnboard: true });
    assert.deepEqual([out.n.level, out.n.codes], [mode === "direct" ? "aid" : "gate", ["difference-unrecorded"]], mode);
    // No floor is weakened: the failure comes from N alone, in check and in onboard.
    assert.deepEqual(failing(out.results), mode === "direct" ? [] : [CHECKS.n], mode);
    assert.equal(out.onboard.failing.some((one) => one.message.startsWith(`${CHECKS.n}:`)), mode !== "direct", mode);
  }
});

test("N recorded: by the owner in every mode; by the agent under the delegation only under delegated mode", async () => {
  // Under direct mode the owner's row records it as well, and N is an aid.
  const plain = await run(({ swap, put }) => {
    swap("docs/decisions.md", DELEGATION, DELEGATION + row("D-7", "owner"));
    put("docs/design.md", design("delegated", `D-7 tightens the card.\n\n${block(TIGHTER)}`));
    return at50(direct);
  }, { base: at60(direct) });
  assert.deepEqual([plain.n.level, plain.n.codes], ["aid", []]);
  const recordedBy = (mode, by) => ({ swap, put }) => {
    swap("docs/decisions.md", DELEGATION, DELEGATION + row("D-7", by));
    put("docs/design.md", design(mode, `D-7 tightens the card.\n\n${block(TIGHTER)}`));
    return at50(mode === "balanced" ? as("balanced") : PROFILE);
  };
  for (const mode of ["delegated", "balanced"]) {
    const base = at60(mode === "balanced" ? as("balanced") : PROFILE);
    const owner = await run(recordedBy(mode, "owner"), { base, files: modeFiles(mode) });
    assert.deepEqual([owner.n.codes, failing(owner.results)], [[], []], mode);
    const agent = await run(recordedBy(mode, "agent (D-1)"), { base, files: modeFiles(mode) });
    if (mode === "delegated") assert.deepEqual([agent.n.codes, failing(agent.results)], [[], []], mode);
    else {
      // Under balanced the agent records no relaxation: the line stays in N, and the By rules name the row.
      assert.deepEqual([agent.n.level, agent.n.codes], ["gate", ["difference-unrecorded"]]);
      assert.ok(failing(agent.results).includes(CHECKS.n));
      assert.ok(agent.rules.codes.includes("decision-agent-relaxes"));
      assert.ok(agent.rules.messages.some((message) => message.includes('{"now":50,"set":"card.maxLines","template":45}')));
    }
  }
});

test("N accepts a base decision with an earlier template value even when its landing is refreshed", async () => {
  const landing = (line) => design("delegated", `D-7 tightens the card.\n\n${block(line)}`);
  const files = {
    "docs/decisions.md": table(row("D-7", "owner")),
    "docs/design.md": landing('{"set":"card.maxLines","template":40,"now":50}'),
  };
  for (const refresh of [false, true]) {
    const out = await run(({ put }) => {
      if (refresh) put("docs/design.md", landing(TIGHTER));
      return at50(PROFILE);
    }, { base: at60(PROFILE), files });
    assert.deepEqual(out.n.codes, []);
  }
});

test("a removed member and the presence of template are part of a confirmation", async () => {
  const removed = ['{"set":"entries","template":"README.md","now":null}', '{"set":"pathPrefixes","template":"docs/","now":null}'];
  const pendingWith = (...lines) => run(() => ({ ...PROFILE, entries: ["AGENTS.md"], pathPrefixes: ["src/"] }), {
    files: { "docs/design.md": design().replace(block(MODE("delegated")), block(...lines)) },
    withOnboard: true,
  });
  const right = await pendingWith(MODE("delegated"), ...removed);
  for (const line of removed) assert.ok(!right.onboard.pending.includes(line), line);
  const out = await pendingWith(
    '{"set":"autonomy","template":null,"now":"delegated"}',
    '{"set":"entries","template":"AGENTS.md","now":null}',
    '{"set":"pathPrefixes","template":"src/","now":null}',
  );
  assert.ok(out.onboard.pending.includes(MODE("delegated")));
  for (const line of removed) assert.ok(out.onboard.pending.includes(line), line);
});

test("N under delegated: a row of the base does not record a line put under its landing in this change", async () => {
  const out = await run(({ put }) => {
    put("docs/design.md", design("delegated").replace(`${block(MODE("delegated"))}`, block(MODE("delegated"), TIGHTER)));
    return at50(PROFILE);
  }, { base: at60(PROFILE) });
  assert.deepEqual([out.n.level, out.n.codes], ["gate", ["difference-unrecorded"]]);
  assert.ok(out.n.notes.some((one) => one.startsWith("D-1:") && one.includes(TIGHTER)), out.n.notes.join("\n"));
});

test("N does not raise what was pending at the base, also a line of the agent once its delegation is gone", async () => {
  // Pending at the base, and still pending.
  // These two hold what W6 and W11 already give, now under the gate.
  let out = await run(() => at60(PROFILE), { base: at60(PROFILE), withOnboard: true });
  assert.deepEqual([out.n.level, out.n.codes, failing(out.results)], ["gate", [], []]);
  assert.ok(out.onboard.pending.includes(JSON.stringify({ set: "card.maxLines", template: 45, now: 60 })));
  // The agent recorded a line under delegated mode; the owner now sets balanced, so the line goes back to pending.
  const LOOSER = JSON.stringify({ set: "card.maxLines", template: 45, now: 60 });
  const files = {
    "docs/decisions.md": table(row("D-7", "agent (D-1)")),
    "docs/design.md": design("delegated", `D-7 loosens the card.\n\n${block(LOOSER)}`),
  };
  out = await run(({ swap, put }) => {
    swap("docs/decisions.md", DELEGATION, row("D-1", "owner", "superseded by D-8", "[design](design.md#mode)") + row("D-8", "owner", "active", "[design](design.md#other)"));
    put("docs/design.md", design("delegated", `D-7 loosens the card.\n\n${block(LOOSER)}`, `D-8 sets balanced.\n\n${block(MODE("balanced"))}`));
    return at60(as("balanced"));
  }, { base: at60(PROFILE), files, withOnboard: true });
  assert.deepEqual([out.n.level, out.n.codes], ["gate", []]);
  assert.ok(!failing(out.results).includes(CHECKS.n));
  assert.ok(out.onboard.pending.includes(LOOSER));
});

test("N under delegated mode in a first onboarding or without a base only says why it was not worked out", async () => {
  const first = await run(() => at50(PROFILE), { base: null });
  assert.deepEqual([first.n.level, first.n.codes], ["gate", []]);
  assert.ok(first.n.notes.some((one) => /first onboarding/.test(one)), first.n.notes.join("\n"));
  const none = await run(() => at50(PROFILE), { git: false });
  assert.deepEqual([none.n.level, none.n.codes], ["gate", []]);
  assert.ok(none.n.notes.some((one) => /which differences from the template are new was not worked out/.test(one)), none.n.notes.join("\n"));
});

test("N's level follows the mode now, not the base's: entering balanced is a gate, leaving to direct an aid", async () => {
  // The base is direct, and the owner's D-1 already records balanced there; what the base had pending stays so.
  const files = { "docs/design.md": design("balanced") };
  let out = await run(() => at60(as("balanced")), { base: at60(direct), files });
  assert.deepEqual([out.n.level, out.n.codes, failing(out.results)], ["gate", [], []]);
  out = await run(() => at50(as("balanced")), { base: at60(direct), files });
  assert.deepEqual([out.n.level, out.n.codes], ["gate", ["difference-unrecorded"]]);
  assert.match(out.n.messages[0], /card\.maxLines/);
  // The mode line itself is recorded only by a row whose By is written owner, and its message offers no agent row.
  const unwritten = { "docs/design.md": design("balanced"), "docs/decisions.md": table().replace(DELEGATION, row("D-1", "", "active", "[design](design.md#mode)")) };
  out = await run(() => as("balanced"), { base: direct, files: unwritten });
  assert.deepEqual([out.n.level, out.n.codes], ["gate", ["difference-unrecorded"]]);
  assert.match(out.n.messages[0], /"set":"autonomy"/);
  assert.doesNotMatch(out.n.messages[0], /row of the agent/);
  // Leaving delegated for direct: N is an aid again.
  out = await run(() => at50(direct), { base: at60(PROFILE) });
  assert.deepEqual([out.n.level, out.n.codes], ["aid", ["difference-unrecorded"]]);
  assert.ok(!failing(out.results).includes(CHECKS.n));
});
