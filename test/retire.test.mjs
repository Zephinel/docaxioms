import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { hashSourceSlice } from "../src/pins.mjs";
import { snapshot, plan, apply } from "../src/retire.mjs";

const source = "docs/sub/a.md";
const options = { source, note: "See b" };
const history = { dir: "old", banner: "Past.", erratum: "Correction", base: "HEAD" };
const log = "[a](docs/sub/a.md#title)\n";
const pin = (file, text) => `<!-- pin: ${file}@${hashSourceSlice(text).short} -->`;
function fixture(t, files = {}, settings = {}) {
  const root = fs.mkdtempSync(join(tmpdir(), "retire-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const path = file => join(root, file);
  const put = (file, text) => {
    fs.mkdirSync(dirname(path(file)), { recursive: true });
    fs.writeFileSync(path(file), text);
  };
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=Test", "-c", "user.email=test@example.org", ...args]);
  const profile = { history, log: "log.md", ...settings };
  for (const [file, text] of Object.entries({ "docaxioms.json": JSON.stringify(profile), [source]: "# Title\n", "b.md": "# B\n", "log.md": log, ...files })) put(file, text);
  git("init", "-q");
  git("add", ".");
  git("commit", "-qm", "fixture");
  const run = (args = options) => plan(snapshot(root, args), args);
  return { root, put, path, git, run };
}

function tree(root) {
  return fs.readdirSync(root, { recursive: true }).sort().map(file => {
    const path = join(root, file);
    return [file, fs.statSync(path).isFile() && fs.readFileSync(path)];
  });
}

test("preview reads only, binds unrelated inputs, applies exactly the reviewed edits", t => {
  const { root, path, put } = fixture(t, {
    [source]: "# Title\r\nStatus: open (task)\r\n\r\n[x][p] ![i][p] [self](a.md#title) [bad](no.md)\r\n\r\n[p]: ../../b.md?x#b\r\n\r\n" + pin("../../b.md", "# B\n"),
    "old/x.md": "[x](../docs/sub/a.md)\n\n" + pin(source, "old"),
    "rows.md": "| D-1 | [x][p] | text | withdrawn | [y][p] |\n\n[p]: docs/sub/a.md\n",
  }, { decisions: { file: "rows.md", id: "D-" } });
  const cli = (...args) => spawnSync(process.execPath, ["bin/docaxioms.mjs", "retire", source, "--root", root, "--successor", "b.md#b", "--status", "", ...args], { encoding: "utf8" });
  const before = tree(root);
  const preview = cli();
  assert.deepEqual(tree(root), before);
  assert.equal(preview.status, 0, preview.stdout + preview.stderr);
  assert.match(preview.stdout, /no.md/);
  const digest = preview.stdout.trim().match(/--apply (v1:[a-f0-9]{64})$/)[1];
  put("other.md", "new");
  assert.equal(cli("--apply", digest).status, 1);
  fs.unlinkSync(path("other.md"));
  const done = cli("--apply", digest);
  assert.equal(done.status, 0, done.stderr + done.stdout);
  const read = file => fs.readFileSync(path(file), "utf8");
  assert.match(read("old/a.md"), /# Title\r\n\r\nPast\..*b.md#b\)\r\n\r\n\[x\]/);
  assert.ok(read("old/a.md").includes(pin("../b.md", "# B\n")));
  assert.match(read("old/a.md"), /\[p\]: ..\/b.md\?x#b/);
  assert.doesNotMatch(read("old/a.md"), /Status/);
  assert.equal(read("log.md"), log.replace("docs/sub", "old"));
  assert.match(read("rows.md"), /\[p\]: old\/a.md/);
  assert.match(read("old/x.md"), /\(a.md\).*\s+<!-- pin: docs\/sub/);
  assert.ok(!fs.existsSync(path(source)));
});

test("all blockers by use, including stale pins and bad anchors", t => {
  const { run } = fixture(t, {
    [source]: '# Title\n\n<img src="../../b.md">\n\n<!-- pin: ./a.md#title -->',
    "plan.md": "[one][p]\n\n[two][p]\n\n## Done\n\n[p]: docs/sub/a.md",
    "entry.md": "@docs/sub/a.md\n\n[x](docs/sub/a.md#bad)",
    "card.md": "`docs/sub/a.md:5`", "x.js": source,
    "log.md": pin(source, "wrong"),
    "rows.md": "| D-1 | [x][p] | z | active | y |\n| D-2 | x | y | partly superseded (z by D-3) | [y][p] |\n\n[p]: docs/sub/a.md",
  }, { research: { dir: "r", items: "plan.md", openUntil: "## Done" }, entries: ["entry.md"], card: { file: "card.md" },
    decisions: { file: "rows.md", id: "D-" }, codeExtensions: [".js"], pathPrefixes: ["docs/"], budgets: [{ files: source, maxChars: 10 }] });
  const errors = run({ source, successor: "b.md" }).refusals.join("\n");
  for (const text of ["budgets", "plan.md:1", "plan.md:3", "entry.md:1", "entry.md:3", "b.md", "card.md:1", "x.js:1", "log.md:1", "rows.md:1", "rows.md:2", "a.md:3", "a.md:5"]) assert.ok(errors.includes(text), errors);
});

test("acceptance checks other files, accidental repairs, removed and added links", t => {
  const { run } = fixture(t, { "guide.md": pin("log.md", log), "x.md": "x",
    [source]: "# Title\nStatus: open ([b](../../b.md))\n\n[x](../x.md)" });
  const errors = run({ source, note: "[new](missing.md)", status: "done" }).refusals.join("\n");
  for (const text of ["guide.md:1", "x.md", "missing.md"]) assert.ok(errors.includes(text), errors);
});

test("status examples, dirty files, ignored and occupied destinations, sparse index", t => {
  const { git, path, run, put } = fixture(t, { [source]: "# Title\n\n~~~\nStatus: open (x)\n~~~", "old/A.md": "taken" });
  put(".gitignore", "old/a.md\n");
  fs.unlinkSync(path("old/A.md"));
  assert.match(run().refusals.join("\n"), /old\/A.md/);
  git("add", "-u");
  git("update-index", "--skip-worktree", "b.md");
  fs.unlinkSync(path("b.md"));
  put("log.md", Buffer.concat([Buffer.from(log), Buffer.from([255])]));
  const errors = run({ ...options, status: "" }).refusals.join("\n");
  for (const text of ["old/A.md", "ignore", "a.md:4", "b.md", "UTF-8", "log.md"]) assert.ok(errors.includes(text), errors);
});

test("skip-worktree takes precedence whether the indexed file is present or absent", t => {
  const { git, path, run } = fixture(t);
  git("update-index", "--skip-worktree", "b.md");
  const expected = ["b.md:1: clear the skip-worktree mark, then restore the file if it is missing"];
  assert.deepEqual(run().refusals, expected);
  fs.unlinkSync(path("b.md"));
  assert.deepEqual(run().refusals, expected);
});

test("an absent indexed file may have been deleted on purpose", t => {
  const { path, run } = fixture(t);
  fs.unlinkSync(path("b.md"));
  assert.deepEqual(run().refusals, ["b.md:1: stage this change if you moved or deleted the file; otherwise restore it"]);
});

test("an indexed file under a linked parent needs a path check", t => {
  const { path, run } = fixture(t, { "dir/file": "text" });
  fs.renameSync(path("dir"), path("moved"));
  fs.symlinkSync("moved", path("dir"), "dir");
  assert.deepEqual(run().refusals, ["dir/file:1: check this path"]);
});

test("a second retirement before staging points to the first move", t => {
  const { root, run } = fixture(t);
  apply(root, run());
  const second = run({ source: "b.md", note: "Dropped." });
  assert.deepEqual(second.refusals, [`${source}:1: stage this change if you moved or deleted the file; otherwise restore it`]);
});

test("worktree, empty history, real git directory", t => {
  const { root, git } = fixture(t);
  const other = join(root, "other");
  git("worktree", "add", "--quiet", "--detach", other);
  fs.mkdirSync(join(other, "old"));
  const change = plan(snapshot(other, options), options);
  assert.deepEqual(change.refusals, []);
  apply(other, change);
  assert.ok(fs.existsSync(join(other, "old/a.md")));
});

test("unread input refuses", { skip: process.getuid?.() === 0 || process.platform === "win32" }, t => {
  const { path, run } = fixture(t);
  fs.chmodSync(path("b.md"), 0);
  assert.match(run().refusals.join("\n"), /b.md/);
});

test("failure and a competing writer at each write leave every original or competing version reachable", t => {
  const { root, run } = fixture(t);
  const change = run();
  assert.deepEqual(change.refusals, []);
  const originals = { [source]: "# Title\n", "log.md": log };
  const steps = [];
  const methods = ["mkdtempSync", "mkdirSync", "openSync", "writeFileSync", "fchmodSync", "renameSync", "linkSync", "unlinkSync"];
  const real = { ...fs };
  function attempt(index, race) {
    const dir = real.mkdtempSync(join(root, "case-"));
    const gitDir = join(dir, ".git");
    real.mkdirSync(gitDir);
    for (const [file, text] of Object.entries(originals)) {
      real.mkdirSync(dirname(join(dir, file)), { recursive: true });
      real.writeFileSync(join(dir, file), text);
    }
    let at = 0, current, published, replaced;
    for (const name of methods) t.mock.method(fs, name, (...args) => {
      if (name === "openSync" && args[1] !== "wx") return real[name](...args);
      if (name === "openSync") current = args[0];
      if (name === "linkSync") published = args[1];
      if (index === -1) steps.push(name);
      if (at++ === index) {
        if (!race) throw new Error("injected");
        const path = name === "mkdtempSync" ? join(dir, source)
          : name === "linkSync" || name === "unlinkSync" ? published
          : typeof args[0] === "number" ? current : args[0];
        if (typeof args[0] === "number" || name === "unlinkSync") real.unlinkSync(path);
        if (name === "mkdtempSync" || name === "renameSync") replaced = path;
        real.writeFileSync(path, "other");
      }
      return real[name](...args);
    });
    try {
      const write = () => apply(dir, { ...change, gitDir });
      if (index === -1) write();
      else assert.throws(write, undefined, steps[index]);
    } finally { t.mock.restoreAll(); }
    const contents = tree(dir).map(([, bytes]) => bytes && bytes.toString());
    if (race) assert.ok(contents.includes("other"), steps[index]);
    if (race && steps[index] === "unlinkSync") assert.ok(contents.includes(change.operations.find(op => join(dir, op.file) === published).next.toString()));
    for (const [file, value] of Object.entries(originals)) {
      if (replaced === join(dir, file)) continue;
      assert.ok(contents.includes(value), steps[index]);
    }
  }
  attempt(-1, false);
  for (let i = 0; i < steps.length; i++) {
    attempt(i, false);
    attempt(i, true);
  }
});

test("raw settings, unavailable base, ignored output and protected roles all refuse", t => {
  const { run, put } = fixture(t);
  put("docaxioms.json", JSON.stringify({
    history: { ...history, base: "no-such-base" }, entries: [source], ignore: ["old"], typo: 1,
    card: { file: source }, research: { dir: "docs", items: source },
    sections: [{ document: source, files: ".*", cite: "x" }],
    codeToDocs: [{ code: "*.js", docs: [source] }], log: "docs/**/*.md",
  }));
  const errors = run().refusals.join("\n");
  for (const text of ["no-such-base", "entries", "ignore", "typo", "card", "research", "sections", "codeToDocs", "log"]) assert.ok(errors.includes(text), errors);
});

test("staged, untracked, self pins, missing successor and duplicate status lines", t => {
  const { run, put, git } = fixture(t);
  put(source, "# Title\nStatus: open (a)\nStatus: open (b)\n\n<!-- pin: docs/sub/a.md -->\n\n<!-- pin: ./a.md#L1 -->");
  git("add", source);
  put("old/x.md", "[a](../docs/sub/a.md)");
  const errors = run({ source, successor: "b.md#absent", status: "done" }).refusals.join("\n");
  for (const text of ["a.md:2", "a.md:3", "a.md:5", "a.md:7", "commit", "old/x.md", "absent"]) assert.ok(errors.includes(text), errors);
});

test("missing directories, modes, literal old rows, unused definitions and relative images", t => {
  const { run, path, root } = fixture(t, {
    [source]: "![x](pic.png) [self](/docs/sub/a.md) [root](/b.md)\n\n[unused]: ../../b.md",
    "docs/sub/pic.png": Buffer.from([0, 255]),
    "rows.md": "| D-1 | [a][p] | y |\n\n## Now\n\n| D-2 | [y][p] | z | superseded by D-3 | - |\n\n[p]: docs/sub/a.md",
    "log.md": "[old](docs/sub/a.md#bad)",
  }, { decisions: { file: "rows.md", id: "D-", landedSection: "## Now" }, history: { ...history, dir: "one/two" } });
  fs.chmodSync(path(source), 0o640);
  const change = run();
  assert.deepEqual(change.refusals, []);
  const backup = apply(root, change);
  assert.equal(fs.statSync(path("one/two/a.md")).mode & 0o777, 0o640);
  assert.match(fs.readFileSync(path("one/two/a.md"), "utf8"), /\.\.\/\.\.\/docs\/sub\/pic.png.*\/one\/two\/a.md.*\/b.md\)\n\n\[unused\]: ..\/..\/b.md/);
  assert.match(fs.readFileSync(path("rows.md"), "utf8"), /one\/two\/a.md/);
  assert.ok(fs.existsSync(join(backup, source)));
});

test("restore races never replace a new file, including when recovery fails", t => {
  const { run, root, path } = fixture(t);
  const change = run();
  const real = { ...fs };
  for (const race of ["fail", "before", "after"]) {
    const dir = real.mkdtempSync(path("restore-"));
    const gitDir = join(dir, ".git");
    real.mkdirSync(gitDir);
    const file = join(dir, "log.md");
    real.writeFileSync(file, "other");
    t.mock.method(fs, "linkSync", (...args) => {
      if (args[1] !== file) return real.linkSync(...args);
      if (race === "fail") throw new Error("recovery failed");
      if (race === "before") real.writeFileSync(file, "new");
      real.linkSync(...args);
      real.unlinkSync(file);
      real.writeFileSync(file, "new");
    });
    try {
      assert.throws(() => apply(dir, { ...change, gitDir }), /Backup:.*\n[\s\S]*not written/);
    } finally { t.mock.restoreAll(); }
    const contents = tree(dir).map(([, bytes]) => bytes && bytes.toString());
    assert.ok(contents.includes("other"));
    if (race !== "fail") assert.ok(contents.includes("new"));
  }
});

test("retire an inline multi-section page with relative links, anchors, tables, and code fences", async t => {
  const { check } = await import("../src/check.mjs");
  const page = Buffer.from([
    "# Step 4: Retire command",
    "",
    "See [the protocol](../protocol.md) and [section 2](#plan) below.",
    "",
    "<a id=\"plan\"></a>",
    "",
    "## 2. Plan",
    "",
    "| Case | Action |",
    "|---|---|",
    "| Source | Move to history |",
    "",
    "```bash",
    "docaxioms retire docs/sub/a.md --note \"See b\"",
    "```",
    "",
  ].join("\n"));
  const { run, path, root } = fixture(t, {
    [source]: page, "docs/protocol.md": "# Protocol\n",
    "log.md": "[Plan](docs/sub/a.md)", "guide.md": pin("b.md", "# B\n"),
  });
  const profile = JSON.parse(fs.readFileSync(path("docaxioms.json")));
  const findings = async () => (await check(root, profile))
    .filter(one => /^(links and anchors|anchors are|pins are|anchor pins)/.test(one.name))
    .flatMap(one => [...one.problems, ...(one.errors ?? [])]);
  assert.deepEqual(await findings(), []);
  const change = run();
  assert.deepEqual(change.refusals, []);
  apply(root, change);
  assert.deepEqual(await findings(), []);
});

test("no source, core, README, bad successor, symbolic folder and late title", t => {
  const { run, root, path } = fixture(t, {
    "README.md": "main", "core/a.md": "locked", [source]: "\n".repeat(10) + "# Title",
  }, { core: { dir: "core" } });
  fs.symlinkSync(root, path("old"), "dir");
  for (const file of ["README.md", "core/a.md", "absent.md"]) {
    assert.match(run({ source: file, note: "Done" }).refusals.join("\n"), /entry|current Markdown/);
  }
  const errors = run({ source, successor: source }).refusals.join("\n");
  for (const text of ["old", "banner", "successor"]) assert.ok(errors.includes(text), errors);
});

test("digest binds every input, even when it does not change the edits", t => {
  const { root, put, path } = fixture(t, { "x.js": "code", "other.md": "# Other", "guide.md": pin("data", "one"), data: "one" }, { codeExtensions: [".js"] });
  const s = snapshot(root, options);
  const { digest } = plan(s, options);
  assert.ok(digest);
  for (const [file, value] of s.bytes) {
    put(file, Buffer.concat([value, Buffer.from(" ")]));
    assert.notEqual(plan(snapshot(root, options), options).digest, digest, file);
    fs.writeFileSync(path(file), value);
  }
  assert.equal(plan(s, options).digest, digest);
});

test("case aliases, malformed pins, a banner too late and unknown input cannot pass as broken links", t => {
  const { run } = fixture(t, {
    [source]: "Past.\n" + "\n".repeat(10) + "# Title",
    "guide.md": "[alias](docs/sub/A.md)\n\n<!-- pin: docs/sub/a.md#title@bad -->",
  });
  const errors = run().refusals.join("\n");
  for (const text of ["guide.md:1", "guide.md:3", "banner"]) assert.ok(errors.includes(text), errors);
});

test("in a shared definition the active use blocks even after an old use", t => {
  const { run } = fixture(t, {
    "rows.md": "| D-1 | [x][p] | z | withdrawn | y |\n| D-2 | [x][p] | y | active | z |\n\n[p]: docs/sub/a.md",
  }, { decisions: { file: "rows.md", id: "D-" } });
  assert.match(run().refusals.join("\n"), /rows.md:2:.*D-2/);
});

test("the status is closed, no line or hash is silently refreshed", t => {
  const { run } = fixture(t, { [source]: "# Title\nStatus: open (x)\n\n" + pin("b.md", "# B\n") });
  assert.match(run().refusals.join("\n"), /--status/);
  assert.match(run({ ...options, status: "open (again)" }).refusals.join("\n"), /--status/);
  const change = run({ ...options, status: "closed" });
  assert.deepEqual(change.refusals, []);
  const next = change.operations.find(one => one.kind === "create").next.toString();
  assert.ok(next.includes("Status: closed\n\n" + pin("b.md", "# B\n")));
});

test("a writer that opens the final name before the bytes are ready keeps its content", t => {
  const { root, path, run } = fixture(t);
  const change = run();
  const real = { ...fs };
  const dest = path("old/a.md");
  t.mock.method(fs, "writeFileSync", (...args) => {
    real.writeFileSync(dest, "other");
    return real.writeFileSync(...args);
  });
  try { assert.throws(() => apply(root, change)); }
  finally { t.mock.restoreAll(); }
  assert.equal(fs.readFileSync(dest, "utf8"), "other");
});

test("a landing read only as a table cell cannot disappear behind inline code", t => {
  const { run } = fixture(t, {
    "rows.md": "| D-1 | `question | answer | active | [x](docs/sub/a.md)` |",
  }, { decisions: { file: "rows.md", id: "D-" } });
  assert.match(run().refusals.join("\n"), /rows.md:1:.*D-1/);
});

test("preview names each valid reference lost with the status, including a use with a shared definition", t => {
  const { root } = fixture(t, { [source]: "# Title\r\nStatus: open ([b](../../b.md) [x][p])\r\n\r\n[keep][p]\r\n\r\n[p]: ../../b.md#b" });
  for (const status of ["", "done"]) {
    const preview = spawnSync(process.execPath, ["bin/docaxioms.mjs", "retire", source, "--root", root, "--note", "Done", "--status", status], { encoding: "utf8" });
    assert.equal(preview.status, 0, preview.stderr);
    assert.equal(preview.stdout.match(/docs\/sub\/a.md:2: lost with the status line: .*b.md/g)?.length, 2);
    assert.match(preview.stdout, /"\.\.\/b.md#b"/);
  }
});

test("a broken reference or one crossing the status boundary still refuses", t => {
  for (const text of ["[bad](missing.md)", '[b](../../b.md "title)\nmore"']) {
    const { run } = fixture(t, { [source]: "# Title\nStatus: open (" + text + ")\n" });
    assert.ok(run({ ...options, status: "" }).refusals.length);
  }
});

test("ignored environments and inaccessible build trees are never traversed", t => {
  const { path, run, put } = fixture(t, { ".gitignore": ".venv/\nprivate/\n" }, { ignore: ["cache", "docs/cache"] });
  put(".venv/bin/tool", "");
  fs.symlinkSync("tool", path(".venv/bin/python"));
  for (const dir of ["private", "cache", "docs/cache"]) fs.mkdirSync(path(dir), { mode: 0 });
  try { assert.deepEqual(run().refusals, []); }
  finally { for (const dir of ["private", "cache", "docs/cache"]) fs.chmodSync(path(dir), 0o755); }
});

test("only requested facts about ignored files bind the preview", t => {
  const { run, put, root, path } = fixture(t, { ".gitignore": "build/\n", "other.md": pin("build/x.png", "one"), [source]: "# Title\n![x](../../build/x.png)" }, { ignore: ["cache", "docs/cache"] });
  put("build/x.png", "one");
  const preview = run();
  assert.ok(preview.digest);
  assert.ok(!preview.kept.some(item => item.includes("other.md:1: already broken")));
  put("build/x.png", "two");
  fs.chmodSync(path("build/x.png"), 0o600);
  put("build/new.md", log);
  put("cache/new.md", log);
  put("docs/cache/new.md", log);
  const change = run();
  assert.equal(change.digest, preview.digest);
  const cli = spawnSync(process.execPath, ["bin/docaxioms.mjs", "retire", source, "--root", root, "--note", options.note, "--apply", preview.digest], { encoding: "utf8" });
  assert.equal(cli.status, 0, cli.stderr);
  assert.match(fs.readFileSync(path("old/a.md"), "utf8"), /\.\.\/build\/x.png/);
});

test("an ignored pin target can stay the same without claiming its contents are valid", t => {
  const { run, put } = fixture(t, {
    ".gitignore": "build/\n", [source]: "# Title\n\n" + pin("../../build/x", "one"),
  });
  put("build/x", "two");
  const preview = run();
  assert.deepEqual(preview.refusals, []);
  assert.ok(!preview.kept.some(item => item.includes("already broken")));
  assert.ok(preview.operations.find(op => op.kind === "create").next.toString().includes(pin("../build/x", "one")));
  assert.ok(run({ ...options, note: pin("build/x", "one") }).refusals.length);
});

test("existence of an ignored attachment matters to a source link", t => {
  const { run, put, path } = fixture(t, { ".gitignore": "build/\n", [source]: "# Title\n![x](../../build/x.png)" });
  put("build/x.png", "one");
  const preview = run();
  assert.ok(preview.digest);
  fs.unlinkSync(path("build/x.png"));
  assert.notEqual(run().digest, preview.digest);
});

test("tracked document aliases and unrelated references through a folder link are harmless", t => {
  const { path, git, run } = fixture(t, { "AGENTS.md": "# Entry", "other.md": "[entry](CLAUDE.md#entry) [x](alias/b.md)", "docs/b.md": "# B" });
  fs.symlinkSync("AGENTS.md", path("CLAUDE.md"));
  fs.symlinkSync("docs", path("alias"), "dir");
  git("add", "CLAUDE.md", "alias");
  assert.deepEqual(run().refusals, []);
});

test("a submodule is opaque unless the move depends on it", t => {
  const { git, run, path } = fixture(t);
  fs.mkdirSync(path("vendor"));
  git("update-index", "--add", "--cacheinfo", "160000", git("rev-parse", "HEAD").toString().trim(), "vendor");
  assert.deepEqual(run().refusals, []);
  fs.rmdirSync(path("vendor"));
  assert.deepEqual(run().refusals, []);
  assert.match(run({ ...options, note: "[x](../vendor/x.md)" }).refusals.join("\n"), /vendor/);
});

test("aliases of the source, linked destination parents and opaque source references refuse", t => {
  for (const [name, to, docs] of [
    ["copy.md", source, {}],
    ["alias", "docs", { "other.md": "[x](alias/sub/a.md)" }],
    ["alias", "docs", { "AGENTS.md": "@alias/sub/a.md" }],
    ["old", "docs", {}],
    ["alias", "missing", { [source]: "# Title\n[x](../../alias/b.md)" }],
    ["alias", "docs", { [source]: "# Title\n[x](../../alias/b.md)", "docs/b.md": "B" }],
  ]) {
    const { path, run } = fixture(t, docs);
    fs.symlinkSync(to, path(name));
    assert.match(run().refusals.join("\n"), /link|real folder/);
  }
});

test("empty history reached through another name still has a device", t => {
  const { run, path, git } = fixture(t);
  fs.mkdirSync(path("old"));
  fs.symlinkSync("old", path("latest"));
  git("add", "latest");
  assert.deepEqual(run().refusals, []);
});

test("a linked history parent stops the simulated write at the real folder check", t => {
  const { run, path } = fixture(t, {}, { history: { ...history, dir: "docs/history" } });
  fs.symlinkSync("missing", path("docs/history"));
  const errors = run().refusals.join("\n");
  assert.match(errors, /docs\/history:1: use a real folder/);
  assert.doesNotMatch(errors, /null|filesystem/);
});

test("report each blocked use once and still catch an indirect loss", t => {
  const { run } = fixture(t, {
    "other.md": "[a](docs/sub/a.md) [b](docs/sub/a.md)",
    "old/h.md": '<a href="../docs/sub/a.md">a</a>',
    "guide.md": pin("log.md", log),
  });
  const errors = run().refusals;
  assert.equal(errors.filter(x => x.startsWith("other.md:")).length, 2);
  assert.equal(errors.filter(x => x.startsWith("old/h.md:")).length, 1);
  assert.ok(errors.some(x => x.startsWith("guide.md:")));
});

test("one blank line after the banner and one status prefix", t => {
  const { run } = fixture(t, { [source]: "# Title\n\nStatus: open (task)\n" });
  const result = run({ ...options, status: "Status: closed" });
  assert.deepEqual(result.refusals, []);
  assert.equal(result.operations.find(x => x.kind === "create").next.toString(), "# Title\n\nPast. See b\n\nStatus: closed\n");
});

test("imports and written paths share alias resolution", t => {
  const { path, run } = fixture(t, {
    "AGENTS.md": "@docs/sub/A.md", "other.md": "`alias/sub/a.md`", "x.js": "alias/sub/a.md",
  }, { pathPrefixes: ["alias/"], codeExtensions: [".js"] });
  fs.symlinkSync("docs", path("alias"));
  const errors = run().refusals;
  for (const file of ["AGENTS.md", "other.md", "x.js"]) assert.ok(errors.some(x => x.startsWith(file + ":")), errors.join("\n"));
});

test("the destination directory listing precedes any negative lookup", t => {
  const { path, run, put } = fixture(t);
  fs.mkdirSync(path("old"));
  const list = fs.readdirSync;
  t.mock.method(fs, "readdirSync", (dir, ...args) => {
    if (dir === path("old")) put("old/a.md", "taken");
    return list(dir, ...args);
  });
  assert.match(run().refusals.join("\n"), /taken/);
});

test("unrelated paths survive retirement without guessing opaque targets are broken", t => {
  const text = [
    "[v](vendor/README.md)", "[v](vendor/README.md#use)", "[v](vendor)", "See `vendor/README.md`.",
    "[o](out/hosts)", "[o](gone.md)", "[x](missing/file.md)", "[b](B.md)", "[x](alias/b.md)",
    pin("vendor/README.md", "unknown"),
  ].join("\n\n");
  const { git, run, path, put } = fixture(t, { "other.md": text }, { pathPrefixes: ["vendor/"] });
  put("vendor/README.md", "# V\n\n## Use\n");
  git("update-index", "--add", "--cacheinfo", "160000", git("rev-parse", "HEAD").toString().trim(), "vendor");
  fs.symlinkSync("/etc", path("out"));
  fs.symlinkSync("nowhere.md", path("gone.md"));
  fs.symlinkSync("missing", path("alias"));
  git("add", "out", "gone.md", "alias");
  const result = run();
  assert.deepEqual(result.refusals, []);
  assert.ok(result.digest);
  assert.ok(!result.operations.some(op => op.file === "other.md"));
  assert.doesNotMatch(result.kept.join("\n"), /already broken: .*?(vendor|out\/|B\.md)/);
  assert.match(result.kept.join("\n"), /already broken: missing\/file.md/);
});

test("a dangling reference must not come alive through the new history path", t => {
  const { path, run } = fixture(t, { "other.md": "[a](gone.md) [b](latest/a.md#title)" });
  fs.symlinkSync("old/a.md", path("gone.md"));
  fs.symlinkSync("old", path("latest"));
  const errors = run().refusals.join("\n");
  for (const url of ["gone.md", "latest/a.md"]) assert.ok(errors.includes(url), errors);
});

test("inaccessible paths and source references through opaque boundaries still refuse", t => {
  const { git, run, path } = fixture(t, {
    [source]: "# Title\n\n[v](../../vendor/file.md) [o](../../out/hosts) [b](../../B.md)",
    "other.md": "[x](closed/a.md) [y](locked/a.md)",
  });
  git("update-index", "--add", "--cacheinfo", "160000", git("rev-parse", "HEAD").toString().trim(), "vendor");
  fs.symlinkSync("/etc", path("out"));
  fs.symlinkSync("docs/sub", path("locked"));
  const realpath = fs.realpathSync.native;
  t.mock.method(fs.realpathSync, "native", file => {
    if (file === path("locked/a.md")) throw Object.assign(new Error("denied"), { code: "EACCES" });
    return realpath(file);
  });
  const stat = fs.lstatSync;
  t.mock.method(fs, "lstatSync", (file, ...args) => {
    if (file === path("closed")) throw Object.assign(new Error("denied"), { code: "EACCES" });
    return stat(file, ...args);
  });
  const errors = run().refusals.join("\n");
  for (const url of ["vendor/file.md", "out/hosts", "B.md", "closed/a.md", "locked/a.md"]) assert.ok(errors.includes(url), errors);
});

test("entry imports use absolute and literal paths, dropping only the fragment", t => {
  const literal = "docs/sub/a%20b.md";
  const { run, put, path } = fixture(t, { [literal]: "# Literal", "docs/sub/a b.md": "# Space", "~/a.md": "# Home" });
  put("AGENTS.md", `@${fs.realpathSync(path(source))}#title\n@${literal}#literal\n@~/a.md\n@https://example.org/a.md`);
  assert.match(run().refusals.join("\n"), /AGENTS.md:1:.*@/);
  assert.match(run({ ...options, source: literal }).refusals.join("\n"), /AGENTS.md:2:.*@/);
  for (const file of ["docs/sub/a b.md", "~/a.md"]) assert.deepEqual(run({ ...options, source: file }).refusals, []);
});

test("a mapping with its own missing base blocks preview", t => {
  const { run } = fixture(t, {}, { codeToDocs: [{ code: "*.js", docs: ["b.md"], base: "missing-branch" }] });
  assert.match(run().refusals.join("\n"), /missing-branch/);
});

test("successor fragments use the name found by the first lookup", t => {
  const { run } = fixture(t, { "b.md": "# 中文\n\n<a id=\"a%20b\"></a>\n\nLiteral\n" });
  for (const [fragment, expected] of [["中文", encodeURIComponent("中文")], [encodeURIComponent("中文"), encodeURIComponent("中文")], ["a%20b", "a%2520b"]]) {
    const change = run({ source, successor: "b.md#" + fragment });
    assert.deepEqual(change.refusals, []);
    assert.ok(change.operations.find(op => op.kind === "create").next.toString().includes(`[Current](../b.md#${expected})`));
  }
});

test("relative HTML in the source requires a manual edit even when already broken", t => {
  const { run } = fixture(t, { [source]: '# Title\n\n<img src="missing.png">' });
  assert.match(run().refusals.join("\n"), /update this HTML target by hand/);
});

test("a pin into history stays relative after the move", t => {
  const { run } = fixture(t, { [source]: "# Title\n\n" + pin("../../old/data", "x"), "old/data": "x" });
  const change = run();
  assert.deepEqual(change.refusals, []);
  assert.ok(change.operations.find(op => op.kind === "create").next.toString().includes(pin("./data", "x")));
});

test("unreferenced anchors cannot be lost or doubled", t => {
  const { run } = fixture(t, { [source]: '# Title\nStatus: open (<a id="gone"></a>task)\n' });
  const errors = run({ source, status: "done", note: '<a id="title"></a>Again' }).refusals.join("\n");
  assert.match(errors, /would change #gone/);
  assert.match(errors, /keep #title unique/);
});

test("a banner that hides the successor link refuses", t => {
  const { run } = fixture(t, {}, { history: { ...history, banner: "    Past." } });
  assert.match(run({ source, successor: "b.md" }).refusals.join("\n"), /banner shows the successor link/);
});

test("unstaged edits to a log in the write set refuse", t => {
  const { run, put } = fixture(t);
  put("log.md", log + "New entry");
  assert.match(run().refusals.join("\n"), /log.md:1: track and commit/);
});

test("digest binds bytes even when the same file stays dirty", t => {
  const { run, put } = fixture(t);
  put("b.md", "one");
  const first = run();
  put("b.md", "two");
  const second = run();
  assert.ok(first.digest && second.digest);
  assert.deepEqual(first.operations, second.operations);
  assert.notEqual(first.digest, second.digest);
});

test("digest binds options even when status edits are identical", t => {
  const { run } = fixture(t, { [source]: "# Title\nStatus: open (task)\n" });
  const first = run({ ...options, status: "done" });
  const second = run({ ...options, status: "Status: done" });
  assert.ok(first.digest && second.digest);
  assert.deepEqual(first.operations, second.operations);
  assert.notEqual(first.digest, second.digest);
});

test("a source recreated after rename stops apply", t => {
  const { run, root, path } = fixture(t);
  const change = run();
  const rename = fs.renameSync;
  t.mock.method(fs, "renameSync", (from, to) => {
    rename(from, to);
    if (from === path(source)) fs.writeFileSync(from, "other");
  });
  assert.throws(() => apply(root, change), /a.md appeared again/);
  assert.equal(fs.readFileSync(path(source), "utf8"), "other");
});

test("linked agent entries read imports in project files of any name or refuse", t => {
  const { path, git, run } = fixture(t, { "instructions.txt": "\n@" + source, "other": "@" + source }, { entries: ["entry.md"] });
  fs.symlinkSync("instructions.txt", path("CLAUDE.md"));
  fs.symlinkSync("other", path("entry.md"));
  fs.symlinkSync("missing", path("AGENTS.md"));
  git("add", ".");
  const errors = run().refusals.join("\n");
  assert.match(errors, /instructions.txt:2: update @docs/);
  assert.match(errors, /other:1: update @docs/);
  assert.match(errors, /AGENTS.md:1:/);
});

test("a log glob cannot relax active decision rows", t => {
  const { run } = fixture(t, { "rows.md": "| D-1 | x | y | active | [a](docs/sub/a.md) |\n" },
    { decisions: { file: "rows.md", id: "D-" }, log: ["log.md", "row*.md"] });
  assert.match(run().refusals.join("\n"), /rows.md:1: update D-1/);
});

test("the banner must reach the requested passage even with a literal encoded anchor", t => {
  const { run } = fixture(t, { "b.md": '# 中文\n\n<a id="%E4%B8%AD%E6%96%87"></a>\n\nOther\n' });
  assert.match(run({ source, successor: "b.md#中文" }).refusals.join("\n"), /old\/a.md:3: .*successor/);
});

test("path edits preserve written queries and fragments in links and definitions", t => {
  const text = "# Title\n\n[x](pic?q=x\\)) [y][ref]\n\n[ref]: pic?a=1&amp;b=2#c\\)\n";
  const { run } = fixture(t, { [source]: text, "docs/sub/pic": "data" });
  const change = run();
  assert.deepEqual(change.refusals, []);
  assert.ok(change.operations.find(op => op.kind === "create").next.toString().endsWith(text.slice(9).replaceAll("pic", "../docs/sub/pic")));
});

test("an indistinct written path boundary requires manual editing", t => {
  const { run } = fixture(t, { [source]: "# Title\n\n[x](../../b.md&quest;x)" });
  assert.match(run().refusals.join("\n"), /a.md:3: update this target by hand/);
});

test("ignored names in HEAD still occupy the destination", t => {
  const { git, run } = fixture(t, { "old/A.md": "past" }, { ignore: ["old/A.md"] });
  git("rm", "-q", "old/A.md");
  assert.match(run().refusals.join("\n"), /old\/A.md:1: old\/a.md is taken/);
});

test("the moved document must have no open status in its first twelve lines", t => {
  const { run } = fixture(t, {}, { history: { ...history, banner: "Past.\nStatus: open (x)\nEnd." } });
  assert.match(run().refusals.join("\n"), /old\/a.md:4: .*open status/);
});

test("linked entries supply links and pins as well as imports", t => {
  const { path, git, run } = fixture(t, { "instructions.txt": `[a](${source})\n\n${pin(source, "# Title\n")}\n` });
  fs.symlinkSync("instructions.txt", path("CLAUDE.md"));
  git("add", ".");
  const errors = run().refusals.join("\n");
  assert.match(errors, /instructions.txt:1: update this link/);
  assert.match(errors, /instructions.txt:3: remove or update this pin/);
});

test("record imports survive link edits and active imports still block", t => {
  const files = {
    "log.md": log + "@" + source,
    "rows.md": `| D-1 | @${source} | x | withdrawn | [a](${source}) |\n`,
    "old/x.md": `@../${source} [a](../${source})\n`,
  };
  const { run, put } = fixture(t, files, { decisions: { file: "rows.md", id: "D-" }, log: ["log.md", "row*.md"] });
  const change = run();
  assert.deepEqual(change.refusals, []);
  const next = file => change.operations.find(op => op.file === file).next.toString();
  assert.equal(next("log.md"), log.replace("docs/sub", "old") + "@" + source);
  assert.equal(next("rows.md"), `| D-1 | @${source} | x | withdrawn | [a](old/a.md) |\n`);
  assert.equal(next("old/x.md"), `@../${source} [a](a.md)\n`);
  put("rows.md", files["rows.md"].replace("withdrawn", "active"));
  assert.match(run().refusals.join("\n"), /rows.md:1: update @docs/);
});

test("case variants matter only for files the move writes", t => {
  const { run, put } = fixture(t, { "b.md": pin("LOG.md", log) + "\n\n[x](LOG.md)\n\n@LOG.md" });
  const errors = run().refusals.join("\n");
  for (const line of [1, 3, 5]) assert.ok(errors.includes(`b.md:${line}: use the exact spelling of`), errors);
  put("log.md", "unchanged");
  assert.deepEqual(run().refusals, []);
});

test("printed command quotes shell prefixes and replays a leading dash source", t => {
  const { root, path } = fixture(t, { "-a.md": "# Title\n" });
  for (const note of ["#comment", "~home", "=name", "-option"]) {
    const preview = spawnSync(process.execPath, ["bin/docaxioms.mjs", "retire", "--root", root, "--note=" + note, "--", "-a.md"], { encoding: "utf8" });
    assert.equal(preview.status, 0, preview.stderr);
    const command = preview.stdout.trim().split("\n").at(-1);
    assert.ok(command.includes("'" + note + "'"), command);
    if (note === "-option") {
      execFileSync("sh", ["-c", 'docaxioms() { "$NODE" bin/docaxioms.mjs "$@"; }\n' + command], { env: { ...process.env, NODE: process.execPath } });
      assert.match(fs.readFileSync(path("old/-a.md"), "utf8"), /Past\. -option/);
    }
  }
});

test("root ignore keeps nested changes and untracked files in retire", t => {
  const { root, put } = fixture(t, { "docs/build/a.md": "# A\n" }, { ignore: ["build"] });
  put("docs/build/a.md", "# Changed\n");
  put("docs/build/new.md", "# New\n");
  const s = snapshot(root, options);
  assert.ok(s.all.includes("docs/build/new.md"));
  assert.ok(s.changes.items.some(item => item.path === "docs/build/a.md"));
});

test("root ignore refuses a retire target covered by a glob", t => {
  const { run } = fixture(t, {}, { ignore: ["old/*.md"] });
  assert.match(run().refusals.join("\n"), /old\/a\.md.*remove the ignore rule/);
});
