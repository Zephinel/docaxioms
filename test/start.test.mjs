import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { git as runGit } from "../src/git.mjs";
import * as api from "../src/index.mjs";

const history = { dir: "old", banner: "Old", erratum: "Correction", base: "main" };
const research = { dir: "notes", items: "plan.md", openUntil: "## Done" };
const card = { file: "now.md" };
const profile = { history, research, card };

function fixture(t, folder = "") {
  const top = mkdtempSync(join(tmpdir(), "start-"));
  t.after(() => rmSync(top, { recursive: true, force: true }));
  const root = join(top, folder);
  const put = (file, text) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  put("docaxioms.json", JSON.stringify(profile));
  const git = (...args) => execFileSync("git", ["-C", top, "-c", "user.name=t", "-c", "user.email=t@example.com",
    "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
  const init = () => git("init", "-q", "-b", "main");
  const commit = () => { git("add", "-A"); git("commit", "-qm", "base"); };
  const output = (...args) => execFileSync(process.execPath, ["bin/docaxioms.mjs", "start", "--root", root, ...args], { encoding: "utf8" });
  return { root, put, git, init, commit, output, report: () => JSON.parse(output("--json")) };
}

test("uncommitted work comes first even when another item is paused", (t) => {
  const { root, put, git, init, commit, output, report } = fixture(t);
  init();
  put("now.md", "# Now\r\n\r\n  as written  \r\n");
  put("b", "before");
  put("plan.md", "## Done");
  assert.match(output(), /^Check uncommitted changes first: .*\nNo paused/);
  put("plan.md", "# 继续 **(paused 2020-01-01)**。\n\n- [交付](x) (delivered 2020-01-02). <!-- ok -->\n" +
    "\n~~~\n(paused 2000-10-10)\n~~~\n\n<!-- (paused 2020-01-01) -->\n\n(paused 2020-01-01) more\n\n## Done\n\n(delivered 2020-01-02)");
  commit();
  git("switch", "-qc", "work");
  put("b", "after");
  // The same text with another time: an ordinary git status would write the index.
  utimesSync(join(root, "now.md"), 1e9, 1e9);
  const before = () => [git("--no-optional-locks", "status", "--porcelain"), git("-c", "diff.autoRefreshIndex=false", "diff"), readFileSync(join(root, ".git/index"))];
  const snapshot = before();
  const text = output();
  assert.match(text, /^Check uncommitted changes first: 1\n1 paused/);
  assert.equal(output(), text);
  const json = output("--json");
  assert.equal(output("--json"), json);
  assert.deepEqual(before(), snapshot);
  const result = JSON.parse(json);
  assert.deepEqual(Object.keys(result), ["changes", "background", "card", "plan", "impact", "garden", "notLookedAt"]);
  assert.deepEqual(result.changes, { checked: true, reason: null, items: [{ path: "b", status: " M" }] });
  assert.deepEqual(result.impact, JSON.parse(JSON.stringify(api.impact(root, profile))));
  assert.deepEqual(result.card, { file: "now.md", text: readFileSync(join(root, "now.md"), "utf8"), truncated: false, reason: null });
  assert.deepEqual(result.plan, { file: "plan.md", reason: null, paused: [{ line: 1, text: "继续 (paused 2020-01-01)。" }],
    delivered: [{ line: 3, text: "交付 (delivered 2020-01-02)." }] });
  assert.ok(text.endsWith(result.notLookedAt + "\n"));
  commit();
  assert.match(output(), /^Uncommitted changes: none[\s\S]*plan.md:1[\s\S]*plan.md:3/);
  assert.deepEqual(report().background, { branch: "work", head: git("rev-parse", "HEAD").trim(), title: "base",
    ref: "main", base: git("rev-parse", "main").trim(), commits: 1, reason: null });
  git("switch", "--detach", "-q");
  assert.equal(report().background.branch, "detached");
});

test("git diff leaves the index as it was and still sees a change that only the text shows", (t) => {
  const { root, put, git, init, commit } = fixture(t);
  init();
  git("config", "core.trustctime", "false");
  const at = (file, seconds) => utimesSync(join(root, file), seconds, seconds);
  for (const file of ["same", "b"]) { put(file, "before"); at(file, 1e9); }
  commit();
  // The index is as old as the file, so git cannot trust the time of `b`, whose size is the same too.
  put("b", "after!");
  at("b", 1e9);
  at("same", 1e9 + 5);
  at(".git/index", 1e9);
  // With this setting git writes a second file beside the real index whenever it writes one that is not split.
  git("config", "core.splitIndex", "true");
  const names = readdirSync(join(root, ".git"));
  const index = readFileSync(join(root, ".git/index"));
  assert.equal(runGit(root, ["diff", "--name-only"]).out, "b\n");
  assert.deepEqual(readFileSync(join(root, ".git/index")), index);
  assert.deepEqual(readdirSync(join(root, ".git")), names);
});

test("git writes nothing in its folder for a submodule or a file monitor", (t) => {
  const { root, put, git, init, commit } = fixture(t);
  init();
  put("b", "before");
  put("part/c", "before");
  const part = (...args) => git("-C", join(root, "part"), ...args);
  part("init", "-q", "-b", "main");
  part("add", "-A");
  part("commit", "-qm", "part");
  commit();
  put("b", "after");
  const look = () => {
    for (const file of ["now.md", "part/c"]) if (existsSync(join(root, file))) utimesSync(join(root, file), 1e9, 1e9);
    const names = () => [".git", "part/.git"].flatMap((dir) => readdirSync(join(root, dir)).map((name) => `${dir}/${name}`));
    const indexes = () => [".git/index", "part/.git/index"].map((file) => readFileSync(join(root, file), "hex"));
    const was = [names(), indexes()];
    api.start(root, profile);
    assert.deepEqual([names(), indexes()], was);
  };
  look();
  git("config", "core.fsmonitor", "true");
  try { look(); } finally { try { git("fsmonitor--daemon", "stop"); } catch { /* none was started */ } }
});

test("only the project, every file, conflicts before the text limit", (t) => {
  const { put, git, init, commit, report, output } = fixture(t, "sub");
  init();
  git("config", "status.showUntrackedFiles", "no");
  put("../outside", "x");
  put("new/one", "1");
  put("new/two words", "2");
  const unborn = report();
  assert.equal(unborn.background.head, null);
  assert.deepEqual(unborn.changes.items.map((one) => one.path), ["docaxioms.json", "new/one", "new/two words"]);
  assert.equal(unborn.impact.header.dirty, true);
  put("z", "old");
  put("gone", "remove");
  commit();
  git("switch", "-qc", "side");
  put("z", "side");
  put("zz", "side");
  commit();
  git("switch", "-q", "main");
  put("z", "main");
  put("zz", "main");
  commit();
  assert.throws(() => git("merge", "side"));
  put("../outside", "y");
  git("mv", "sub/new/one", "sub/renamed");
  git("rm", "-q", "sub/gone");
  for (let i = 0; i < 25; i++) put("a" + i, "added");
  git("add", "sub/a*");
  put("new/two words", "modified");
  put("other/n", "new");
  const { items } = report().changes;
  assert.equal(items.length, 31);
  assert.deepEqual(items.slice(0, 2), [{ path: "z", status: "UU" }, { path: "zz", status: "AA" }]);
  assert.deepEqual(items.find((one) => one.from), { path: "renamed", status: "R ", from: "new/one" });
  for (const [path, status] of [["a0", "A "], ["new/two words", " M"], ["gone", "D "], ["other/n", "??"]]) {
    assert.ok(items.some((one) => one.path === path && one.status === status));
  }
  const text = output();
  assert.match(text, /^Check uncommitted changes first: 31[\s\S]*UU z\nAA zz/);
  assert.equal(text.match(/A  a\d+$/gm).length, 18);
});

test("missing parts say why, and the card keeps its own limits", (t) => {
  const { root, put, report, output } = fixture(t);
  const result = report();
  assert.equal(result.changes.checked, false);
  for (const key of ["card", "plan", "changes", "background"]) assert.ok(result[key].reason);
  assert.match(output(), /Heading renames, Decision changes, .*not compared: .*no commit/);
  put("plan.md", "x (paused 2020-01-01)");
  put("now.md", "x\n".repeat(46));
  const start = (settings) => api.start(root, settings);
  assert.match(start(profile).plan.reason, /cannot tell.*## Done/);
  assert.deepEqual(start(profile).card, { file: "now.md", truncated: true, text: "x\n".repeat(45), reason: null });
  put("now.md", "12345");
  assert.equal(start({ card: { ...card, maxChars: 3 } }).card.text, "123");
  put("now.md", "123\r\n456");
  assert.equal(start({ card: { ...card, maxChars: 4 } }).card.text, "123\r\n");
  put("now.md", "x".repeat(4001));
  assert.equal(start({ card }).card.text.length, 4000);
  const invalid = start({ card: { file: 5 }, research: { items: 5 } });
  assert.match(start({}).card.reason + start({}).plan.reason, /card.file is not set.*research.items is not set/);
  assert.match(invalid.card.reason, /invalid setting \(card/);
  assert.match(invalid.plan.reason, /invalid setting \(research/);
});

test("impact and status failures leave readable documents", (t) => {
  const { put, init, commit, output, report } = fixture(t);
  init();
  put("plan.md", "paused (paused 2020-01-01)\n\n## Done");
  put("now.md", "stage");
  commit();
  put(".git/index", "bad index");
  const result = report();
  assert.match(result.impact.reason, /git/);
  assert.ok(result.changes.reason);
  assert.ok(result.garden.reason);
  assert.doesNotMatch(output(), /docaxioms garden/);
  assert.equal(result.card.text, "stage");
  assert.equal(result.plan.paused.length, 1);
  assert.match(output(), /stage[\s\S]*Impact.*git/);
});

test("impact shows five locations per priority and preserves comparison notes", (t) => {
  const { put, init, commit, output } = fixture(t);
  init();
  put("docaxioms.json", JSON.stringify({ codeToDocs: [{ code: "missing/**", docs: "a.md" }] }));
  put("s", "two");
  put("a.md", ("<!-- pin: missing -->\n").repeat(6) + ("<!-- pin: s@00000000 -->\n").repeat(6));
  commit();
  const text = output();
  assert.match(text, /Settle first: 6.*a.md:5/);
  assert.match(text, /Review now: 6.*a.md:11/);
  assert.doesNotMatch(text, /a.md:(6|12)\b|Decision changes: 0/);
  assert.match(text, /codeToDocs\[0\].*not compared: .*origin\/main/);
  assert.match(text, /matches no file/);
});

test("a folder that cannot be read leaves the list of changes open", { skip: process.getuid?.() === 0 || process.platform === "win32" }, (t) => {
  const { root, put, init, commit, output, report } = fixture(t);
  init();
  put("plan.md", "## Done");
  put("a.md", "# A");
  commit();
  put("locked/file", "x");
  chmodSync(join(root, "locked"), 0);
  try {
    assert.match(output(), /^Uncommitted changes: could not check: .*locked/);
    assert.equal(report().impact.header.dirty, null);
    put("a.md", "# B");
    assert.match(output(), /^Check uncommitted changes first: 1\nThe list may not be complete: .*locked/);
    assert.equal(report().impact.header.dirty, true);
  } finally {
    chmodSync(join(root, "locked"), 0o755);
  }
});

test("what could not be compared is never shown as nothing", (t) => {
  const { root, put, init, commit, output, report } = fixture(t);
  init();
  put("a.md", "# A");
  commit();
  // The same profile that the impact command refuses.
  put("docaxioms.json", JSON.stringify({ ...profile, codeToDocs: [{ code: "src/**", doc: "a.md" }] }));
  assert.match(report().impact.reason, /codeToDocs\[0\]\.docs is required/);
  assert.match(output(), /Impact unavailable: .*codeToDocs/);
  // A mapping without a base is named, beside the findings of the others.
  put("docaxioms.json", JSON.stringify({ ...profile, codeToDocs: [{ code: "*.js", docs: "now.md" }, { code: "*.ts", docs: "now.md", base: "nope" }] }));
  put("x.js", "1");
  assert.match(output(), /Missing mapped documents: 1\n[\s\S]*codeToDocs\[1\] not compared: base "nope"/);
  // A project in a folder that the repository around it ignores is not part of that repository.
  put(".gitignore", "scratch/");
  put("scratch/docaxioms.json", "{}");
  const inner = api.start(join(root, "scratch"), {});
  assert.equal(inner.background.branch, undefined);
  assert.match(inner.background.reason, /not in a git work tree/);
});

test("the guide names the command and both marks as start reads them", (t) => {
  const guide = readFileSync("core/GUIDE.md", "utf8");
  assert.match(guide.split("## Before work")[1].split("\n## ")[0], /run `docaxioms start`/);
  const row = guide.split("\n").find((one) => one.startsWith("| You stop before"));
  assert.ok(row.includes("YYYY-MM-DD"));
  const { root, put } = fixture(t);
  for (const mark of ["paused", "delivered"]) {
    const example = `(${mark} <date>)`;
    assert.ok(row.includes("`" + example + "`"));
    put("plan.md", example.replace("<date>", "2020-01-01") + "\n\n## Done");
    assert.equal(api.start(root, profile).plan[mark].length, 1);
  }
});
