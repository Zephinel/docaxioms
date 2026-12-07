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
  assert.match(empty.degraded, /so there is no baseline and nothing was compared with one/);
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
  // The base ref is there; only the history that joins it to HEAD is not.
  execFileSync("git", ["-C", shallow, "rev-parse", "--verify", "-q", "origin/main"], { stdio: "ignore" });
  const baseline = readBaseline(shallow, PROFILE);
  assert.equal(baseline.state, "none");
  assert.equal(baseline.base, null);
  assert.equal(baseline.ref, "origin/main");
  assert.match(baseline.degraded, /shares no history with HEAD .*so there is no baseline/);
  assert.throws(() => baseline.read("docaxioms.json"), /there is no baseline/);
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
  write(PROFILE.decisions.file, TABLE);
  commit();
  push();
  write("docaxioms.json", JSON.stringify({ ...PROFILE, ignore: ["vendor/**"] }));
  commit();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.state, "profile");
  assert.deepEqual(baseline.profile, { decisions: PROFILE.decisions });
  assert.deepEqual(baseline.notes, []);
});

inRepo("a profile that is not usable at the base is skipped back to the last usable version, with a note; a version that deleted it is skipped too", ({ root, write, commit, push, git }) => {
  write("docaxioms.json", JSON.stringify({ decisions: PROFILE.decisions, card: { file: "NOW.md", maxLines: 5 } }));
  write(PROFILE.decisions.file, TABLE);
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

test("a folder outside any repository has no baseline", () => {
  const dir = mkdtempSync(join(tmpdir(), "docaxioms-baseline-"));
  try {
    const baseline = readBaseline(dir, PROFILE);
    assert.equal(baseline.state, "none");
    assert.match(baseline.degraded, /not a git repository/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

inRepo("a base ref the remote has but that was never fetched gives no baseline", ({ dir, root, write, commit, push }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  commit();
  push();
  const clone = join(dir, "clone");
  execFileSync("git", ["clone", "-q", "--single-branch", "--branch", "main", `file://${join(dir, "origin.git")}`, clone]);
  const other = { ...PROFILE, history: { ...PROFILE.history, base: "origin/release" } };
  execFileSync("git", ["-C", root, "push", "-q", "origin", "main:release"]);
  const baseline = readBaseline(clone, other);
  assert.equal(baseline.state, "none");
  assert.match(baseline.degraded, /origin\/release" was not found/);
});

inRepo("the baseline's own decisions settings name its decisions file and ids, not the current ones", ({ root, write, commit, push }) => {
  write("docaxioms.json", JSON.stringify({ decisions: { file: "old/adr.md", id: "AD-" } }));
  write("old/adr.md", "| AD-1 | q | d | active | [x](x.md#a) |\n");
  write(PROFILE.decisions.file, TABLE.replace("D-1", "D-9"));
  commit();
  push();
  write("docaxioms.json", JSON.stringify(PROFILE));
  commit();
  assert.deepEqual(readBaseline(root, PROFILE).decisionRows().map((row) => row.name), ["AD-1"]);
});

inRepo("a baseline profile from an earlier commit whose decisions file is not in the base tree says so", ({ root, write, commit, push, git }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  write(PROFILE.decisions.file, TABLE);
  commit();
  git("mv", PROFILE.decisions.file, "docs/adr.md");
  write("docaxioms.json", "{ broken");
  commit();
  push();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.state, "profile");
  assert.deepEqual(baseline.decisionRows(), []);
  assert.match(baseline.decisionNotes.join("\n"), /names docs\/decisions\.md as the decisions file, which is not a file in the base tree/);
});

inRepo("only files are in the base tree: a folder is not, and an empty file reads as empty", ({ root, write, commit, push }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  write("docs/empty.md", "");
  commit();
  push();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.has("docs"), false);
  assert.equal(baseline.read("docs"), undefined);
  assert.equal(baseline.read("docs/empty.md"), "");
  assert.equal(baseline.has("-x"), false);
});

inRepo("a base profile with a byte order mark or CRLF line endings is usable", ({ root, write, commit, push }) => {
  write("docaxioms.json", `\uFEFF${JSON.stringify(PROFILE, null, 2).replace(/\n/g, "\r\n")}`);
  write(PROFILE.decisions.file, TABLE);
  commit();
  push();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.state, "profile");
  assert.deepEqual(baseline.notes, []);
});

inRepo("without a baseline every reading method throws, and the keys are those of a baseline", ({ root }) => {
  const baseline = readBaseline(root, PROFILE);
  assert.deepEqual(Object.keys(baseline).sort(), ["base", "decisionNotes", "decisionRows", "degraded", "files", "has", "notes", "profile", "profileCommit", "read", "readListed", "ref", "state"]);
  for (const method of [() => baseline.has("a.md"), () => baseline.read("a.md"), () => baseline.readListed("a.md"), () => baseline.files(), () => baseline.decisionRows()]) assert.throws(method, /there is no baseline/);
});

inRepo("in a shallow clone at the base, a profile that is not usable there is degraded, not a search that found nothing", ({ dir, root, write, commit, push }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  const good = commit();
  write("docaxioms.json", "{ broken");
  commit();
  push();
  const shallow = join(dir, "shallow");
  execFileSync("git", ["clone", "-q", "--depth", "1", `file://${join(dir, "origin.git")}`, shallow]);
  const cut = readBaseline(shallow, PROFILE);
  assert.equal(cut.state, "unusable");
  assert.match(cut.degraded, /does not have all of the base's history/);
  assert.deepEqual(cut.notes, []);
  const full = readBaseline(root, PROFILE);
  assert.equal(full.profileCommit, good);
  assert.equal(full.degraded, null);
});

/** Stores `text` as a blob in the repository at `root` and returns its id. */
const blobOf = (root, text) => execFileSync("git", ["-C", root, "hash-object", "-w", "--stdin"], { input: text, encoding: "utf8" }).trim();

/** Commits with a committer date `seconds` after a fixed time, so that history order does not hang on the clock. */
const dated = (root, seconds, message) => {
  const env = { ...process.env, GIT_COMMITTER_DATE: `${1_700_000_000 + seconds} +0000`, GIT_AUTHOR_DATE: `${1_700_000_000 + seconds} +0000` };
  const run = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8", env });
  run("add", "-A");
  run("commit", "-q", "--allow-empty", "-m", message);
  return run("rev-parse", "HEAD").trim();
};

inRepo("the search back follows every merge: a usable version that a merge replaced is not skipped", ({ root, write, git, push }) => {
  write("docaxioms.json", JSON.stringify({ decisions: PROFILE.decisions }));
  dated(root, 1, "c1");
  git("switch", "-q", "-c", "side");
  write("docaxioms.json", "{ broken");
  dated(root, 2, "c2");
  git("switch", "-q", "main");
  write("docaxioms.json", JSON.stringify({ decisions: PROFILE.decisions, card: { file: "NOW.md", maxLines: 5 } }));
  const c3 = dated(root, 3, "c3");
  git("merge", "-q", "--no-commit", "-s", "ours", "side");
  write("docaxioms.json", "{ broken");
  dated(root, 4, "merge");
  push();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.profileCommit, c3);
  assert.deepEqual(baseline.profile.card, { file: "NOW.md", maxLines: 5 });
});

inRepo("a link or a folder at docaxioms.json in the base is not a first onboarding: the search goes back to a usable version", ({ root, write, commit, push, git }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  const good = commit();
  git("rm", "-q", "docaxioms.json");
  write("real.json", JSON.stringify(PROFILE));
  git("add", "real.json");
  git("update-index", "--add", "--cacheinfo", `120000,${blobOf(root, "real.json")},docaxioms.json`);
  git("commit", "-q", "-m", "link");
  push();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.state, "profile");
  assert.equal(baseline.profileCommit, good);
});

inRepo("a version of the profile whose decisions file has a NUL character is not usable", ({ root, write, commit, push }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  const good = commit();
  write("docaxioms.json", JSON.stringify({ decisions: { file: "docs/a\u0000b.md", id: "D-" } }));
  commit();
  push();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.profileCommit, good);
  assert.deepEqual(baseline.decisionRows(), []);
});

inRepo("a path is looked up as written: exact names only, and a path not written from the project's root throws", ({ root, write, commit, push, git }) => {
  write("app/docaxioms.json", JSON.stringify(PROFILE));
  write("app/docs/[D] a*.md", "glob\n");
  write("app/docs/Dxa1.md", "other\n");
  write("app/-x", "dash\n");
  write("shared.md", "outside\n");
  commit();
  const blob = blobOf(root, "#!/bin/sh\n");
  git("update-index", "--add", "--cacheinfo", `100755,${blob},app/run.sh`);
  git("update-index", "--add", "--cacheinfo", `120000,${blob},app/link.md`);
  git("update-index", "--add", "--cacheinfo", `160000,${git("rev-parse", "HEAD").trim()},app/sub`);
  git("commit", "-q", "-m", "modes");
  push();
  const baseline = readBaseline(join(root, "app"), PROFILE);
  assert.equal(baseline.read("docs/[D] a*.md"), "glob\n");
  assert.equal(baseline.has("docs/[D] a?.md"), false);
  assert.equal(baseline.read("-x"), "dash\n");
  assert.equal(baseline.read("run.sh"), "#!/bin/sh\n");
  assert.equal(baseline.has("link.md"), false);
  assert.equal(baseline.has("sub"), false);
  assert.equal(baseline.has("docs/"), false);
  assert.equal(baseline.read("docs/"), undefined);
  assert.equal(baseline.has("-x/"), false);
  for (const path of ["", "/", "docs//", "./-x", "docs/../-x", "../shared.md", "/x"]) assert.throws(() => baseline.has(path), /not a path from the project's root/);
});

inRepo("the base is where the branches meet, not either tip; a file deleted since is still read there", ({ root, write, commit, push, git }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  write(PROFILE.decisions.file, TABLE);
  write("gone.md", "gone\n");
  const fork = commit();
  git("switch", "-q", "-c", "topic");
  git("rm", "-q", "gone.md");
  write(PROFILE.decisions.file, TABLE.replace("D-1", "D-7"));
  commit();
  git("switch", "-q", "main");
  write(PROFILE.decisions.file, TABLE.replace("D-1", "D-8"));
  commit();
  push();
  git("switch", "-q", "topic");
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.base, fork);
  assert.equal(baseline.read("gone.md"), "gone\n");
  assert.deepEqual(baseline.decisionRows().map((row) => row.name), ["D-1"]);
});

inRepo("a base equal to HEAD is a baseline", ({ root, write, commit, push }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  const head = commit();
  push();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.base, head);
  assert.equal(baseline.profileCommit, head);
  assert.equal(baseline.degraded, null);
});

inRepo("decision settings: the current ones only without a usable baseline profile; a baseline profile without the key has no rows", ({ root, write, commit, push }) => {
  write(PROFILE.decisions.file, TABLE);
  commit();
  push();
  assert.deepEqual(readBaseline(root, PROFILE).decisionRows().map((row) => row.name), ["D-1"]);
  const bare = readBaseline(root);
  assert.equal(bare.ref, "origin/main");
  assert.deepEqual(bare.decisionRows(), []);
  write("docaxioms.json", "{}");
  commit();
  push();
  assert.deepEqual(readBaseline(root, PROFILE).decisionRows(), []);
});

inRepo("a folder at docaxioms.json in the base is not a first onboarding either", ({ root, write, commit, push, git }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  const good = commit();
  git("rm", "-q", "docaxioms.json");
  write("docaxioms.json/x", "x\n");
  commit();
  push();
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.state, "profile");
  assert.equal(baseline.profileCommit, good);
});

