// check --require-base: every check that compares with a base had one, or the check fails (mode-agreed section 4).
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { check } from "../src/check.mjs";

const CLI = fileURLToPath(new URL("../bin/docaxioms.mjs", import.meta.url));
const REQUIRE = "every check that compares with a base had one (--require-base)";
const HISTORY = { dir: "old", banner: "OLD", erratum: "## E " };
const PROFILE = { entries: ["README.md"], history: HISTORY };

/** A repository with a bare origin; `run` gets helpers and the test's work happens in it. */
const inRepo = (name, run) => test(name, async () => {
  const dir = mkdtempSync(join(tmpdir(), "docaxioms-require-base-"));
  const root = join(dir, "work");
  const origin = join(dir, "origin.git");
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
  const write = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
  const commit = (message = "c") => { git("add", "-A"); git("commit", "-q", "--allow-empty", "-m", message); return git("rev-parse", "HEAD").trim(); };
  try {
    mkdirSync(root);
    execFileSync("git", ["init", "-q", "--bare", "-b", "main", origin]);
    git("init", "-q", "-b", "main");
    git("remote", "add", "origin", origin);
    await run({ dir, root, git, write, commit, push: () => git("push", "-q", "origin", "main") });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

const project = (write, profile = PROFILE) => {
  write("docaxioms.json", JSON.stringify(profile));
  write("README.md", "# x\n");
  write("old/first.md", "# First\n\n> OLD\n\nKept.\n");
  write("src/a.py", "a = 1\n");
};
const row = (results) => results.find((one) => one.name === REQUIRE);
const notesOf = (results, start) => results.find((one) => one.name.startsWith(start)).notes;
const cli = (root, ...args) => spawnSync("node", [CLI, "check", "--root", root, ...args], { encoding: "utf8" });

inRepo("without --require-base there is no such row, and the exit code is as before", async ({ root, write, commit }) => {
  project(write);
  commit();
  assert.equal(row(await check(root, PROFILE)), undefined);
  assert.equal(cli(root).status, 0);
});

inRepo("--require-base fails for each base that is not found, once per base in a stable order, and passes with a note once they are", async ({ root, write, commit, push }) => {
  const profile = {
    ...PROFILE,
    codeToDocs: [
      { code: "src/**", docs: "README.md" },
      { code: "src/**", docs: "README.md", base: "nope" },
      { code: "src/**", docs: "README.md", base: "origin/main" },
      { code: "src/**", docs: "README.md", base: "nope" },
    ],
  };
  project(write, profile);
  commit();
  const missing = row(await check(root, profile, { requireBase: true }));
  assert.equal(missing.level, "gate");
  assert.deepEqual(missing.findings.map((one) => [one.code, one.file]), [["base-degraded", "docaxioms.json"], ["base-degraded", "docaxioms.json"]]);
  assert.match(missing.problems[0], /^base "origin\/main" \(history\.base, codeToDocs\[2\]\.base\): .*was not found/);
  assert.match(missing.problems[1], /^base "nope" \(codeToDocs\[1\]\.base, codeToDocs\[3\]\.base\): .*was not found/);
  const failed = cli(root, "--require-base");
  assert.equal(failed.status, 1);
  assert.match(failed.stdout, /FAIL every check that compares with a base had one/);

  push();
  const one = row(await check(root, profile, { requireBase: true }));
  assert.equal(one.problems.length, 1);
  assert.match(one.problems[0], /^base "nope"/);

  const found = { ...profile, codeToDocs: profile.codeToDocs.slice(0, 1) };
  write("docaxioms.json", JSON.stringify(found));
  commit();
  push();
  const passed = row(await check(root, found, { requireBase: true }));
  assert.deepEqual(passed.problems, []);
  assert.equal(passed.notes.length, 1);
  assert.match(passed.notes[0], /^base "origin\/main" \(history\.base\) is [0-9a-f]{12}/);
  const ok = cli(root, "--require-base");
  assert.equal(ok.status, 0, ok.stdout);
  assert.match(ok.stdout, /note every check that compares with a base had one/);
});

inRepo("--require-base fails without a base even when the profile sets nothing that compares with one", async ({ root, write, commit }) => {
  const bare = { entries: ["README.md"] };
  write("docaxioms.json", JSON.stringify(bare));
  write("README.md", "# x\n");
  commit();
  assert.equal(row(await check(root, bare, { requireBase: true })).problems.length, 1);
});

inRepo("--require-base fails when the history setting is not valid, since which base is not known", async ({ root, write, commit, push }) => {
  const broken = { entries: ["README.md"], history: { dir: "old", banner: "OLD", erratum: "## E ", base: 7 } };
  project(write, broken);
  commit();
  push();
  const out = row(await check(root, broken, { requireBase: true }));
  assert.equal(out.problems.length, 1);
  assert.match(out.problems[0], /history setting is not valid/);
});

inRepo("--require-base fails when codeToDocs is not valid, since which bases its mappings use is not known", async ({ root, write, commit, push }) => {
  const broken = { ...PROFILE, codeToDocs: [{ code: "src/**", docs: "README.md", base: "" }] };
  project(write, broken);
  commit();
  push();
  const out = row(await check(root, broken, { requireBase: true }));
  assert.equal(out.problems.length, 1);
  assert.match(out.problems[0], /codeToDocs is not valid/);
  assert.equal(out.checked, 2);
});

inRepo("--require-base reports a check that could not run when the profile is not an object", async ({ root, write, commit }) => {
  write("README.md", "# x\n");
  commit();
  const out = row(await check(root, [], { requireBase: true }));
  assert.equal(out.errors.length, 1);
});

inRepo("without a base, the history file check and codeToDocs compare nothing: HEAD is not used as a base", async ({ root, write, commit }) => {
  const profile = { ...PROFILE, codeToDocs: [{ code: "src/**", docs: "README.md" }] };
  project(write, profile);
  commit();
  write("old/first.md", "# First\n\n> OLD\n\nRewritten.\n");
  write("src/a.py", "a = 2\n");
  const results = await check(root, profile);
  const history = results.find((one) => one.name.startsWith("a history file changes only"));
  assert.deepEqual(history.problems, []);
  assert.match(history.notes.join("\n"), /there is no baseline/);
  const mapped = results.find((one) => one.name.startsWith("code changed"));
  assert.deepEqual(mapped.problems, []);
  assert.match(mapped.notes.join("\n"), /there is no baseline/);
});

const dated = (root, seconds, message) => {
  const env = { ...process.env, GIT_COMMITTER_DATE: `${1_700_000_000 + seconds} +0000`, GIT_AUTHOR_DATE: `${1_700_000_000 + seconds} +0000` };
  const run = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8", env });
  run("add", "-A");
  run("commit", "-q", "--allow-empty", "-m", message);
  return run("rev-parse", "HEAD").trim();
};

inRepo("in a shallow clone whose merge base cannot be proved, the history file check and codeToDocs take no base either", async ({ dir, root, write, git, push }) => {
  const profile = { ...PROFILE, codeToDocs: [{ code: "src/**", docs: "README.md" }] };
  project(write, profile);
  dated(root, 1, "root");
  git("switch", "-q", "-c", "side");
  write("side.md", "s\n");
  dated(root, 3, "S0");
  git("switch", "-q", "main");
  write("main.md", "m\n");
  dated(root, 4, "B");
  push();
  git("switch", "-q", "-c", "topic");
  for (const [n, name] of [[5, "T1"], [6, "T2"], [7, "T3"]]) { write(`${name}.md`, `${name}\n`); dated(root, n, name); }
  git("merge", "-q", "--no-commit", "side");
  dated(root, 8, "merge");
  git("push", "-q", "origin", "topic");
  const shallow = join(dir, "shallow");
  execFileSync("git", ["clone", "-q", "--depth", "3", "--no-single-branch", `file://${join(dir, "origin.git")}`, shallow]);
  execFileSync("git", ["-C", shallow, "switch", "-q", "topic"]);
  const results = await check(shallow, profile, { requireBase: true });
  assert.match(notesOf(results, "a history file changes only").join("\n"), /where they meet may be past an edge/);
  assert.match(notesOf(results, "code changed").join("\n"), /where they meet may be past an edge/);
  assert.match(row(results).problems.join("\n"), /where they meet may be past an edge/);
});

inRepo("in a shallow clone at the base, a baseline profile that cannot be told fails --require-base though the base commit is found", async ({ dir, root, write, commit, push }) => {
  project(write);
  commit();
  write("docaxioms.json", "{ broken");
  commit();
  push();
  const shallow = join(dir, "shallow");
  execFileSync("git", ["clone", "-q", "--depth", "1", `file://${join(dir, "origin.git")}`, shallow]);
  const out = row(await check(shallow, PROFILE, { requireBase: true }));
  assert.equal(out.problems.length, 1);
  assert.match(out.problems[0], /^base "origin\/main" \(history\.base\): .*does not have all of the base's history/);
});
