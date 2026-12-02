// The baseline: the commit a change is compared with, and the profile and files there (mode-agreed sections 3 and 8).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { readBaseline } from "../src/baseline.mjs";

const PROFILE = { decisions: { file: "docs/decisions.md", id: "D-" }, history: { dir: "docs/old", banner: "OLD", erratum: "## E ", base: "origin/main" } };
const TABLE = "# Decisions\n\n| Id | Q | D | Status | Landing |\n|---|---|---|---|---|\n| D-1 | q | d | active | [x](x.md#a) |\n";

/** A repository with a bare origin; `run` gets helpers and the test's work happens in it. */
const inRepo = (name, run) => test(name, () => {
  const dir = mkdtempSync(join(tmpdir(), "docaxioms-baseline-"));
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
    run({ dir, root, origin, git, write, commit, push: () => git("push", "-q", "origin", "main") });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

inRepo("a repository with no commit has no baseline, and says so", ({ root }) => {
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.base, null);
  assert.match(baseline.degraded, /no commit to compare with/);
});

inRepo("without the base ref (no remote, an empty remote, or not fetched) there is no baseline: HEAD is not used as one", ({ root, git, write, commit }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  commit();
  const empty = readBaseline(root, PROFILE);
  assert.equal(empty.base, null);
  assert.match(empty.degraded, /origin\/main" was not found/);
  git("remote", "remove", "origin");
  assert.equal(readBaseline(root, PROFILE).base, null);
});

inRepo("a shallow clone whose base cannot be reached has no baseline", ({ dir, root, write, commit, push, git }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  commit();
  push();
  git("switch", "-q", "-c", "topic");
  write("a.md", "a\n");
  commit();
  git("push", "-q", "origin", "topic");
  write("b.md", "b\n");
  commit();
  git("push", "-q", "origin", "topic");
  const shallow = join(dir, "shallow");
  execFileSync("git", ["clone", "-q", "--depth", "1", "--no-single-branch", `file://${join(dir, "origin.git")}`, shallow]);
  execFileSync("git", ["-C", shallow, "switch", "-q", "topic"]);
  const baseline = readBaseline(shallow, PROFILE);
  assert.equal(baseline.base, null);
  assert.ok(baseline.degraded);
});

inRepo("a base without a profile is a first onboarding: no baseline profile, not degraded", ({ root, write, commit, push }) => {
  write("README.md", "# x\n");
  commit();
  push();
  write("docaxioms.json", JSON.stringify(PROFILE));
  commit();
  const baseline = readBaseline(root, PROFILE);
  assert.ok(baseline.base);
  assert.equal(baseline.degraded, null);
  assert.equal(baseline.state, "first");
  assert.equal(baseline.profile, undefined);
  assert.deepEqual(baseline.notes, []);
});

inRepo("the baseline profile is the base's own, with only the keys it sets", ({ root, write, commit, push }) => {
  write("docaxioms.json", JSON.stringify({ decisions: PROFILE.decisions }));
  commit();
  push();
  write("docaxioms.json", JSON.stringify({ ...PROFILE, ignore: ["vendor/**"] }));
  commit();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.state, "profile");
  assert.deepEqual(baseline.profile, { decisions: PROFILE.decisions });
});

inRepo("a profile that is not usable at the base is skipped back to the last usable version, with a note; a version that deleted it is skipped too", ({ root, write, commit, push, git }) => {
  write("docaxioms.json", JSON.stringify({ decisions: PROFILE.decisions, card: { file: "NOW.md", maxLines: 5 } }));
  const good = commit("good");
  git("rm", "-q", "docaxioms.json");
  commit("deleted");
  write("docaxioms.json", "{ not json");
  commit("broken");
  write("docaxioms.json", JSON.stringify({ decisions: { file: 3 } }));
  commit("invalid");
  push();
  write("docaxioms.json", JSON.stringify(PROFILE));
  commit("fixed");
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.state, "profile");
  assert.equal(baseline.profileCommit, good);
  assert.deepEqual(baseline.profile, { decisions: PROFILE.decisions, card: { file: "NOW.md", maxLines: 5 } });
  assert.equal(baseline.notes.length, 1);
  assert.match(baseline.notes[0], /docaxioms\.json at the base is not usable/);
});

inRepo("when no version of the profile is usable, there is no baseline profile and no fallback to the template, with a note, not degraded", ({ root, write, commit, push }) => {
  write("docaxioms.json", "[]");
  commit();
  push();
  write("docaxioms.json", JSON.stringify(PROFILE));
  commit();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.state, "unusable");
  assert.equal(baseline.profile, undefined);
  assert.equal(baseline.degraded, null);
  assert.equal(baseline.notes.length, 1);
});

inRepo("files are read from the base tree; one that is not there is not, and no error", ({ root, write, commit, push }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  write(PROFILE.decisions.file, TABLE);
  commit();
  push();
  write(PROFILE.decisions.file, `${TABLE}| D-2 | q | d | active | [x](x.md#a) |\n`);
  write("new.md", "new\n");
  commit();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.has("new.md"), false);
  assert.equal(baseline.read("new.md"), undefined);
  assert.equal(baseline.read(PROFILE.decisions.file), TABLE);
  assert.deepEqual(baseline.decisionRows().map((row) => row.name), ["D-1"]);
});

inRepo("a base decisions file that is missing or has no rows gives no rows, not degraded", ({ root, write, commit, push }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  commit();
  push();
  write(PROFILE.decisions.file, TABLE);
  commit();
  const missing = readBaseline(root, PROFILE);
  assert.deepEqual(missing.decisionRows(), []);
  assert.equal(missing.degraded, null);
  write(PROFILE.decisions.file, "# Decisions\n\nNone yet.\n");
  commit();
  push();
  assert.deepEqual(readBaseline(root, PROFILE).decisionRows(), []);
});

inRepo("a project in a folder of its repository reads its base files and profile from that folder", ({ root, write, commit, push }) => {
  write("app/docaxioms.json", JSON.stringify(PROFILE));
  write(`app/${PROFILE.decisions.file}`, TABLE);
  commit();
  push();
  const baseline = readBaseline(join(root, "app"), PROFILE);
  assert.equal(baseline.state, "profile");
  assert.deepEqual(baseline.decisionRows().map((row) => row.name), ["D-1"]);
});
