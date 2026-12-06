// Invariant A (mode-agreed §3): every current document of the base is still read, or retired into history; and the
// core version of the base is kept and does not go down. Both are aids until `retire` lands.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check, semver, semverOrder } from "../src/check.mjs";

const KEPT = "a current document of the base is still read, or retired into history";
const VERSION = "the core version of the base is kept and does not go down";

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
async function run(change = () => {}, { files = {}, base = PROFILE } = {}) {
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
    const profile = change({ put, drop, git }) ?? base;
    put("docaxioms.json", JSON.stringify(profile));
    const results = await check(root, profile);
    const pick = (name) => {
      const one = results.find((result) => result.name === name);
      assert.deepEqual(one.errors, []);
      assert.equal(one.level, "aid");
      return { codes: one.findings.map((finding) => `${finding.code} ${finding.file}`), notes: one.notes, checked: one.checked };
    };
    return { kept: pick(KEPT), version: pick(VERSION) };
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

test("in a first onboarding the current profile says which files were current documents, and a file init renamed is kept under its new name", async () => {
  const profile = { ...PROFILE, init: { docs: "docs", replaced: { "docs/b.md": "docs/b.transition.md" } } };
  const { kept } = await run(({ drop, put }) => {
    drop("docs/b.md");
    put("docs/b.transition.md", "# B\n");
    drop("docs/a.md");
    return profile;
  }, { base: undefined });
  assert.deepEqual(kept.codes, ["current-doc-deleted docs/a.md"]);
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
  for (const bad of ["1.0", "01.0.0", "1.0.0-", "1.0.0-01", "v1.0.0", ""]) assert.equal(semver(bad), undefined, bad);
});
