// W18: git hooks that run the check (mode-agreed §4, AD-20, AD-26, AD-27). Installed by `docaxioms hooks` under
// direct after the owner's yes, and under balanced or delegated once the owner's row records the mode; never over
// hooks the project has, and turning none of them on or off.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { hookScript, installHooks } from "../src/hooks.mjs";
import { onboardingGuide } from "../src/manage.mjs";

const BIN = fileURLToPath(new URL("../bin/docaxioms.mjs", import.meta.url));
const POSIX = process.platform !== "win32";
// The fixtures, and installHooks with them, read no configuration of this machine's user or system.
const CONFIG = mkdtempSync(join(tmpdir(), "docaxioms-hooks-config-"));
const EMPTY = join(CONFIG, "config");
writeFileSync(EMPTY, "");
test.after(() => rmSync(CONFIG, { recursive: true, force: true }));
process.env.GIT_CONFIG_GLOBAL = EMPTY;
process.env.GIT_CONFIG_NOSYSTEM = "1";

const PROFILE = {
  entries: ["README.md"],
  reachable: "^docs/",
  decisions: { file: "docs/decisions.md", id: "D-", landedSection: "## Now" },
  init: { docs: "docs" },
};
const MODE = (mode) => JSON.stringify({ set: "autonomy", now: mode });
const HEAD = "| Id | Asked | Decided | Status | Landing | By |\n|---|---|---|---|---|---|\n";
const ROW = "| D-1 | Mode | Yes | active | [design](design.md#mode) | owner |\n";
const files = (mode, recorded) => ({
  "README.md": "# p\n\n[d](docs/decisions.md) [e](docs/design.md)\n",
  "docs/decisions.md": `# Decisions\n\n## Now\n\n${HEAD}${recorded ? ROW : ""}`,
  "docs/design.md": `# Design\n\n## Mode\n\nD-1 sets the mode.\n\n\`\`\`docaxioms-allow\n${MODE(mode ?? "direct")}\n\`\`\`\n`,
  "docaxioms.json": JSON.stringify(mode ? { ...PROFILE, autonomy: mode } : PROFILE),
});

/** Every file under `top` with its bytes and mode, git's configuration included: what must not change. */
function snapshot(top) {
  const seen = {};
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const file = join(dir, name);
      if (name === "objects" || name === "logs") continue;
      const stat = lstatSync(file);
      seen[file] = `${stat.mode} ${stat.isDirectory() ? "folder" : stat.isSymbolicLink() ? `link ${readlinkSync(file)}` : readFileSync(file, "base64")}`;
      if (stat.isDirectory()) walk(file);
    }
  };
  walk(top);
  return seen;
}

/**
 * A git repository holding a project in `under` (its root by default) with `mode` (direct when not given), recorded
 * by the owner's row unless `recorded` is false; `before` changes it first. Calls `body` with helpers and removes it.
 */