inRepo("in a shallow clone, a usable version found before the edge is not taken: a newer one may be past it", ({ dir, root, write, git, push }) => {
  write("README.md", "r\n");
  dated(root, 1, "root");
  git("switch", "-q", "-c", "side");
  write("docaxioms.json", JSON.stringify({ card: { file: "NOW.md", maxLines: 40 } }));
  dated(root, 2, "forty");
  git("switch", "-q", "main");
  write("docaxioms.json", JSON.stringify({ card: { file: "NOW.md", maxLines: 20 } }));
  dated(root, 3, "twenty");
  write("docaxioms.json", "{ broken");
  dated(root, 4, "broken");
  git("merge", "-q", "--no-commit", "-s", "ours", "side");
  dated(root, 5, "merge");
  push();
  assert.equal(readBaseline(root, PROFILE).profile.card.maxLines, 20);
  const shallow = join(dir, "shallow");
  execFileSync("git", ["clone", "-q", "--depth", "2", `file://${join(dir, "origin.git")}`, shallow]);
  const cut = readBaseline(shallow, PROFILE);
  assert.equal(cut.state, "unusable");
  assert.equal(cut.profile, undefined);
  assert.match(cut.degraded, /a version past its edge could be the latest usable one/);
});

inRepo("a shallow fetch of an unrelated branch does not cut the base's history short", ({ dir, root, write, commit, push, git }) => {
  write("docaxioms.json", "[]");
  commit();
  push();
  git("switch", "-q", "--orphan", "other");
  write("a.md", "a\n");
  commit();
  write("b.md", "b\n");
  commit();
  git("push", "-q", "origin", "other");
  const clone = join(dir, "clone");
  execFileSync("git", ["clone", "-q", "--single-branch", "--branch", "main", `file://${join(dir, "origin.git")}`, clone]);
  execFileSync("git", ["-C", clone, "fetch", "-q", "--depth", "1", "origin", "other"]);
  const baseline = readBaseline(clone, PROFILE);
  assert.equal(baseline.state, "unusable");
  assert.equal(baseline.degraded, null);
  assert.equal(baseline.notes.length, 1);
});

