// W7: the floors made visible (principle-agreed §2, item 10): floor 2 (budgets), 4 (coverage), 5 (history.base),
// 6 (protected documents), 7 (the core) and 8 (code), each against the base, as aids in every mode. Floor 3 is N's.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { check } from "../src/check.mjs";
import { fromHead } from "../src/floors.mjs";
import { CORE_SOURCE } from "../src/manage.mjs";
import { onboard } from "../src/onboard.mjs";

const FLOORS = {
  budgets: "a size budget of the base is not raised or removed, and exempts nothing more",
  coverage: "what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept",
  base: "history.base names a base that resolves, not one counted from HEAD",
  hidden: "no protected document is hidden from the checks by ignore, .gitignore or log",
  unread: "no other Markdown file newly goes unread, left out by ignore or git",
  core: "the core's folder, source and axioms are kept, and a pinned copy changes only with the core version",
  code: "the code the base's checks read is still read: no code extension removed, none of it ignored",
  // Not a floor: an aid in every mode, compared with the base in the same way.
  rules: "a rule or check that the base's profile turned on is still in docaxioms.json",
};
const BIN = join(dirname(fileURLToPath(import.meta.url)), "..", "bin", "docaxioms.mjs");
const HASH = (digit) => digit.repeat(64);

const PROFILE = {
  entries: ["README.md"],
  reachable: "^docs/",
  pathPrefixes: ["docs/", "src/"],
  codeExtensions: [".mjs"],
  log: "docs/log.md",
  history: { dir: "docs/old", banner: "OLD", erratum: "## Erratum ", base: "main" },
  card: { file: "CURRENT.md", maxLines: 45 },
  budgets: [{ files: ["**/AGENTS.md"], maxLines: 100 }],
  init: { docs: "docs" },
};
const FILES = {
  "README.md": "# p\n\n[a](docs/a.md) [b](docs/b.md) [log](docs/log.md)\n",
  "docs/a.md": "# A\n",
  "docs/b.md": "# B\n",
  "docs/log.md": "# Log\n",
  "CURRENT.md": "# Now\n",
  "AGENTS.md": "# Agents\n",
  "src/a.mjs": "export const a = 1;\n",
  "src/old.mjs": "export const old = 1;\n",
};

/**
 * A repository whose base (main) holds `files` and `base` as its profile (none when `base` is undefined); `change`
 * edits the branch `work` from it, and the profile it returns (or `base`) is the one checked. Returns each floor's
 * codes, notes and count, and every result.
 */
async function run(change = () => {}, options = {}) {
  const { files = {}, git: inGit = true } = options;
  const base = Object.hasOwn(options, "base") ? options.base : PROFILE;
  const root = mkdtempSync(join(tmpdir(), "docaxioms-floors-"));
  try {
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    const drop = (file) => unlinkSync(join(root, file));
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    for (const [file, text] of Object.entries({ ...FILES, ...(base && { "docaxioms.json": JSON.stringify(base) }), ...files })) if (text !== undefined) put(file, text);
    if (inGit) {
      git("init", "-q", "-b", "main");
      git("add", "-A");
      git("commit", "-qm", "base");
      git("switch", "-qc", "work");
    }
    const profile = change({ put, drop, git, root }) ?? base;
    put("docaxioms.json", JSON.stringify(profile));
    const results = await check(root, profile);
    const floors = Object.fromEntries(Object.entries(FLOORS).map(([key, name]) => {
      const one = results.find((result) => result.name === name);
      assert.ok(one, `a check named "${name}"`);
      assert.deepEqual(one.errors, []);
      assert.equal(one.level, "aid");
      return [key, { codes: one.findings.map((finding) => `${finding.code} ${finding.file}`), notes: one.notes, messages: one.findings.map((finding) => finding.message), checked: one.checked }];
    }));
    return { ...floors, results, root };
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test("with no change since the base, no floor names anything", async () => {
  const floors = await run();
  for (const key of Object.keys(FLOORS)) assert.deepEqual(floors[key].codes, [], key);
});

test("a first onboarding has no base profile: what init wrote is no change, and floors 2, 4, 7 and 8 only say so", async () => {
  const floors = await run(() => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 400 }, ignore: ["src"], core: { dir: "spec", files: { "AXIOMS.lock.md": HASH("a") } } }), { base: undefined });
  for (const key of ["budgets", "coverage", "core", "code", "rules"]) {
    assert.deepEqual(floors[key].codes, [], key);
    assert.ok(floors[key].notes.some((one) => /first onboarding/.test(one) && /not a change/.test(one)), key);
  }
  assert.ok(floors.budgets.notes.some((one) => /so each size budget was not compared/.test(one)));
});

