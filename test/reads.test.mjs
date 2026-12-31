// What every reading command keeps: the project and git's folder stay as they were, in the kinds of repository where git
// itself would write while it reads; and what git could not read is never shown as nothing.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { changedFiles, git as read, scratchRepository } from "../src/git.mjs";
import { mappingOutcome } from "../src/project.mjs";
import * as api from "../src/index.mjs";
import { source, update } from "../src/manage.mjs";

const permissions = { skip: process.getuid?.() === 0 || process.platform === "win32" };
const PROFILE = {
  history: { dir: "old", banner: "Old", erratum: "Correction", base: "main" },
  codeExtensions: [".js"], codeToDocs: [{ code: "src/**", docs: "a.md" }],
};
// Each with its exit code here and what shows that it read the project: nothing written because nothing was read proves nothing.
const COMMANDS = {
  start: [0, /^Check uncommitted changes first: 1\n[\s\S]* M src\/x\.js[\s\S]*Mapped code changed: 1/],
  impact: [0, /uncommitted changes: yes\n[\s\S]*a\.md: code it describes changed/],
  check: [1, /a\.md: code it describes changed \(src\/x\.js\)/],
  pin: [0, /a\.md:3\b.*src\/x\.js/],
  garden: [0, /- a\.md \(3 lines, 1 pins/],
  onboard: [1, /FAIL a\.md: no entry leads to it/],
};

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "reads-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
  // Without maintenance.auto=false a commit starts git's maintenance, which goes on in the background and changes git's folder.
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com",
    "-c", "commit.gpgsign=false", "-c", "maintenance.auto=false", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const run = (...args) => spawnSync(process.execPath, ["bin/docaxioms.mjs", ...args, "--root", root], { encoding: "utf8" });
  git("init", "-q", "-b", "main");
  for (const [file, text] of [["docaxioms.json", JSON.stringify(PROFILE)], ["a.md", "# A\n\n<!-- pin: src/x.js@000000000000 -->\n"], ["src/x.js", "1\n"], ["part/c", "1\n"]]) put(file, text);
  const part = (...args) => git("-C", join(root, "part"), ...args);
  part("init", "-q", "-b", "main");
  part("add", "-A");
  part("commit", "-qm", "part");
  git("add", "-A");
  git("commit", "-qm", "base");
  put("src/x.js", "2\n");
  return { root, put, git, part, run };
}

/** Every path under `dir`, with what a file holds. */
function contents(dir, found = {}, at = "") {
  for (const name of readdirSync(join(dir, at))) {
    const path = join(at, name);
    const stat = lstatSync(join(dir, path));
    if (stat.isDirectory()) contents(dir, found, path);
    found[path] = stat.isFile() ? readFileSync(join(dir, path), "hex") : "";
  }
  return found;
}

const KINDS = {
  "a submodule": () => {},
  "a file monitor": ({ git, part }) => { for (const one of [git, part]) one("config", "core.fsmonitor", "true"); },
  "an index to be split": ({ git, part }) => { for (const one of [git, part]) one("config", "core.splitIndex", "true"); },
  "a split index": ({ git }) => { git("config", "core.splitIndex", "true"); git("update-index", "--split-index"); },
};
for (const [kind, prepare] of Object.entries(KINDS)) test(`reading changes nothing with ${kind}`, (t) => {
  const made = fixture(t);
  prepare(made);
  try {
    for (const [at, [command, [code, shown]]] of Object.entries(COMMANDS).entries()) {
      // The same text with a new time is what makes git write an index.
      for (const file of ["a.md", "part/c"]) utimesSync(join(made.root, file), 1e9 + at, 1e9 + at);
      const was = contents(made.root);
      const { status, stdout, stderr } = made.run(command);
      assert.match(stdout, shown, command);
      assert.equal(status, code, `${command}: ${stderr}`);
      assert.deepEqual(contents(made.root), was, command);
    }
  } finally {
    for (const one of [made.git, made.part]) { try { one("fsmonitor--daemon", "stop"); } catch { /* none was started */ } }
  }
});

test("no setting of git hides a change", (t) => {
  const { root, put, git, part, run } = fixture(t);
  git("checkout", "-q", "--", ".");
  put("extra", "1");
  put(".gitmodules", '[submodule "part"]\n\tpath = part\n\turl = ./part\n\tignore = all\n');
  git("add", "-A");
  git("commit", "-qm", "more");
  for (const [name, value] of [["status.showUntrackedFiles", "no"], ["diff.ignoreSubmodules", "all"], ["submodule.part.ignore", "all"], ["status.renames", "false"]]) git("config", name, value);
  put("part/c", "2\n");
  put("new", "1");
  assert.deepEqual(api.start(root, PROFILE).changes.items, [{ status: " M", path: "part" }, { status: "??", path: "new" }]);
  rmSync(join(root, "new"));
  assert.equal(api.impact(root, PROFILE).header.dirty, true);
  put("new", "1");
  assert.deepEqual([...changedFiles(root, { base: "HEAD" }).files].sort(), ["new", "part"]);
  part("checkout", "-q", "--", ".");
  rmSync(join(root, "new"));
  assert.match(run("start").stdout, /^Uncommitted changes: none/);
  git("mv", "extra", "moved");
  assert.deepEqual(api.start(root, PROFILE).changes.items, [{ status: "R ", path: "moved", from: "extra" }]);
});

test("no setting hides a file that is new in a submodule", (t) => {
  const { root, put, git, part, run } = fixture(t);
  git("checkout", "-q", "--", ".");
  assert.match(run("start").stdout, /^Uncommitted changes: none/);
  put("part/new", "1");
  put(".git/user", "[status]\n\tshowUntrackedFiles = no\n");
  const was = process.env.GIT_CONFIG_GLOBAL;
  const sees = (by) => {
    assert.deepEqual(api.start(root, PROFILE).changes.items, [{ status: " M", path: "part" }], by);
    assert.equal(api.impact(root, PROFILE).header.dirty, true, by);
    assert.deepEqual([...changedFiles(root, { base: "HEAD" }).files], ["part"], by);
    assert.throws(() => source(root), /uncommitted changes/, by);
  };
  sees("no setting");
  try {
    process.env.GIT_CONFIG_GLOBAL = join(root, ".git/user");
    sees("the user's");
  } finally { if (was === undefined) delete process.env.GIT_CONFIG_GLOBAL; else process.env.GIT_CONFIG_GLOBAL = was; }
  part("config", "status.showUntrackedFiles", "no");
  sees("the submodule's");
});