inRepo("in a shallow clone whose edge may hide a later meeting point of HEAD and the base ref, there is no baseline", ({ dir, root, write, git, push }) => {
  write("README.md", "r\n");
  dated(root, 1, "root");
  write("docaxioms.json", JSON.stringify({ card: { file: "NOW.md", maxLines: 40 } }));
  dated(root, 2, "A");
  git("switch", "-q", "-c", "side");
  write("side.md", "s\n");
  dated(root, 3, "S0");
  git("switch", "-q", "main");
  write("docaxioms.json", JSON.stringify({ card: { file: "NOW.md", maxLines: 20 } }));
  const meet = dated(root, 4, "B");
  push();
  git("switch", "-q", "-c", "topic");
  for (const [n, name] of [[5, "T1"], [6, "T2"], [7, "T3"]]) { write(`${name}.md`, `${name}\n`); dated(root, n, name); }
  git("merge", "-q", "--no-commit", "side");
  dated(root, 8, "merge");
  git("push", "-q", "origin", "topic");
  const full = readBaseline(root, PROFILE);
  assert.equal(full.base, meet);
  assert.equal(full.profile.card.maxLines, 20);
  const shallow = join(dir, "shallow");
  execFileSync("git", ["clone", "-q", "--depth", "3", "--no-single-branch", `file://${join(dir, "origin.git")}`, shallow]);
  execFileSync("git", ["-C", shallow, "switch", "-q", "topic"]);
  const cut = readBaseline(shallow, PROFILE);
  assert.equal(cut.state, "none");
  assert.match(cut.degraded, /where they meet may be past an edge/);
});