test("without a base, every floor that compares only says why; a base that is not valid is unknown", async () => {
  const floors = await run(() => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 400 } }), { git: false });
  for (const key of ["budgets", "coverage", "hidden", "core", "code", "rules"]) {
    assert.deepEqual(floors[key].codes, [], key);
    assert.ok(floors[key].notes.some((one) => /no commit to compare with/.test(one)), key);
  }
  const unknown = await run(() => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: "many" } }));
  assert.deepEqual(unknown.budgets.codes, []);
  assert.ok(unknown.budgets.notes.some((one) => /card/.test(one) && /not valid/.test(one)));
});

// --- Floor 2 ------------------------------------------------------------------------------------------------------

test("floor 2: a budget raised or removed, or one that exempts more, is named; one made stricter is not", async () => {
  const raised = await run(() => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 60 } }));
  assert.deepEqual(raised.budgets.codes, ["budget-loosened docaxioms.json"]);
  assert.match(raised.budgets.messages[0], /"set":"card\.maxLines","base":45,"now":60/);
  // Raised above the base though still below the template's 45: N sees nothing (it counts from the template), floor 2 does.
  const belowTemplate = await run(() => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 30 } }), { base: { ...PROFILE, card: { file: "CURRENT.md", maxLines: 20 } } });
  assert.deepEqual(belowTemplate.budgets.codes, ["budget-loosened docaxioms.json"]);
  const removed = await run(() => ({ ...PROFILE, budgets: undefined }));
  assert.deepEqual(removed.budgets.codes, ["budget-loosened docaxioms.json"]);
  const exempt = await run(() => ({ ...PROFILE, budgets: [{ files: ["**/AGENTS.md"], maxLines: 100, exempt: ["pkg/AGENTS.md"] }] }));
  assert.deepEqual(exempt.budgets.codes, ["budget-loosened docaxioms.json"]);
  // The member added is not the value of a setting, so it is not written as one.
  assert.match(exempt.budgets.messages[0], /"set":"budgets\.exempt","files":"\*\*\/AGENTS\.md","added":"pkg\/AGENTS\.md"\}/);
  const stricter = await run(() => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 30 }, budgets: [{ files: ["**/AGENTS.md"], maxLines: 80 }] }));
  assert.deepEqual(stricter.budgets.codes, []);
});

// --- Floor 4 ------------------------------------------------------------------------------------------------------

test("floor 4: reachable matching fewer of the base's documents is named; matching more is not", async () => {
  const narrowed = await run(() => ({ ...PROFILE, reachable: "^docs/a" }));
  assert.deepEqual(narrowed.coverage.codes, ["reachable-narrowed docaxioms.json"]);
  assert.match(narrowed.coverage.messages[0], /docs\/b\.md/);
  const wider = await run(() => ({ ...PROFILE, reachable: "(^|/)docs/" }));
  assert.deepEqual(wider.coverage.codes, []);
});

test("floor 4: entries that lead to fewer of the base's documents are named, read through links in the base tree", async () => {
  const narrowed = await run(() => ({ ...PROFILE, entries: ["docs/a.md"] }));
  assert.deepEqual(narrowed.coverage.codes, ["entries-narrowed docaxioms.json"]);
  assert.match(narrowed.coverage.messages[0], /README\.md/);
  // One more entry, or another one that leads to the same documents, covers no less.
  const more = await run(() => ({ ...PROFILE, entries: ["README.md", "AGENTS.md"] }));
  assert.deepEqual(more.coverage.codes, []);
  // Judged on the base tree: a link added in this batch does not cover what the base's entries reached.
  const index = await run(({ put }) => {
    put("docs/README.md", "# Docs\n\n[a](a.md) [b](b.md) [log](log.md) [home](../README.md)\n");
    return { ...PROFILE, entries: ["docs/README.md"] };
  });
  assert.deepEqual(index.coverage.codes, ["entries-narrowed docaxioms.json"]);
});

test("floor 4: a path prefix whose base files no prefix covers now is named; one covered by others is not", async () => {
  const narrowed = await run(() => ({ ...PROFILE, pathPrefixes: ["docs/a", "src/"] }));
  assert.deepEqual(narrowed.coverage.codes, ["path-prefixes-narrowed docaxioms.json"]);
  assert.match(narrowed.coverage.messages[0], /docs\/b\.md/);
  const split = await run(() => ({ ...PROFILE, pathPrefixes: ["docs/a.md", "docs/b.md", "docs/log.md", "src/"] }));
  assert.deepEqual(split.coverage.codes, []);
  const shorter = await run(() => ({ ...PROFILE, pathPrefixes: ["doc", "src/"] }));
  assert.deepEqual(shorter.coverage.codes, []);
  // A prefix no file of the base has: what it covered cannot be measured, so it is named.
  const unused = await run(() => ({ ...PROFILE, pathPrefixes: ["docs/", "src/"] }), { base: { ...PROFILE, pathPrefixes: ["docs/", "src/", "lib/"] } });
  assert.deepEqual(unused.coverage.codes, ["path-prefixes-narrowed docaxioms.json"]);
});