test("start shows the changes when docaxioms.json itself cannot be read", (t) => {
  const { root, put, git, run } = fixture(t);
  git("checkout", "-q", "--", ".");
  git("switch", "-qc", "side");
  put("docaxioms.json", JSON.stringify({ ...PROFILE, codeExtensions: [".ts"] }));
  git("commit", "-qam", "side");
  git("switch", "-q", "main");
  put("docaxioms.json", JSON.stringify({ ...PROFILE, codeExtensions: [".py"] }));
  git("commit", "-qam", "main");
  assert.throws(() => git("merge", "side"));
  const { status, stdout } = run("start");
  assert.equal(status, 0);
  assert.match(stdout, /^Check uncommitted changes first: 1\n[\s\S]*UU docaxioms\.json[\s\S]*\nmain, HEAD [0-9a-f]{40} main\n/);
  const report = JSON.parse(run("start", "--json").stdout);
  for (const key of ["card", "plan", "background", "impact"]) assert.match(report[key].reason, /^docaxioms\.json could not be read: .*JSON/, key);
  assert.match(api.start(root, []).impact.reason, /must be a JSON object/);
});

test("git is asked only to read", (t) => {
  const { root, git } = fixture(t);
  for (const args of [["stash"], ["-c", "a.b=c", "add", "-A"], ["update-index", "--refresh"], ["config", "user.name", "x"], ["hash-object", "-w", "a.md"],
    ["symbolic-ref", "HEAD", "refs/heads/x"], ["symbolic-ref", "-d", "HEAD"], ["symbolic-ref", "--del", "HEAD"], ["config", "--unset", "a.b"], ["diff", "--output=a.md"], ["show", "--output=a.md"], ["diff", "--out=a.md"], ["rev-list", "--output=a.md", "HEAD"]]) assert.throws(() => read(root, args), /does not only read/, args.join(" "));
  // A caller cannot take the guards away.
  git("config", "core.fsmonitor", "true");
  assert.equal(read(root, ["-c", "core.fsmonitor=true", "config", "--get", "core.fsmonitor"]).out, "false\n");
  // What writes is bound to a repository of its own, and takes only what makes its index and files.
  const was = contents(root);
  const scratch = scratchRepository(root, "HEAD");
  try {
    scratch.checkout(["a.md"]);
    assert.deepEqual(readdirSync(scratch.tree).sort(), [".git", "a.md"]);
    assert.deepEqual(Object.keys(scratch).sort(), ["checkout", "dir", "remove", "tree"]);
  } finally { scratch.remove(); }
  assert.throws(() => scratchRepository(root, "--prefix=x"), /failed/);
  assert.throws(() => lstatSync(scratch.dir), /ENOENT/);
  assert.deepEqual(contents(root), was);
});

test("what git could not read is never shown as nothing", permissions, (t) => {
  const { root, put, git, run } = fixture(t);
  put("src/x.js", "1\n");
  put("src/new/y.js", "1\n");
  assert.match(run("check").stdout, /a\.md: code it describes changed/);
  chmodSync(join(root, "src/new"), 0);
  try {
    assert.match(changedFiles(root, { base: git("rev-parse", "HEAD").trim() }).missed, /src\/new/);
    assert.throws(() => read(root, ["ls-files", "--others"]), /could not read everything.*src\/new/);
    const impact = api.impact(root, PROFILE);
    for (const column of ["unregistered", "maintenance", "lastPinRemoved"]) assert.match(impact[column].reason, /src\/new/, column);
    // An unread folder may hold a pin to the same file, so no pin is called the last one removed while a folder is unread.
    put("a.md", "# A\n");
    const dropped = api.impact(root, PROFILE);
    assert.deepEqual(dropped.lastPinRemoved.items, []);
    assert.equal(dropped.lastPinRemoved.compared, false);
    assert.doesNotMatch(run("start").stdout, /Last code pin removed: /);
    git("checkout", "-q", "--", "a.md");
    assert.equal(impact.mappings.compared, false);
    // The mapped code and document may be in what was not read.
    const unseen = api.impact(root, { ...PROFILE, codeToDocs: [{ code: "src/new/*.js", docs: "src/new/z.md" }, { code: "src/**", docs: "src/new/z.md" }] });
    assert.match(unseen.mappings.notes.join(), /matches no file, .*as far as could be read .*src\/new/);
    assert.doesNotMatch(JSON.stringify(unseen.mappings.findings), /does not exist/);
    assert.match(impact.mappings.notes.join(), /src\/new/);
    assert.equal(impact.header.dirty, null);
    const { stdout } = run("check");
    assert.match(stdout.split("code changed, but")[1].split("\n").slice(0, 3).join(), /src\/new/);
    // An ignored folder is only looked at for a file the base tracked and the index no longer has.
    put(".gitignore", "src/new/\n");
    git("rm", "-q", "--cached", "src/x.js");
    assert.match(run("onboard").stdout, /not all ignored files were looked at: .*src\/new/);
  } finally { chmodSync(join(root, "src/new"), 0o755); }
});

test("every command names the folder git could not read, also with no base to compare with", permissions, (t) => {
  const { root, put, git, run } = fixture(t);
  for (const folder of ["src", "new"]) {
    git("checkout", "-q", "--", ".");
    put("docaxioms.json", '{"codeExtensions":[".js"]}');
    put(`${folder}/z.md`, "# Z\n");
    chmodSync(join(root, folder), 0);
    try {
      for (const command of Object.keys(COMMANDS)) assert.match(run(command).stdout, new RegExp(`${folder}/.*Permission denied`), `${command} ${folder}`);
      assert.doesNotMatch(run("pin").stdout, /all pins/);
    } finally { chmodSync(join(root, folder), 0o755); }
    rmSync(join(root, folder, "z.md"));
  }
});