inRepo("in a shallow clone, a usable version that every edge is below is the latest one", ({ dir, root, write, commit, push }) => {
  write("README.md", "r\n");
  commit("R");
  write("e.md", "e\n");
  commit("E");
  write("docaxioms.json", JSON.stringify(PROFILE));
  const good = commit("G");
  write("docaxioms.json", "{ broken");
  commit("B");
  push();
  const shallow = join(dir, "shallow");
  execFileSync("git", ["clone", "-q", "--depth", "3", `file://${join(dir, "origin.git")}`, shallow]);
  const baseline = readBaseline(shallow, PROFILE);
  assert.equal(baseline.state, "profile");
  assert.equal(baseline.profileCommit, good);
  assert.equal(baseline.degraded, null);
});

inRepo("an id in the shallow file that is not a commit here is left out, not an error", ({ root, write, commit, push, git }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  const good = commit();
  write("docaxioms.json", "{ broken");
  commit();
  push();
  writeFileSync(join(root, git("rev-parse", "--git-path", "shallow").trim()), `${"1".repeat(40)}\n`);
  const baseline = readBaseline(root, PROFILE);
  assert.equal(baseline.profileCommit, good);
  assert.equal(baseline.degraded, null);
});

inRepo("a usable base profile whose decisions file is not in the base tree says so", ({ root, write, commit, push }) => {
  write("docaxioms.json", JSON.stringify(PROFILE));
  commit();
  push();
  const baseline = readBaseline(root, PROFILE);
  assert.deepEqual(baseline.decisionRows(), []);
  assert.match(baseline.decisionNotes.join("\n"), /^the baseline profile names docs\/decisions\.md as the decisions file, which is not a file in the base tree/);
});