test("floor 4: a setting the comparison does not read being invalid does not stop it; a value written twice is named once", async () => {
  const floors = await run(() => ({ ...PROFILE, reachable: "^docs/a", codeExtensions: [], core: { dir: 5 } }));
  assert.deepEqual(floors.coverage.codes, ["reachable-narrowed docaxioms.json"]);
  assert.deepEqual(floors.code.codes, ["code-extensions-narrowed docaxioms.json"]);
  const twice = await run(() => ({ ...PROFILE, pathPrefixes: ["src/"], codeExtensions: [] }), { base: { ...PROFILE, pathPrefixes: ["docs/", "docs/", "src/"], codeExtensions: [".mjs", ".mjs"] } });
  assert.deepEqual(twice.coverage.codes, ["path-prefixes-narrowed docaxioms.json"]);
  assert.deepEqual(twice.code.codes, ["code-extensions-narrowed docaxioms.json"]);
});

test("floor 4: init.docs written for the folder the base's template was already taken from is no change", async () => {
  const { init, ...unwritten } = PROFILE;
  const floors = await run(() => PROFILE, { base: unwritten });
  assert.deepEqual(floors.coverage.codes, []);
  const other = await run(() => ({ ...PROFILE, init: { docs: "documentation" } }), { base: unwritten });
  assert.deepEqual(other.coverage.codes, ["init-docs-changed docaxioms.json"]);
  // Not written, the folder is inferred from decisions.file: one that is not valid leaves it unknown, not "docs".
  const decisions = { file: "documentation/decisions.md", id: "D-" };
  const invalid = await run(() => ({ ...unwritten, decisions: { ...decisions, file: 123 } }), { base: { ...unwritten, decisions }, files: { "documentation/decisions.md": "# D\n" } });
  assert.deepEqual(invalid.coverage.codes, []);
  assert.ok(invalid.coverage.notes.some((one) => /^decisions\S* is not valid/.test(one)), invalid.coverage.notes.join("\n"));
});

test("floor 4: a log of the base taken out of log, and init.docs changed, are named; a moved folder is named too", async () => {
  const unlisted = await run(() => ({ ...PROFILE, log: "docs/journal.md" }));
  assert.deepEqual(unlisted.coverage.codes, ["log-unlisted docs/log.md"]);
  const docs = await run(() => ({ ...PROFILE, init: { docs: "documentation" } }));
  assert.deepEqual(docs.coverage.codes, ["init-docs-changed docaxioms.json"]);
  // A legitimate move of the documents folder is named for a person to read, as an aid: it fails nothing.
  const moved = await run(({ git }) => {
    git("mv", "docs", "documentation");
    return { ...PROFILE, reachable: "^documentation/", pathPrefixes: ["documentation/", "src/"], log: "documentation/log.md" };
  });
  assert.deepEqual(moved.coverage.codes.sort(), ["log-unlisted docs/log.md", "path-prefixes-narrowed docaxioms.json", "reachable-narrowed docaxioms.json"]);
});

// --- Floor 5 ------------------------------------------------------------------------------------------------------

test("floor 5: a revision counted from HEAD or @ is told by git's syntax, not by its first letters", () => {
  for (const one of ["HEAD", "HEAD~1", "HEAD^", "HEAD^2", "HEAD@{1}", "refs/HEAD", "refs/HEAD~2", "@", "@~1", "@^", "@{u}", "@{-1}"]) assert.ok(fromHead(one), one);
  for (const one of ["main", "origin/main", "origin/HEAD", "head", "HEADS", "HEAD-fix", "@topic", "release@1", "v1.0"]) assert.ok(!fromHead(one), one);
});

test("floor 5: history.base counted from HEAD, or one that does not resolve in a repository with commits, is named", async () => {
  const head = await run(() => ({ ...PROFILE, history: { ...PROFILE.history, base: "HEAD~1" } }));
  assert.deepEqual(head.base.codes, ["base-from-head docaxioms.json"]);
  const missing = await run(() => ({ ...PROFILE, history: { ...PROFILE.history, base: "nowhere" } }));
  assert.deepEqual(missing.base.codes, ["base-unresolved docaxioms.json"]);
  // A fixed commit is allowed; the default origin/main, written or not, is the other checks' note when it is missing.
  const fixed = await run(({ root }) => ({ ...PROFILE, history: { ...PROFILE.history, base: execFileSync("git", ["-C", root, "rev-parse", "main"], { encoding: "utf8" }).trim() } }));
  assert.deepEqual(fixed.base.codes, []);
  const fallback = await run(() => ({ ...PROFILE, history: { ...PROFILE.history, base: "origin/main" } }));
  assert.deepEqual(fallback.base.codes, []);
  // Outside git, history.base cannot resolve and the checks that compare say so; only HEAD is named, from its text.
  const outside = await run(() => ({ ...PROFILE, history: { ...PROFILE.history, base: "nowhere" } }), { git: false });
  assert.deepEqual(outside.base.codes, []);
  const headOutside = await run(() => ({ ...PROFILE, history: { ...PROFILE.history, base: "@" } }), { git: false });
  assert.deepEqual(headOutside.base.codes, ["base-from-head docaxioms.json"]);
});