function repo(body, { mode, recorded = true, under = "", inGit = true, before = () => {} } = {}) {
  const top = realpathSync.native(mkdtempSync(join(tmpdir(), "docaxioms-hooks-")));
  const root = join(top, under);
  const put = (file, text, at = root, executable = true) => {
    mkdirSync(dirname(join(at, file)), { recursive: true });
    writeFileSync(join(at, file), text);
    if (executable) chmodSync(join(at, file), 0o755);
  };
  const git = (...args) => execFileSync("git", ["-C", top, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
  const config = (at = top) => spawnSync("git", ["-C", at, "config", "--local", "--get", "core.hooksPath"], { encoding: "utf8" }).stdout.trim();
  const cli = (at = root) => {
    const run = spawnSync(process.execPath, [BIN, "hooks", "--root", at], { encoding: "utf8" });
    return { status: run.status, out: run.stdout, err: run.stderr };
  };
  try {
    for (const [file, text] of Object.entries(files(mode, recorded))) put(file, text, root, false);
    if (inGit) git("init", "-q", "-b", "main");
    before({ put, git, top, root });
    return body({ top, root, put, git, config, cli, profile: JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")) });
  } finally { rmSync(top, { recursive: true, force: true }); }
}

test("hooks: a project with none gets both, a commit runs the check, and a second run changes nothing", () => {
  repo(({ top, root, put, git, config, profile, cli }) => {
    const out = installHooks(root, profile);
    assert.deepEqual(out, { state: "installed", wrote: [".githooks/pre-commit", ".githooks/pre-push"], set: true, reasons: [] });
    for (const name of ["pre-commit", "pre-push"]) {
      const file = join(top, ".githooks", name);
      assert.equal(readFileSync(file, "utf8"), hookScript(root, top));
      assert.match(readFileSync(file, "utf8"), /^#!\/bin\/sh\n[^]*\nnpx --no-install docaxioms check\n$/);
      if (POSIX) assert.equal(lstatSync(file).mode & 0o777, 0o755, name);
    }
    assert.equal(config(), ".githooks");
    if (POSIX) {
      // A stand-in for the project's own docaxioms, which fails, stops the commit.
      put("node_modules/.bin/docaxioms", "#!/bin/sh\necho \"stand-in $*\" >&2\nexit 1\n");
      put(".gitignore", "node_modules/\n", root, false);
      git("add", "-A");
      const commit = spawnSync("git", ["-C", top, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "x"], { encoding: "utf8" });
      assert.equal(commit.status, 1);
      assert.match(commit.stderr, /stand-in check/);
    }
    const before = snapshot(top);
    assert.deepEqual(installHooks(root, profile), { state: "already", wrote: [], set: false, reasons: [] });
    const again = cli();
    assert.equal(again.status, 0, again.err);
    assert.match(again.out, /^hooks already installed/);
    assert.deepEqual(snapshot(top), before);
  });
});

test("hooks: the command says what it made and what to commit", () => {
  repo(({ cli }) => {
    const { status, out, err } = cli();
    assert.equal(status, 0, err);
    assert.match(out, /^made \.githooks\/pre-commit\nmade \.githooks\/pre-push\nset core\.hooksPath to \.githooks in this clone\ncommit \.githooks\/pre-commit and \.githooks\/pre-push; /);
    assert.match(out, /a failed check, or no docaxioms for npx to find, stops the commit or push/);
  });
});

test("hooks: a project with hooks or a hooks setting of its own keeps them, and nothing is changed", () => {
  const cases = [
    // A hook of the same name in git's own folder.
    [({ put, top }) => put(".git/hooks/pre-commit", "#!/bin/sh\n", top), /\.git\/hooks\/pre-commit is there/],
    // Another hook there: core.hooksPath would turn it off.
    [({ put, top }) => put(".git/hooks/commit-msg", "#!/bin/sh\n", top), /\.git\/hooks\/commit-msg is there/],
    // A hook already in .githooks.
    [({ put, top }) => put(".githooks/pre-push", "#!/bin/sh\nmake lint\n", top), /\.githooks\/pre-push is there/],
    // Another hook there: core.hooksPath would turn it on.
    [({ put, top }) => put(".githooks/commit-msg", "#!/bin/sh\n", top), /\.githooks\/commit-msg is there/],
    // core.hooksPath pointing elsewhere, set empty, or written other than this command writes it.
    [({ git }) => git("config", "core.hooksPath", "tools/hooks"), /core\.hooksPath is set to "tools\/hooks"/],
    [({ git }) => git("config", "core.hooksPath", ""), /core\.hooksPath is set to ""/],
    [({ git }) => git("config", "core.hooksPath", ".githooks "), /core\.hooksPath is set to "\.githooks "/],
    [({ git }) => git("config", "core.hooksPath", "./.githooks"), /core\.hooksPath is set to "\.\/\.githooks"/],
    // .githooks that is no folder.
    [({ put, top }) => put(".githooks", "x\n", top), /\.githooks is there and is not a folder/],
    // Names that differ in case only: a disk that ignores case finds them under git's names.
    [({ put, top }) => put(".githooks/Commit-Msg", "#!/bin/sh\n", top), /\.githooks\/Commit-Msg is there/],
    [({ put, top }) => put(".git/hooks/Pre-Push", "#!/bin/sh\n", top), /\.git\/hooks\/Pre-Push is there/],
    // A hook a push runs is looked for in the git folder: .githooks there would be turned on.
    [({ put, top }) => put(".git/.githooks/pre-receive", "#!/bin/sh\n", top), /\.git\/\.githooks\/pre-receive is there/],
    // A hook of the same name in git's own folder is the project's even where the setting already points here.
    [({ put, top }) => { put(".git/hooks/pre-commit", "#!/bin/sh\n", top); writeFileSync(EMPTY, "[core]\n\thooksPath = .githooks\n"); }, /\.git\/hooks\/pre-commit is there/],
    // The repository's own value, masked by an include that says .githooks: writing would replace it.
    [({ git, top }) => {
      git("config", "core.hooksPath", "tools/hooks");
      writeFileSync(join(top, ".git", "extra"), "[core]\n\thooksPath = .githooks\n");
      appendFileSync(join(top, ".git", "config"), "[include]\n\tpath = extra\n");
    }, /core\.hooksPath is set to "tools\/hooks" in this repository/],
  ];
  if (POSIX) {
    cases.push(
      // What this command writes, but as a link to a file elsewhere: what runs could change without a change here.
      [({ top, root }) => {
        const elsewhere = join(top, "elsewhere");
        writeFileSync(elsewhere, hookScript(root, top), { mode: 0o755 });
        mkdirSync(join(top, ".githooks"));
        symlinkSync(elsewhere, join(top, ".githooks", "pre-commit"));
      }, /\.githooks\/pre-commit is there/],
      // What this command writes, but it cannot run.
      [({ top, root }) => {
        mkdirSync(join(top, ".githooks"));
        writeFileSync(join(top, ".githooks", "pre-push"), hookScript(root, top), { mode: 0o644 });
      }, /\.githooks\/pre-push is there/],
    );
  }
  for (const [before, reason] of cases) {
    try { repo(({ top, root, profile, cli }) => {
      const was = snapshot(top);
      const out = installHooks(root, profile);
      assert.equal(out.state, "own", String(reason));
      assert.ok(out.reasons.some((one) => reason.test(one)), `${reason}: ${out.reasons.join("; ")}`);
      assert.deepEqual(snapshot(top), was, String(reason));
      const printed = cli();
      assert.equal(printed.status, 0, printed.err);
      assert.match(printed.out, /^hooks not installed: this project has its own hooks\n/);
      assert.match(printed.out, reason);
      assert.match(printed.out, /nothing was changed\n$/);
      assert.deepEqual(snapshot(top), was, String(reason));
    }, { before }); } finally { writeFileSync(EMPTY, ""); }
  }
});

test("hooks: what never runs as a hook is not the project's hook", () => {
  const cases = [
    ({ put, top }) => put(".git/hooks/pre-commit.sample", "#!/bin/sh\n", top),
    ({ put, top }) => put(".git/hooks/README", "notes\n", top),
    ({ put, top }) => put(".githooks/.gitkeep", "", top, false),
    // The setting git reads is already this one, from the user's configuration: set it in the repository too.
    () => writeFileSync(EMPTY, "[core]\n\thooksPath = .githooks\n"),
  ];
  for (const before of cases) {
    try {
      repo(({ root, profile, config }) => {
        assert.equal(installHooks(root, profile).state, "installed");
        assert.equal(config(), ".githooks");
      }, { before });
    } finally { writeFileSync(EMPTY, ""); }
  }
});

test("hooks: the setting reaches every work tree, so a hook of another work tree is the project's own", () => {
  repo(({ top, git, root, profile }) => {
    git("add", "-A");
    git("commit", "-qm", "base");
    const linked = `${top}-linked`;
    try {
      git("worktree", "add", "-q", "-b", "other", linked);
      mkdirSync(join(linked, ".githooks"));
      writeFileSync(join(linked, ".githooks", "pre-commit"), "#!/bin/sh\nmake lint\n", { mode: 0o755 });
      const out = installHooks(root, profile);
      assert.equal(out.state, "own");
      assert.match(out.reasons.join("; "), /-linked\/\.githooks\/pre-commit \(another work tree\) is there/);
      assert.equal(existsSync(join(top, ".githooks")), false);
      // From the linked work tree, git's own hooks folder is the repository's.
      writeFileSync(join(top, ".git", "hooks", "pre-push"), "#!/bin/sh\n", { mode: 0o755 });
      rmSync(join(linked, ".githooks"), { recursive: true });
      assert.match(installHooks(linked, profile).reasons.join("; "), /hooks\/pre-push is there/);
    } finally { rmSync(linked, { recursive: true, force: true }); }
  });
});

test("hooks: a work tree whose setting differs, through a conditional include, is the project's own setting", () => {
  repo(({ top, git, root, profile }) => {
    git("add", "-A");
    git("commit", "-qm", "base");
    const linked = `${top}-linked`;
    const extra = join(CONFIG, "other");
    try {
      writeFileSync(extra, "[core]\n\thooksPath = tools/hooks\n");
      writeFileSync(EMPTY, `[includeIf "onbranch:other"]\n\tpath = ${extra}\n`);
      git("worktree", "add", "-q", "-b", "other", linked);
      const out = installHooks(root, profile);
      assert.equal(out.state, "own");
      assert.match(out.reasons.join("; "), /core\.hooksPath is set to "tools\/hooks" in the work tree .*-linked/);
    } finally { writeFileSync(EMPTY, ""); rmSync(extra, { force: true }); rmSync(linked, { recursive: true, force: true }); }
  });
});

test("hooks: hooks of this command that run for this user only are this command's", { skip: !POSIX }, () => {
  repo(({ top, root, profile }) => {
    mkdirSync(join(top, ".githooks"));
    for (const name of ["pre-commit", "pre-push"]) writeFileSync(join(top, ".githooks", name), hookScript(root, top), { mode: 0o700 });
    assert.deepEqual(installHooks(root, profile), { state: "installed", wrote: [], set: true, reasons: [] });
  });
});

test("hooks: a repository whose folder ends in a space, with the project in a folder that starts with one", () => {
  const outer = realpathSync.native(mkdtempSync(join(tmpdir(), "docaxioms-hooks-space-")));
  try {
    const top = join(outer, "repo ");
    const root = join(top, " app");
    mkdirSync(root, { recursive: true });
    for (const [file, text] of Object.entries(files(undefined, true))) { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); }
    execFileSync("git", ["-C", top, "init", "-q", "-b", "main"]);
    assert.equal(installHooks(root, PROFILE).state, "installed");
    assert.match(readFileSync(join(top, ".githooks", "pre-commit"), "utf8"), /\ncd '\.\/ app' && npx --no-install docaxioms check\n$/);
    assert.equal(existsSync(join(outer, ".githooks")), false);
  } finally { rmSync(outer, { recursive: true, force: true }); }
});

test("hooks: a new clone of a project that holds them only sets core.hooksPath", () => {
  repo(({ top, root, profile, git, config }) => {
    installHooks(root, profile);
    git("add", "-A");
    // The hook runs the check, which needs docaxioms installed in the project.
    git("commit", "-qm", "hooks", "--no-verify");
    const clone = realpathSync.native(mkdtempSync(join(tmpdir(), "docaxioms-hooks-clone-")));
    try {
      execFileSync("git", ["clone", "-q", top, clone]);
      assert.equal(config(clone), "");
      assert.deepEqual(installHooks(clone, profile), { state: "installed", wrote: [], set: true, reasons: [] });
      assert.equal(config(clone), ".githooks");
      const printed = spawnSync(process.execPath, [BIN, "hooks", "--root", clone], { encoding: "utf8" });
      assert.match(printed.stdout, /^hooks already installed/);
    } finally { rmSync(clone, { recursive: true, force: true }); }
  });
});

test("hooks: a project in a folder of its repository gets them at the top, run in its folder", () => {
  repo(({ top, root, put, profile }) => {
    installHooks(root, profile);
    assert.match(readFileSync(join(top, ".githooks", "pre-push"), "utf8"), /\ncd \.\/app && npx --no-install docaxioms check\n$/);
    if (POSIX) {
      put("node_modules/.bin/docaxioms", "#!/bin/sh\necho \"ran in $(basename \"$PWD\")\" >&2\nexit 1\n");
      const run = spawnSync(join(top, ".githooks", "pre-push"), { cwd: top, encoding: "utf8" });
      assert.match(run.stderr, /ran in app/);
    }
  }, { under: "app" });
});

test("hooks: files git ignores are not installed, since a clone would not get them", () => {
  repo(({ top, root, profile }) => {
    const was = snapshot(top);
    assert.throws(() => installHooks(root, profile), /hooks not installed: git ignores \.githooks\/pre-commit, \.githooks\/pre-push/);
    assert.deepEqual(snapshot(top), was);
  }, { before: ({ put, top }) => put(".gitignore", ".githooks/\n", top, false) });
});

test("hooks: when the setting cannot be written, the files made are taken away", { skip: !POSIX || process.getuid?.() === 0 }, () => {
  repo(({ top, root, profile }) => {
    // git writes its configuration through a lock file in .git, which a folder that cannot be written refuses.
    chmodSync(join(top, ".git"), 0o555);
    try {
      assert.throws(() => installHooks(root, profile), /git config --local core\.hooksPath \.githooks failed/);
    } finally { chmodSync(join(top, ".git"), 0o755); }
    assert.equal(existsSync(join(top, ".githooks")), false);
  });
});

test("hooks: under balanced or delegated, none until a row of the owner records the mode", () => {
  for (const mode of ["balanced", "delegated"]) {
    repo(({ top, root, profile, cli }) => {
      const was = snapshot(top);
      assert.throws(() => installHooks(root, profile), /hooks not installed: .* mode holds only once a decision of the owner records it/);
      const printed = cli();
      assert.equal(printed.status, 1);
      assert.match(printed.err, /hooks not installed/);
      assert.deepEqual(snapshot(top), was);
    }, { mode, recorded: false });
    repo(({ root, profile }) => assert.equal(installHooks(root, profile).state, "installed", mode), { mode });
  }
});

test("hooks: outside git, none", () => {
  repo(({ top, root, profile, cli }) => {
    assert.throws(() => installHooks(root, profile), /not in a git work tree/);
    const printed = cli();
    assert.equal(printed.status, 1);
    assert.match(printed.err, /not in a git work tree/);
    assert.equal(existsSync(join(top, ".githooks")), false);
  }, { inGit: false });
});

test("hooks: the onboarding guide asks the owner once under direct, installs only after a yes, and says where a project's own hooks are written down", () => {
  const guide = onboardingGuide();
  const part = guide.slice(guide.indexOf("## 8."));
  assert.match(part, /`npx --no-install docaxioms hooks`/);
  assert.match(part, /- Under balanced or delegated, run it once the owner's row records the mode; before that it refuses\./);
  assert.match(part, /- Under direct, ask the owner once, with yes as the default answer: "[^"]+\?" Run it only after a yes\. After a no, install nothing; show the owner the local hook in "Run the check" instead\./);
  assert.match(part, /prints `hooks not installed: this project has its own hooks` and says why\. Under balanced or delegated, write that line and the reasons in line 3 of the acceptance sheet; under direct, in the log\./);
  // The README's local hook, which the guide shows after a no, says what a hook holds.
  const readme = readFileSync(fileURLToPath(new URL("../README.md", import.meta.url)), "utf8");
  assert.match(readme, /\*\*A local hook, optional\.\*\* `docaxioms hooks` adds `\.githooks\/pre-commit` and `pre-push` and sets `core\.hooksPath`, unless the project has hooks; each holds:\n\n  ```sh\n  #!\/bin\/sh\n  npx --no-install docaxioms check\n  ```\n/);
});