inRepo("a merge base that is one of the tips is the merge base, whatever a shallow clone has cut on the other side", ({ dir, root, write, commit, push, git }) => {
  write("README.md", "r\n");
  commit("R");
  git("switch", "-q", "-c", "topic");
  write("t0.md", "t0\n");
  commit("T0");
  write("t.md", "t\n");
  commit("T");
  git("switch", "-q", "main");
  write("docaxioms.json", JSON.stringify(PROFILE));
  write(PROFILE.decisions.file, TABLE);
  const tip = commit("B");
  push();
  git("switch", "-q", "-c", "pr");
  git("merge", "-q", "--no-edit", "topic");
  git("push", "-q", "origin", "pr");
  const shallow = join(dir, "shallow");
  execFileSync("git", ["clone", "-q", "--depth", "2", "--no-single-branch", `file://${join(dir, "origin.git")}`, shallow]);
  execFileSync("git", ["-C", shallow, "switch", "-q", "pr"]);
  const baseline = readBaseline(shallow, PROFILE);
  assert.equal(baseline.base, tip);
  assert.equal(baseline.state, "profile");
  assert.equal(baseline.degraded, null);
});

inRepo("an edge of a shallow clone is not taken as the commit that changed the profile", ({ dir, root, write, git, push }) => {
  write("docaxioms.json", JSON.stringify({ card: { file: "NOW.md", maxLines: 40 } }));
  dated(root, 1, "A");
  git("switch", "-q", "-c", "side");
  write("docaxioms.json", JSON.stringify({ card: { file: "NOW.md", maxLines: 20 } }));
  dated(root, 2, "G");
  git("switch", "-q", "main");
  write("README.md", "e\n");
  const edge = dated(root, 3, "E");
  git("merge", "-q", "--no-commit", "side");
  write("docaxioms.json", "{ broken");
  dated(root, 4, "M");
  push();
  assert.equal(readBaseline(root, PROFILE).profile.card.maxLines, 20);
  const clone = join(dir, "clone");
  execFileSync("git", ["clone", "-q", `file://${join(dir, "origin.git")}`, clone]);
  // E alone is an edge: its parent A is still reached through G.
  writeFileSync(join(clone, ".git", "shallow"), `${edge}\n`);
  const cut = readBaseline(clone, PROFILE);
  assert.equal(cut.state, "unusable");
  assert.equal(cut.profile, undefined);
  assert.match(cut.degraded, /a version past its edge could be the latest usable one/);
});

inRepo("an edge only on HEAD's side does not stop the search back from the base", ({ dir, root, write, commit, push, git }) => {
  write("README.md", "r\n");
  commit("R");
  git("switch", "-q", "-c", "topic");
  write("t0.md", "t0\n");
  commit("T0");
  write("t.md", "t\n");
  const topicTip = commit("T");
  git("switch", "-q", "main");
  write("docaxioms.json", JSON.stringify(PROFILE));
  const good = commit("G");
  write("docaxioms.json", "{ broken");
  const tip = commit("B");
  push();
  git("switch", "-q", "-c", "pr");
  git("merge", "-q", "--no-edit", "topic");
  git("push", "-q", "origin", "pr");
  const clone = join(dir, "clone");
  execFileSync("git", ["clone", "-q", "--no-single-branch", `file://${join(dir, "origin.git")}`, clone]);
  execFileSync("git", ["-C", clone, "switch", "-q", "pr"]);
  writeFileSync(join(clone, ".git", "shallow"), `${topicTip}\n`);
  const baseline = readBaseline(clone, PROFILE);
  assert.equal(baseline.base, tip);
  assert.equal(baseline.profileCommit, good);
  assert.equal(baseline.degraded, null);
});

inRepo("the files of the base tree are listed from the project's root: regular and executable files only", ({ root, write, commit, push, git }) => {
  write("app/docaxioms.json", JSON.stringify(PROFILE));
  write("app/docs/a b.md", "a\n");
  write("other/x.md", "x\n");
  commit();
  git("update-index", "--add", "--cacheinfo", `120000,${blobOf(root, "x")},app/link.md`);
  git("update-index", "--add", "--cacheinfo", `100755,${blobOf(root, "#!/bin/sh\n")},app/run.sh`);
  git("commit", "-q", "-m", "modes");
  push();
  assert.deepEqual(readBaseline(join(root, "app"), PROFILE).files().sort(), ["docaxioms.json", "docs/a b.md", "run.sh"]);
});