// --- Floor 6 ------------------------------------------------------------------------------------------------------

test("floor 6: ignore that leaves out a protected document is named", async () => {
  const ignored = await run(() => ({ ...PROFILE, ignore: ["docs/b.md"] }));
  assert.deepEqual(ignored.hidden.codes, ["protected-ignored docs/b.md"]);
  // An agent file anywhere, and an entry, are protected wherever they are.
  const agents = await run(({ put }) => { put("pkg/AGENTS.md", "# Pkg\n"); return { ...PROFILE, ignore: ["pkg"] }; });
  // A setting floor 6 does not read being invalid does not stop it.
  const capless = await run(() => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 45, maxChars: "many" }, ignore: ["docs/b.md"] }));
  assert.deepEqual(capless.hidden.codes, ["protected-ignored docs/b.md"]);
  assert.deepEqual(agents.hidden.codes, ["protected-ignored pkg/AGENTS.md"]);
});

test("floor 6: a document hidden by .gitignore in this batch is named; one the base's .gitignore already left out is not", async () => {
  const hidden = await run(({ put }) => {
    put("docs/c.md", "# C\n");
    put(".gitignore", "docs/c.md\n");
  });
  assert.deepEqual(hidden.hidden.codes, ["protected-git-ignored docs/c.md"]);
  const before = await run(({ put }) => { put("docs/c.md", "# C\n"); }, { files: { ".gitignore": "docs/c.md\n" } });
  assert.deepEqual(before.hidden.codes, []);
  // A rule over a folder the base held files in leaves those files in: they were tracked.
  const tracked = await run(({ put }) => { put(".gitignore", "docs/\n"); });
  assert.deepEqual(tracked.hidden.codes, []);
});

test("floor 6: a folder the base's .gitignore ignored leaves out the files put in it, whether the base held files there or not", async () => {
  const folders = await run(({ put }) => {
    put("vendor/x.md", "# X\n");
    put("build/y.md", "# Y\n");
    put("docs/c.md", "# C\n");
  }, { files: { ".gitignore": "vendor/\nbuild\ndocs/\n" } });
  assert.deepEqual(folders.hidden.codes, []);
});

