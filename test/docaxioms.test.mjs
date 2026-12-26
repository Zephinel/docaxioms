// init, update and CLI: a project's own files are never overwritten, and the core comes whole, pinned, or not at all.
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, chmodSync, cpSync, existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { check } from "../src/check.mjs";
import { project } from "../src/project.mjs";
import { checkCommand, init, packageVersion, source, update } from "../src/manage.mjs";
import { parseMarkdown } from "../src/markdown.mjs";
import { parseDecisionRows } from "../src/decisions.mjs";
import { SCHEMA } from "../src/profile.mjs";
import { canonical, differences } from "../src/relaxations.mjs";
import { slug } from "github-slugger";
import { toString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";

const CLI = fileURLToPath(new URL("../bin/docaxioms.mjs", import.meta.url));

const inProject = (name, run) => test(name, async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-"));
  const at = (file) => join(root, file);
  try {
    await run({
      root,
      at,
      read: (file) => readFileSync(at(file), "utf8"),
      profile: () => JSON.parse(readFileSync(at("docaxioms.json"), "utf8")),
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
const failing = async (root, profile) => (await check(root, profile))
  .filter((result) => result.level !== "aid" && result.problems.length)
  .map((result) => result.name);

inProject("a new project passes its own check and pins version plus pure-text core files", async ({ root, at, read, profile }) => {
  init(root, "c1");
  assert.equal(profile().core.commit, "c1");
  assert.equal(profile().core.version, packageVersion());
  assert.deepEqual(await failing(root, profile()), []);
  assert.equal(existsSync(at("docaxioms/AXIOMS.lock.md")), true);
  assert.equal(existsSync(at("docaxioms/GUIDE.md")), true);
  assert.equal(existsSync(at("docaxioms/GARDEN.md")), true);
  assert.equal(existsSync(at("docaxioms/check.mjs")), false);
  assert.equal(read("CLAUDE.md").trim(), "@AGENTS.md");
});
inProject("a project's records stay where they are, and init runs once", async ({ root, at, read, profile }) => {
  mkdirSync(at("docs/history"), { recursive: true });
  const records = { "docs/decisions.md": "my decisions\n", "docs/log.md": "my log\n", "docs/history/README.md": "my history\n" };
  for (const [file, text] of Object.entries(records)) writeFileSync(at(file), text);
  init(root, "c1");
  for (const [file, text] of Object.entries(records)) assert.equal(read(file), text);
  assert.deepEqual(profile().init, { docs: "docs" });
  assert.throws(() => init(root, "c2"), /run docaxioms update instead/);
});

const files = (root, dir = "") => readdirSync(join(root, dir), { withFileTypes: true }).filter((entry) => entry.name !== ".git")
  .flatMap((entry) => {
    const path = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) return files(root, path);
    return [[path, entry.isSymbolicLink() ? "a link" : readFileSync(join(root, path), "utf8")]];
  }).sort();

inProject("init renames a project's own entry, card, index and plan, and the new entry has them read first", async ({ root, at, read, profile }) => {
  mkdirSync(at("docs"));
  mkdirSync(at("frontend"));
  writeFileSync(at("frontend/AGENTS.md"), "[root](../AGENTS.md)\n");
  writeFileSync(at("AGENTS.md"), "# Mine\n\nRun the tests.\n");
  writeFileSync(at("CLAUDE.md"), "@AGENTS.md\nUse tabs.\n");
  writeFileSync(at("CURRENT.md"), "# Now\n\n[plan](docs/plan.md)\n");
  writeFileSync(at("docs/README.md"), "# Index\n");
  writeFileSync(at("docs/plan.md"), "# Plan\n\n## Task\n");
  init(root, "c1");
  assert.equal(read("AGENTS.project.md"), "# Mine\n\nRun the tests.\n");
  assert.equal(read("CLAUDE.project.md"), "@AGENTS.md\nUse tabs.\n");
  assert.equal(read("CURRENT.project.md"), "# Now\n\n[plan](docs/plan.project.md)\n");
  assert.equal(read("docs/README.project.md"), "# Index\n");
  assert.equal(read("docs/plan.project.md"), "# Plan\n\n## Task\n");
  assert.equal(read("frontend/AGENTS.md"), "[root](../AGENTS.md)\n");
  assert.equal(read("CLAUDE.md"), "@AGENTS.md\n@CLAUDE.project.md\n");
  const replaced = {
    "AGENTS.md": "AGENTS.project.md", "CLAUDE.md": "CLAUDE.project.md", "CURRENT.md": "CURRENT.project.md",
    "docs/README.md": "docs/README.project.md", "docs/plan.md": "docs/plan.project.md",
  };
  assert.deepEqual(profile().init, { docs: "docs", replaced });
  for (const to of Object.values(replaced)) assert.ok(read("AGENTS.md").includes(`](${to})`), to);
  assert.match(read("AGENTS.md"), /^# For agents\n\n\*\*Read first\.\*\*/);
  // A later session sees only the entry, so the entry says where the steps of the move are.
  assert.match(read("AGENTS.md"), /\*\*Read first\.\*\*[^\n]*`npx --no-install docaxioms onboard --guide`/);
  assert.match(read("docs/plan.md"), /^# Plan/);
  assert.deepEqual(await failing(root, profile()), []);
  update(root, "c2");
  assert.deepEqual(profile().init.replaced, replaced);
});

inProject("init points a renamed file's links to other renamed files at their new names, and changes nothing else", async ({ root, at, read }) => {
  mkdirSync(at("docs"));
  writeFileSync(at("docs/plan.md"), "# Plan\n");
  writeFileSync(at("AGENTS.md"), "# Mine\n");
  const lines = [
    ["[self](README.md#top)", "[self](README.project.md#top)"],
    ["[task](plan.md#task \"Task\")", "[task](plan.project.md#task \"Task\")"],
    ["[angle](<./plan.md#task>)", "[angle](<./plan.project.md#task>)"],
    ["[from the root](/AGENTS.md?raw=1)", "[from the root](/AGENTS.project.md?raw=1)"],
    ["![picture](../AGENTS.md)", "![picture](../AGENTS.project.md)"],
    ["\t[tabbed](plan.md)", "\t[tabbed](plan.md)"],
    ["> [quoted](plan.md) and [ref][r]", "> [quoted](plan.project.md) and [ref][r]"],
    ["[r]: plan.md#task", "[r]: plan.project.md#task"],
    // Written with an escape, a character reference or percent signs, a destination still leads to the same file.
    ["[e](plan\\.md) [c](pl&#97;n&#46;md#task) [p](plan%2Emd) [h](plan.md&#35;task) [s](plan.md\\#task)", "[e](plan.project\\.md) [c](pl&#97;n.project&#46;md#task) [p](plan.project%2Emd) [h](plan.project.md&#35;task) [s](plan.project.md\\#task)"],
    ["`[code](plan.md)` [here](#top) [log](log.md) [web](https://example.com/plan.md) [other](notes/plan.md)", "`[code](plan.md)` [here](#top) [log](log.md) [web](https://example.com/plan.md) [other](notes/plan.md)"],
  ];
  // A byte order mark and CRLF stay as they are.
  // Windows refuses to rewrite a read-only file, so it is read-only elsewhere only.
  const mode = process.platform === "win32" ? 0o644 : 0o444;
  writeFileSync(at("docs/README.md"), `\uFEFF${lines.map(([before]) => before).join("\r\n\r\n")}\r\n`, { mode });
  // Bytes that are not UTF-8 would not survive a rewrite, so such a file is only renamed.
  const latin1 = Buffer.from("caf\xe9 [plan](docs/plan.md)\n", "latin1");
  writeFileSync(at("CURRENT.md"), latin1);
  init(root, "c1");
  assert.equal(read("docs/README.project.md"), `\uFEFF${lines.map(([, after]) => after).join("\r\n\r\n")}\r\n`);
  if (process.platform !== "win32") assert.equal(statSync(at("docs/README.project.md")).mode & 0o222, 0);
  assert.deepEqual(readFileSync(at("CURRENT.project.md")), latin1);
});

inProject("init rewrites a renamed file with two byte order marks, or a link in another case, at the right place", async ({ root, at, read }) => {
  mkdirSync(at("docs"));
  writeFileSync(at("docs/plan.md"), "# Plan\n");
  const insensitive = existsSync(at("docs/PLAN.MD"));
  writeFileSync(at("AGENTS.md"), "\uFEFF\uFEFF[a](docs/plan.md) [b](docs/PLAN.MD)\n");
  init(root, "c1");
  // Where case is not told apart, the other spelling led to the file too; elsewhere it led nowhere and stays.
  assert.equal(read("AGENTS.project.md"), `\uFEFF\uFEFF[a](docs/plan.project.md) [b](${insensitive ? "docs/PLAN.project.MD" : "docs/PLAN.MD"})\n`);
});

inProject("init reads a renamed file as the check reads it: byte order marks, a slash at the end, folders deeper down", async ({ root, at, read }) => {
  mkdirSync(at("doc/dev"), { recursive: true });
  // A second byte order mark is text, so what follows it is not indented code and does link.
  writeFileSync(at("CURRENT.md"), "\uFEFF\uFEFF    [a](doc/dev/plan.md)\n");
  // Here it is text before what would else be a definition, so this links nowhere.
  writeFileSync(at("CLAUDE.md"), "\uFEFF\uFEFF[r]: AGENTS.md\n");
  writeFileSync(at("doc/dev/plan.md"), "[up](../../AGENTS.md) [slash](plan.md/#task)\n");
  writeFileSync(at("doc/dev/README.md"), "# Overview\n");
  // However it is spelled, a link to the file the check would read is pointed on; so is an anchor of a folder,
  // which the check looks for in its README. A link to the folder itself still leads to it.
  writeFileSync(at("doc/dev/log.md"), "kept\n");
  writeFileSync(at("AGENTS.md"), "[a](doc/dev/plan.md//#task) [b](doc/dev/plan.md/.) [c](doc/dev/#overview) [d](/doc/dev#overview) [e](doc/dev/) [f](doc/#x)\n");
  init(root, "c1", { docs: "doc/dev" });
  assert.equal(read("AGENTS.project.md"), "[a](doc/dev/plan.project.md#task) [b](doc/dev/plan.project.md) [c](doc/dev/README.project.md#overview) [d](doc/dev/README.project.md#overview) [e](doc/dev/) [f](doc/#x)\n");
  assert.equal(read("CURRENT.project.md"), "\uFEFF\uFEFF    [a](doc/dev/plan.project.md)\n");
  assert.equal(read("CLAUDE.project.md"), "\uFEFF\uFEFF[r]: AGENTS.md\n");
  assert.equal(read("doc/dev/plan.project.md"), "[up](../../AGENTS.project.md) [slash](plan.project.md#task)\n");
});

inProject("a link written anew keeps its query and anchor as written, and one through a link in the file system is followed", async ({ root, at, read }) => {
  mkdirSync(at("docs"));
  writeFileSync(at("docs/plan.md"), "# Plan\n");
  writeFileSync(at("docs/README.md"), "# Index\n");
  const lines = [
    ["[a](docs/#x\\)z)", "[a](docs/README.project.md#x\\)z)"],
    ["[b](docs/#a&#41;b)", "[b](docs/README.project.md#a&#41;b)"],
    ["[c](<docs/#a%20b (1)>)", "[c](<docs/README.project.md#a%20b (1)>)"],
    ["[d](docs\\/?q=1&amp;r#top)", "[d](docs/README.project.md?q=1&amp;r#top)"],
    // An empty anchor names nothing in the folder's README, so the link still leads to the folder.
    ["[e](docs/#)", "[e](docs/#)"],
  ];
  if (process.platform !== "win32") {
    symlinkSync("docs", at("alias"));
    symlinkSync("docs/plan.md", at("shortcut.md"));
    lines.push(["[f](alias/plan.md#plan) [g](shortcut.md) [h](alias/#index)", "[f](docs/plan.project.md#plan) [g](docs/plan.project.md) [h](docs/README.project.md#index)"]);
  }
  writeFileSync(at("AGENTS.md"), `${lines.map(([before]) => before).join("\n\n")}\n`);
  init(root, "c1");
  assert.equal(read("AGENTS.project.md"), `${lines.map(([, after]) => after).join("\n\n")}\n`);
});

inProject("init writes into no file that is also known by another name", async ({ root, at, read }) => {
  const outside = mkdtempSync(join(tmpdir(), "docaxioms-outside-"));
  try {
    writeFileSync(join(outside, "shared.md"), "[plan](docs/plan.md)\n");
    mkdirSync(at("docs"));
    writeFileSync(at("docs/plan.md"), "# Plan\n");
    linkSync(join(outside, "shared.md"), at("CURRENT.md"));
    init(root, "c1");
    assert.equal(readFileSync(join(outside, "shared.md"), "utf8"), "[plan](docs/plan.md)\n");
    assert.equal(read("CURRENT.project.md"), "[plan](docs/plan.project.md)\n");
  } finally { rmSync(outside, { recursive: true, force: true }); }
});

inProject("an init that cannot finish leaves the project as it was", async ({ root, at }) => {
  if (process.platform === "win32" || process.getuid?.() === 0) return; // a read-only folder must stop the writing
  // One folder stops the copying aside of a renamed file, the other the writing of a template after the renames.
  for (const locked of ["docs", "docs/history"]) {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(at("docs/history"), { recursive: true });
    writeFileSync(at("AGENTS.md"), "[plan](docs/plan.md)\n", { mode: 0o444 });
    writeFileSync(at("docs/plan.md"), "# Plan\n");
    const before = files(root);
    chmodSync(at(locked), 0o555);
    try {
      assert.throws(() => init(root, "c1", { core: "spec/core" }), /EACCES|permission/, locked);
      assert.deepEqual(files(root), before, locked);
      assert.deepEqual(readdirSync(root).sort(), ["AGENTS.md", "docs"], locked);
      assert.equal(statSync(at("AGENTS.md")).mode & 0o777, 0o444, locked);
    } finally { chmodSync(at(locked), 0o755); }
    init(root, "c1", { core: "spec/core" });
  }
});

inProject("init does not open what is not a file, and refuses folders that differ only in case", async ({ root, at }) => {
  if (process.platform !== "win32") {
    execFileSync("mkfifo", [at("CLAUDE.md")]);
    // In its own process: reading a pipe nobody writes to would never return.
    const run = `import { init } from ${JSON.stringify(new URL("../src/manage.mjs", import.meta.url).href)}; init(${JSON.stringify(root)}, "c1");`;
    assert.throws(() => execFileSync(process.execPath, ["--input-type=module", "-e", run], { timeout: 10000, stdio: "pipe" }), /CLAUDE\.md is not a file/);
    rmSync(at("CLAUDE.md"));
  }
  assert.throws(() => init(root, "c1", { core: "Spec/core", docs: "spec/docs" }), /differ only in case/);
  assert.deepEqual(readdirSync(root), []);
});

inProject("the profile's record of init is checked like any key", async ({ root, profile }) => {
  init(root, "c1");
  for (const bad of [{ docs: "../x" }, { replaced: { "AGENTS.md": "/x" } }, { replaced: ["AGENTS.md"] }, { other: 1 }]) {
    assert.deepEqual(await failing(root, { ...profile(), init: bad }), ["the profile has only known keys and valid values"], JSON.stringify(bad));
  }
});

inProject("a CLAUDE.md that only imports AGENTS.md stays", async ({ root, at, read, profile }) => {
  writeFileSync(at("CLAUDE.md"), "\n@AGENTS.md  \n\n");
  init(root, "c1");
  assert.equal(read("CLAUDE.md"), "\n@AGENTS.md  \n\n");
  assert.equal(existsSync(at("CLAUDE.project.md")), false);
  assert.equal(profile().init.replaced, undefined);
});

inProject("init renames nothing and writes nothing when one file cannot be renamed safely", async ({ root, at }) => {
  const posix = process.platform !== "win32"; // symbolic links need extra rights there
  const cases = [
    [/AGENTS\.project\.md already exists/, () => writeFileSync(at("AGENTS.project.md"), "old\n")],
    [/only in case/, () => writeFileSync(at("claude.md"), "lower\n")],
    [/only in case/, () => writeFileSync(at("agents.project.md"), "lower\n")],
    [/CURRENT\.md is a folder/, () => mkdirSync(at("CURRENT.md"))],
    [/ignored by git/, () => {
      execFileSync("git", ["init", "-q"], { cwd: root });
      writeFileSync(at("CLAUDE.md"), "private\n");
      writeFileSync(at(".gitignore"), "CLAUDE.md\n");
    }],
    [/ignored by git/, () => {
      execFileSync("git", ["init", "-q"], { cwd: root });
      writeFileSync(at(".gitignore"), "*.project.md\n");
    }],
    ...(posix ? [
      [/symbolic link/, () => symlinkSync("AGENTS.md", at("CLAUDE.md"))],
      [/symbolic link/, () => symlinkSync("nowhere", at("AGENTS.project.md"))],
    ] : []),
  ];
  for (const [pattern, seed] of cases) {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(at("docs"), { recursive: true });
    writeFileSync(at("AGENTS.md"), "mine\n");
    writeFileSync(at("docs/plan.md"), "mine\n");
    seed();
    const before = files(root);
    assert.throws(() => init(root, "c1"), pattern, String(seed));
    assert.deepEqual(files(root), before, String(seed));
  }
});

inProject("init holds the specification in the folder it is given", async ({ root, at, read, profile }) => {
  init(root, "c1", { core: "spec/core/" });
  assert.equal(profile().core.dir, "spec/core");
  assert.equal(existsSync(at("docaxioms")), false);
  assert.equal(existsSync(at("spec/core/AXIOMS.lock.md")), true);
  assert.match(read("AGENTS.md"), /\]\(spec\/core\/GUIDE\.md\)/);
  assert.match(read("AGENTS.md"), /npx --no-install docaxioms garden/);
  assert.match(read("AGENTS.md"), /The files in `spec\/core\/` are pinned copies/);
  assert.deepEqual(await failing(root, profile()), []);
  update(root, "c2");
  assert.equal(profile().core.dir, "spec/core");
  // A backslash separates folders on Windows only, where these parts would lead out of the project.
  const kept = read("docaxioms.json");
  writeFileSync(at("docaxioms.json"), kept.replace('"spec/core"', JSON.stringify("spec\\..\\..\\out")));
  assert.throws(() => update(root, "c2"), /not a folder inside the project/);
  writeFileSync(at("docaxioms.json"), kept);
  // The default name is then free for the documents.
  rmSync(root, { recursive: true, force: true });
  mkdirSync(root);
  init(root, "c1", { core: "spec", docs: "docaxioms" });
  assert.match(read("AGENTS.md"), /\]\(spec\/GUIDE\.md\)/);
  assert.match(read("AGENTS.md"), /\]\(docaxioms\/README\.md\)/);
  assert.deepEqual(await failing(root, profile()), []);
  for (const [core, docs] of [["docs", "docs"], ["docs/core", "docs"], ["spec", "spec/docs"], ["Docs", "docs"], ["../out", "docs"], ["node_modules/x", "docs"], ["", "docs"], ["AGENTS.md", "docs"]]) {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(root);
    assert.throws(() => init(root, "c1", { core, docs }), /folder/, `${core} ${docs}`);
    assert.deepEqual(readdirSync(root), [], `${core} ${docs}`);
  }
});

inProject("a folder of the project's own name is not taken over", async ({ root, at, read }) => {
  mkdirSync(at("docaxioms")); writeFileSync(at("docaxioms/mine.txt"), "mine\n");
  assert.throws(() => init(root, "c1"), /of its own/);
  assert.equal(read("docaxioms/mine.txt"), "mine\n");
});
inProject("update pins the new commit and keeps the profile's other keys", async ({ root, at, profile }) => {
  init(root, "c1");
  writeFileSync(at("docaxioms.json"), JSON.stringify({ ...profile(), gonePaths: ["old/"] }));
  update(root, "c2");
  assert.equal(profile().core.commit, "c2"); assert.deepEqual(profile().gonePaths, ["old/"]);
});
inProject("update does not write over a local change, and the check names it", async ({ root, at, read, profile }) => {
  init(root, "c1"); appendFileSync(at("docaxioms/GUIDE.md"), "mine\n");
  assert.throws(() => update(root, "c2"), /was changed in the project/);
  assert.ok(read("docaxioms/GUIDE.md").endsWith("mine\n")); assert.equal(profile().core.commit, "c1");
  assert.deepEqual(await failing(root, profile()), ["core files are the pinned version"]);
});
inProject("update does not delete a file that is not the core's", async ({ root, at, read }) => {
  init(root, "c1"); writeFileSync(at("docaxioms/mine.txt"), "mine\n");
  assert.throws(() => update(root, "c2"), /is not one of the core files/);
  assert.equal(read("docaxioms/mine.txt"), "mine\n");
});
inProject("update removes a pinned core file that the core no longer has", async ({ root, at, profile }) => {
  init(root, "c1");
  writeFileSync(at("docaxioms/OLD.md"), "dropped\n");
  const pinned = profile();
  pinned.core.files["OLD.md"] = createHash("sha256").update("dropped\n").digest("hex");
  writeFileSync(at("docaxioms.json"), JSON.stringify(pinned));
  update(root, "c2");
  assert.equal(existsSync(at("docaxioms/OLD.md")), false);
  assert.equal("OLD.md" in profile().core.files, false);
});
inProject("changed axioms come only with the owner's word", async ({ root, at, profile }) => {
  init(root, "c1");
  execFileSync("chmod", ["644", at("docaxioms/AXIOMS.lock.md")]); writeFileSync(at("docaxioms/AXIOMS.lock.md"), "older axioms\n");
  const before = profile(); before.core.files["AXIOMS.lock.md"] = createHash("sha256").update("older axioms\n").digest("hex"); writeFileSync(at("docaxioms.json"), JSON.stringify(before));
  assert.throws(() => update(root, "c2"), /only on the owner's word/);
  assert.equal(profile().core.commit, "c1");
  update(root, "c2", { acceptAxioms: true });
  assert.deepEqual(await failing(root, profile()), []);
});
inProject("a project pins only what was committed, and source() returns undefined outside git", async ({ root, at }) => {
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
  cpSync(new URL("../core", import.meta.url), at("core"), { recursive: true });
  writeFileSync(at("package.json"), JSON.stringify({ name: "docaxioms", version: "0.2.0" }));
  assert.equal(source(root), undefined);
  assert.equal(packageVersion(root), "0.2.0");
  git("init", "-q"); git("add", "-A"); git("commit", "-qm", "base");
  assert.match(source(root), /^[0-9a-f]{40}$/);
  appendFileSync(at("core/GUIDE.md"), "x");
  assert.throws(() => source(root), /uncommitted/);
});
inProject("a core in a folder of another name stays there, and docaxioms/ stays the project's", async ({ root, at, read, profile }) => {
  init(root, "c1");
  cpSync(at("docaxioms"), at("law"), { recursive: true }); execFileSync("chmod", ["-R", "u+w", at("docaxioms")]); rmSync(at("docaxioms"), { recursive: true });
  const moved = profile(); moved.core.dir = "law"; writeFileSync(at("docaxioms.json"), JSON.stringify(moved));
  mkdirSync(at("docaxioms")); writeFileSync(at("docaxioms/mine.txt"), "mine\n");
  update(root, "c2");
  assert.equal(read("docaxioms/mine.txt"), "mine\n"); assert.equal(profile().core.dir, "law"); assert.equal(profile().core.commit, "c2");
});
inProject("a core folder outside the project is refused", async ({ root, at, profile }) => {
  init(root, "c1");
  for (const dir of ["../elsewhere", "", "/tmp/x", "a/../.."]) {
    const bad = profile(); bad.core.dir = dir; writeFileSync(at("docaxioms.json"), JSON.stringify(bad));
    assert.throws(() => update(root, "c2"), /folder/);
  }
});
inProject("an update writes only what changed", async ({ root, at }) => {
  const { statSync } = await import("node:fs");
  init(root, "c1"); const before = statSync(at("docaxioms/AXIOMS.lock.md"));
  update(root, "c2"); const after = statSync(at("docaxioms/AXIOMS.lock.md"));
  assert.deepEqual([after.ino, after.mtimeMs, after.mode], [before.ino, before.mtimeMs, before.mode]);
});
inProject("update refuses to overwrite or chmod hardlinked docaxioms.json or outdated core files", async ({ root, at, read, profile }) => {
  const outside = mkdtempSync(join(tmpdir(), "docaxioms-hardlink-"));
  try {
    // 1. Hardlinked docaxioms.json backup stays untouched.
    init(root, "c1");
    const profileBackup = join(outside, "docaxioms.backup.json");
    const origProfile = read("docaxioms.json");
    linkSync(at("docaxioms.json"), profileBackup);
    assert.throws(() => update(root, "c2"), /docaxioms\.json has multiple hard links/);
    assert.equal(read("docaxioms.json"), origProfile);
    assert.equal(readFileSync(profileBackup, "utf8"), origProfile);
    assert.equal(lstatSync(at("docaxioms.json")).ino, lstatSync(profileBackup).ino);
    rmSync(profileBackup);

    // 2. Hardlinked outdated core file stays untouched in both content and permissions.
    const guide = at("docaxioms/GUIDE.md");
    const oldGuide = "# Old guide\n";
    writeFileSync(guide, oldGuide);
    if (process.platform !== "win32") chmodSync(guide, 0o444);
    const updatedProfile = profile();
    updatedProfile.core.files["GUIDE.md"] = createHash("sha256").update(oldGuide).digest("hex");
    writeFileSync(at("docaxioms.json"), `${JSON.stringify(updatedProfile, null, 2)}\n`);
    const beforeProfile = read("docaxioms.json");
    const guideBackup = join(outside, "GUIDE.backup.md");
    linkSync(guide, guideBackup);
    const beforeMode = lstatSync(guideBackup).mode & 0o777;

    assert.throws(() => update(root, "c2"), /docaxioms\/GUIDE\.md has multiple hard links/);
    assert.equal(read("docaxioms/GUIDE.md"), oldGuide);
    assert.equal(readFileSync(guideBackup, "utf8"), oldGuide);
    assert.equal(lstatSync(guideBackup).mode & 0o777, beforeMode);
    assert.equal(read("docaxioms.json"), beforeProfile);
    rmSync(guideBackup);

    // Once the extra hard link is removed, update succeeds normally.
    update(root, "c2");
    assert.equal(profile().core.commit, "c2");
    assert.equal(read("docaxioms/GUIDE.md"), readFileSync(new URL("../core/GUIDE.md", import.meta.url), "utf8"));
  } finally {
    rmSync(outside, { recursive: true, force: true });
  }
});

inProject("a pinned name outside the core folder removes nothing", async ({ root, at, read, profile }) => {
  init(root, "c1"); writeFileSync(at("mine.md"), "mine\n");
  const bad = profile(); bad.core.files["../mine.md"] = createHash("sha256").update("mine\n").digest("hex"); writeFileSync(at("docaxioms.json"), JSON.stringify(bad));
  assert.throws(() => update(root, "c2"), /not a file of the core folder/);
  assert.equal(read("mine.md"), "mine\n");
});
inProject("CLI check respects gate vs aid exit codes, notes on --strict-aids, scoped pin --write previews, and garden", async ({ root, at, profile }) => {
  init(root, "c1");
  const configured = {
    ...profile(),
    evolutionary: { phrases: ["used to"] },
    codeToDocs: [{ code: "src/**", docs: ["docs/guide.md"], base: "origin/missing" }],
  };
  writeFileSync(at("docaxioms.json"), JSON.stringify(configured));
  writeFileSync(at("docs/guide.md"), "# Guide\n\nThis used to be manual.\n\n<!-- pin: README.md#L1-L2 -->\n");
  writeFileSync(at("docs/other.md"), "# Other\n\n<!-- pin: README.md -->\n");
  writeFileSync(at("README.md"), "# Demo\n\nSee [Guide](docs/guide.md) and [Other](docs/other.md).\n");
  appendFileSync(at("docs/README.md"), "\n- [Guide](guide.md)\n- [Other](other.md)\n");

  // Unpinned comment fails gate -> exit 1
  assert.throws(() => execFileSync("node", [CLI, "check", "--root", root], { stdio: "pipe" }));
  // --report exits 0 on findings
  execFileSync("node", [CLI, "check", "--root", root, "--report"], { stdio: "pipe" });
  // Bare pin --write without scope is refused (A7)
  assert.throws(() => execFileSync("node", [CLI, "pin", "--root", root, "--write"], { stdio: "pipe" }));
  // Scoped pin --write --file updates ONLY docs/guide.md and prints covered lines (R1)
  const pinOut = execFileSync("node", [CLI, "pin", "--root", root, "--write", "--file", "docs/guide.md"], { encoding: "utf8" });
  assert.match(pinOut, /1 \| # Demo/);
  assert.throws(() => execFileSync("node", [CLI, "check", "--root", root], { stdio: "pipe" }));
  // Pin the remaining doc
  execFileSync("node", [CLI, "pin", "--root", root, "--write", "--file", "docs/other.md"], { stdio: "pipe" });
  // A scope that names no pin is an error; one whose pins are all up to date is not
  assert.throws(() => execFileSync("node", [CLI, "pin", "--root", root, "--write", "--file", "README.md"], { stdio: "pipe" }));
  assert.throws(() => execFileSync("node", [CLI, "pin", "--root", root, "--write", "--pin", "docs/guide.md:99"], { stdio: "pipe" }));
  assert.match(execFileSync("node", [CLI, "pin", "--root", root, "--write", "--file", "docs/guide.md"], { encoding: "utf8" }), /all pins are up to date/);
  // Now evolutionary aid triggers -> default check exits 0, --strict-aids exits 1
  const out = execFileSync("node", [CLI, "check", "--root", root], { encoding: "utf8" });
  assert.match(out, /aid  current descriptions narrate past changes/);
  assert.match(out, /note: there is no commit to compare with/);
  assert.match(out, /^note code changed, but the documents mapped to it did not/m);
  assert.throws(() => execFileSync("node", [CLI, "check", "--root", root, "--strict-aids"], { stdio: "pipe" }));
  // Remove evolutionary wording: ONLY degraded note remains -> even --strict-aids MUST exit 0 (R3)
  writeFileSync(at("docs/guide.md"), readFileSync(at("docs/guide.md"), "utf8").replace("used to be", "is"));
  execFileSync("node", [CLI, "check", "--root", root, "--strict-aids"], { stdio: "pipe" });
  // garden --json lists descriptions (excluding CLAUDE.md and docs/log.md) and stageCard
  const garden = JSON.parse(execFileSync("node", [CLI, "garden", "--root", root, "--json"], { encoding: "utf8" }));
  assert.equal(garden.guidePath, "docaxioms/GARDEN.md");
  assert.equal(garden.stageCard.file, "CURRENT.md");
  assert.equal(garden.descriptions.some((d) => d.file === "CLAUDE.md"), false);
  assert.equal(garden.descriptions.some((d) => d.file === "docs/log.md"), false);
  assert.equal(garden.descriptions.find((d) => d.file === "docs/guide.md").pins, 1);
});
inProject("check exits 1 when a check cannot run, even with --report or --json (A6)", async ({ root, at, profile }) => {
  init(root, "c1");
  writeFileSync(at("own.mjs"), "export default [{ name: \"own\", axioms: \"A6\", run: () => { throw new Error(\"boom\"); } }];\n");
  writeFileSync(at("docaxioms.json"), JSON.stringify({ ...profile(), projectChecks: "own.mjs" }));
  for (const flags of [[], ["--report"], ["--json"], ["--report", "--json"]]) {
    let failed;
    try { execFileSync("node", [CLI, "check", "--root", root, ...flags], { stdio: "pipe" }); } catch (error) { failed = error; }
    assert.equal(failed?.status, 1, `check ${flags.join(" ")}`);
    assert.match(String(failed.stdout), /boom/);
  }
});

inProject("check --json keeps stdout for the list, flushes large JSON over a backpressured pipe, and sends projectChecks stdout to stderr", async ({ root, at, profile }) => {
  init(root, "c1");
  writeFileSync(
    at("own.mjs"),
    "console.log(\"loading\");\n"
      + "export default [{ name: \"own\", axioms: \"A6\", level: \"gate\", run: async () => {\n"
      + "  process.stdout.write(\"progress\\n\");\n"
      + "  return Array.from({ length: 1800 }, (_, i) => `problem-${i}-${'x'.repeat(80)}`);\n"
      + "} }];\n",
  );
  writeFileSync(at("docaxioms.json"), JSON.stringify({ ...profile(), projectChecks: "own.mjs" }));
  // Read over a backpressured pipe while check exits 1 on gate findings so truncation before exit would fail JSON.parse.
  const child = spawn(process.execPath, [CLI, "check", "--root", root, "--json"], { stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.pause();
  const out = [];
  const err = [];
  child.stderr.on("data", (chunk) => err.push(chunk));
  await new Promise((done) => setTimeout(done, 80));
  child.stdout.on("data", (chunk) => out.push(chunk));
  child.stdout.resume();
  const code = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  const stderr = Buffer.concat(err).toString("utf8");
  const stdout = Buffer.concat(out).toString("utf8");
  assert.equal(code, 1, stderr);
  const own = JSON.parse(stdout).find((one) => one.name === "own");
  assert.equal(own?.problems?.length, 1800);
  assert.match(stderr, /loading\nprogress\n/);
  // Without --json, a person reads what it prints where it always was.
  assert.match(spawnSync("node", [CLI, "check", "--root", root, "--report"], { encoding: "utf8" }).stdout, /progress\n/);
});

inProject("check reports an invalid profile as a finding; pin and garden refuse to run", async ({ root, at, profile }) => {
  init(root, "c1");
  writeFileSync(at("docaxioms.json"), JSON.stringify({ ...profile(), foo: 1 }));
  assert.throws(() => execFileSync("node", [CLI, "check", "--root", root], { stdio: "pipe" }));
  assert.match(execFileSync("node", [CLI, "check", "--root", root, "--report"], { encoding: "utf8" }), /foo is not a key/);
  for (const args of [["pin"], ["garden"]]) {
    let failed;
    try { execFileSync("node", [CLI, ...args, "--root", root], { stdio: "pipe" }); } catch (error) { failed = error; }
    assert.equal(failed?.status, 1, args.join(" "));
    assert.match(String(failed.stderr), /foo is not a key/);
  }
});

test("a project's copy carries the licence, the same as here", () => {
  assert.equal(readFileSync(new URL("../core/LICENSE", import.meta.url), "utf8"), readFileSync(new URL("../LICENSE", import.meta.url), "utf8"));
});

test("the printed check command changes into the project, and a POSIX shell reads the directory literally, CDPATH or not", { skip: process.platform === "win32" }, () => {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "docaxioms-cmd-")));
  try {
    assert.equal(checkCommand(base, base), "npx --no-install docaxioms check");
    const decoy = join(base, "decoy");
    for (const name of ["packages/docs", "bin", ".hidden", "C:/docs", "my docs", "docs$(echo injected)", "it's", "-docs", "a\\b", "x;y&z`w`"]) {
      mkdirSync(join(decoy, name), { recursive: true });
      const dir = join(base, name);
      mkdirSync(dir, { recursive: true });
      const command = checkCommand(dir, base);
      assert.ok(command.endsWith(" && npx --no-install docaxioms check"), command);
      const landed = execFileSync("/bin/sh", ["-c", command.replace("npx --no-install docaxioms check", "pwd -P")], { cwd: base, encoding: "utf8", env: { ...process.env, CDPATH: decoy } }).trim();
      assert.equal(landed, realpathSync(dir), command);
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

inProject("init names the files it made in full, even when the project path ends in a slash", async ({ root }) => {
  const made = init(`${root}/`);
  assert.ok(made.includes("AGENTS.md"), made.join(", "));
  assert.ok(made.includes("docs/README.md"), made.join(", "));
});

inProject("init keeps the documents in the folder it is given, and the new project passes its own check", async ({ root, at, read, profile }) => {
  for (const docs of ["documentation", "doc/dev/"]) {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(root);
    const folder = docs.replace(/\/$/, "");
    const made = init(root, "c1", { docs });
    assert.ok(made.includes(`${folder}/README.md`) && made.includes(`${folder}/history/README.md`), made.join(", "));
    assert.equal(existsSync(at("docs")), false);
    const { entries, reachable, pathPrefixes, decisions, log, research, history } = profile();
    assert.deepEqual([entries, reachable, pathPrefixes, decisions.file, log, research, history.dir], [
      ["AGENTS.md", "README.md", `${folder}/README.md`], `^(?:${folder}/|(?!docs/).+/(?:${folder}|docs)/)`, [`${folder}/`], `${folder}/decisions.md`,
      `${folder}/log.md`, { dir: `${folder}/research`, items: `${folder}/plan.md` }, `${folder}/history`,
    ]);
    assert.match(read("AGENTS.md"), new RegExp(`\\]\\(${folder}/README\\.md\\)`));
    assert.match(read("CURRENT.md"), new RegExp(`\\]\\(${folder}/log\\.md\\)`));
    assert.deepEqual(await failing(root, profile()), []);
  }
});

inProject("init refuses a documents folder outside the project or in the core's folder, and writes nothing", async ({ root }) => {
  for (const docs of ["", ".", "../out", "/abs", "a/../b", "docaxioms", "docaxioms/docs", "Docaxioms", "a\\b", "my docs", "a#b", "a?b", "$&", "x/.git/y", "Node_Modules", "c:/x"]) {
    assert.throws(() => init(root, "c1", { docs }), /documents folder/, docs);
    assert.deepEqual(readdirSync(root), [], docs);
  }
});

/** The CLI of a copy of the package outside git, in `base`: it pins a version and no commit. */
const packagedCli = (base) => {
  const pkg = join(base, "pkg");
  for (const part of ["bin", "src", "core", "templates", "package.json"]) cpSync(new URL(`../${part}`, import.meta.url), join(pkg, part), { recursive: true });
  mkdirSync(join(pkg, "docs"), { recursive: true });
  cpSync(new URL("../docs/onboarding.md", import.meta.url), join(pkg, "docs/onboarding.md"));
  symlinkSync(fileURLToPath(new URL("../node_modules", import.meta.url)), join(pkg, "node_modules"));
  return join(pkg, "bin/docaxioms.mjs");
};

test("a command that a message names runs as written in the project's folder", () => {
  const base = mkdtempSync(join(tmpdir(), "docaxioms-as-written-"));
  try {
    const cli = packagedCli(base);
    const run = (cwd, ...args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const one = join(base, "one");
    mkdirSync(one);
    assert.equal(run(base, "init", "one", "-d").status, 0);
    // As after an upgrade of the package: the project pins another version than the one that runs.
    const profile = JSON.parse(readFileSync(join(one, "docaxioms.json"), "utf8"));
    writeFileSync(join(one, "docaxioms.json"), JSON.stringify({ ...profile, core: { ...profile.core, version: "0.0.1" } }));
    const failed = run(one, "check");
    assert.equal(failed.status, 1);
    const named = /: run docaxioms ([a-z ]+), or run version 0\.0\.1/.exec(failed.stdout)[1].split(" ");
    const updated = run(one, ...named);
    assert.equal(updated.status, 0, updated.stderr);
    assert.equal(run(one, "check").status, 0);
    // In a folder that is no project it writes nothing, and says where it looked and what to name.
    const elsewhere = run(base, ...named);
    assert.equal(elsewhere.status, 1);
    assert.equal(elsewhere.stderr, `${realpathSync(base)} has no docaxioms.json: name the project's folder, or set it up with docaxioms init <project>\n`);
    // init makes files, so it still takes no folder for granted.
    assert.match(run(base, "init").stderr, /^usage:/);
    assert.deepEqual(readdirSync(base).sort(), ["one", "pkg"]);
  } finally { rmSync(base, { recursive: true, force: true }); }
});

test("the CLI asks for nothing with -d, takes --docs, and says what it chose when there is no terminal to ask", () => {
  const base = mkdtempSync(join(tmpdir(), "docaxioms-cli-init-"));
  try {
    const cli = packagedCli(base);
    const run = (...args) => execFileSync(process.execPath, [cli, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    for (const name of ["one", "two", "three"]) mkdirSync(join(base, name));
    const quiet = run("init", join(base, "one"), "-d");
    assert.ok(existsSync(join(base, "one/docs/README.md")));
    assert.doesNotMatch(quiet, /documents folder/);
    // What to do next, as typed from where init was run; the guide is part of the package.
    assert.match(quiet, /cd \S+ && npx --no-install docaxioms onboard --guide\n$/);
    assert.match(run("onboard", "--guide"), /^# Move a project to docaxioms\n/);
    run("init", join(base, "two"), "--docs", "notes");
    assert.ok(existsSync(join(base, "two/notes/plan.md")));
    assert.match(run("init", join(base, "three")), /documents folder: docs\//);
    // Only an entry that already names start saves the reminder. Neither entry is changed.
    const at = (file) => join(base, "one", file);
    const read = (file) => readFileSync(at(file), "utf8");
    const entry = read("AGENTS.md");
    const line = entry.split("\n")[2].split(". Read ")[0] + ".";
    writeFileSync(at("docaxioms.json"), JSON.stringify({ ...JSON.parse(read("docaxioms.json")), entries: ["first.md", "AGENTS.md"] }));
    writeFileSync(at("first.md"), "first");
    writeFileSync(at("AGENTS.md"), "old");
    const updated = run("update", join(base, "one"));
    assert.match(updated, /No entry names docaxioms start, .*near the top of first.md:\nAt the start of a session/);
    assert.ok(updated.includes(line));
    assert.equal(read("AGENTS.md"), "old");
    writeFileSync(at("AGENTS.md"), entry);
    assert.doesNotMatch(run("update", join(base, "one")), /No entry names/);
    assert.equal(read("AGENTS.md"), entry);
    assert.equal(read("first.md"), "first");
    assert.throws(() => run("update", join(base, "one"), "--docs", "x"), /only for init/);
    mkdirSync(join(base, "four"));
    assert.throws(() => run("init", join(base, "four"), "-d", "--docs", "notes"), /not both/);
    assert.throws(() => run("init", join(base, "one")), /already has a docaxioms\.json/);
    mkdirSync(join(base, "five"));
    writeFileSync(join(base, "five/AGENTS.md"), "mine\n");
    const said = run("init", join(base, "five"), "-d", "--core", "spec");
    assert.match(said, /renamed AGENTS\.md to AGENTS\.project\.md/);
    assert.match(said, /spec\/ is pinned/);
    assert.throws(() => run("update", join(base, "five"), "--core", "x"), /only for init/);
    // Folders that cannot go together are refused before any is said to be taken.
    mkdirSync(join(base, "six"));
    for (const core of ["docs", "docs/core"]) {
      assert.throws(() => run("init", join(base, "six"), "--core", core), (error) => error.stdout === "" && /folder/.test(error.stderr), core);
    }
  } finally { rmSync(base, { recursive: true, force: true }); }
});

inProject("init checks every place it would write before writing anything", async ({ root, at }) => {
  if (process.platform === "win32") return; // symbolic links need extra rights there
  const outside = mkdtempSync(join(tmpdir(), "docaxioms-outside-"));
  try {
    const refused = (docs, pattern) => {
      const before = readdirSync(root).sort();
      assert.throws(() => init(root, "c1", { docs }), pattern, docs);
      assert.deepEqual(readdirSync(root).sort(), before, `${docs} wrote something`);
      assert.deepEqual(readdirSync(outside), [], `${docs} wrote outside`);
    };
    symlinkSync(outside, at("notes"));
    refused("notes", /symbolic link/);
    refused("notes/dev", /symbolic link/);
    symlinkSync(join(outside, "gone"), at("dangling"));
    refused("dangling", /symbolic link/);
    writeFileSync(at("plain"), "a file");
    refused("plain", /not a folder/);
    mkdirSync(at("DOCS"));
    refused("docs", /only in case/);
    mkdirSync(at("kept/plan.md"), { recursive: true });
    refused("kept", /is a folder, but init would make a file there/);
    for (const docs of ["AGENTS.md", "CURRENT.md/dev", "docaxioms.json", "claude.md"]) refused(docs, /both a file and the folder|differ only in case/);
  } finally { rmSync(outside, { recursive: true, force: true }); }
});

inProject("a documents folder with a dot is matched as written, not as a pattern", async ({ root, at, profile }) => {
  init(root, "c1", { docs: "doc.v1" });
  assert.equal(profile().reachable, "^(?:doc\\.v1/|(?!docs/).+/(?:doc\\.v1|docs)/)");
  mkdirSync(at("docXv1"));
  writeFileSync(at("docXv1/stray.md"), "# Stray\n");
  mkdirSync(at("doc.v1"), { recursive: true });
  writeFileSync(at("doc.v1/orphan.md"), "# Orphan\n");
  const reach = (await check(root, profile())).find((r) => r.name.startsWith("every current document is reachable"));
  assert.deepEqual(reach.problems, ["doc.v1/orphan.md"]);
});

inProject("a new project's decision prefix is D-, so that a D1 in prose cites no decision", async ({ root, at, profile }) => {
  init(root, "c1");
  assert.equal(profile().decisions.id, "D-");
  appendFileSync(at("docs/README.md"), "\nThe D1 and D3 sizes.\n");
  assert.deepEqual(await failing(root, profile()), []);
  appendFileSync(at("docs/README.md"), "\nSee D-9.\n");
  assert.deepEqual(await failing(root, profile()), ["decision numbers are unique, and every cited decision exists"]);
});
inProject("update keeps a project's own decision prefix", async ({ root, at, profile }) => {
  init(root, "c1");
  writeFileSync(at("docaxioms.json"), JSON.stringify({ ...profile(), decisions: { ...profile().decisions, id: "D" } }));
  update(root, "c2");
  assert.equal(profile().decisions.id, "D");
});

inProject("a new project's profile reaches the documents and agent files of its subprojects", async ({ root, at }) => {
  const long = "A line.\n".repeat(132);
  const add = (file, text) => {
    mkdirSync(dirname(at(file)), { recursive: true });
    writeFileSync(at(file), text);
  };
  const named = async (start) => (await check(root, JSON.parse(readFileSync(at("docaxioms.json"), "utf8"))))
    .find((result) => result.name.startsWith(start)).problems.map((one) => one.split(":")[0]).sort();
  for (const [docs, orphans, free] of [
    ["docs", ["docs/a.md", "frontend/docs/a.md", "packages/x/docs/deep/a.md"], ["frontend/notes/a.md", "olddocs/a.md"]],
    // A project that keeps its documents elsewhere may use its root docs/ for something else.
    ["notes", ["frontend/docs/a.md", "frontend/notes/a.md", "notes/a.md"], ["docs/a.md", "docs/notes/a.md", "docs/site/docs/a.md"]],
    ["docs/dev", ["docs/dev/a.md", "frontend/docs/a.md", "frontend/docs/dev/a.md"], ["docs/a.md", "docs/site/docs/a.md"]],
  ]) {
    rmSync(root, { recursive: true, force: true });
    mkdirSync(root);
    init(root, "c1", { docs });
    for (const file of [...orphans, ...free]) add(file, "# A\n");
    const agentFiles = [".claude/CLAUDE.md", "AGENTS.md", "CLAUDE.md", "backend/CLAUDE.md", "frontend/AGENTS.md"];
    for (const file of agentFiles) add(file, long);
    assert.deepEqual(await named("every current document is reachable"), [...orphans].sort(), docs);
    assert.deepEqual(await named("documents with a size budget"), agentFiles, docs);
  }
});

// The entry asks for the axioms, the stage card and the index up front, and for each part of the guide only when a task
// reaches it, by the name of that part.
test("the template entry leads to each part of the guide by name, not to the whole of it in order", () => {
  const at = (file) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", file), "utf8");
  const entry = parseMarkdown(at("templates/AGENTS.md"));
  const guideText = parseMarkdown(at("core/GUIDE.md"));
  const parts = new Map(guideText.sections.filter((one) => one.top && one.level === 2).map((one) => [one.anchor, one.title]));
  // A part is linked by its title's anchor, so each part's anchor is its title's own: a part whose title reads like an
  // earlier one's would be named only by a number added to it.
  assert.deepEqual(guideText.sections.filter((one) => one.top && one.level === 2 && one.anchor !== slug(one.title))
    .map((one) => `${one.title} is #${one.anchor}, not #${slug(one.title)}`), []);
  // Every link, written inline or by reference, with its target as the entry's folder reads it.
  const [title, first] = entry.tree.children;
  assert.deepEqual([title.type, first.type], ["heading", "paragraph"]);
  assert.deepEqual(entry.linksIn(title), []);
  const links = [];
  const collect = (inFirst) => (node) => {
    const url = node.type === "link" ? node.url : entry.definitions.get(node.identifier.toLowerCase()) ?? "";
    const [path, anchor] = url.replace(/^(\.\/)+/, "").split("#");
    links.push({ path, anchor, text: toString(node), first: inFirst });
  };
  visit(first, ["link", "linkReference"], collect(true));
  visit({ type: "root", children: entry.tree.children.slice(2) }, ["link", "linkReference"], collect(false));
  const guide = links.filter(({ path }) => path === "docaxioms/GUIDE.md");
  // Up front, in the first paragraph however it is wrapped: the axioms, the card and the index, and the part of the
  // guide that says to read them.
  assert.deepEqual(links.filter((one) => one.first).map(({ path, anchor }) => (anchor ? `${path}#${anchor}` : path)),
    ["docaxioms/AXIOMS.lock.md", "CURRENT.md", "docs/README.md", "docaxioms/GUIDE.md#before-work"]);
  // The guide as a whole is linked once, after that; a link to one of its parts is named by that part's title, and
  // every other anchor it names is in the guide.
  assert.equal(guide.filter(({ anchor }) => !anchor).length, 1);
  for (const { anchor, text } of guide.filter((one) => one.anchor)) {
    if (parts.has(anchor)) assert.equal(text, parts.get(anchor), anchor);
    else assert.ok(guideText.anchors.some((one) => one.name === anchor), `#${anchor} is not in the guide`);
  }
  // Every part of the guide is reached from the entry: a new part needs a line here, by the task that reaches it.
  assert.deepEqual([...parts.keys()].filter((name) => !guide.some(({ anchor }) => anchor === name)), []);
});

// W17: what the core, the templates and this repository's decisions say about the three modes.
test("the guide's profile table has a row for every key the profile takes", () => {
  const guide = readFileSync(new URL("../core/GUIDE.md", import.meta.url), "utf8");
  // Only the table under the heading: its lines run from the first that starts with | to the first that does not.
  const after = guide.slice(guide.indexOf("## The profile")).split("\n");
  const start = after.findIndex((line) => line.startsWith("|"));
  const end = after.findIndex((line, i) => i > start && !line.startsWith("|"));
  const tableLines = after.slice(start, end);
  const rows = tableLines.join("\n");
  const named = new Set([...rows.matchAll(/^\| (.+?) \|/gm)].flatMap(([, cell]) => [...cell.matchAll(/`([^`]+)`/g)].map(([, key]) => key)));
  assert.deepEqual(Object.keys(SCHEMA).filter((key) => !named.has(key)), []);
  // Every array-valued schema key must be documented as a list in the profile table.
  for (const [key, shape] of Object.entries(SCHEMA)) {
    if (!Array.isArray(shape)) continue;
    const row = tableLines.find((line) => line.includes(`\`${key}\``));
    // A key called `list` inside an example does not say so.
    assert.ok(row && (row.includes("`[{") || /\blist\b/.test(row.replace(/`[^`]*`/g, ""))), `profile table row for array key "${key}" must document it as a list`);
  }
});

test("the guide writes the line that records each mode as the check asks for it, under balanced and under delegated", () => {
  const guide = readFileSync(new URL("../core/GUIDE.md", import.meta.url), "utf8");
  const written = [...guide.matchAll(/`(\{"set":"autonomy"[^`]*\})`/g)].map(([, line]) => canonical(JSON.parse(line)));
  for (const mode of ["balanced", "delegated"]) {
    const wanted = differences({}, { autonomy: mode }).filter((one) => one.set === "autonomy").map(canonical);
    assert.equal(wanted.length, 1, mode);
    assert.ok(written.includes(wanted[0]), `${mode}: ${written.join(" ")}`);
  }
});

test("the template's decisions table and this repository's have a By column, in the header and the delimiter row", () => {
  const at = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
  for (const file of ["templates/docs/decisions.md", "docs/decisions.md"]) {
    const tables = [];
    visit(parseMarkdown(at(file)).tree, "table", (node) => { tables.push(node); });
    assert.equal(tables.length, 1, file);
    // The delimiter row decides how many columns the table has; the header names them.
    assert.equal(tables[0].align.length, 6, file);
    assert.deepEqual(tables[0].children[0].children.map((cell) => toString(cell)), ["Id", "What was asked", "What was decided", "Status", "Landing", "By"], file);
  }
  const rows = parseDecisionRows(parseMarkdown(at("docs/decisions.md")), { id: "AD-" });
  assert.ok(rows.length > 0 && rows.every((row) => row.columns === 6), "every row sits under a header of six columns");
});

test("the template entry asks the owner first under balanced or delegated mode, right after its first paragraph", () => {
  const entry = parseMarkdown(readFileSync(new URL("../templates/AGENTS.md", import.meta.url), "utf8"));
  assert.deepEqual(entry.tree.children.slice(0, 4).map((node) => node.type), ["heading", "paragraph", "paragraph", "list"]);
  assert.match(toString(entry.tree.children[2]), /^If docaxioms\.json sets autonomy to balanced or delegated, read the passage of the decision that records the mode, because it can say what the owner knows\. Stop and ask the owner, in plain words with a default answer, before you decide:$/);
  const topics = entry.tree.children[3].children.map((item) => toString(item));
  for (const topic of ["product intent", "where data is kept", "privacy", "cannot be undone", "licences", "the mode, the delegation or the floors"]) assert.ok(topics.some((one) => one.includes(topic)), topic);
  assert.equal(topics.at(-1), "under balanced, also an architectural choice. In that mode, only the owner confirms a setting looser than the template.");
});

// W19: the acceptance sheet. Other files send lines to it by number; the guide is where its lines are defined.
function acceptanceSheet() {
  const guide = parseMarkdown(readFileSync(new URL("../core/GUIDE.md", import.meta.url), "utf8")).tree.children;
  const at = guide.findIndex((node) => node.type === "paragraph" && /^The acceptance sheet\b/.test(toString(node)));
  assert.notEqual(at, -1, "the guide has a paragraph that starts with \"The acceptance sheet\"");
  const list = guide[at + 1];
  assert.ok(list?.type === "list" && list.ordered && list.start === 1, "a numbered list follows it");
  // Before it, when to give a sheet: a sentence and a list of cases.
  assert.ok(guide[at - 1]?.type === "list" && guide[at - 2]?.type === "paragraph", "the cases for a sheet come right before it");
  return { when: toString(guide[at - 2]), lines: list.children.map((item) => toString(item)) };
}

test("the guide defines the acceptance sheet: six numbered lines, under balanced or delegated mode", () => {
  const { when, lines } = acceptanceSheet();
  assert.equal(lines.length, 6);
  assert.match(when, /^Under balanced or delegated mode, the agent reports to the owner on the acceptance sheet, and only in these cases:$/);
  // What other places send to a line by number: hooks not installed to line 3, onboard's output to line 5.
  assert.match(lines[2], /hooks/);
  assert.match(lines[4], /docaxioms onboard/);
  assert.match(lines[5], /default answer/);
});

test("each \"line N of the acceptance sheet\" in the README and under bin, core, docs, src and templates names a line the guide defines", () => {
  const { lines } = acceptanceSheet();
  const files = [fileURLToPath(new URL("../README.md", import.meta.url)), ...["bin", "core", "docs", "src", "templates"].flatMap((dir) => readdirSync(new URL(`../${dir}`, import.meta.url), { recursive: true, withFileTypes: true })
    .filter((one) => one.isFile()).map((one) => join(one.parentPath, one.name)))];
  const named = files.flatMap((file) => [...readFileSync(file, "utf8").matchAll(/line (\d+) of the acceptance sheet/gi)].map(([, n]) => ({ file, n: Number(n) })));
  assert.ok(named.some(({ n }) => n === 3) && named.some(({ n }) => n === 5), JSON.stringify(named));
  assert.deepEqual(named.filter(({ n }) => n < 1 || n > lines.length), []);
});

// Defects 6, 28 and 34: a decision number inside a longer name, agent files the budget missed, and a drive read as an address.
inProject("a decision number inside a longer name cites nothing, and a landing must name its decision itself", async ({ root, at, profile }) => {
  init(root, "c1");
  appendFileSync(at("docs/README.md"), "\nThe foo-D-9 build.\n");
  assert.deepEqual(await failing(root, profile()), []);
  appendFileSync(at("docs/decisions.md"), "| D-1 | Size | Small | active | [here](README.md) |\n");
  appendFileSync(at("docs/README.md"), "\nSee foo-D-1.\n");
  assert.deepEqual(await failing(root, profile()), ["a decision links, while active or partly superseded, to a passage outside history that mentions it"]);
  appendFileSync(at("docs/README.md"), "\nSee D-1-beta.\n");
  assert.deepEqual(await failing(root, profile()), ["a decision links, while active or partly superseded, to a passage outside history that mentions it"]);
});

inProject("an agent file in other letters, or one that is a link, is measured by the budget for its name", async ({ root, at, profile }) => {
  init(root, "c1");
  const long = "A line.\n".repeat(120);
  mkdirSync(at("sub"));
  writeFileSync(at("sub/agents.md"), long);
  assert.deepEqual(await failing(root, profile()), ["documents with a size budget stay within it"]);
  rmSync(at("sub"), { recursive: true });
  if (process.platform === "win32") return;
  mkdirSync(at("notes"));
  writeFileSync(at("notes/rules.txt"), long);
  mkdirSync(at("tool"));
  symlinkSync("../notes/rules.txt", at("tool/CLAUDE.md"));
  assert.deepEqual(await failing(root, profile()), ["documents with a size budget stay within it"]);
});

inProject("a link to a drive is a path, not an address, and it leads outside", async ({ root, at, profile }) => {
  init(root, "c1");
  for (const target of ["C:/repo/old.md", "<\\\\\\\\server\\\\share\\\\old.md>"]) {
    writeFileSync(at("docs/drive.md"), `# Drive\n\n[old](${target})\n`);
    appendFileSync(at("docs/README.md"), "\n[drive](drive.md)\n");
    const result = (await check(root, profile())).find((one) => one.name === "links and anchors resolve");
    assert.deepEqual(result.problems.map((one) => / leads outside the repository$/.test(one)), [true], target);
  }
});

test("a decision number is bounded by a dash on its own", async () => {
  const { citing } = await import("../src/decisions.mjs");
  const cites = (text) => [...text.matchAll(new RegExp(citing("D-(\\d{1,4})"), "g"))].map((one) => one[1]);
  assert.deepEqual(cites("See D-1--D-3, D-4. Not foo-D-5, D-6-beta or D-7x."), ["1", "3", "4"]);
  assert.deepEqual(cites("A dash on either side alone: -D-8 and D-9-."), ["8", "9"]);
});

inProject("a budget rule holds for the name an agent file has as for the one it stands for", async ({ root, at, profile }) => {
  init(root, "c1");
  mkdirSync(at("sub"));
  writeFileSync(at("sub/agents.md"), "A line.\n".repeat(120));
  const set = (budgets) => ({ ...profile(), budgets });
  assert.deepEqual(await failing(root, set([{ files: "**/AGENTS.md", maxLines: 100, exempt: "sub/agents.md" }])), []);
  assert.deepEqual(await failing(root, set([{ files: "sub/agents.md", maxLines: 100 }])), ["documents with a size budget stay within it"]);
});

inProject("a CLAUDE.md that links to AGENTS.md is the entry, measured once under its name", async ({ root, at, profile }) => {
  if (process.platform === "win32") return;
  init(root, "c1");
  rmSync(at("CLAUDE.md"), { force: true });
  symlinkSync("AGENTS.md", at("CLAUDE.md"));
  const budgets = [{ files: "**/AGENTS.md", maxLines: 100 }, { files: "**/CLAUDE.md", maxLines: 2 }];
  assert.deepEqual(await failing(root, { ...profile(), budgets }), []);
  appendFileSync(at("AGENTS.md"), "A line.\n".repeat(120));
  const exceeded = async () => (await check(root, { ...profile(), budgets })).find((one) => one.name === "documents with a size budget stay within it").problems;
  assert.equal((await exceeded()).length, 1);
  assert.match((await exceeded())[0], /^AGENTS\.md: /);
  // On a disk that ignores case, a link that spells its target in other letters leads to the same file.
  if (!existsSync(at("agents.md"))) return;
  rmSync(at("CLAUDE.md"));
  symlinkSync("agents.md", at("CLAUDE.md"));
  assert.equal((await exceeded()).length, 1);
});

inProject("a link to an agent file in history is measured under its own name", async ({ root, at, profile }) => {
  if (process.platform === "win32") return;
  init(root, "c1");
  mkdirSync(at("docs/history"), { recursive: true });
  writeFileSync(at("docs/history/AGENTS.md"), "Out of date.\n".repeat(120));
  mkdirSync(at("sub"));
  symlinkSync("../docs/history/AGENTS.md", at("sub/AGENTS.md"));
  assert.deepEqual(await failing(root, profile()), ["documents with a size budget stay within it"]);
  const budget = (await check(root, profile())).find((one) => one.name === "documents with a size budget stay within it");
  assert.deepEqual(budget.problems.map((one) => one.split(":")[0]), ["sub/AGENTS.md"]);
});

inProject("a link to a link to an agent file is that agent file", async ({ root, at, profile }) => {
  if (process.platform === "win32") return;
  init(root, "c1");
  mkdirSync(at("notes"));
  writeFileSync(at("notes/rules.md"), "A line.\n".repeat(60));
  mkdirSync(at("sub"));
  symlinkSync("../notes/rules.md", at("sub/AGENTS.md"));
  symlinkSync("AGENTS.md", at("sub/CLAUDE.md"));
  const budgets = [{ files: "**/AGENTS.md", maxLines: 100 }, { files: "**/CLAUDE.md", maxLines: 2 }];
  assert.deepEqual(await failing(root, { ...profile(), budgets }), []);
  assert.deepEqual(project(root, profile()).measuredAgentFiles.filter((file) => file.startsWith("sub/")), ["sub/AGENTS.md"]);
});

inProject("a decision row with no header is read on the first line after a byte order mark", async ({ root, at, profile }) => {
  init(root, "c1");
  writeFileSync(at("docs/decisions.md"), "\uFEFF| D-1 | Size | Small | active | [here](README.md) |\n");
  appendFileSync(at("docs/README.md"), "\nSee D-1.\n");
  assert.deepEqual(await failing(root, profile()), []);
  assert.deepEqual((await check(root, profile())).flatMap((one) => one.errors ?? []), []);
  // Only the mark at the start of the file is one; further down it is text, and the line is not a row.
  writeFileSync(at("docs/decisions.md"), "# Decisions\n\n\uFEFF| D-1 | Size | Small | active | [here](README.md) |\n");
  assert.notDeepEqual(await failing(root, profile()), []);
});

const initSnapshot = root => [readdirSync(root).sort(), files(root)];

for (const rule of ["CLAUDE.md", "docs/", "docaxioms/", "docaxioms/.gitattributes", "docaxioms.json", "AGENTS.project.md"]) {
  inProject(`init refuses ignored writes before changing anything: ${rule}`, ({ root, at }) => {
    execFileSync("git", ["-C", root, "init", "-q"]);
    writeFileSync(at("AGENTS.md"), "mine\n");
    writeFileSync(at(".gitignore"), rule + "\n");
    const before = initSnapshot(root);
    assert.throws(() => init(root, "c1"), error => {
      assert.match(error.message, /git check-ignore -v <path> in the project's folder/);
      assert.ok(error.message.includes(rule));
      assert.doesNotMatch(error.message, /--docs|--core/);
      return true;
    });
    assert.deepEqual(initSnapshot(root), before);
  });
}

inProject("init reports ignored writes together, including both names of a move", ({ root, at }) => {
  execFileSync("git", ["-C", root, "init", "-q"]);
  writeFileSync(at("AGENTS.md"), "mine\n");
  writeFileSync(at(".gitignore"), "AGENTS.md\nAGENTS.project.md\nCLAUDE.md\n");
  const before = initSnapshot(root);
  assert.throws(() => init(root, "c1"), error => {
    for (const path of ["AGENTS.md", "AGENTS.project.md", "CLAUDE.md"]) assert.ok(error.message.includes(path));
    assert.doesNotMatch(error.message, /--docs|--core/);
    return true;
  });
  assert.deepEqual(initSnapshot(root), before);
});

inProject("init leaves an ignored log alone and accepts a tracked entry", ({ root, at, read }) => {
  execFileSync("git", ["-C", root, "init", "-q"]);
  writeFileSync(at("AGENTS.md"), "mine\n");
  execFileSync("git", ["-C", root, "add", "AGENTS.md"]);
  mkdirSync(at("docs"));
  writeFileSync(at("docs/log.md"), "past\n");
  writeFileSync(at(".gitignore"), "docs/log.md\nAGENTS.md\n");
  init(root, "c1");
  assert.equal(read("docs/log.md"), "past\n");
  assert.equal(read("AGENTS.project.md"), "mine\n");
});

inProject("paths absent from a clean checkout are only an aid in code and inline code", ({ root, at }) => {
  execFileSync("git", ["-C", root, "init", "-q"]);
  mkdirSync(at("docs"));
  writeFileSync(at("docaxioms.json"), JSON.stringify({ entries: ["docs/index.md"], codeExtensions: [".py"], pathPrefixes: ["dist/"] }));
  writeFileSync(at(".gitignore"), "docs/local.md\ndist/\n");
  writeFileSync(at("docs/index.md"), "Build `dist/app.js`.\n");
  writeFileSync(at("docs/local.md"), "local");
  writeFileSync(at("app.py"), "# docs/local.md\n");
  mkdirSync(at("dist"));
  writeFileSync(at("dist/app.js"), "x");
  const out = execFileSync(process.execPath, [CLI, "check", "--root", root], { encoding: "utf8" });
  assert.match(out, /aid .*clean checkout.*: 2/);
  assert.match(out, /docs\/local.md/);
  assert.match(out, /dist\/app.js/);
});

inProject("init skips git in a project its parent ignores", ({ root, at }) => {
  execFileSync("git", ["-C", root, "init", "-q"]);
  writeFileSync(at(".gitignore"), "scratch/\n");
  mkdirSync(at("scratch"));
  init(at("scratch"), "c1");
  assert.equal(project(at("scratch"), {}).inCheckout("AGENTS.md"), undefined);
});
