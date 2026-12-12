// W18: git hooks that run the check (mode-agreed §4, AD-20, AD-26, AD-27). Installed by `docaxioms hooks` under
// direct after the owner's yes, and under balanced or delegated once the owner's row records the mode; never over
// hooks the project has.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { hookScript, installHooks } from "../src/hooks.mjs";
import { onboardingGuide } from "../src/manage.mjs";

const BIN = new URL("../bin/docaxioms.mjs", import.meta.url).pathname;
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

/**
 * A git repository holding a project in `under` (its root by default) with `mode` (direct when not given), recorded
 * by the owner's row unless `recorded` is false; `before` changes it first. Calls `body` with helpers and removes it.
 */
function repo(body, { mode, recorded = true, under = "", inGit = true, before = () => {} } = {}) {
  const top = mkdtempSync(join(tmpdir(), "docaxioms-hooks-"));
  const root = join(top, under);
  const put = (file, text, at = root) => { mkdirSync(dirname(join(at, file)), { recursive: true }); writeFileSync(join(at, file), text); };
  const git = (...args) => execFileSync("git", ["-C", top, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
  const config = (at = top) => spawnSync("git", ["-C", at, "config", "--local", "--get", "core.hooksPath"], { encoding: "utf8" }).stdout.trim();
  const cli = (at = root) => {
    const run = spawnSync(process.execPath, [BIN, "hooks", "--root", at], { encoding: "utf8" });
    return { status: run.status, out: run.stdout, err: run.stderr };
  };
  try {
    for (const [file, text] of Object.entries(files(mode, recorded))) put(file, text);
    if (inGit) git("init", "-q", "-b", "main");
    before({ put, git, top, root });
    return body({ top, root, put, git, config, cli, profile: JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")) });
  } finally { rmSync(top, { recursive: true, force: true }); }
}

test("hooks: a project with none gets both, run the check, and a second run changes nothing", () => {
  repo(({ top, root, put, git, config, profile, cli }) => {
    const out = installHooks(root, profile);
    assert.deepEqual(out, { state: "installed", wrote: [".githooks/pre-commit", ".githooks/pre-push"], set: true, reasons: [] });
    for (const name of ["pre-commit", "pre-push"]) {
      const file = join(top, ".githooks", name);
      assert.equal(readFileSync(file, "utf8"), hookScript(realpathSync.native(root), realpathSync.native(top)));
      assert.match(readFileSync(file, "utf8"), /^#!\/bin\/sh\n[^]*\nnpx --no-install docaxioms check\n$/);
      if (process.platform !== "win32") assert.equal(statSync(file).mode & 0o111, 0o111, name);
    }
    assert.equal(config(), ".githooks");
    // A commit runs it: here a stand-in for the project's own docaxioms, which fails, stops the commit.
    put("node_modules/.bin/docaxioms", "#!/bin/sh\necho \"stand-in $*\" >&2\nexit 1\n");
    execFileSync("chmod", ["+x", join(root, "node_modules/.bin/docaxioms")]);
    put(".gitignore", "node_modules/\n");
    git("add", "-A");
    const commit = spawnSync("git", ["-C", top, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "x"], { encoding: "utf8" });
    assert.equal(commit.status, 1);
    assert.match(commit.stderr, /stand-in check/);
    assert.deepEqual(installHooks(root, profile), { state: "already", wrote: [], set: false, reasons: [] });
    const again = cli();
    assert.equal(again.status, 0, again.err);
    assert.match(again.out, /^hooks already installed/);
  });
});

test("hooks: the command says what it made and what to commit", () => {
  repo(({ cli }) => {
    const { status, out, err } = cli();
    assert.equal(status, 0, err);
    assert.match(out, /^made \.githooks\/pre-commit\nmade \.githooks\/pre-push\nset core\.hooksPath to \.githooks in this clone\ncommit \.githooks\/pre-commit and \.githooks\/pre-push/);
  });
});

test("hooks: a project with hooks of its own keeps them, and nothing is changed", () => {
  const cases = [
    // A hook of the same name in git's own folder.
    [({ put, top }) => put(".git/hooks/pre-commit", "#!/bin/sh\n", top), /\.git\/hooks\/pre-commit is there/],
    // Another hook there: core.hooksPath would turn it off.
    [({ put, top }) => put(".git/hooks/commit-msg", "#!/bin/sh\n", top), /\.git\/hooks\/commit-msg is there/],
    // A hook already in .githooks.
    [({ put, top }) => put(".githooks/pre-push", "#!/bin/sh\nmake lint\n", top), /\.githooks\/pre-push is there/],
    // Another file there: core.hooksPath would turn it on.
    [({ put, top }) => put(".githooks/commit-msg", "#!/bin/sh\n", top), /\.githooks\/commit-msg is there/],
    // core.hooksPath pointing elsewhere.
    [({ git }) => git("config", "core.hooksPath", "tools/hooks"), /core\.hooksPath is set to tools\/hooks/],
  ];
  for (const [before, reason] of cases) {
    repo(({ top, root, profile, config, cli }) => {
      const had = existsSync(join(top, ".githooks"));
      const hooksPath = config();
      const out = installHooks(root, profile);
      assert.equal(out.state, "own", String(reason));
      assert.ok(out.reasons.some((one) => reason.test(one)), out.reasons.join("; "));
      assert.equal(existsSync(join(top, ".githooks", "pre-commit")), false, String(reason));
      assert.equal(existsSync(join(top, ".githooks")), had);
      assert.equal(config(), hooksPath);
      const printed = cli();
      assert.equal(printed.status, 0, printed.err);
      assert.match(printed.out, /^hooks not installed: this project has its own hooks\n/);
      assert.match(printed.out, reason);
      assert.match(printed.out, /nothing was changed\n$/);
    }, { before });
  }
  // Samples are not hooks.
  repo(({ root, profile }) => assert.equal(installHooks(root, profile).state, "installed"),
    { before: ({ put, top }) => put(".git/hooks/pre-commit.sample", "#!/bin/sh\n", top) });
});

test("hooks: a new clone of a project that holds them only sets core.hooksPath", () => {
  repo(({ top, root, profile, git, config }) => {
    installHooks(root, profile);
    git("add", "-A");
    // The hook runs the check, which needs docaxioms installed in the project.
    git("commit", "-qm", "hooks", "--no-verify");
    const clone = mkdtempSync(join(tmpdir(), "docaxioms-hooks-clone-"));
    try {
      execFileSync("git", ["clone", "-q", top, clone]);
      assert.equal(config(clone), "");
      assert.deepEqual(installHooks(clone, profile), { state: "installed", wrote: [], set: true, reasons: [] });
      assert.equal(config(clone), ".githooks");
    } finally { rmSync(clone, { recursive: true, force: true }); }
  });
});

test("hooks: a project in a folder of its repository gets them at the top, run in its folder", () => {
  repo(({ top, root, profile }) => {
    installHooks(root, profile);
    assert.match(readFileSync(join(top, ".githooks", "pre-push"), "utf8"), /\ncd \.\/app && npx --no-install docaxioms check\n$/);
  }, { under: "app" });
});

test("hooks: a linked work tree reads the hooks of the repository it belongs to", () => {
  repo(({ top, git, profile }) => {
    git("add", "-A");
    git("commit", "-qm", "base");
    const linked = `${top}-linked`;
    try {
      git("worktree", "add", "-q", linked);
      const out = installHooks(linked, profile);
      assert.equal(out.state, "own");
      assert.match(out.reasons.join("; "), /pre-commit is there/);
    } finally { rmSync(linked, { recursive: true, force: true }); }
  }, { before: ({ put, top }) => put(".git/hooks/pre-commit", "#!/bin/sh\n", top) });
});

test("hooks: under balanced or delegated, none until a row of the owner records the mode", () => {
  for (const mode of ["balanced", "delegated"]) {
    repo(({ top, root, profile, cli }) => {
      assert.throws(() => installHooks(root, profile), /hooks not installed: .* mode holds only once a decision of the owner records it/);
      assert.equal(existsSync(join(top, ".githooks")), false);
      const printed = cli();
      assert.equal(printed.status, 1);
      assert.match(printed.err, /hooks not installed/);
    }, { mode, recorded: false });
    repo(({ root, profile }) => assert.equal(installHooks(root, profile).state, "installed", mode), { mode });
  }
});

test("hooks: outside git, none", () => {
  repo(({ root, profile }) => assert.throws(() => installHooks(root, profile), /not in a git work tree/), { inGit: false });
});

test("hooks: the onboarding guide asks the owner once under direct, and says where a project's own hooks are written down", () => {
  const guide = onboardingGuide();
  const part = guide.slice(guide.indexOf("## 8."));
  assert.match(part, /npx --no-install docaxioms hooks/);
  assert.match(part, /Under direct, ask the owner once/);
  assert.match(part, /line 3 of the acceptance sheet/);
  assert.match(part, /in the log/);
});