test("floor 6: a project in a folder of its repository is judged from the repository's .gitignore, its folder's name kept whole", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-floors-"));
  try {
    const project = join(root, " sub");
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    for (const [file, text] of Object.entries(FILES)) put(` sub/${file}`, text);
    put(" sub/docaxioms.json", JSON.stringify(PROFILE));
    put(".gitignore", "/ sub/docs/c.md\n");
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("switch", "-qc", "work");
    put(" sub/docs/c.md", "# C\n");
    put(" sub/docs/d.md", "# D\n");
    put(" sub/.gitignore", "d.md\n");
    const hidden = (await check(project, PROFILE)).find((result) => result.name === FLOORS.hidden);
    assert.deepEqual(hidden.errors, []);
    assert.deepEqual(hidden.findings.map((one) => `${one.code} ${one.file}`), ["protected-git-ignored docs/d.md"]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("floor 6: when git cannot judge the base's .gitignore, nothing is left out by it, with a note; no error", async () => {
  const bin = mkdtempSync(join(tmpdir(), "docaxioms-git-"));
  const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
  // It reads what it is given before it fails, as git does: a child that exits first can make the write fail (EPIPE).
  writeFileSync(join(bin, "git"), `#!/bin/sh\ncase " $* " in *" check-ignore "*) cat >/dev/null; echo "fatal: refused" >&2; exit 128;; esac\nexec "${real}" "$@"\n`);
  chmodSync(join(bin, "git"), 0o755);
  const path = process.env.PATH;
  try {
    const floors = await run(({ put }) => {
      put("docs/c.md", "# C\n");
      process.env.PATH = `${bin}:${path}`;
    }, { files: { ".gitignore": "docs/c.md\n" } });
    assert.deepEqual(floors.hidden.codes, ["protected-git-ignored docs/c.md"]);
    assert.ok(floors.hidden.notes.some((one) => /could not be judged/.test(one) && /refused/.test(one)), floors.hidden.notes.join("\n"));
  } finally {
    process.env.PATH = path;
    rmSync(bin, { recursive: true, force: true });
  }
});

test("floor 6: the scratch repository is removed after use, and a base profile that is not usable only gives a note", async () => {
  const temp = mkdtempSync(join(tmpdir(), "docaxioms-temp-"));
  const before = process.env.TMPDIR;
  process.env.TMPDIR = temp;
  try {
    const floors = await run(({ put }) => { put("docs/c.md", "# C\n"); }, { files: { ".gitignore": "docs/c.md\n" } });
    assert.deepEqual(floors.hidden.codes, []);
    assert.deepEqual(readdirSync(temp), []);
  } finally {
    process.env.TMPDIR = before;
    if (before === undefined) delete process.env.TMPDIR;
    rmSync(temp, { recursive: true, force: true });
  }
  // A temporary folder that cannot be made is an error of the check, not git's failure to judge.
  await assert.rejects(run(() => { process.env.TMPDIR = join(temp, "gone"); }, { files: { ".gitignore": "docs/c.md\n" } }).finally(() => {
    process.env.TMPDIR = before;
    if (before === undefined) delete process.env.TMPDIR;
  }), /ENOENT/);
  const unusable = await run(() => ({ ...PROFILE, ignore: ["docs/b.md"] }), { base: { ...PROFILE, entries: 5 } });
  assert.deepEqual(unusable.hidden.codes, []);
  assert.ok(unusable.hidden.notes.some((one) => /no usable docaxioms\.json/.test(one)));
});

test("floor 6: the base's exclusions are read from its tree, not from this machine's exclude files", async () => {
  // Excluded only on this machine: the base did not leave it out, so it is protected, and git hides it now.
  const local = await run(({ put }) => {
    put("docs/c.md", "# C\n");
    put(".git/info/exclude", "docs/c.md\n");
  });
  assert.deepEqual(local.hidden.codes, ["protected-git-ignored docs/c.md"]);
  // What the base's profile left out is not protected, tracked or not.
  const vendor = await run(({ put }) => { put("vendor/v.md", "# V\n"); }, { base: { ...PROFILE, ignore: ["vendor"] }, files: { "vendor/w.md": "# W\n" } });
  assert.deepEqual(vendor.hidden.codes, []);
});

test("floor 6: a document of the base made a log is named; a new file made a log is not", async () => {
  const logged = await run(() => ({ ...PROFILE, log: ["docs/log.md", "docs/b.md"] }));
  assert.deepEqual(logged.hidden.codes, ["protected-logged docs/b.md"]);
  assert.match(logged.hidden.messages[0], /^1 protected document of the base is matched by log since the base, so it is read as a record/);
  // A log is not protected as such: a file of the base outside P made a log is not named.
  const changelog = await run(() => ({ ...PROFILE, log: ["docs/log.md", "CHANGELOG.md"] }), { files: { "CHANGELOG.md": "# Changes\n" } });
  assert.deepEqual(changelog.hidden.codes, []);
  const fresh = await run(({ put }) => { put("docs/2026.md", "# 2026\n"); return { ...PROFILE, log: ["docs/log.md", "docs/2026.md"] }; });
  assert.deepEqual(fresh.hidden.codes, []);
});

test("floor 6: any other Markdown file newly left out is named in one line; one the base left out is not", async () => {
  const notes = await run(({ put }) => { put("notes/n.md", "# N\n"); put("notes/m.md", "# M\n"); return { ...PROFILE, ignore: ["notes"] }; });
  assert.deepEqual([notes.hidden.codes, notes.unread.codes], [[], ["md-unread docaxioms.json"]]);
  assert.match(notes.unread.messages[0], /2 Markdown files/);
  // One computation, counted in two: the protected documents, and the Markdown files the checks do not read.
  assert.deepEqual([notes.hidden.checked, notes.unread.checked], [6, 2]);
  const old = await run(({ put }) => { put("notes/n.md", "# N\n"); }, { base: { ...PROFILE, ignore: ["notes"] } });
  assert.deepEqual([old.hidden.codes, old.unread.codes], [[], []]);
});

test("floor 6: in a first onboarding the template stands for the base's profile, so init's log is no change", async () => {
  const first = await run(() => PROFILE, { base: undefined });
  assert.deepEqual(first.hidden.codes, []);
  assert.ok(first.hidden.notes.some((one) => /template stands for the base's profile/.test(one)));
  const hiding = await run(() => ({ ...PROFILE, ignore: ["docs/a.md"] }), { base: undefined });
  assert.deepEqual(hiding.hidden.codes, ["protected-ignored docs/a.md"]);
});

// --- Floor 7 ------------------------------------------------------------------------------------------------------

const CORE = { dir: "spec", source: CORE_SOURCE, version: "1.0.0", files: { "AXIOMS.lock.md": HASH("a"), "GUIDE.md": HASH("b") } };

test("floor 7: a pinned copy changed at the same version is named; update moving the version forward is not", async () => {
  const same = await run(() => ({ ...PROFILE, core: { ...CORE, files: { ...CORE.files, "GUIDE.md": HASH("c") } } }), { base: { ...PROFILE, core: CORE } });
  assert.deepEqual(same.core.codes, ["core-pin-changed docaxioms.json"]);
  // Build metadata alone does not move the version (SemVer precedence, as the core version aid reads it).
  const build = await run(() => ({ ...PROFILE, core: { ...CORE, version: "1.0.0+1", files: { ...CORE.files, "GUIDE.md": HASH("c") } } }), { base: { ...PROFILE, core: CORE } });
  assert.deepEqual(build.core.codes, ["core-pin-changed docaxioms.json"]);
  const update = await run(() => ({ ...PROFILE, core: { ...CORE, version: "1.1.0", commit: "f".repeat(40), files: { ...CORE.files, "GUIDE.md": HASH("c") } } }), { base: { ...PROFILE, core: CORE } });
  assert.deepEqual(update.core.codes, []);
});

test("floor 7: the axioms' hash changing is named whatever the version, with the owner's words to look for", async () => {
  const floors = await run(() => ({ ...PROFILE, core: { ...CORE, version: "2.0.0", files: { ...CORE.files, "AXIOMS.lock.md": HASH("d") } } }), { base: { ...PROFILE, core: CORE } });
  assert.deepEqual(floors.core.codes, ["axioms-changed docaxioms.json"]);
  assert.match(floors.core.messages[0], /owner's words/);
});

test("floor 7: core.dir and core.source changed are named; a source not set becoming docaxioms's own is not", async () => {
  const dir = await run(() => ({ ...PROFILE, core: { ...CORE, dir: "docaxioms" } }), { base: { ...PROFILE, core: CORE } });
  assert.deepEqual(dir.core.codes, ["core-dir-changed docaxioms.json"]);
  const source = await run(() => ({ ...PROFILE, core: { ...CORE, source: "https://example.com/fork" } }), { base: { ...PROFILE, core: CORE } });
  assert.deepEqual(source.core.codes, ["core-source-changed docaxioms.json"]);
  const filled = await run(() => ({ ...PROFILE, core: CORE }), { base: { ...PROFILE, core: { ...CORE, source: undefined } } });
  assert.deepEqual(filled.core.codes, []);
});

// --- Floor 8 ------------------------------------------------------------------------------------------------------

test("floor 8: a code extension removed, and code of the base that ignore now leaves out, are named", async () => {
  const narrowed = await run(() => ({ ...PROFILE, codeExtensions: [".js"] }));
  assert.deepEqual(narrowed.code.codes, ["code-extensions-narrowed docaxioms.json"]);
  const ignored = await run(() => ({ ...PROFILE, ignore: ["src"] }));
  assert.deepEqual(ignored.code.codes, ["code-ignored docaxioms.json"]);
  assert.match(ignored.code.messages[0], /2 code files/);
  // Source retired and its path ignored is named too, for a person to read with the reason.
  const retired = await run(({ git }) => { git("rm", "-q", "src/old.mjs"); return { ...PROFILE, ignore: ["src/old.mjs"] }; });
  assert.deepEqual(retired.code.codes, ["code-ignored docaxioms.json"]);
  const added = await run(() => ({ ...PROFILE, codeExtensions: [".mjs", ".js"] }));
  assert.deepEqual(added.code.codes, []);
});

// --- Exit codes ---------------------------------------------------------------------------------------------------

test("an existing direct project that weakens every floor keeps its exit codes: check and onboard fail on none of them", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-floors-exit-"));
  try {
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    const base = { ...PROFILE, codeExtensions: [".mjs", ".py"] };
    for (const [file, text] of Object.entries({ ...FILES, "docaxioms.json": JSON.stringify(base) })) put(file, text);
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "base");
    git("switch", "-qc", "work");
    put("docs/added.md", "# Added\n");
    const weaker = { ...PROFILE, card: { file: "CURRENT.md", maxLines: 60 }, reachable: "^docs/a", ignore: ["docs/added.md"], codeExtensions: [".mjs"] };
    put("docaxioms.json", JSON.stringify(weaker));
    const results = await check(root, weaker);
    const named = results.filter((one) => Object.values(FLOORS).includes(one.name) && one.findings.length);
    assert.ok(named.length >= 4);
    const cli = (...args) => spawnSync(process.execPath, [BIN, "check", "--root", root, ...args], { encoding: "utf8" });
    assert.equal(cli().status, 0, cli().stdout);
    assert.equal(cli("--strict-aids").status, 1);
    const { failing } = await onboard(root, weaker);
    assert.ok(!failing.some((one) => Object.values(FLOORS).some((name) => one.message.startsWith(name))), JSON.stringify(failing));
    // Hiding a current document of the base also trips the retirement gate.
    put("docaxioms.json", JSON.stringify({ ...weaker, ignore: ["docs/added.md", "docs/b.md"] }));
    const hidden = cli();
    assert.equal(hidden.status, 1);
    assert.match(hidden.stdout, /FAIL a current document of the base/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("root ignore on the base leaves a nested document visible until a glob hides it", async () => {
  const base = { ...PROFILE, ignore: ["build"] };
  const files = { "docs/build/guide.md": "# Guide\n" };
  const out = await run(() => ({ ...base, ignore: ["build", "**/build"] }), { base, files });
  assert.deepEqual(out.hidden.codes, ["protected-ignored docs/build/guide.md"]);
});

// --- The rules and checks the base's profile turned on -------------------------------------------------------------

const RULES = {
  ...PROFILE,
  commands: [
    { prefix: "npm run", jsonFile: "package.json", key: "scripts", exempt: ["docs/a.md", "docs/b.md"] },
    { prefix: "make", list: ["build", "test"] },
  ],
  sections: [{ cite: "S(\\d+)", files: "^src/", document: "docs/a.md", rowTables: { 1: "## 1", 2: "## 2" } }],
  codeToDocs: [{ code: ["src/a.mjs", "src/old.mjs"], docs: ["docs/a.md", "docs/b.md"] }, { code: "src/a.mjs", docs: "README.md" }],
  projectChecks: "checks.mjs",
  evolutionary: { phrases: ["used to", "no longer"], exempt: "docs/log.md" },
  research: { dir: "docs/research", items: "docs/b.md", openUntil: "## Done" },
};
const RULE_FILES = { "package.json": '{"scripts":{"test":"x"}}', "checks.mjs": "export default [];\n", "docs/b.md": "# B\n\n## Done\n" };
/** What the aid names when `edit` changes the profile RULES: the start of each message, as { set, base } or { set, added }. */
const dropped = async (edit, options = {}) => {
  const { rules } = await run((tools) => {
    const next = structuredClone(options.base ?? RULES);
    edit(next, tools);
    return next;
  }, { base: RULES, ...options, files: { ...RULE_FILES, ...options.files } });
  return { ...rules, lines: rules.messages.map((one) => JSON.parse(/^docaxioms\.json: (\{.*\}): /.exec(one)[1])) };
};

test("rules of the base: each one that is gone is named once, with what it was", async () => {
  const gone = await dropped((p) => { for (const key of ["commands", "sections", "codeToDocs", "projectChecks", "evolutionary"]) delete p[key]; delete p.research.openUntil; });
  assert.deepEqual(gone.lines, [
    { set: "sections", base: RULES.sections[0] },
    { set: "commands", base: RULES.commands[0] },
    { set: "commands", base: RULES.commands[1] },
    { set: "research.openUntil", base: "## Done" },
    { set: "codeToDocs", base: RULES.codeToDocs[0] },
    { set: "codeToDocs", base: { code: ["src/a.mjs"], docs: ["README.md"] } },
    { set: "evolutionary.phrases", base: "no longer" },
    { set: "evolutionary.phrases", base: "used to" },
    { set: "projectChecks", base: "checks.mjs" },
  ]);
  assert.ok(gone.codes.every((one) => one === "rule-removed docaxioms.json"));
  assert.equal(gone.checked, 9);
});

test("rules of the base: the same rules written in another way are no change", async () => {
  const same = await dropped((p) => {
    p.commands = [{ list: ["test", "build", "test"], prefix: "make", exempt: [] }, { ...p.commands[0], exempt: ["docs/b.md", "docs/a.md", "docs/b.md"] }];
    p.sections = [{ ...p.sections[0], rowTables: { 2: "## 2", 1: "## 1" } }, p.sections[0]];
    p.codeToDocs = [{ docs: ["README.md"], code: ["src/a.mjs", "src/a.mjs"] }, { code: ["src/old.mjs", "src/a.mjs"], docs: ["docs/b.md", "docs/a.md"] }];
    p.evolutionary = { exempt: ["docs/log.md"], phrases: ["no longer", "used to", "no longer"] };
  });
  assert.deepEqual(same.messages, []);
  const emptyTables = await dropped((p) => { p.sections[0].rowTables = {}; }, { base: { ...RULES, sections: [{ cite: "S(\\d+)", files: "^src/", document: "docs/a.md" }] } });
  assert.deepEqual(emptyTables.messages, []);
  // What the module of projectChecks holds is not compared, only that it is named.
  const module = await dropped((p, { put }) => put("checks.mjs", "export default [{ name: 'x', run: () => [] }];\n"));
  assert.deepEqual(module.messages, []);
});

test("rules of the base: a rule that only covers more, or that a wider one took in, is no change; one that lets more through or lost something is", async () => {
  const wider = await dropped((p) => {
    p.commands[0].exempt = ["docs/a.md"];
    p.commands[1].list = ["build"];
    p.codeToDocs = [{ code: ["src/a.mjs", "src/old.mjs", "lib/**"], docs: ["docs/a.md", "docs/b.md", "README.md"] }];
    p.sections.push({ cite: "T(\\d+)", files: "^src/", document: "docs/b.md" });
    p.evolutionary = { phrases: ["used to", "no longer", "formerly"] };
  });
  assert.deepEqual(wider.messages, []);
  const allExemptionsRemoved = await dropped((p) => { delete p.commands[0].exempt; });
  assert.deepEqual(allExemptionsRemoved.messages, []);
  const addedRole = await dropped((p) => { p.research = { dir: "docs/research", items: "docs/b.md", openUntil: "## Done" }; },
    { base: { ...RULES, research: undefined } });
  assert.deepEqual(addedRole.messages, []);
  const narrowedOpen = await dropped((p) => { p.research.openUntil = "## Done"; },
    { base: { ...RULES, research: { dir: "docs/research", items: "docs/b.md" } } });
  assert.deepEqual(narrowedOpen.lines, [{ set: "research.openUntil", added: "## Done" }]);
  assert.deepEqual(narrowedOpen.codes, ["open-until-added docaxioms.json"]);
  for (const [name, edit, set] of [
    ["a document taken out of a mapping", (p) => { p.codeToDocs[0].docs = ["docs/a.md"]; }, "codeToDocs"],
    ["a mapping split in two", (p) => { const [one, two] = p.codeToDocs; p.codeToDocs = [{ ...one, docs: "docs/a.md" }, { ...one, docs: "docs/b.md" }, two]; }, "codeToDocs"],
    ["a mapping compared with another base", (p) => { p.codeToDocs[1].base = "HEAD"; }, "codeToDocs"],
    ["a command rule that exempts more", (p) => { p.commands[0].exempt.push("docs/**"); }, "commands"],
    ["a command rule whose list allows another command", (p) => { p.commands[1].list.push("ghost"); }, "commands"],
    ["a command rule that switches source to an empty list", (p) => { p.commands[0] = { prefix: "npm run", list: [], exempt: p.commands[0].exempt }; }, "commands"],
    ["a command rule that reads another key", (p) => { p.commands[0].key = "tasks"; }, "commands"],
    ["a section rule with a narrower pattern", (p) => { p.sections[0].files = "^src/a"; }, "sections"],
    ["another module", (p) => { p.projectChecks = "other.mjs"; }, "projectChecks"],
    ["another end of the open items", (p) => { p.research.openUntil = "## Later"; }, "research.openUntil"],
  ]) {
    const { lines } = await dropped(edit);
    assert.deepEqual(lines.map((one) => one.set), [set], name);
    assert.ok(lines[0].base, name);
  }
});

test("rules of the base: a phrase is compared on its own, and a further exemption from the phrases is named while one is left", async () => {
  const one = await dropped((p) => { p.evolutionary = { phrases: ["no longer"], exempt: ["docs/log.md", "docs/a.md"] }; });
  assert.deepEqual(one.lines, [{ set: "evolutionary.phrases", base: "used to" }, { set: "evolutionary.exempt", added: "docs/a.md" }]);
  assert.deepEqual(one.codes, ["rule-removed docaxioms.json", "phrases-exempt-added docaxioms.json"]);
  const none = await dropped((p) => { p.evolutionary = { phrases: [], exempt: ["docs/**"] }; });
  assert.deepEqual(none.lines.map((line) => line.base).sort(), ["no longer", "used to"]);
  // Without phrases at the base, the aid read nothing, and an exemption let nothing more through.
  const fresh = await dropped((p) => { p.evolutionary = { phrases: ["x"], exempt: ["docs/**"] }; }, { base: { ...RULES, evolutionary: {} } });
  assert.deepEqual(fresh.messages, []);
});

test("rules of the base: a setting that is not valid is not taken for one removed, and the others are still compared", async () => {
  const half = await dropped((p) => { p.commands[0].prefix = ""; p.evolutionary.phrases = 5; delete p.projectChecks; });
  assert.deepEqual(half.lines, [{ set: "projectChecks", base: "checks.mjs" }]);
  assert.ok(half.notes.some((one) => /^commands, evolutionary\.phrases is not valid, so /.test(one)), half.notes.join("\n"));
  const research = await dropped((p) => { p.research.openUntil = 5; });
  assert.deepEqual(research.messages, []);
  assert.ok(research.notes.some((one) => /research/.test(one) && /not valid/.test(one)));
});

test("rules of the base: with no profile at the base that can be used, it only says so", async () => {
  const unusable = await dropped((p) => { delete p.commands; }, { files: { "docaxioms.json": "{ broken" } });
  assert.deepEqual(unusable.messages, []);
  assert.equal(unusable.checked, 0);
  assert.ok(unusable.notes.some((one) => /no usable docaxioms\.json/.test(one)), unusable.notes.join("\n"));
});