for (const base of ["main", "nothing"]) test(`what is in an unread folder is not called absent, base ${base}`, permissions, (t) => {
  const { root, put, git, run } = fixture(t);
  git("checkout", "-q", "--", ".");
  put("a.md", "# A\n");
  put("docaxioms.json", JSON.stringify({ history: { ...PROFILE.history, base }, codeExtensions: [".js"], codeToDocs: [{ code: "far/*.js", docs: "far/b.md" }] }));
  git("commit", "-qam", "no pin");
  put("far/b.md", "# B\n\n<!-- pin: src/x.js@000000000000 -->\n");
  put("far/y.js", "1\n");
  assert.match(run("start").stdout, /\nSettle first: 0\nReview now: 1 far\/b\.md:3\n/);
  // A folder that may not be listed, and one whose files may be listed and not looked at.
  for (const mode of [0, 0o444]) for (const listed of [false, true]) {
    if (listed) git("add", "far"); else git("rm", "-rq", "--cached", "--ignore-unmatch", "far");
    chmodSync(join(root, "far"), mode);
    try {
      const at = `mode ${mode}, listed ${listed}`;
      const started = run("start").stdout;
      assert.match(started, /\nSettle first, Review now, .*Waiting upstream, Mapped code changed.* not compared in full: .*far/, at);
      assert.doesNotMatch(started, /Settle first: |Review now: |^Uncommitted changes: none/, at);
      const impact = run("impact").stdout;
      for (const title of ["1. Settle first", "3. Review now", "4. Waiting upstream"]) assert.match(impact.split(title)[1].split("\n\n")[0], /\nnot compared(?: in full)?: .*far/, `${title}, ${at}`);
      assert.doesNotMatch(impact, /does not exist|\nnone/, at);
      const { missed } = JSON.parse(run("impact", "--json").stdout).header;
      assert.match(missed, /far/, at);
      // If git can list the folder but cannot enter it, each tracked file has its own refusal.
      if (mode === 0o444 && listed) {
        assert.deepEqual(missed.match(/far\/[^: ']+/g).sort(), ["far/b.md", "far/y.js"], at);
      } else assert.equal(missed.match(/far/g).length, 1, at);
      const { stdout } = run("check");
      assert.match(stdout, /note: .*far/, at);
      for (const text of [started, impact, stdout]) {
        assert.doesNotMatch(text, /matches no file(?!.*as far as could be read .*far)/, at);
      }
      assert.doesNotMatch(run("pin").stdout, /all pins/, at);
    } finally { chmodSync(join(root, "far"), 0o755); }
  }
});

test("a file that may not be looked at is never called absent", permissions, (t) => {
  const { root, put, git, run } = fixture(t);
  const rows = "# D\n\n| # | Decision |\n|---|---|\n| D-1 | one |\n";
  put("far/decisions.md", rows);
  put("far/z.js", "1\n");
  put("b.md", "# B\n\n[d](far/decisions.md) [gone](gone.md) `src/x.js`\n\n<!-- pin: far/z.js@000000000000 -->\n<!-- pin: gone.js@000000000000 -->\n");
  put("docaxioms.json", JSON.stringify({ ...PROFILE, decisions: { file: "far/decisions.md", id: "D-" }, codeToDocs: [{ code: "src/**", docs: ["far/decisions.md", "gone.md"] }] }));
  git("add", "-A");
  git("commit", "-qm", "all");
  put("src/x.js", "3\n");
  const absent = /(?:far\/\S+|the decisions file).*(?:does not exist|is gone|no longer)|no current decisions file/;
  for (const command of Object.keys(COMMANDS)) assert.doesNotMatch(run(command).stdout, absent, `${command}, readable`);
  chmodSync(join(root, "far"), 0);
  try {
    for (const command of Object.keys(COMMANDS)) {
      const { stdout, stderr } = run(command);
      assert.doesNotMatch(stdout + stderr, absent, command);
      assert.match(stdout, /far/, command);
    }
    // What is known to be absent is still said, and one path does not take the other pins or columns with it.
    const impact = api.impact(root, JSON.parse(readFileSync(join(root, "docaxioms.json"))));
    assert.throws(() => api.gardenManifest(root, { ...PROFILE, card: { file: "far/decisions.md" } }), /far\/decisions.md.*EACCES/);
    assert.match(impact.decisions.reason, /far\/decisions\.md could not be (?:read|looked at): EACCES/);
    assert.deepEqual(impact.mappings.findings.map((one) => one.file), ["gone.md"]);
    assert.deepEqual(impact.pins.filter((one) => one.file === "b.md").map((one) => [one.target, one.status]), [["far/z.js", "unreadable"], ["gone.js", "missing"]]);
    const { code, message } = JSON.parse(run("check", "--json").stdout).flatMap((one) => one.findings).find((one) => /far\/z\.js/.test(one.message));
    assert.equal(code, "pin-unreadable");
    assert.match(message, /b\.md:5: .*could not be read: EACCES/);
  } finally { chmodSync(join(root, "far"), 0o755); }
  // A file that may be looked at and not read.
  const profile = JSON.parse(readFileSync(join(root, "docaxioms.json")));
  chmodSync(join(root, "far/z.js"), 0);
  assert.deepEqual(api.impact(root, profile).pins.filter((one) => one.file === "b.md").map((one) => one.status), ["unreadable", "missing"]);
  chmodSync(join(root, "far/z.js"), 0o644);
  // With a document that cannot be read there is no graph of pins: that part of the brief says so, and the others stand.
  chmodSync(join(root, "far/decisions.md"), 0);
  for (const command of ["impact", "pin"]) {
    const failed = run(command);
    assert.equal(failed.status, 1);
    assert.match(failed.stderr, /EACCES.*far\/decisions.md/);
  }
  const report = api.start(root, profile);
  assert.match(report.impact.reason, /EACCES/);
  assert.ok(report.changes.items.length && report.background.branch);
  chmodSync(join(root, "far/decisions.md"), 0o644);
});

test("what only an unread folder could show is said to be unknown", permissions, (t) => {
  const { root, put, git, run } = fixture(t);
  put("docaxioms.json", JSON.stringify({ ...PROFILE, log: "logs/*.md", sections: [{ cite: "S (\\d+)", files: "^far", document: "a.md" }], budgets: [{ files: "far/*.md", maxLines: 9 }] }));
  put("b.md", "# B\n");
  git("add", "-A");
  git("commit", "-qm", "b");
  git("rm", "-q", "b.md");
  put("old/far/b.md", "# B\n");
  put("far/c.md", "# C\n\n<!-- pin: src/x.js -->\n");
  for (const folder of ["old/far", "far"]) chmodSync(join(root, folder), 0);
  try {
    const { stdout } = run("check");
    assert.match(stdout, /note +a current document of the base/);
    assert.match(stdout, /not compared.*old\/far/);
    assert.doesNotMatch(stdout, /no file of its name/);
    assert.match(stdout, /budget files "far\/\*\.md" match no .*, as far as could be read .*far/);
    assert.match(stdout, /no file matches log, as far as could be read .*far/);
    assert.match(stdout, /section files "\^far" match no code file, .*, as far as could be read .*far/);
    // Each place that was not read is named.
    const { missed } = api.impact(root, JSON.parse(readFileSync(join(root, "docaxioms.json")))).header;
    for (const one of [/'far\/'/, /old\/far/]) assert.match(missed, one);
    for (const scope of [["--file", "far/c.md"], ["--pin", "far/c.md:3"]]) {
      const named = run("pin", ...scope);
      assert.equal(named.status, 1);
      assert.match(named.stdout, /ERR {3}far\/c\.md could not be looked at: EACCES/);
      assert.doesNotMatch(named.stdout, /no pin found/);
    }
    assert.match(run("pin", "--file", "a.mdx").stdout, /no pin found in "a\.mdx"/);
  } finally { for (const folder of ["old/far", "far"]) chmodSync(join(root, folder), 0o755); }
  assert.doesNotMatch(run("check").stdout, /b\.md: a current document/);
});

test("a link to what may not be looked at is neither broken nor outside", permissions, (t) => {
  const { root, put, git, run } = fixture(t);
  put("far/d.md", "# D\n");
  symlinkSync("far/d.md", join(root, "s.md"));
  symlinkSync("circle.md", join(root, "circle.md"));
  put("b.md", "# B\n\n[s](s.md)\n\n<!-- pin: s.md#d -->\n<!-- pin: circle.md#d -->\n");
  put("docaxioms.json", JSON.stringify({ ...PROFILE, codeToDocs: [{ code: "src/**", docs: "s.md" }] }));
  git("add", "-A");
  git("commit", "-qm", "link");
  put("src/x.js", "3\n");
  chmodSync(join(root, "far"), 0);
  try {
    for (const command of Object.keys(COMMANDS)) {
      const { stdout, stderr } = run(command);
      assert.doesNotMatch(stdout + stderr, /s\.md(?!.*circle).*(?:does not exist|outside the repository)/, command);
    }
    const impact = api.impact(root, JSON.parse(readFileSync(join(root, "docaxioms.json"))));
    assert.deepEqual(impact.pins.filter((one) => one.file === "b.md").map((one) => one.status), ["not-current", "outside-root"]);
    assert.match(impact.mappings.notes.join(), /s\.md could not be looked at: EACCES/);
  } finally { chmodSync(join(root, "far"), 0o755); }
});

test("update does not say that no entry names start when one may not be looked at", permissions, (t) => {
  const { root, put } = fixture(t);
  const commit = "0".repeat(40);
  put("docaxioms.json", JSON.stringify({ core: { dir: "core", version: "0.0.0", commit, files: {} }, entries: ["a.md", "far/b.md", "gone.md"] }));
  put("far/b.md", "run docaxioms start\n");
  assert.equal(update(root, commit), undefined);
  put("docaxioms.json", JSON.stringify({ ...JSON.parse(readFileSync(join(root, "docaxioms.json"))), entries: ["a.md", "gone.md"] }));
  assert.match(update(root, commit), /^No entry names docaxioms start/);
  put("docaxioms.json", JSON.stringify({ ...JSON.parse(readFileSync(join(root, "docaxioms.json"))), entries: ["a.md", "far/b.md"] }));
  chmodSync(join(root, "far"), 0);
  try { assert.match(update(root, commit), /^far\/b\.md could not be read/); } finally { chmodSync(join(root, "far"), 0o755); }
});

test("onboard does not call an import broken when it may not look", permissions, (t) => {
  const { root, put, run } = fixture(t);
  put("far/x.md", "# X\n");
  put("AGENTS.md", "# A\n\n@far/x.md\n");
  chmodSync(join(root, "far"), 0);
  try {
    const { stdout } = run("onboard");
    assert.doesNotMatch(stdout, /names no file|out of the project/);
    assert.match(stdout, /FAIL imports: could not run: .*far\/x\.md could not be looked at: EACCES/);
    // Each place is named once: not by git and again for each of its files.
    assert.equal(api.gardenManifest(root, PROFILE).missed.split("far").length, 2);
  } finally { chmodSync(join(root, "far"), 0o755); }
  put("AGENTS.md", "# A\n\n@gone.md\n");
  assert.match(run("onboard").stdout, /imports @gone\.md, which names no file/);
});

test("onboard does not call an archive lost when it may not look", permissions, (t) => {
  const { root, put, run } = fixture(t);
  put("docaxioms.json", JSON.stringify({ ...PROFILE, init: { replaced: { "README.md": "README.project.md" } } }));
  put("old/onboarding/README.project.md", "# Old\n");
  assert.doesNotMatch(run("onboard").stdout, /restore it from git/);
  chmodSync(join(root, "old/onboarding"), 0);
  try {
    const { stdout } = run("onboard");
    assert.doesNotMatch(stdout, /restore it from git/);
    assert.match(stdout, /could not run: .*old\/onboarding\/README.project.md could not be looked at: EACCES/);
    put("README.project.md", "# Original\n");
    assert.match(run("onboard").stdout, /README\.project\.md: still to be retired: .*move it to old\/onboarding\/README\.project\.md/);
  } finally { chmodSync(join(root, "old/onboarding"), 0o755); }
});

test("start does not go by a default for a setting that is not valid", (t) => {
  const { root, put } = fixture(t);
  put("now.md", "# Now\n");
  put("plan.md", "x (paused 2020-01-01)\n");
  const profile = { history: { ...PROFILE.history, base: false }, card: { file: "now.md", maxLines: "x" }, research: { dir: "notes", items: "plan.md" } };
  const report = api.start(root, profile);
  assert.match(report.background.reason, /history\.base/);
  assert.equal(report.background.base, undefined);
  assert.equal(report.background.title, "base");
  assert.match(report.card.reason, /card\.maxLines/);
  assert.equal(report.plan.paused.length, 1);
  assert.match(api.start(root, { ...profile, research: { ...profile.research, openUntil: 5 } }).plan.reason, /invalid setting \(research/);
});

test("impact and garden refuse a profile with a mistake, and a checkout with hidden untracked files pins nothing", (t) => {
  const { root, git } = fixture(t);
  const mistake = { ...PROFILE, codeToDocs: [{ code: "src/**", doc: "a.md" }] };
  for (const reader of [api.impact, api.gardenManifest]) assert.throws(() => reader(root, mistake), /codeToDocs\[0\]\.docs is required/);
  git("checkout", "-q", "--", ".");
  assert.equal(source(root), git("rev-parse", "HEAD").trim());
  git("config", "status.showUntrackedFiles", "no");
  writeFileSync(join(root, "extra"), "x");
  assert.throws(() => source(root), /uncommitted changes/);
});

test("only an unsearched current document has an unknown pin scope", permissions, (t) => {
  const { root, put, git, run } = fixture(t);
  put("a.md", "# A\n");
  put("hidden/tracked.md", "# T\n");
  git("add", "hidden/tracked.md");
  put("hidden/new.md", "# N\n\n<!-- pin: src/x.js -->\n");
  put("old/z.md", "# History\n");
  chmodSync(join(root, "hidden"), 0o111);
  try {
    const p = api.project(root, PROFILE);
    for (const file of ["hidden/tracked.md", "hidden/new.md", "hidden/gone.md", "src/x.js", "old/z.md"]) {
      for (const scope of [{ files: [file] }, { pins: [file + ":3"] }]) {
        const [one] = api.syncPins(p, scope);
        if (file === "hidden/new.md") {
          assert.equal(one.status, "unreadable");
          assert.match(one.detail, /hidden.*Permission denied/);
          assert.doesNotMatch(one.detail, /no pin found/);
        } else {
          assert.equal(one.status, "no-match", file);
          assert.match(one.detail, /^no pin found/);
        }
      }
    }
    assert.match(run("pin", "--write", "--all").stdout, /no pin found in any current document .*as far as could be read .*hidden/);
  } finally { chmodSync(join(root, "hidden"), 0o755); }
});

test("every check carries the same gap, including errors, without changing exit rules", permissions, (t) => {
  const { root, put, run } = fixture(t);
  put("far/a.md", "# A\n");
  put("far/b.md", "# B\n");
  const results = () => JSON.parse(run("check", "--require-base", "--json").stdout);
  assert.ok(results().every((one) => !("missed" in one)));
  chmodSync(join(root, "far"), 0);
  try {
    const { stdout, status } = run("check");
    assert.equal(status, 1);
    assert.equal(run("check", "--report").status, 0);
    assert.match(stdout, /^Not everything was read, so no check covers it, .*far/);
    assert.equal(stdout.match(/Not everything was read/g).length, 1);
    for (const tag of ["part", "FAIL", "aid", "note"]) assert.match(stdout, new RegExp("^" + tag + " ", "m"));
    assert.doesNotMatch(stdout, /^ok /m);
    assert.match(run("garden").stdout, /^Not everything was read: .*far.*\nDoc-gardening manifest/);
    const onboard = run("onboard").stdout;
    assert.equal(onboard.match(/not everything was read, so no step covers it: .*far/g).length, 1);
    assert.match(onboard, /no step covers it: .*far[\s\S]*suggestions:/);
    put("b.md", "[one](far/a.md)\n");
    const failed = run("check", "--report");
    assert.equal(failed.status, 1);
    assert.match(failed.stdout, /^ERR  links and anchors resolve/m);
    const all = results();
    assert.ok(all.some((one) => one.errors?.length));
    assert.match(all[0].missed, /far/);
    assert.ok(all.every((one) => one.missed === all[0].missed));
  } finally { chmodSync(join(root, "far"), 0o755); }
});

test("only the mapping is incomplete when its target alone cannot be resolved", permissions, (t) => {
  const { root, put, run } = fixture(t);
  put(".gitignore", "private/\n");
  put("private/doc.md", "# Doc\n");
  put("docaxioms.json", JSON.stringify({ ...PROFILE, codeToDocs: [{ code: "src/**", docs: ["private/doc.md", "a.md"] }] }));
  chmodSync(join(root, "private"), 0);
  try {
    const { header, mappings } = JSON.parse(run("impact", "--json").stdout);
    assert.equal(header.missed, null);
    assert.equal(mappings.compared, false);
    assert.match(mappings.reason, /private\/doc.md.*EACCES/);
    assert.deepEqual(mappings.findings.map((one) => one.file), ["a.md"]);
    assert.ok(run("impact").stdout.split("5. Mapped code changed")[1].split("\n\n")[0].includes("not compared in full: " + mappings.reason));
    assert.ok(run("start").stdout.includes("Mapped code changed not compared: " + mappings.reason));
  } finally { chmodSync(join(root, "private"), 0o755); }
});

test("one readable log keeps the findings but cannot prove what both logs say", permissions, (t) => {
  const { root, put, git, run } = fixture(t);
  const rows = "# Decisions\n\n| # | Decision |\n|---|---|\n| D-1 | one |\n";
  put("docaxioms.json", JSON.stringify({ ...PROFILE, decisions: { file: "d.md", id: "D-" }, log: ["log.md", "far/log.md"] }));
  put("d.md", rows);
  put("log.md", "# Log\n\n- Garden: [\"a.md\"]; 1 finding; by me\n");
  git("add", "-A");
  git("commit", "-qm", "logs");
  for (let n = 0; n < 10; n++) {
    put("src/x.js", n + "\n");
    git("commit", "-qam", String(n));
  }
  put("d.md", rows + "| D-2 | two |\n");
  put("far/log.md", "- D-2\n- Garden: [\"a.md\"]; 0 findings; by me\n");
  const findings = () => JSON.parse(run("check", "--json").stdout).flatMap((one) => one.findings)
    .filter((one) => ["decision-not-logged", "garden-due-commits"].includes(one.code)).map((one) => one.message).join("\n");
  assert.equal(findings(), "");
  chmodSync(join(root, "far"), 0);
  try {
    const text = findings();
    assert.match(text, /D-2.*no log names it, as far as could be read .*far/);
    assert.match(text, /no Garden: line names 0.*as far as could be read .*far/);
    put("log.md", "# Log\n");
    assert.match(findings(), /no Garden: line names 1.*as far as could be read .*far/);
  } finally { chmodSync(join(root, "far"), 0o755); }
});

// Add diagnostics to a real git read without changing its output or exit status.
function warningGit(t, made) {
  const { root, put } = made;
  const path = process.env.PATH;
  const bin = join(root, ".git/bin");
  put(".git/bin/git", `#!/bin/sh
export PATH="${path}"
case " $* " in
  *" status "*) cat "${bin}/warning" >&2 ;;
  *" ls-files "*"--others"*) cat "${bin}/warning" >&2; if test -f "${bin}/omit"; then exit 0; fi ;;
esac
exec git "$@"
`);
  chmodSync(join(bin, "git"), 0o755);
  process.env.PATH = bin + ":" + path;
  t.after(() => { process.env.PATH = path; });
  return (line) => put(".git/bin/warning", line + "\n");
}

test("partial reads keep unfamiliar diagnostics and accept only harmless whole lines", (t) => {
  const made = fixture(t);
  const { root, git, put } = made;
  git("checkout", "-q", "--", ".");
  const warn = warningGit(t, made);
  for (const line of ["src/x.js: Operation not permitted", "warning: an unknown disk error", "trace: failed"]) {
    warn(line);
    const { changes } = api.start(root, PROFILE);
    assert.equal(changes.checked, false, line);
    assert.equal(changes.reason, line);
  }
  warn("warning: CRLF will be replaced by LF in a.md.\nThe file will have its original line endings in your working directory");
  git("config", "core.autocrlf", "true");
  put("src/x.js", "x\r\n");
  const trace = process.env.GIT_TRACE;
  try {
    process.env.GIT_TRACE = "1";
    assert.equal(read(root, ["status", "--porcelain=v1"]).err.includes("trace:"), false);
    assert.equal(changedFiles(root, { base: "HEAD" }).missed, null);
  } finally { if (trace === undefined) delete process.env.GIT_TRACE; else process.env.GIT_TRACE = trace; }
});

test("partial reads distinguish one file, its neighbour and a project-wide gap", (t) => {
  const made = fixture(t);
  const { root, put, git } = made;
  put("sub/docs/refused.md", "one");
  put("sub/docs/other.md", "two");
  const warn = warningGit(t, made);
  const folder = join(root, "sub");
  const status = () => api.syncPins(api.project(folder, {}), { files: ["docs/refused.md", "docs/other.md"] }).map((one) => one.status);
  put("sub/.gitignore", "docs/*.md\n");
  const both = ["no-match", "no-match"];
  warn("sub/docs/refused.md: Permission denied");
  assert.deepEqual(status(), both);
  // Leave these two out of the enumeration only, so check-ignore knows neither is ignored.
  put("sub/.gitignore", "");
  put(".git/bin/omit", "");
  assert.deepEqual(status(), ["unreadable", "no-match"]);
  git("config", "core.excludesFile", "sub/global");
  for (const line of ["warning: unknown", ...[".gitignore", ".git/info/exclude", "sub/global", "sub/docs/.gitignore"].map((name) => "warning: unable to access '" + name + "': Operation not permitted")]) {
    warn(line);
    assert.deepEqual(status(), ["unreadable", "unreadable"], line);
  }
});

test("partial reads count a conflicted pin once", (t) => {
  const { root, put, git } = fixture(t);
  git("switch", "-qc", "side");
  put("a.md", "# Side\n");
  git("commit", "-qam", "side");
  git("switch", "-q", "main");
  put("a.md", "# Main\n");
  git("commit", "-qam", "main");
  assert.throws(() => git("merge", "side"));
  put("a.md", "# A\n\n<!-- pin: src/x.js -->\n");
  assert.equal(api.impact(root, PROFILE).pins.length, 1);
});

test("partial reads use the same scope for anchors and explicit pins", permissions, (t) => {
  const { root, put } = fixture(t);
  put("a.md", "<!-- pin: far/d.md#d -->\n");
  put("far/d.md", "# D\n");
  put(".gitignore", "skip.md\n");
  put("skip.md", "# S\n");
  chmodSync(join(root, "far"), 0o111);
  try {
    const p = api.project(root, PROFILE);
    assert.equal(api.inspectPins(p)[0].status, "unreadable");
    assert.equal(api.syncPins(p, { files: ["skip.md"] })[0].status, "no-match");
    assert.equal(api.project(root, { ...PROFILE, ignore: ["far"] }).missed, null);
  } finally { chmodSync(join(root, "far"), 0o755); }
});

test("partial reads qualify early budgets even for a folder hidden only from today's list", permissions, async (t) => {
  const { root, put } = fixture(t);
  put(".gitignore", "far/\n");
  put("far/d.md", "# D\n");
  const profile = { ...PROFILE, ignore: ["far"], budgets: [{ files: "far/*.md", maxLines: 1 }] };
  chmodSync(join(root, "far"), 0);
  try {
    assert.equal(api.project(root, profile).missed, null);
    const results = await api.check(root, profile);
    assert.match(results.flatMap((one) => one.notes).join(), /budget files .*as far as could be read .*far/);
    assert.ok(results.every((one) => /far/.test(one.missed)));
  } finally { chmodSync(join(root, "far"), 0o755); }
});

test("partial reads keep a failed walk with its checks", (t) => {
  const { root, run } = fixture(t);
  const before = process.env.TMPDIR;
  try {
    process.env.TMPDIR = join(root, "missing");
    const results = JSON.parse(run("check", "--json").stdout);
    assert.ok(results.some((one) => /mkdtemp/.test(one.errors)));
    assert.ok(results.some((one) => one.findings.some((item) => /code it describes changed/.test(item.message))));
  } finally { if (before === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = before; }
});

test("partial reads distinguish absent entries from folders and broken or external links", (t) => {
  const { root, put } = fixture(t);
  const outside = fixture(t);
  outside.put("out.md", "docaxioms start");
  symlinkSync(join(outside.root, "out.md"), join(root, "out.md"));
  symlinkSync("missing", join(root, "broken.md"));
  const commit = "0".repeat(40);
  put("docaxioms.json", JSON.stringify({ core: { dir: "core", version: "0.0.0", commit, files: {} }, entries: ["out.md", "missing", "broken.md", "src", "a.md"] }));
  assert.match(update(root, commit), /^out.md, broken.md, src could not be read/);
  put("a.md", "docaxioms start");
  assert.equal(update(root, commit), undefined);
});

test("partial reads give JSON reasons for missing bases and keep the individual text notes", (t) => {
  const { put, run } = fixture(t);
  put("docaxioms.json", JSON.stringify({ ...PROFILE, codeToDocs: ["absent1", "absent2"].map((base) => ({ ...PROFILE.codeToDocs[0], base })) }));
  const { mappings } = JSON.parse(run("impact", "--json").stdout);
  assert.match(mappings.reason, /absent1.*absent2/);
  assert.doesNotMatch(run("impact").stdout.split("5. Mapped code changed")[1].split("\n\n")[0], /not compared in full:/);
  assert.doesNotMatch(run("start").stdout, /Mapped code changed not compared/);
});

test("partial reads skip a folder excluded from both the project and its base", permissions, async (t) => {
  const { root, put, git } = fixture(t);
  const profile = { ...PROFILE, ignore: ["far"] };
  put("docaxioms.json", JSON.stringify(profile));
  git("commit", "-qam", "exclude far");
  put("far/d.md", "# D\n");
  chmodSync(join(root, "far"), 0);
  try {
    const results = await api.check(root, profile);
    assert.ok(results.every((one) => !one.missed));
  } finally { chmodSync(join(root, "far"), 0o755); }
});

for (const gap of [false, true]) test(`an ignored document behind a refusal stays excluded, unrelated gap ${gap}`, permissions, (t) => {
  const { root, put, run } = fixture(t);
  put(".gitignore", "private/\n");
  put("private/d.md", "# D\n");
  put("a.md", "<!-- pin: private/d.md#d -->\n");
  put("far/x", "x");
  const folders = gap ? ["private", "far"] : ["private"];
  for (const dir of folders) chmodSync(join(root, dir), 0);
  try {
    const p = api.project(root, PROFILE);
    assert.equal(api.inspectPins(p)[0].status, "not-current");
    assert.match(run("pin", "--file", "private/d.md").stdout, /no pin found in "private\/d.md"/);
    assert.equal(Boolean(p.missed), gap);
    assert.doesNotMatch(p.missed ?? "", /private/);
  } finally { for (const dir of folders) chmodSync(join(root, dir), 0o755); }
});

test("a document outside the project stays excluded when git cannot decide", (t) => {
  const { root } = fixture(t);
  assert.equal(api.project(root, PROFILE).documentStatus("../out.md").status, "not-current");
});

test("a document ignored by name adds no gap behind a refusal", permissions, (t) => {
  const { root, put } = fixture(t);
  put(".gitignore", "x.md\n");
  put("private/x.md", "# X\n");
  chmodSync(join(root, "private"), 0);
  try {
    const p = api.project(root, PROFILE);
    const before = p.missed;
    assert.equal(p.documentStatus("private/x.md").status, "not-current");
    assert.equal(p.missed, before);
  } finally { chmodSync(join(root, "private"), 0o755); }
});

test("a submodule stays excluded when it or its parent cannot be entered", permissions, (t) => {
  const { root, put, git } = fixture(t);
  put("part/d.md", "# D\n");
  mkdirSync(join(root, "group"));
  for (const [dir, file] of [["part", "part/d.md"], ["group", "group/part/d.md"]]) {
    if (dir === "group") git("mv", "part", "group/part");
    put("a.md", `<!-- pin: ${file}#d -->\n`);
    chmodSync(join(root, dir), 0);
    try {
      const p = api.project(root, PROFILE);
      const before = p.missed;
      assert.equal(p.documentStatus(file).status, "not-current", file);
      assert.equal(api.inspectPins(p)[0].status, "not-current", file);
      assert.equal(p.missed, before);
    } finally { chmodSync(join(root, dir), 0o755); }
  }
});

test("an unrelated gap does not put submodules or linked folders in scope", permissions, (t) => {
  const { root, put, run } = fixture(t);
  put("part/d.md", "# D\n");
  symlinkSync("src", join(root, "link"));
  put("src/d.md", "# D\n");
  put("far/x", "x");
  chmodSync(join(root, "far"), 0);
  try {
    assert.match(run("pin", "--file", "link/d.md").stdout, /no pin found in "link\/d.md"/);
    for (const deleted of [false, true]) {
      if (deleted) rmSync(join(root, "part"), { recursive: true });
      assert.match(run("pin", "--file", "part/d.md").stdout, /no pin found in "part\/d.md"/);
    }
  } finally { chmodSync(join(root, "far"), 0o755); }
});

test("a new mapped document missing from the listing is not reported as unchanged", permissions, (t) => {
  const { root, put } = fixture(t);
  put("far/d.md", "# D\n");
  chmodSync(join(root, "far"), 0o111);
  try {
    for (const docs of [["far/d.md"], ["far/d.md", "a.md"]]) {
      const result = mappingOutcome(api.project(root, { ...PROFILE, codeToDocs: [{ code: "src/**", docs }] }));
      assert.deepEqual(result.findings.map((one) => one.file), docs.slice(1));
      assert.equal(result.reported, docs.length - 1);
      assert.ok(result.notes.some((note) => /far\/d.md.*Permission denied/.test(note)));
    }
  } finally { chmodSync(join(root, "far"), 0o755); }
});

test("impact keeps a status-only gap separate from the comparison", permissions, (t) => {
  const { root, put, git, run } = fixture(t);
  put("docaxioms.json", JSON.stringify({ ...PROFILE, ignore: ["far"] }));
  git("commit", "-qam", "ignore far");
  const header = () => JSON.parse(run("impact", "--json").stdout).header;
  put("far/x", "x");
  chmodSync(join(root, "far"), 0);
  try {
    for (const dirty of [null, true]) {
      if (dirty) put("src/x.js", "3\n");
      const report = header();
      assert.equal(report.dirty, dirty);
      assert.equal(report.missed, null);
      assert.match(report.dirtyReason, /far.*Permission denied/);
      assert.ok(run("impact").stdout.split("\n")[0].includes(`uncommitted changes: ${dirty ? "yes" : "unknown"} (${report.dirtyReason})`));
    }
  } finally { chmodSync(join(root, "far"), 0o755); }
  assert.equal(header().dirtyReason, null);
});

test("update does not suggest writing below an external folder link", (t) => {
  const { root, put } = fixture(t);
  symlinkSync(fixture(t).root, join(root, "out"));
  const commit = "0".repeat(40);
  put("docaxioms.json", JSON.stringify({ core: { dir: "core", version: "0.0.0", commit, files: {} }, entries: ["out/entry.md"] }));
  assert.match(update(root, commit), /^out\/entry.md could not be read/);
});

for (const here of [false, true]) test(`onboard refuses an external archive, original here ${here}`, async (t) => {
  const { root, put } = fixture(t);
  symlinkSync(fixture(t).root, join(root, "old"));
  if (here) {
    put("README.project.md", "# Original\n");
    put("AGENTS.md", "# Entry\n");
    put("CLAUDE.md", "@AGENTS.md\n@README.project.md\n");
  }
  const { replaced, failing } = await api.onboard(root, { ...PROFILE, init: { replaced: { "README.md": "README.project.md" } } });
  assert.equal(replaced[0].state, here ? "here" : "unread");
  const messages = failing.map((one) => one.message).join("\n");
  assert.match(messages, /old\/onboarding\/README.project.md.*outside the project.*history.dir.*link/);
  assert.doesNotMatch(messages, /restore it from git|move it to old|CLAUDE.md.*@README.project.md/);
});

test("a diff removes its temporary index", (t) => {
  const { root } = fixture(t);
  const dir = mkdtempSync(join(tmpdir(), "diff-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = { ...process.env, TMPDIR: dir, TEMP: dir, TMP: dir };
  const result = spawnSync(process.execPath, ["bin/docaxioms.mjs", "impact", "--root", root], {
    encoding: "utf8", env,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /a.md: code it describes changed/);
  // The macOS launcher leaves its own xcrun_db in the folder.
  assert.deepEqual(readdirSync(dir).filter((name) => !name.startsWith("xcrun_db")), []);
});

test("source refuses a checkout with an incomplete status", permissions, (t) => {
  const { root, put, git } = fixture(t);
  git("checkout", "-q", "--", ".");
  put("far/x", "x");
  chmodSync(join(root, "far"), 0);
  try {
    assert.throws(() => source(root), /uncommitted changes is not known: .*far.*Permission denied/);
  } finally { chmodSync(join(root, "far"), 0o755); }
});

test("a link with an overlong file name is broken", (t) => {
  const { put, run } = fixture(t);
  put("a.md", `[long](${"x".repeat(300)}.md)\n`);
  const { stdout } = run("check");
  assert.match(stdout, /a.md: x+\.md leads to a file that does not exist/);
  assert.doesNotMatch(stdout, /could not be looked at/);
});

test("a refused repository exclude file covers the whole project at the root", (t) => {
  const made = fixture(t);
  const warn = warningGit(t, made);
  made.put("new.md", "# New\n");
  made.put(".git/bin/omit", "");
  warn("warning: unable to access '.git/info/exclude': Permission denied");
  const result = api.project(made.root, PROFILE).documentStatus("new.md");
  assert.equal(result.status, "unreadable");
  assert.match(result.detail, /info\/exclude/);
});

test("a comparison with a base skips gaps under ignore", permissions, (t) => {
  const { root, put } = fixture(t);
  put("far/d.md", "# D\n");
  chmodSync(join(root, "far"), 0);
  try {
    const p = api.project(root, { ...PROFILE, ignore: ["far"] });
    const changes = p.changedSince(p.baseCommit("main"));
    assert.ok(changes.files.has("src/x.js"));
    assert.equal(changes.missed, null);
  } finally { chmodSync(join(root, "far"), 0o755); }
});

test("a clean checkout is not judged across gaps even under profile ignore", t => {
  const made = fixture(t);
  const { root, put } = made;
  put(".gitignore", "skip/\n");
  put("skip/a/b", "x");
  put("skip/other", "x");
  const warn = warningGit(t, made);
  for (const line of ["skip: Permission denied", "skip/a: Permission denied", "skip/a/b: Permission denied", "warning: unknown"]) {
    warn(line);
    const p = api.project(root, { ignore: ["skip"] });
    assert.equal(p.inCheckout("skip/a"), undefined, line);
    if (line.startsWith("skip/a")) assert.equal(p.inCheckout("skip/other"), false);
    assert.equal(p.inCheckout("."), true);
  }
});
