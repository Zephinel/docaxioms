// Invariant A (mode-agreed §3): every current document of the base is still read, or retired into history; and the
// core version of the base is kept and does not go down.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";
import { semver, semverOrder } from "../src/project.mjs";

const KEPT = "a current document of the base is still read, or retired into history, or left out by a decision of the owner";
const VERSION = "the core version of the base is kept and does not go down, and under balanced or delegated mode it is set";
const LOG = "a log keeps its head and its earlier records, adding new ones after or before them";

const PROFILE = {
  entries: ["README.md"],
  history: { dir: "docs/old", banner: "OLD", erratum: "## Erratum ", base: "main" },
};
const FILES = {
  "README.md": "# p\n\n[a](docs/a.md) [b](docs/b.md)\n",
  "docs/a.md": "# A\n",
  "docs/b.md": "# B\n",
  "docs/old/o.md": "# O\n\nOLD\n",
  "CLAUDE.md": "@AGENTS.md\n",
  "AGENTS.md": "# Agents\n",
};

/**
 * A repository whose base (main) holds `files` and `base` as its profile; `change` edits a branch from it, and the
 * profile it returns (or `base`) is the one checked. Returns the two checks' codes, notes and counts.
 */
async function run(change = () => {}, options = {}) {
  // `base: undefined` is a base without docaxioms.json, not the default.
  const { files = {} } = options;
  const base = Object.hasOwn(options, "base") ? options.base : PROFILE;
  const root = mkdtempSync(join(tmpdir(), "docaxioms-invariant-"));
  try {
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    const drop = (file) => unlinkSync(join(root, file));
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    // A file or profile given as undefined is not in the base.
    for (const [file, text] of Object.entries({ ...FILES, ...(base && { "docaxioms.json": JSON.stringify(base) }), ...files })) if (text !== undefined) put(file, text);
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("switch", "-qc", "work");
    const profile = change({ put, drop, git, root }) ?? base;
    put("docaxioms.json", JSON.stringify(profile));
    const results = await check(root, profile);
    const pick = (name) => {
      const one = results.find((result) => result.name === name);
      assert.deepEqual(one.errors, []);
      assert.equal(one.level, name === KEPT || (name === VERSION && profile.autonomy && profile.autonomy !== "direct") ? "gate" : "aid");
      return { codes: one.findings.map((finding) => `${finding.code} ${finding.file}`), notes: one.notes, checked: one.checked };
    };
    const kept = pick(KEPT);
    return {
      kept, version: pick(VERSION), log: pick(LOG),
      messages: results.find((result) => result.name === KEPT).findings.map((one) => one.message),
      protectedRead: results.find((one) => one.name.startsWith("no protected document")),
      differences: results.find((one) => one.name.startsWith("a difference from the template")),
    };
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test("every current document of the base is looked at; history files and what ignore leaves out are not", async () => {
  const { kept } = await run(() => {}, { files: { "vendor/v.md": "# V\n" }, base: { ...PROFILE, ignore: ["vendor"] } });
  assert.deepEqual(kept.codes, []);
  assert.deepEqual(kept.notes, []);
  // README.md, AGENTS.md, CLAUDE.md, docs/a.md, docs/b.md.
  assert.equal(kept.checked, 5);
});

test("a current document deleted without being retired is named", async () => {
  const { kept } = await run(({ drop }) => { drop("docs/a.md"); });
  assert.deepEqual(kept.codes, ["current-doc-deleted docs/a.md"]);
});

test("a document retired into history, under any folder of it, with the same name, is kept", async () => {
  const { kept } = await run(({ drop, put }) => { drop("docs/a.md"); put("docs/old/2026/a.md", "# A\n\nOLD\n"); });
  assert.deepEqual(kept.codes, []);
});

test("a history file of that name the base already had is not a retirement", async () => {
  const { kept } = await run(({ drop }) => { drop("docs/a.md"); }, { files: { "docs/old/a.md": "# old A\n\nOLD\n" } });
  assert.deepEqual(kept.codes, ["current-doc-deleted docs/a.md"]);
});

test("a history file of that name the checks do not read is not a retirement", async () => {
  const { kept } = await run(({ drop, put }) => {
    drop("docs/a.md");
    put("docs/old/a.md", "# A\n\nOLD\n");
    put(".gitignore", "docs/old/a.md\n");
  });
  assert.deepEqual(kept.codes, ["current-doc-deleted docs/a.md"]);
});

function ignored(file, folder, by, autonomy = "direct", remove = false) {
  return run(({ put, drop }) => {
    if (remove) drop(file);
    const decisions = { file: "decisions.md", id: "D-" };
    const allow = (set, now) => `\`\`\`docaxioms-allow\n${JSON.stringify({ set, now })}\n\`\`\``;
    put("README.md", `# p\n\n## Mode\n\nD-1\n\n${allow("autonomy", autonomy)}\n\n## Ignore\n\nD-2\n\n${allow("ignore", folder)}\n`);
    put("decisions.md", [
      "| Id | Asked | Decided | Status | Landing | By |",
      "|---|---|---|---|---|---|",
      `| D-1 | Mode | ${autonomy} | active | [mode](README.md#mode) | owner |`,
      by ? `| D-2 | Samples | Ignore | active | [ignore](README.md#ignore) | ${by} |` : "",
    ].join("\n"));
    return { ...PROFILE, autonomy, decisions, ignore: [folder] };
  }, { files: { [file]: "# Sample\n" } });
}

test("only an owner's decision can leave vendor out of the base comparison", async () => {
  const file = "vendor/README.md";
  const pending = await ignored(file, "vendor");
  assert.deepEqual(pending.kept.codes, ["current-doc-unread vendor/README.md"]);
  assert.match(pending.messages[0], /have a decision of the owner record that line/);
  assert.deepEqual((await ignored(file, "vendor", "owner")).kept.codes, []);
  const agent = await ignored(file, "vendor", "agent (D-1)", "delegated");
  assert.ok(agent.differences.checked > 0);
  assert.ok(!agent.differences.problems.some((message) => message.includes('"vendor"')));
  assert.deepEqual(agent.kept.codes, pending.kept.codes);
});

test("deleting ignored samples needs the owner's decision too", async () => {
  const samples = (by) => ignored("test/samples/a.md", "test/samples", by, "direct", true);
  assert.deepEqual((await samples("owner")).kept.codes, []);
  const pending = await samples();
  assert.deepEqual(pending.kept.codes, ["current-doc-deleted test/samples/a.md"]);
  assert.match(pending.messages[0], /have a decision of the owner record that line/);
});

test("under balanced or delegated, an owner can leave vendor out of the base comparison, but not what reachable matches", async () => {
  const api = (autonomy, remove) => ignored("docs/api/README.md", "docs/api", "owner", autonomy, remove);
  const { kept, protectedRead } = await api("balanced");
  assert.deepEqual(kept.codes, ["current-doc-unread docs/api/README.md"]);
  assert.equal(protectedRead.level, "gate");
  assert.deepEqual(protectedRead.findings.map((one) => one.code), ["protected-ignored"]);
  // Floor 6 looks only at what is still there, so this gate alone sees the document deleted in the same change.
  for (const autonomy of ["balanced", "delegated"]) {
    assert.deepEqual((await api(autonomy, true)).kept.codes, ["current-doc-deleted docs/api/README.md"]);
  }
  for (const remove of [false, true]) assert.deepEqual((await api("direct", remove)).kept.codes, []);
  assert.deepEqual((await ignored("vendor/README.md", "vendor", "owner", "balanced")).kept.codes, []);
});

test("only root dot folders outside the base's reachable pattern are tools' own", async () => {
  const files = { ".claude/commands/release.md": "", ".changeset/x.md": "", ".github/docs/setup.md": "", ".docs/a.md": "", ".root.md": "" };
  const { kept } = await run(({ drop }) => {
    Object.keys(files).forEach(drop);
    return PROFILE;
  }, { files, base: { ...PROFILE, init: { docs: ".docs" }, reachable: "^([.]github/docs|[.]docs)/" } });
  assert.deepEqual(kept.codes, ["current-doc-deleted .docs/a.md", "current-doc-deleted .github/docs/setup.md", "current-doc-deleted .root.md"]);
});

test("a current document put under ignore, or untracked and ignored by git, is no longer read and is named", async () => {
  const ignored = await run(() => ({ ...PROFILE, ignore: ["docs/a.md"] }));
  assert.deepEqual(ignored.kept.codes, ["current-doc-unread docs/a.md"]);
  const untracked = await run(({ git, put }) => { git("rm", "-q", "--cached", "docs/b.md"); put(".gitignore", "docs/b.md\n"); });
  assert.deepEqual(untracked.kept.codes, ["current-doc-unread docs/b.md"]);
});

test("a current document now under the core's folder is no longer read", async () => {
  const { kept } = await run(() => ({ ...PROFILE, core: { dir: "docs" } }), { files: { "docs/a.md": "# A\n" } });
  assert.ok(kept.codes.includes("current-doc-unread docs/a.md"), JSON.stringify(kept.codes));
});

test("removing the root CLAUDE.md is no finding; another CLAUDE.md is a document like any other", async () => {
  const root = await run(({ drop }) => { drop("CLAUDE.md"); });
  assert.deepEqual(root.kept.codes, []);
  const nested = await run(({ drop }) => { drop("docs/CLAUDE.md"); }, { files: { "docs/CLAUDE.md": "@../AGENTS.md\n" } });
  assert.deepEqual(nested.kept.codes, ["current-doc-deleted docs/CLAUDE.md"]);
});

test("without a history role nothing is compared, and a note says so", async () => {
  const { history, ...bare } = PROFILE;
  const { kept } = await run(({ drop }) => { drop("docs/a.md"); }, { base: bare });
  assert.deepEqual(kept.codes, []);
  assert.equal(kept.checked, 0);
  assert.match(kept.notes.join("\n"), /sets no history/);
});

test("the base's own profile says which files were current documents", async () => {
  // docs/a.md was ignored at the base, so it was no current document then, and deleting it is no finding.
  const { kept } = await run(({ drop }) => { drop("docs/a.md"); return PROFILE; }, { base: { ...PROFILE, ignore: ["docs/a.md"] } });
  assert.deepEqual(kept.codes, []);
});

test("losing a current document fails in every mode", async () => {
  for (const autonomy of ["direct", "balanced", "delegated"]) {
    const { kept } = await run(({ drop }) => { drop("docs/a.md"); return { ...PROFILE, autonomy, ignore: ["docs/b.md"] }; });
    assert.deepEqual(kept.codes, ["current-doc-deleted docs/a.md", "current-doc-unread docs/b.md"]);
  }
});

test("a first onboarding cannot establish which documents were current", async () => {
  const { kept } = await run(({ drop }) => { drop("docs/a.md"); return PROFILE; }, { base: undefined });
  assert.deepEqual([kept.codes, kept.checked], [[], 0]);
  assert.match(kept.notes.join("\n"), /first onboarding/);
});

test("a file init renamed is kept under its new name", async () => {
  const { kept } = await run(({ drop, put }) => {
    drop("docs/b.md");
    put("docs/b.transition.md", "# B\n");
    return { ...PROFILE, init: { docs: "docs", replaced: { "docs/b.md": "docs/b.transition.md" } } };
  });
  assert.deepEqual(kept.codes, []);
});

test("without a baseline nothing is compared, and the note says why", async () => {
  const { kept, version } = await run(() => ({ ...PROFILE, history: { ...PROFILE.history, base: "nowhere" } }));
  assert.equal(kept.checked, 0);
  assert.equal(version.checked, 0);
  assert.match(kept.notes.join("\n"), /nowhere/);
  assert.match(version.notes.join("\n"), /nowhere/);
});

test("the core version of the base may not be removed or go down; moving forward passes", async () => {
  const at = (version) => ({ ...PROFILE, core: { ...(version !== undefined && { version }) } });
  const from = (was, now) => run(() => at(now), { base: at(was) }).then(({ version }) => version);
  assert.deepEqual((await from("1.2.0", "1.2.1")).codes, []);
  assert.deepEqual((await from("1.2.0", "1.2.0")).codes, []);
  assert.deepEqual((await from("1.2.0-rc.1", "1.2.0")).codes, []);
  assert.deepEqual((await from("1.2.0", "1.1.9")).codes, ["core-version-lowered docaxioms.json"]);
  assert.deepEqual((await from("1.2.0", "1.2.0-rc.9")).codes, ["core-version-lowered docaxioms.json"]);
  assert.deepEqual((await from("0.1.0-alpha.10", "0.1.0-alpha.9")).codes, ["core-version-lowered docaxioms.json"]);
  assert.deepEqual((await from("1.2.0", undefined)).codes, ["core-version-removed docaxioms.json"]);
  assert.deepEqual((await from("1.2.0", "latest")).codes, ["core-version-lowered docaxioms.json"]);
  // Nothing to keep when the base has no version.
  const none = await from(undefined, "0.1.0");
  assert.deepEqual([none.codes, none.checked], [[], 0]);
});

test("a core version that is not valid now is unknown, not removed", async () => {
  const { version } = await run(() => ({ ...PROFILE, core: { version: 7 } }), { base: { ...PROFILE, core: { version: "1.0.0" } } });
  assert.deepEqual(version.codes, []);
  assert.match(version.notes.join("\n"), /not valid/);
});

test("SemVer precedence follows the specification, pre-release identifiers included", () => {
  const order = ["1.0.0-alpha", "1.0.0-alpha.1", "1.0.0-alpha.beta", "1.0.0-beta", "1.0.0-beta.2", "1.0.0-beta.11", "1.0.0-rc.1", "1.0.0", "1.0.1", "1.1.0", "2.0.0"];
  for (let index = 1; index < order.length; index += 1) {
    assert.ok(semverOrder(semver(order[index - 1]), semver(order[index])) < 0, `${order[index - 1]} < ${order[index]}`);
    assert.ok(semverOrder(semver(order[index]), semver(order[index - 1])) > 0, `${order[index]} > ${order[index - 1]}`);
  }
  assert.equal(semverOrder(semver("1.0.0+build.1"), semver("1.0.0+build.2")), 0);
  assert.ok(semverOrder(semver("1.9.0"), semver("1.10.0")) < 0, "numbers, not text");
  for (const bad of ["1.0", "01.0.0", "1.0.0-", "1.0.0-01", "v1.0.0", ""]) assert.equal(semver(bad), undefined, bad);
});

test("only a Markdown file in history retires a document", async () => {
  const profile = { ...PROFILE, init: { docs: "docs", replaced: { "docs/a.md": "docs/a.txt" } } };
  const { kept } = await run(({ drop, put }) => { drop("docs/a.md"); put("docs/old/a.txt", "A\n"); return profile; }, { base: profile });
  assert.deepEqual(kept.codes, ["current-doc-deleted docs/a.md"]);
});

test("a path where a link, a folder, or a link out of the repository stands now is there but unread, not deleted", async () => {
  const broken = await run(({ drop, root }) => { drop("docs/a.md"); symlinkSync("missing.md", join(root, "docs/a.md")); });
  assert.deepEqual(broken.kept.codes, ["current-doc-unread docs/a.md"]);
  const folder = await run(({ drop, put }) => { drop("docs/a.md"); put("docs/a.md/x.txt", "x\n"); });
  assert.deepEqual(folder.kept.codes, ["current-doc-unread docs/a.md"]);
  const outside = mkdtempSync(join(tmpdir(), "docaxioms-outside-"));
  try {
    writeFileSync(join(outside, "a.md"), "# A\n");
    writeFileSync(join(outside, "b.md"), "# B\n");
    const away = await run(({ root }) => { rmSync(join(root, "docs/a.md")); rmSync(join(root, "docs/b.md")); rmSync(join(root, "docs/old"), { recursive: true }); rmSync(join(root, "docs"), { recursive: true }); symlinkSync(outside, join(root, "docs")); });
    assert.deepEqual(away.kept.codes, ["current-doc-unread docs/a.md", "current-doc-unread docs/b.md"]);
  } finally { rmSync(outside, { recursive: true, force: true }); }
});

test("a file init renamed and no longer read is named with its new path", async () => {
  const profile = { ...PROFILE, init: { docs: "docs", replaced: { "docs/b.md": "docs/b.transition.md" } } };
  const out = await run(({ git }) => { git("mv", "docs/b.md", "docs/b.transition.md"); return { ...profile, ignore: ["docs/b.transition.md"] }; }, { base: profile });
  const [message] = out.messages;
  assert.deepEqual(out.kept.codes, ["current-doc-unread docs/b.md"]);
  assert.match(message, /docs\/b\.md \(renamed by init to docs\/b\.transition\.md\)/);
});

test("a setting the check reads that is not valid is unknown: history, init.replaced, and in a first onboarding ignore", async () => {
  const history = await run(({ drop }) => { drop("docs/a.md"); return { ...PROFILE, history: { ...PROFILE.history, dir: "docs/old/" } }; });
  assert.deepEqual(history.kept.codes, []);
  assert.match(history.kept.notes.join("\n"), /^history is not valid/);
  const replaced = await run(({ drop }) => { drop("docs/a.md"); return { ...PROFILE, init: { docs: "docs", replaced: { "docs/a.md": 3 } } }; });
  assert.deepEqual([replaced.kept.codes, replaced.kept.checked], [[], 0]);
  assert.match(replaced.kept.notes.join("\n"), /init\.replaced is not valid/);
  const ignore = await run(({ drop }) => { drop("docs/a.md"); return { ...PROFILE, ignore: "docs/a.md" }; }, { base: undefined });
  assert.deepEqual([ignore.kept.codes, ignore.kept.checked], [[], 0]);
  assert.match(ignore.kept.notes.join("\n"), /ignore is not valid/);
});

test("history.base not valid: the base is not known, and neither check compares with origin/main instead", async () => {
  const out = await run(({ drop, git }) => {
    git("update-ref", "refs/remotes/origin/main", "main");
    drop("docs/a.md");
    return { ...PROFILE, log: "docs/log.md", history: { ...PROFILE.history, base: "" } };
  });
  for (const one of [out.kept, out.version, out.log]) {
    assert.equal(one.checked, 0);
    assert.match(one.notes.join("\n"), /the history setting is not valid/);
  }
});

test("a core version set to null, or a core set to null, is removed; a core that is not valid is named in the note", async () => {
  const base = { ...PROFILE, core: { version: "1.2.0" } };
  assert.deepEqual((await run(() => ({ ...PROFILE, core: { version: null } }), { base })).version.codes, ["core-version-removed docaxioms.json"]);
  assert.deepEqual((await run(() => ({ ...PROFILE, core: null }), { base })).version.codes, ["core-version-removed docaxioms.json"]);
  const dir = await run(() => ({ ...PROFILE, core: { dir: "core/", version: "1.2.0" } }), { base });
  assert.deepEqual(dir.version.codes, []);
  assert.deepEqual(dir.version.notes, ["core is not valid now, so whether core.version went down was not compared"]);
  // A real comparison looked at one version.
  assert.equal((await run(() => base, { base })).version.checked, 1);
});

test("an unusable base profile cannot prove a deletion, even with an older usable profile", async () => {
  for (const older of [false, true]) {
    const { kept } = await run(({ drop, put, git }) => {
      put("docaxioms.json", "{ broken");
      git("commit", "-qam", "broken profile");
      git("branch", "-f", "main", "HEAD");
      drop("docs/a.md");
      return PROFILE;
    }, { base: older ? PROFILE : { ignore: 1 } });
    assert.deepEqual([kept.codes, kept.checked], [[], 0]);
    assert.match(kept.notes.join("\n"), /not usable/);
  }
});

test("notes about the base's decision rows are not this check's", async () => {
  const profile = { ...PROFILE, decisions: { file: "docs/decisions.md", id: "D-" } };
  const { kept, version } = await run(() => profile, { base: profile });
  assert.deepEqual([kept.notes, version.notes], [[], ["the base sets no core.version, so there is no core version to keep"]]);
});

test("empty or copied text names no rename: only the path and a history file decide", async () => {
  const empty = await run(({ drop, put }) => { drop("docs/a.md"); put("docs/todo.md", "\n"); }, { files: { "docs/a.md": "" } });
  assert.deepEqual(empty.kept.codes, ["current-doc-deleted docs/a.md"]);
  const copied = await run(({ put }) => { put("docs/copy.md", "# A\n"); return { ...PROFILE, ignore: ["docs/a.md"] }; });
  assert.deepEqual(copied.kept.codes, ["current-doc-unread docs/a.md"]);
  assert.deepEqual(copied.kept.notes, []);
});

test("a same-named history file the base had elsewhere does not stop a new one from retiring the document", async () => {
  const { kept } = await run(({ drop, put }) => { drop("docs/a.md"); put("docs/old/2021/a.md", "# A\n\nOLD\n"); }, { files: { "docs/old/2020/a.md": "# older A\n\nOLD\n" } });
  assert.deepEqual(kept.codes, []);
});

test("an agent file made into a link that a tool still loads is still read", async () => {
  const { kept } = await run(({ drop, root }) => { drop("docs/CLAUDE.md"); symlinkSync("../AGENTS.md", join(root, "docs/CLAUDE.md")); }, { files: { "docs/CLAUDE.md": "# Docs agents\n" } });
  assert.deepEqual(kept.codes, []);
  // A link that no tool loads is there but not read.
  const other = await run(({ drop, root }) => { drop("docs/b.md"); symlinkSync("a.md", join(root, "docs/b.md")); });
  assert.deepEqual(other.kept.codes, ["current-doc-unread docs/b.md"]);
});

test("a base profile that is not usable is said in the notes of both checks", async () => {
  const { kept, version } = await run(() => PROFILE, { base: undefined, files: { "docaxioms.json": "{ broken" } });
  for (const one of [kept, version]) assert.match(one.notes.join("\n"), /docaxioms\.json at the base is not usable/);
});

test("a base that sets no core.version is said in the note", async () => {
  const { version } = await run();
  assert.deepEqual([version.notes, version.checked], [["the base sets no core.version, so there is no core version to keep"], 0]);
});

test("history.base not valid: the history gate and the code-to-docs aid do not compare with origin/main either", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-invariant-"));
  try {
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    mkdirSync(join(root, "docs/old"), { recursive: true });
    writeFileSync(join(root, "README.md"), "# p\n");
    writeFileSync(join(root, "docs/old/o.md"), "# O\n\nOLD\n");
    writeFileSync(join(root, "a.py"), "x = 1\n");
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("update-ref", "refs/remotes/origin/main", "main");
    writeFileSync(join(root, "docs/old/o.md"), "# O, rewritten\n\nOLD\n");
    writeFileSync(join(root, "a.py"), "x = 2\n");
    const profile = { entries: ["README.md"], codeExtensions: [".py"], history: { dir: "docs/old", banner: "OLD", erratum: "## E ", base: "" }, codeToDocs: [{ code: "*.py", docs: "README.md" }] };
    const results = await check(root, profile);
    for (const name of ["a history file changes only in link targets, or grows by a dated erratum", "code changed, but the documents mapped to it did not"]) {
      const one = results.find((result) => result.name === name);
      assert.deepEqual(one.findings, [], name);
      assert.match(one.notes.join("\n"), /the history setting is not valid/, name);
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("judged by path: a document renamed is no longer at its path, and the message says to retire the old one", async () => {
  const out = await run(({ git }) => { git("mv", "docs/a.md", "docs/guide.md"); });
  assert.deepEqual(out.kept.codes, ["current-doc-deleted docs/a.md"]);
  assert.match(out.messages[0], /also when it was only renamed: the old path is retired/);
  assert.deepEqual(out.kept.notes, []);
});

test("a README.md retired as README.project.md, as the onboarding guide says, is retired", async () => {
  const { kept } = await run(({ git, put }) => {
    put("docs/old/onboarding/docs/README.project.md", "# Index\n\nOLD\n");
    git("rm", "-q", "docs/README.md");
  }, { files: { "docs/README.md": "# Index\n" } });
  assert.deepEqual(kept.codes, []);
});

test("a sparse checkout leaves a note for the absent document and still checks ordinary deletions", async () => {
  const { kept } = await run(({ git, drop }) => {
    git("sparse-checkout", "set", "--cone", "docs");
    git("update-index", "--assume-unchanged", "api/design.md");
    drop("docs/a.md");
  }, { files: { "api/design.md": "# API\n", "api/index.md": "# Index\n" } });
  assert.deepEqual(kept.codes, ["current-doc-deleted docs/a.md"]);
  assert.match(kept.notes.join("\n"), /api\/index\.md.*not checked out.*not compared/);
  assert.match(kept.notes.join("\n"), /api\/design\.md.*not checked out.*not compared/);
  assert.equal(kept.checked, 5);
});

test("a retirement under the name init gave counts once for the original name", async () => {
  const retire = ({ drop, put }) => {
    drop("docs/b.md");
    put("docs/old/b.transition.md", "# B\n\nOLD\n");
    return { ...PROFILE, init: { docs: "docs", replaced: { "docs/b.md": "docs/b.transition.md" } } };
  };
  assert.deepEqual((await run(retire)).kept.codes, []);
  const { kept, messages } = await run((project) => {
    project.drop("api/b.md");
    return retire(project);
  }, { files: { "api/b.md": "# API\n" } });
  assert.deepEqual(kept.codes, ["current-doc-deleted undefined"]);
  assert.match(messages[0], /api\/b\.md.*docs\/b\.md.*short by 1/);
});

test("a sparse checkout does not count a symbolic link in history as a retirement", async () => {
  const { kept } = await run(({ git, root, drop }) => {
    drop("docs/a.md");
    symlinkSync("o.md", join(root, "docs/old/a.md"));
    git("add", "-A");
    git("commit", "-qm", "link to history");
    git("sparse-checkout", "set", "--no-cone", "/*", "!/docs/old/");
  });
  assert.deepEqual(kept.codes, ["current-doc-deleted docs/a.md"]);
});

for (const other of [undefined, "api/other.md", "cli/design.md"]) {
  test(`a sparse checkout counts a committed retirement once${other ? ` with ${other} missing` : ""}`, async () => {
    const files = { "api/design.md": "# API\n" };
    if (other) files[other] = "# Other\n";
    const { kept, messages } = await run(({ git, put, drop }) => {
      drop("api/design.md");
      put("docs/old/design.md", "# API\n\nOLD\n");
      if (other) drop(other);
      git("add", "-A");
      git("commit", "-qm", "retire design");
      git("sparse-checkout", "set", "--no-cone", "/*", "!/docs/old/");
    }, { files });
    if (other === "cli/design.md") {
      assert.deepEqual(kept.codes, ["current-doc-deleted undefined"]);
      assert.match(messages[0], /api\/design\.md.*cli\/design\.md.*short by 1/);
    } else {
      assert.deepEqual(kept.codes, other ? ["current-doc-deleted api/other.md"] : []);
    }
    assert.equal(kept.notes.length, 1);
    assert.match(kept.notes[0], /docs\/old\/design\.md.*not checked out.*banner was not checked/);
  });
}

test("one retirement for two documents reports the shortfall without choosing a path", async () => {
  const files = { "api/design.md": "# API\n", "cli/design.md": "# CLI\n" };
  const change = ({ drop, put }) => {
    drop("api/design.md");
    drop("cli/design.md");
    put("docs/old/api/design.md", "# API\n\nOLD\n");
  };
  const { kept, messages } = await run(change, { files });
  assert.deepEqual(kept.codes, ["current-doc-deleted undefined"]);
  assert.match(messages[0], /api\/design\.md.*cli\/design\.md.*short by 1.*not known which/);
  const three = await run((project) => {
    change(project);
    project.drop("web/design.md");
  }, { files: { ...files, "web/design.md": "# Web\n" } });
  assert.deepEqual(three.kept.codes, ["current-doc-deleted undefined"]);
  assert.match(three.messages[0], /api\/design\.md.*cli\/design\.md.*web\/design\.md.*short by 2/);
  const both = await run((project) => {
    change(project);
    project.put("docs/old/cli/design.md", "# CLI\n\nOLD\n");
  }, { files });
  assert.deepEqual(both.kept.codes, []);
});

test("a README.project.md retirement can count under either name, once", async () => {
  const files = { "cli/README.project.md": "# CLI\n" };
  const change = ({ drop, put }) => {
    drop("README.md");
    drop("cli/README.project.md");
    put("docs/old/README.project.md", "# CLI\n\nOLD\n");
  };
  const one = await run(change, { files });
  assert.deepEqual(one.kept.codes, ["current-doc-deleted undefined"]);
  assert.match(one.messages[0], /README\.md.*cli\/README\.project\.md/);
  const original = await run(({ drop, put }) => {
    drop("README.md");
    drop("cli/README.project.md");
    put("docs/old/README.md", "# P\n\nOLD\n");
  }, { files });
  assert.deepEqual(original.kept.codes, ["current-doc-deleted undefined"]);
  assert.match(original.messages[0], /README\.md.*cli\/README\.project\.md.*short by 1.*with the banner, or put it back/);
  const both = await run((project) => {
    change(project);
    project.put("docs/old/README.md", "# P\n\nOLD\n");
  }, { files });
  assert.deepEqual(both.kept.codes, []);
});

test("the root CLAUDE.md holds no document: deleted, or a folder or a link now, it is no finding", async () => {
  const gone = await run(({ drop }) => { drop("CLAUDE.md"); drop("docs/CLAUDE.md"); }, { files: { "docs/CLAUDE.md": "@../AGENTS.md\n" } });
  assert.deepEqual(gone.kept.codes, ["current-doc-deleted docs/CLAUDE.md"]);
  const folder = await run(({ drop, put }) => { drop("CLAUDE.md"); put("CLAUDE.md/x.txt", "x\n"); });
  assert.deepEqual(folder.kept.codes, []);
});

test("the current ignore or core not valid is unknown, also when the base's profile is usable", async () => {
  const ignore = await run(() => ({ ...PROFILE, ignore: "docs/a.md" }));
  assert.deepEqual([ignore.kept.codes, ignore.kept.checked], [[], 0]);
  assert.match(ignore.kept.notes.join("\n"), /ignore is not valid/);
  const core = await run(() => ({ ...PROFILE, core: { dir: "docs/" } }));
  assert.deepEqual([core.kept.codes, core.kept.checked], [[], 0]);
  assert.match(core.kept.notes.join("\n"), /core is not valid/);
});

test("a first onboarding says so in both checks", async () => {
  const { kept, version } = await run(() => PROFILE, { base: undefined });
  assert.match(kept.notes.join("\n"), /first onboarding/);
  assert.deepEqual(version.notes, ["the base has no docaxioms.json, so there is no core version to keep"]);
});

test("a submodule in history named like a deleted document is a folder, not a retirement", async () => {
  const { kept } = await run(({ drop, put, root }) => {
    drop("docs/a.md");
    put("docs/old/a.md/inside.md", "x\n");
    const sub = (...args) => execFileSync("git", ["-C", join(root, "docs/old/a.md"), "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
    sub("init", "-q"); sub("add", "-A"); sub("commit", "-qm", "sub");
    execFileSync("git", ["-C", root, "update-index", "--add", "--cacheinfo", `160000,${sub("rev-parse", "HEAD").trim()},docs/old/a.md`]);
  });
  assert.deepEqual(kept.codes, ["current-doc-deleted docs/a.md"]);
});
