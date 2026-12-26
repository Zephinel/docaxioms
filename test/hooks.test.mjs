// W18: git hooks that run the check (AD-20, AD-26, AD-27, AD-28). `docaxioms hooks` writes `pre-commit` and `pre-push`
// into git's own hooks folder, under direct after the owner's yes and under balanced or delegated once the owner's
// row records the mode; it sets no git setting, never overwrites, and turns no other hook on or off.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { AGENT_HOOKS, AGENT_HOOK_NAMES, agentHookContent, canRoundTripLosslessly, formatHooksSummary, hookScript, inspectHooks, installAgentHooks, installHooks, installHooksInteractive, writeExistingFileAtomic, writeNewFileSafe } from "../src/hooks.mjs";
import { COMMAND_MAP } from "../src/commands.mjs";
import { onboardingGuide } from "../src/manage.mjs";

const BIN = fileURLToPath(new URL("../bin/docaxioms.mjs", import.meta.url));
const POSIX = process.platform !== "win32";
// The fixtures, and installHooks with them, read no configuration of this machine's user or system.
const CONFIG = mkdtempSync(join(tmpdir(), "docaxioms-hooks-config-"));
const EMPTY = join(CONFIG, "config");
writeFileSync(EMPTY, "");
process.env.GIT_CONFIG_GLOBAL = EMPTY;
process.env.GIT_CONFIG_NOSYSTEM = "1";
test.after(() => rmSync(CONFIG, { recursive: true, force: true }));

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
const STAND_IN = (say) => `#!/bin/sh\necho "${say}" >&2\nexit 1\n`;

/** Every entry under `top`, git's own files included but its objects and logs, with its mode and content. */
function snapshot(top) {
  const seen = {};
  const walk = (dir, inGit) => {
    for (const name of readdirSync(dir).sort()) {
      const file = join(dir, name);
      if (inGit && (name === "objects" || name === "logs")) continue;
      const stat = lstatSync(file);
      seen[file] = `${stat.mode} ${stat.isDirectory() ? "folder" : stat.isSymbolicLink() ? `link ${readlinkSync(file)}` : readFileSync(file, "base64")}`;
      if (stat.isDirectory()) walk(file, inGit || name === ".git");
    }
  };
  walk(top, false);
  return seen;
}

/**
 * A git repository holding a project in `under` (its root by default) with `mode` (direct when not given), recorded
 * by the owner's row unless `recorded` is false; `before` changes it first. Calls `body` with helpers and removes it.
 */
function repo(body, { mode, recorded = true, under = "", inGit = true, before = () => {}, name = "" } = {}) {
  const outer = realpathSync.native(mkdtempSync(join(tmpdir(), "docaxioms-hooks-")));
  const top = join(outer, name || "repo");
  const root = join(top, under);
  const put = (file, text, at = root, executable = true) => {
    mkdirSync(dirname(join(at, file)), { recursive: true });
    writeFileSync(join(at, file), text);
    if (executable) chmodSync(join(at, file), 0o755);
  };
  const git = (...args) => execFileSync("git", ["-C", top, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });
  const hooks = join(top, ".git", "hooks");
  const cli = (at = root) => {
    const run = spawnSync(process.execPath, [BIN, "hooks", "--root", at], { encoding: "utf8" });
    return { status: run.status, out: run.stdout, err: run.stderr };
  };
  const cleanup = () => rmSync(outer, { recursive: true, force: true });
  try {
    for (const [file, text] of Object.entries(files(mode, recorded))) put(file, text, root, false);
    if (inGit) git("init", "-q", "-b", "main");
    before({ put, git, top, root, hooks });
    const out = body({ top, root, put, git, hooks, cli, profile: JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")) });
    if (out && typeof out.then === "function") return out.finally(cleanup);
    cleanup();
    return out;
  } catch (error) {
    cleanup();
    throw error;
  }
}

test("hooks: both go into git's own hooks folder, a commit runs the check, and nothing else changes", () => {
  repo(({ top, root, put, git, hooks, cli, profile }) => {
    const was = snapshot(top);
    const out = installHooks(root, profile);
    assert.deepEqual(out, { state: "installed", folder: hooks, wrote: [join(hooks, "pre-commit"), join(hooks, "pre-push")], reasons: [] });
    const now = snapshot(top);
    // Only the two hooks are new; git's configuration and every other file are as they were.
    assert.deepEqual(Object.keys(now).filter((file) => !(file in was)), [join(hooks, "pre-commit"), join(hooks, "pre-push")]);
    for (const file of Object.keys(was)) assert.equal(now[file], was[file], file);
    for (const name of ["pre-commit", "pre-push"]) {
      assert.equal(readFileSync(join(hooks, name), "utf8"), hookScript(root, top));
      if (POSIX) assert.equal(lstatSync(join(hooks, name)).mode & 0o777, 0o755, name);
    }
    // Nothing for git to track.
    assert.equal(git("status", "--porcelain", "--", ".git"), "");
    if (POSIX) {
      // A stand-in for the project's own docaxioms, which fails, stops the commit.
      put("node_modules/.bin/docaxioms", STAND_IN("stand-in $*"));
      put(".gitignore", "node_modules/\n", root, false);
      git("add", "-A");
      const commit = spawnSync("git", ["-C", top, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "x"], { encoding: "utf8" });
      assert.equal(commit.status, 1);
      assert.match(commit.stderr, /stand-in check/);
    }
    const before = snapshot(top);
    assert.deepEqual(installHooks(root, profile), { state: "already", folder: hooks, wrote: [], reasons: [] });
    const again = cli();
    assert.equal(again.status, 0, again.err);
    assert.match(again.out, /^hooks already installed/);
    assert.deepEqual(snapshot(top), before);
  });
});

test("hooks: the command says what it made, and that there is nothing to commit", () => {
  repo(({ hooks, cli }) => {
    const { status, out, err } = cli();
    assert.equal(status, 0, err);
    assert.equal(out.split("\n").slice(0, 2).join("\n"), `made ${join(hooks, "pre-commit")}\nmade ${join(hooks, "pre-push")}`);
    assert.match(out, /Nothing to commit: run docaxioms hooks again in each new clone/);
    assert.match(out, /a failed check, or no docaxioms for npx to find, stops the commit or push/);
  });
});

test("hooks: another pre-commit or pre-push, any hooks setting, a folder that is a link or not a folder, or a link to nothing change nothing", () => {
  const cases = [
    [({ put, hooks }) => put("pre-commit", "#!/bin/sh\n", hooks), /hooks[\\/]pre-commit is there/],
    [({ put, hooks }) => put("pre-push", "#!/bin/sh\nmake lint\n", hooks), /hooks[\\/]pre-push is there/],
    // A name that differs in case only: a disk that ignores case finds it under git's name.
    [({ put, hooks }) => put("Pre-Commit", "#!/bin/sh\n", hooks), /hooks[\\/]Pre-Commit is there/],
    // core.hooksPath set, at any level, to any value: this command leaves a hooks setting as it is.
    [({ git }) => git("config", "core.hooksPath", "tools/hooks"), /core\.hooksPath is set to "tools\/hooks"/],
    [({ git }) => git("config", "core.hooksPath", ""), /core\.hooksPath is set to ""/],
    [() => writeFileSync(EMPTY, "[core]\n\thooksPath = .githooks\n"), /core\.hooksPath is set to "\.githooks"/],
    // The folder is a file.
    [({ hooks }) => { rmSync(hooks, { recursive: true, force: true }); writeFileSync(hooks, "x\n"); }, /hooks is not a folder/],
  ];
  if (POSIX) {
    cases.push(
      // The folder is a link, which may be shared with other repositories.
      [({ hooks, top }) => { rmSync(hooks, { recursive: true, force: true }); mkdirSync(join(top, "shared")); symlinkSync(join(top, "shared"), hooks); }, /hooks is a link/],
      // A link to nothing: making pre-commit would turn post-commit on.
      [({ hooks }) => symlinkSync("pre-commit", join(hooks, "post-commit")), /hooks[\\/]post-commit is a link to nothing/],
      // What this command writes, but as a link, or unable to run.
      [({ top, root, hooks }) => { writeFileSync(join(top, "elsewhere"), hookScript(root, top), { mode: 0o755 }); symlinkSync(join(top, "elsewhere"), join(hooks, "pre-commit")); }, /hooks[\\/]pre-commit is there/],
      [({ top, root, hooks }) => writeFileSync(join(hooks, "pre-push"), hookScript(root, top), { mode: 0o644 }), /hooks[\\/]pre-push is there/],
      // A link that cannot lead anywhere, through a file, or round in a loop.
      [({ hooks }) => symlinkSync("loop", join(hooks, "loop")), /hooks[\\/]loop is a link to nothing/],
      [({ put, hooks }) => { put("file", "x\n", hooks, false); symlinkSync("file/missing", join(hooks, "post-commit")); }, /hooks[\\/]post-commit is a link to nothing/],
    );
    // Executable by others only, not by this user.
    if (process.getuid?.() !== 0) {
      cases.push([({ top, root, hooks }) => {
        const file = join(hooks, "pre-push");
        writeFileSync(file, hookScript(root, top));
        chmodSync(file, 0o641);
        assert.equal(lstatSync(file).mode & 0o777, 0o641);
      }, /hooks[\\/]pre-push is there/]);
    }
  }
  // One this command made for another project folder of the repository is not replaced.
  cases.push([({ top, hooks }) => writeFileSync(join(hooks, "pre-commit"), hookScript(join(top, "elsewhere"), top), { mode: 0o755 }), /pre-commit is there$/m]);
  for (const [before, reason] of cases) {
    try {
      repo(({ top, root, profile, cli }) => {
        const was = snapshot(top);
        const out = installHooks(root, profile);
        assert.equal(out.state, "own", String(reason));
        assert.ok(out.reasons.some((one) => reason.test(one)), `${reason}: ${out.reasons.join("; ")}`);
        assert.deepEqual(snapshot(top), was, String(reason));
        const printed = cli();
        assert.equal(printed.status, 0, printed.err);
        assert.match(printed.out, /^hooks not installed: this repository has its own hooks or hooks setting\n/);
        assert.match(printed.out, reason);
        assert.match(printed.out, /nothing was changed\n$/);
        assert.deepEqual(snapshot(top), was, String(reason));
      }, { before });
    } finally { writeFileSync(EMPTY, ""); }
  }
});

test("hooks: other hooks of the project stay as they are", () => {
  repo(({ top, root, hooks, profile }) => {
    const was = snapshot(top);
    assert.equal(installHooks(root, profile).state, "installed");
    const now = snapshot(top);
    for (const name of ["commit-msg", "pre-commit.sample"]) assert.equal(now[join(hooks, name)], was[join(hooks, name)], name);
  }, { before: ({ put, hooks }) => { put("commit-msg", "#!/bin/sh\nexit 0\n", hooks); put("pre-commit.sample", "#!/bin/sh\n", hooks); } });
});

test("hooks: hooks of this command that run for this user only are this command's", { skip: !POSIX }, () => {
  repo(({ top, root, hooks, profile }) => {
    for (const name of ["pre-commit", "pre-push"]) writeFileSync(join(hooks, name), hookScript(root, top), { mode: 0o700 });
    assert.deepEqual(installHooks(root, profile), { state: "already", folder: hooks, wrote: [], reasons: [] });
  });
});

test("hooks: when git cannot read its configuration after a hook is written, what was made is taken away", () => {
  repo(({ top, root, hooks, profile }) => {
    // git's configuration includes a file of that name, which a hook is not.
    appendFileSync(join(top, ".git", "config"), "[include]\n\tpath = hooks/pre-commit\n");
    const was = snapshot(top);
    assert.throws(() => installHooks(root, profile), /git config --list --null failed: fatal: bad config line/);
    assert.deepEqual(snapshot(top), was);
    assert.equal(existsSync(join(hooks, "pre-commit")), false);
  });
});

test("hooks: a setting the new folder turns on takes the hooks and the folder away again", { skip: !POSIX }, () => {
  for (const setting of ["[core]\n\thooksPath = elsewhere\n", "[core]\n\tbare = true\n", "[user]\n\tname = other\n"]) {
    repo(({ top, root, hooks, profile }) => {
      // git's configuration includes a file through a link that leads nowhere until git's hooks folder is there.
      rmSync(hooks, { recursive: true, force: true });
      writeFileSync(join(top, ".git", "redirect"), setting);
      symlinkSync("hooks/../redirect", join(top, ".git", "optional"));
      appendFileSync(join(top, ".git", "config"), "[include]\n\tpath = optional\n");
      const was = snapshot(top);
      assert.throws(() => installHooks(root, profile), /with the hooks written, git's configuration reads differently/, setting);
      assert.deepEqual(snapshot(top), was, setting);
    });
  }
});

test("hooks: a project reached through a link gets the hooks of its own repository", { skip: !POSIX }, () => {
  repo(({ top, root, hooks, profile }) => {
    const link = join(dirname(top), "link");
    symlinkSync(root, link);
    const outside = snapshot(dirname(top));
    assert.equal(installHooks(link, profile).folder, hooks);
    assert.ok(existsSync(join(hooks, "pre-commit")));
    const now = snapshot(dirname(top));
    assert.deepEqual(Object.keys(now).filter((file) => !(file in outside)).sort(), [join(hooks, "pre-commit"), join(hooks, "pre-push")]);
  }, { under: "app" });
});

test("hooks: a hooks folder git has not made is made, and an error that stops it leaves nothing", { skip: !POSIX || process.getuid?.() === 0 }, () => {
  repo(({ top, root, hooks, profile }) => {
    rmSync(hooks, { recursive: true, force: true });
    assert.equal(installHooks(root, profile).state, "installed");
    assert.ok(existsSync(join(hooks, "pre-push")));
    rmSync(hooks, { recursive: true, force: true });
    // git's folder cannot be written into: the hooks folder cannot be made.
    chmodSync(join(top, ".git"), 0o555);
    try {
      assert.throws(() => installHooks(root, profile), /EACCES/);
    } finally { chmodSync(join(top, ".git"), 0o755); }
    assert.equal(existsSync(hooks), false);
  });
});

test("hooks: a linked work tree installs into the repository's hooks folder", () => {
  repo(({ top, git, hooks, profile }) => {
    git("add", "-A");
    git("commit", "-qm", "base");
    const linked = `${top}-linked`;
    try {
      git("worktree", "add", "-q", "-b", "other", linked);
      assert.equal(installHooks(linked, profile).folder, hooks);
      assert.ok(existsSync(join(hooks, "pre-commit")));
    } finally { rmSync(linked, { recursive: true, force: true }); }
  });
});

test("hooks: in a work tree without the project, a hook skips the check with a note", { skip: !POSIX }, () => {
  repo(({ top, root, put, hooks, profile }) => {
    installHooks(root, profile);
    put("node_modules/.bin/docaxioms", STAND_IN("ran in $(basename \"$PWD\") with $*"));
    const ran = spawnSync(join(hooks, "pre-push"), { cwd: top, encoding: "utf8" });
    assert.equal(ran.status, 1);
    assert.equal(ran.stderr, `ran in app with check --root ${root}\n`);
    // As in a work tree on a branch that does not hold the project.
    rmSync(join(root, "docaxioms.json"));
    const skipped = spawnSync(join(hooks, "pre-push"), { cwd: top, encoding: "utf8" });
    assert.equal(skipped.status, 0);
    assert.match(skipped.stderr, /no \.\/app\/docaxioms\.json in this work tree; the check is skipped/);
    // A folder of that name that leads to another project, out of the work tree.
    const other = join(dirname(top), "other");
    mkdirSync(other);
    writeFileSync(join(other, "docaxioms.json"), "{}\n");
    rmSync(root, { recursive: true });
    symlinkSync(other, root);
    const away = spawnSync(join(hooks, "pre-push"), { cwd: top, encoding: "utf8" });
    assert.equal(away.status, 0);
    assert.match(away.stderr, /\.\/app leads out of this work tree; the check is skipped/);
  }, { under: "app" });
});

test("hooks: a project folder whose name holds quotes, a dollar sign and spaces runs its check", { skip: !POSIX }, () => {
  repo(({ top, root, put, hooks, profile }) => {
    installHooks(root, profile);
    put("node_modules/.bin/docaxioms", STAND_IN("ran in $(basename \"$PWD\")"));
    const ran = spawnSync(join(hooks, "pre-commit"), { cwd: top, encoding: "utf8" });
    assert.equal(ran.status, 1);
    assert.match(ran.stderr, /ran in it's "\$app" x/);
  }, { under: `it's "$app" x` });
});

test("hooks: a repository whose folder ends in a space, with the project in a folder that starts with one", { skip: !POSIX }, () => {
  repo(({ top, root, hooks, profile }) => {
    assert.equal(installHooks(root, profile).state, "installed");
    assert.match(readFileSync(join(hooks, "pre-commit"), "utf8"), /\ndir='\.\/ app'\n/);
    assert.equal(hookScript(root, top), readFileSync(join(hooks, "pre-commit"), "utf8"));
  }, { name: "repo ", under: " app" });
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

test("hooks: the command takes no other word", () => {
  repo(({ root }) => {
    const run = spawnSync(process.execPath, [BIN, "hooks", "--root", root, "extra"], { encoding: "utf8" });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /^usage:/);
  });
});

test("hooks: outside git, none", () => {
  repo(({ top, root, profile, cli }) => {
    assert.throws(() => installHooks(root, profile), /not in a git work tree/);
    const printed = cli();
    assert.equal(printed.status, 1);
    assert.match(printed.err, /not in a git work tree/);
    assert.equal(existsSync(join(top, ".git")), false);
  }, { inGit: false });
});

test("hooks: the onboarding guide says to ask the owner once under direct and install only after a yes, and where a refusal is written down", () => {
  const guide = onboardingGuide();
  const part = guide.slice(guide.indexOf("## 8."));
  assert.match(part, /`npx --no-install docaxioms hooks` writes `pre-commit` and `pre-push` into git's own hooks folder of the repository, which git does not track, and changes no git setting\./);
  assert.match(part, /- Under balanced or delegated, run it once the owner's row records the mode\. Before that, it refuses\./);
  assert.match(part, /- Under direct, ask the owner once, with yes as the default answer: "[^"]+\?" Run it only after a yes\. After a no, install nothing\. Show the owner the local hook below instead\./);
  assert.match(part, /prints `hooks not installed: this repository has its own hooks or hooks setting` and says why, in these cases:\n(?: {2}- [^\n]+\n)+\n {2}Under balanced or delegated, write that line and the reasons in line 3 of the acceptance sheet\. Under direct, write them in the log\./);
  // The handwritten local hook fallback, which the guide shows after a no.
  assert.match(part, /By hand \(`\.git\/hooks\/pre-commit`, root project\):\n\n```sh\n#!\/bin\/sh\nnpx --no-install docaxioms check\n```\n/);
});

// --- Multi-agent hooks (--print, --agent, --git, -i) ------------------------------------------------------------

const AGENT_HOOKS_DIR = fileURLToPath(new URL("../src/agent-hooks/", import.meta.url));
const runHooksCli = (args, cwd) => {
  const res = spawnSync(process.execPath, [BIN, "hooks", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return { status: res.status, out: res.stdout, err: res.stderr };
};

test("hooks --print: prints exact packaged bytes for each of the 5 agents without git or docaxioms.json, and rejects bad combos", () => {
  const emptyDir = mkdtempSync(join(tmpdir(), "docaxioms-print-"));
  try {
    // Verify CLI command spec choices stay in sync with AGENT_HOOKS catalog.
    assert.deepEqual(COMMAND_MAP.get("hooks").options.print.choices, AGENT_HOOK_NAMES);
    assert.deepEqual(COMMAND_MAP.get("hooks").options.agent.choices, [...AGENT_HOOK_NAMES, "all"]);

    for (const spec of AGENT_HOOKS) {
      const expected = readFileSync(join(AGENT_HOOKS_DIR, spec.file));
      const res = spawnSync(process.execPath, [BIN, "hooks", "--print", spec.id], { cwd: emptyDir, stdio: ["ignore", "pipe", "pipe"] });
      assert.equal(res.status, 0, `${spec.id}: ${res.stderr.toString("utf8")}`);
      assert.equal(res.stderr.length, 0, spec.id);
      assert.equal(Buffer.compare(res.stdout, expected), 0, `${spec.id} stdout bytes differ`);
      assert.equal(Buffer.compare(agentHookContent(spec.id), expected), 0, `${spec.id} helper bytes differ`);
    }

    const dsh = runHooksCli(["--print", "dsh"], emptyDir);
    assert.equal(dsh.status, 1);
    assert.equal(dsh.out, "");
    assert.match(dsh.err, /dsh plugin --profile <name> add docaxioms@alpha/);
    assert.match(dsh.err, /docaxioms onboard --guide/);

    const unknown = runHooksCli(["--print", "unknown-agent"], emptyDir);
    assert.equal(unknown.status, 1);
    assert.equal(unknown.out, "");
    assert.match(unknown.err, /unknown agent "unknown-agent"/);

    for (const combo of [
      ["--print", "claude-code", "--root", "."],
      ["--print", "claude-code", "--git"],
      ["--print", "claude-code", "--agent", "codex"],
      ["--print", "claude-code", "-i"],
    ]) {
      const res = runHooksCli(combo, emptyDir);
      assert.equal(res.status, 1, combo.join(" "));
      assert.equal(res.out, "", combo.join(" "));
      assert.match(res.err, /--print/, combo.join(" "));
    }

    // Nothing was created in emptyDir.
    assert.deepEqual(readdirSync(emptyDir), []);
  } finally {
    rmSync(emptyDir, { recursive: true, force: true });
  }
});

test("hooks --agent all: installs all 5 project agent hooks cleanly and is idempotent on repeat", () => {
  repo(({ top, root }) => {
    const first = runHooksCli(["--root", root, "--agent", "all"]);
    assert.equal(first.status, 0, first.err);
    assert.equal(first.err, "");
    for (const spec of AGENT_HOOKS) {
      assert.match(first.out, new RegExp(`made ${spec.target.replace(/\./g, "\\.")} \\(${spec.id}\\)`));
      const expected = readFileSync(join(AGENT_HOOKS_DIR, spec.file));
      assert.equal(Buffer.compare(readFileSync(join(root, spec.target)), expected), 0, spec.id);
    }
    assert.match(first.out, /Project hook files written \(review and git add to commit\):/);
    assert.match(first.out, /Trust the folder in Claude Code/);
    assert.match(first.out, /approve both hooks in `\/hooks`/);

    const afterFirst = snapshot(top);
    const second = runHooksCli(["--root", root, "--agent", "all"]);
    assert.equal(second.status, 0, second.err);
    assert.equal(second.err, "");
    for (const spec of AGENT_HOOKS) {
      assert.match(second.out, new RegExp(`already installed: ${spec.target.replace(/\./g, "\\.")} \\(${spec.id}\\)`));
    }
    assert.deepEqual(snapshot(top), afterFirst);
  });
});

test("hooks --agent with comma-separated & repeatable flags plus --git installs both Git and selected agent hooks", () => {
  repo(({ root, hooks }) => {
    const res = runHooksCli(["--root", root, "--git", "--agent", "claude-code,codex", "--agent", "pi"]);
    assert.equal(res.status, 0, res.err);
    assert.ok(existsSync(join(hooks, "pre-commit")));
    assert.ok(existsSync(join(hooks, "pre-push")));
    assert.ok(existsSync(join(root, ".claude/settings.json")));
    assert.ok(existsSync(join(root, ".codex/hooks.json")));
    assert.ok(existsSync(join(root, ".pi/extensions/docaxioms.js")));
    assert.equal(existsSync(join(root, ".agents/hooks.json")), false);
    assert.equal(existsSync(join(root, ".opencode/plugins/docaxioms.js")), false);
    assert.match(res.out, /Project hook files written \(review and git add to commit\):/);
    assert.match(res.out, /Untracked git hooks \(\.git\/hooks\/\*\): nothing to commit/);
  });
});

test("hooks --agent: safely merges existing .claude/settings.json preserving permissions and PreToolUse, and merged hooks execute", { skip: !POSIX }, () => {
  repo(({ top, root, put, git, profile }) => {
    // Prepare a real project with a stage card and broken link, committed in the past, plus local docaxioms symlink.
    put(".gitignore", "node_modules/\n", root, false);
    put("now.md", "# Now\n\nStage word: albatross.\n", root, false);
    put("README.md", "# p\n\n[now](now.md) [d](docs/decisions.md) [e](docs/design.md) [broken](docs/missing.md)\n", root, false);
    put("docaxioms.json", JSON.stringify({ ...profile, card: { file: "now.md" } }), root, false);
    const existingClaude = {
      permissions: { deny: ["Edit(**/AXIOMS.lock.md)"] },
      hooks: {
        PreToolUse: [
          { matcher: "Bash", hooks: [{ type: "command", command: "echo pretool" }] },
        ],
      },
    };
    put(".claude/settings.json", `${JSON.stringify(existingClaude, null, 2)}\n`, root, false);
    put(".agents/hooks.json", `${JSON.stringify({ other: { enabled: true } }, null, 2)}\n`, root, false);

    git("add", "-A");
    execFileSync(
      "git",
      ["-C", top, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "base"],
      { env: { ...process.env, GIT_AUTHOR_DATE: "2001-01-01T00:00:00Z", GIT_COMMITTER_DATE: "2001-01-01T00:00:00Z" } },
    );

    const results = installAgentHooks(root, JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")), ["claude-code", "agy"]);
    assert.deepEqual(results, [
      { agent: "claude-code", target: ".claude/settings.json", state: "merged" },
      { agent: "agy", target: ".agents/hooks.json", state: "merged" },
    ]);

    const mergedClaude = JSON.parse(readFileSync(join(root, ".claude/settings.json"), "utf8"));
    assert.deepEqual(mergedClaude.permissions, existingClaude.permissions);
    assert.deepEqual(mergedClaude.hooks.PreToolUse, existingClaude.hooks.PreToolUse);
    assert.equal(mergedClaude.hooks.SessionStart.length, 1);
    assert.equal(mergedClaude.hooks.Stop.length, 1);

    const mergedAgy = JSON.parse(readFileSync(join(root, ".agents/hooks.json"), "utf8"));
    assert.deepEqual(mergedAgy.other, { enabled: true });
    assert.deepEqual(mergedAgy.docaxioms, JSON.parse(agentHookContent("agy").toString("utf8")).docaxioms);

    // Second run is idempotent with zero byte changes.
    const beforeSecond = snapshot(top);
    assert.deepEqual(
      installAgentHooks(root, JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")), ["claude-code", "agy"]),
      [
        { agent: "claude-code", target: ".claude/settings.json", state: "already" },
        { agent: "agy", target: ".agents/hooks.json", state: "already" },
      ],
    );
    assert.deepEqual(snapshot(top), beforeSecond);

    // Execute the merged Claude Code SessionStart and Stop hooks against a local docaxioms link.
    mkdirSync(join(root, "node_modules/.bin"), { recursive: true });
    symlinkSync(BIN, join(root, "node_modules/.bin/docaxioms"));

    const startCmd = mergedClaude.hooks.SessionStart[0].hooks[0].command;
    const startRun = spawnSync("sh", ["-c", startCmd], {
      cwd: root,
      env: { ...process.env, CLAUDE_PROJECT_DIR: root },
      encoding: "utf8",
    });
    assert.equal(startRun.status, 0, startRun.stderr);
    assert.match(startRun.stdout, /Stage word: albatross/);

    // Touch a tracked file so the Stop hook sees a change since session start.
    put("now.md", "# Now\n\nStage word: albatross (edited).\n", root, false);
    const transcript = join(top, "session.jsonl");
    writeFileSync(transcript, `${JSON.stringify({ type: "user", timestamp: new Date(Date.now() - 3_600_000).toISOString() })}\n`);
    const stopCmd = mergedClaude.hooks.Stop[0].hooks[0].command;
    const stopRun = spawnSync("sh", ["-c", stopCmd], {
      cwd: root,
      env: { ...process.env, CLAUDE_PROJECT_DIR: root },
      input: JSON.stringify({ transcript_path: transcript, hook_event_name: "Stop", stop_hook_active: false, background_tasks: [] }),
      encoding: "utf8",
    });
    assert.equal(stopRun.status, 0, stopRun.stderr);
    const parsedStop = JSON.parse(stopRun.stdout);
    assert.equal(parsedStop.decision, "block");
    assert.match(parsedStop.reason, /docs\/missing\.md/);
  });
});

test("hooks --agent: skips with zero byte changes on invalid JSON, custom docaxioms hooks, .codex/config.toml, custom standalone files, symlinks, and git subfolders", () => {
  // 1. Invalid JSON & custom docaxioms hooks & .codex/config.toml & custom standalone & existing agy.docaxioms
  repo(({ top, root, put, profile }) => {
    put(".claude/settings.json", "{ not valid json", root, false);
    put(".codex/config.toml", "[hooks]\nSessionStart = []\n", root, false);
    put(".agents/hooks.json", JSON.stringify({ docaxioms: { custom: true } }), root, false);
    put(".pi/extensions/docaxioms.js", "// user custom extension\n", root, false);
    put(".opencode/plugins/docaxioms.js", "// user custom plugin\n", root, false);

    const was = snapshot(top);
    const results = installAgentHooks(root, profile, "all");
    assert.equal(results.every((r) => r.state === "skipped"), true, JSON.stringify(results));
    assert.match(results.find((r) => r.agent === "claude-code").reason, /not valid JSON/);
    assert.match(results.find((r) => r.agent === "codex").reason, /\.codex\/config\.toml already configures hooks/);
    assert.match(results.find((r) => r.agent === "agy").reason, /already defines "docaxioms"/);
    assert.match(results.find((r) => r.agent === "pi").reason, /already exists with different content/);
    assert.match(results.find((r) => r.agent === "opencode").reason, /already exists with different content/);
    assert.deepEqual(snapshot(top), was);
  });

  // 2. Custom docaxioms command inside .claude/settings.json & .codex/config.toml mentioning docaxioms
  repo(({ top, root, put, profile }) => {
    put(".claude/settings.json", JSON.stringify({
      hooks: {
        SessionStart: [{ hooks: [{ type: "command", command: "npx docaxioms start --custom" }] }],
      },
    }), root, false);
    put(".codex/config.toml", "# docaxioms configured here\n", root, false);

    const was = snapshot(top);
    const results = installAgentHooks(root, profile, ["claude-code", "codex"]);
    assert.equal(results[0].state, "skipped");
    assert.match(results[0].reason, /already has a custom docaxioms hook/);
    assert.equal(results[1].state, "skipped");
    assert.match(results[1].reason, /\.codex\/config\.toml already configures hooks/);
    assert.deepEqual(snapshot(top), was);
  });

  // 3. Symlinked target or symlinked parent folder
  if (POSIX) {
    repo(({ top, root, profile }) => {
      const outside = join(dirname(top), "outside");
      mkdirSync(outside, { recursive: true });
      writeFileSync(join(outside, "ext.js"), "original\n");
      symlinkSync(outside, join(root, ".claude"));
      mkdirSync(join(root, ".pi/extensions"), { recursive: true });
      symlinkSync(join(outside, "ext.js"), join(root, ".pi/extensions/docaxioms.js"));

      const was = snapshot(top);
      const results = installAgentHooks(root, profile, ["claude-code", "pi"]);
      assert.equal(results[0].state, "skipped");
      assert.match(results[0].reason, /symbolic link/);
      assert.equal(results[1].state, "skipped");
      assert.match(results[1].reason, /symbolic link/);
      assert.deepEqual(snapshot(top), was);
      assert.equal(readFileSync(join(outside, "ext.js"), "utf8"), "original\n");
    });
  }

  // 4. Git subfolder skips all agent hooks with zero writes
  repo(({ top, root, profile }) => {
    const was = snapshot(top);
    const results = installAgentHooks(root, profile, "all");
    assert.equal(results.length, AGENT_HOOKS.length);
    for (const r of results) {
      assert.equal(r.state, "skipped");
      assert.match(r.reason, /project is in a subfolder of the repository; customize paths from docaxioms hooks --print /);
    }
    assert.deepEqual(snapshot(top), was);
  }, { under: "packages/app" });
});

test("hooks --agent and -i: under balanced or delegated without an owner decision row, refuse with zero writes", async () => {
  for (const mode of ["balanced", "delegated"]) {
    await repo(async ({ top, root, profile }) => {
      const was = snapshot(top);
      assert.throws(() => installAgentHooks(root, profile, ["claude-code"]), /hooks not installed: .* mode holds only once a decision of the owner records it/);
      const res = runHooksCli(["--root", root, "--agent", "claude-code"]);
      assert.equal(res.status, 1);
      assert.match(res.err, /hooks not installed/);
      const input = new PassThrough();
      const output = new PassThrough();
      await assert.rejects(
        () => installHooksInteractive(root, profile, { terminal: true, io: { input, output } }),
        /hooks not installed: .* mode holds only once a decision of the owner records it/,
      );
      assert.deepEqual(snapshot(top), was);
    }, { mode, recorded: false });
  }
});

test("hooks -i: fails cleanly without a TTY, and supports searchMultiSelect toggling, search filtering, and Select All via PassThrough streams", async () => {
  await repo(async ({ root, hooks, profile }) => {
    // Non-TTY CLI invocation fails with clear guidance.
    const nonTty = runHooksCli(["--root", root, "-i"]);
    assert.equal(nonTty.status, 1);
    assert.equal(nonTty.out, "");
    assert.match(nonTty.err, /interactive terminal/);
    assert.match(nonTty.err, /--git/);
    assert.match(nonTty.err, /--agent/);

    // 1. Interactive flow: clear all with Ctrl-A (or Select All), search for "opencode", select it, clear search, confirm!
    // Initially on a clean repo, default selection is git + claude-code, codex, agy, pi (5 of 6).
    const inspected = inspectHooks(root, profile);
    assert.equal(inspected.git.state, "ready");
    assert.equal(inspected.agents.every((a) => a.state === "installed"), true);

    const input1 = new PassThrough();
    const output1 = new PassThrough();
    let rendered1 = "";
    output1.on("data", (chunk) => { rendered1 += chunk.toString("utf8"); });

    const promise1 = installHooksInteractive(root, profile, {
      terminal: true,
      io: { input: input1, output: output1 },
      env: { NO_COLOR: "1" },
    });

    // Cursor starts at 0 (Select All): Space selects all 6 (6/6), Space again clears all (0/6).
    input1.write(" ");
    input1.write(" ");
    // Type "opencode" to filter list to opencode (cursor moves to 1 = opencode).
    input1.write("opencode");
    // Space toggles opencode ON.
    input1.write(" ");
    // Ctrl-U clears search; type "git", Space toggles git ON.
    input1.write("\x15");
    input1.write("git");
    input1.write(" ");
    // Enter confirms selection [git, opencode].
    input1.write("\r");

    const summary1 = await promise1;
    assert.deepEqual(summary1.selected, ["git", "opencode"]);
    assert.equal(summary1.git.state, "installed");
    assert.deepEqual(summary1.agents, [{ agent: "opencode", target: ".opencode/plugins/docaxioms.js", state: "installed" }]);
    assert.ok(existsSync(join(hooks, "pre-commit")));
    assert.ok(existsSync(join(root, ".opencode/plugins/docaxioms.js")));
    assert.equal(existsSync(join(root, ".claude/settings.json")), false);
    assert.match(rendered1, /Found 6 hook targets/);
    assert.match(rendered1, /Select hooks to install/);
    assert.match(rendered1, /\(new file\)/);

    const formatted = formatHooksSummary(summary1, { includeDshNote: true }).join("\n");
    assert.match(formatted, /made \.opencode\/plugins\/docaxioms\.js \(opencode\)/);
    assert.match(formatted, /Project hook files written \(review and git add to commit\): \.opencode\/plugins\/docaxioms\.js/);
    assert.match(formatted, /Untracked git hooks \(\.git\/hooks\/\*\)/);
    assert.match(formatted, /dsh plugin --profile <name> add docaxioms@alpha/);

    // 2. Second interactive run shows (already installed) badges and Ctrl-A selects all remaining targets.
    const input2 = new PassThrough();
    const output2 = new PassThrough();
    let rendered2 = "";
    output2.on("data", (chunk) => { rendered2 += chunk.toString("utf8"); });

    const promise2 = installHooksInteractive(root, profile, {
      terminal: true,
      io: { input: input2, output: output2 },
      env: { NO_COLOR: "1" },
    });

    // Ctrl-A selects all 6 targets, then Enter confirms.
    input2.write("\x01");
    input2.write("\r");

    const summary2 = await promise2;
    assert.deepEqual(summary2.selected, ["git", ...AGENT_HOOK_NAMES]);
    assert.equal(summary2.git.state, "already");
    assert.equal(summary2.agents.find((a) => a.agent === "opencode").state, "already");
    assert.equal(summary2.agents.find((a) => a.agent === "claude-code").state, "installed");
    assert.match(rendered2, /\(already installed\)/);
  });

  // 3. TERM=dumb line-based fallback works cleanly for hooks -i with zero ANSI escapes.
  await repo(async ({ root, hooks, profile }) => {
    const input = new PassThrough();
    const output = new PassThrough();
    let rendered = "";
    output.on("data", (chunk) => { rendered += chunk.toString("utf8"); });

    const promise = installHooksInteractive(root, profile, {
      terminal: true,
      io: { input, output },
      env: { TERM: "dumb" },
    });

    input.write("git, opencode\n");
    const summary = await promise;
    assert.deepEqual(summary.selected, ["git", "opencode"]);
    assert.equal(summary.git.state, "installed");
    assert.deepEqual(summary.agents, [{ agent: "opencode", target: ".opencode/plugins/docaxioms.js", state: "installed" }]);
    assert.ok(existsSync(join(hooks, "pre-commit")));
    assert.ok(existsSync(join(root, ".opencode/plugins/docaxioms.js")));
    assert.doesNotMatch(rendered, /\x1b/);
  });
});

// --- Wave 3c Hardening Regression Tests (Codex P1/P2/P3) -------------------------------------------------------

test("hooks hardening (P1 #1): refuses hardlinked configs, replaces atomically preserving mode, and cleans up on write or concurrent failure", { skip: !POSIX }, () => {
  // 1. Multiple hard links: skip with zero mutations on either link.
  repo(({ top, root, put, profile }) => {
    const initial = `${JSON.stringify({ permissions: { allow: ["Read"] } }, null, 2)}\n`;
    put(".claude/settings.json", initial, root, false);
    const target = join(root, ".claude/settings.json");
    const alias = join(top, "claude-hardlink.json");
    linkSync(target, alias);
    assert.equal(lstatSync(target).nlink, 2);

    const inspected = inspectHooks(root, profile);
    const claudePlan = inspected.agents.find((a) => a.agent === "claude-code");
    assert.equal(claudePlan.state, "skipped");
    assert.match(claudePlan.reason, /multiple hard links/);

    const results = installAgentHooks(root, profile, ["claude-code"]);
    assert.equal(results[0].state, "skipped");
    assert.match(results[0].reason, /multiple hard links/);
    assert.equal(readFileSync(target, "utf8"), initial);
    assert.equal(readFileSync(alias, "utf8"), initial);
    assert.equal(lstatSync(target).ino, lstatSync(alias).ino);
  });

  // 2. Atomic replace preserves custom file mode (0o600), leaves no .tmp file, and protects original on write error or concurrent edit.
  repo(({ root, put, profile }) => {
    const initial = `${JSON.stringify({ permissions: { deny: [] } }, null, 2)}\n`;
    put(".claude/settings.json", initial, root, false);
    const target = join(root, ".claude/settings.json");
    chmodSync(target, 0o600);

    const results = installAgentHooks(root, profile, ["claude-code"]);
    assert.equal(results[0].state, "merged");
    assert.equal(lstatSync(target).mode & 0o777, 0o600);
    assert.deepEqual(readdirSync(join(root, ".claude")), ["settings.json"]);

    // Simulated mid-write ENOSPC error leaves original bytes untouched and cleans up temp file.
    const beforeErrBytes = readFileSync(target);
    const beforeErrStat = lstatSync(target);
    assert.throws(
      () => writeExistingFileAtomic(root, ".claude/settings.json", target, beforeErrStat, beforeErrBytes, '{"broken":true}\n', {
        writeFn: () => { throw Object.assign(new Error("ENOSPC: no space left on device"), { code: "ENOSPC" }); },
      }),
      /ENOSPC/,
    );
    assert.equal(Buffer.compare(readFileSync(target), beforeErrBytes), 0);
    assert.deepEqual(readdirSync(join(root, ".claude")), ["settings.json"]);

    // Simulated concurrent edit right before rename aborts cleanly, preserves concurrent edit, and cleans up temp file.
    const concurrentText = '{"concurrent": "user-edit"}\n';
    assert.throws(
      () => writeExistingFileAtomic(root, ".claude/settings.json", target, beforeErrStat, beforeErrBytes, '{"stale":true}\n', {
        beforeRename: () => { writeFileSync(target, concurrentText); },
      }),
      /changed while docaxioms hooks was running/,
    );
    assert.equal(readFileSync(target, "utf8"), concurrentText);
    assert.deepEqual(readdirSync(join(root, ".claude")), ["settings.json"]);

    // Simulated write failure during new file creation removes the partial file.
    const newTarget = join(root, ".pi/extensions/docaxioms.js");
    assert.throws(
      () => writeNewFileSafe(root, ".pi/extensions/docaxioms.js", newTarget, Buffer.from("partial"), {
        writeFn: () => { throw new Error("EIO: simulated disk write error"); },
      }),
      /EIO/,
    );
    assert.equal(existsSync(newTarget), false);
  });
});

test("hooks hardening (P1 #2): skips JSON files with unsafe integers, overflows, or duplicate keys with zero byte changes", () => {
  // Unit assertions on canRoundTripLosslessly.
  assert.equal(canRoundTripLosslessly('{"ok": 42, "neg": -3.5, "safe": 9007199254740991}').ok, true);
  assert.equal(canRoundTripLosslessly('{"big": 9007199254740993}').ok, false);
  assert.equal(canRoundTripLosslessly('{"overflow": 1e400}').ok, false);
  assert.equal(canRoundTripLosslessly('{"underflow": 1e-400}').ok, false);
  assert.equal(canRoundTripLosslessly('{"negZero": -0}').ok, false);
  assert.equal(canRoundTripLosslessly('{"a": 1, "a": 2}').ok, false);
  assert.equal(canRoundTripLosslessly('{"\\u0061": 1, "a": 2}').ok, false);
  assert.equal(canRoundTripLosslessly('{"nested": {"x": 1, "x": 2}}').ok, false);

  const cases = [
    ['{ "big": 9007199254740993 }\n', "unsafe integer"],
    ['{ "overflow": 1e400 }\n', "overflow"],
    ['{ "a": 1, "a": 2 }\n', "top-level duplicate key"],
    ['{ "nested": { "a": 1, "a": 2 } }\n', "nested duplicate key"],
  ];

  for (const [rawJson, label] of cases) {
    repo(({ top, root, put, profile }) => {
      put(".claude/settings.json", rawJson, root, false);
      put(".codex/hooks.json", rawJson, root, false);
      put(".agents/hooks.json", rawJson, root, false);

      const was = snapshot(top);
      const inspected = inspectHooks(root, profile);
      for (const id of ["claude-code", "codex", "agy"]) {
        const plan = inspected.agents.find((a) => a.agent === id);
        assert.equal(plan.state, "skipped", `${label} inspect ${id}`);
        assert.match(plan.reason, /losslessly/, `${label} inspect ${id}`);
      }

      const results = installAgentHooks(root, profile, ["claude-code", "codex", "agy"]);
      for (const res of results) {
        assert.equal(res.state, "skipped", `${label} install ${res.agent}`);
        assert.match(res.reason, /losslessly/, `${label} install ${res.agent}`);
      }
      assert.deepEqual(snapshot(top), was, label);
    });
  }
});

test("hooks hardening (P2 #3): .codex/config.toml conservatively skips symlinks, directories, unreadable files, and broad TOML hooks syntax", () => {
  const tomlCases = [
    ["[ hooks ]\n", "spaced table header"],
    ["[ hooks . SessionStart ]\n", "spaced dotted table header"],
    ["hooks = { SessionStart = [] }\n", "inline table hooks = {...}"],
    ["hooks.SessionStart = []\n", "dotted key hooks.SessionStart"],
  ];
  for (const [content, label] of tomlCases) {
    repo(({ top, root, put, profile }) => {
      put(".codex/config.toml", content, root, false);
      const was = snapshot(top);
      const plan = inspectHooks(root, profile).agents.find((a) => a.agent === "codex");
      assert.equal(plan.state, "skipped", label);
      assert.match(plan.reason, /\.codex\/config\.toml already configures hooks/, label);
      const res = installAgentHooks(root, profile, ["codex"]);
      assert.equal(res[0].state, "skipped", label);
      assert.deepEqual(snapshot(top), was, label);
    });
  }

  // Unrelated config.toml still allows installing .codex/hooks.json.
  repo(({ root, put, profile }) => {
    put(".codex/config.toml", 'model = "o3"\napproval_policy = "on-request"\n', root, false);
    const plan = inspectHooks(root, profile).agents.find((a) => a.agent === "codex");
    assert.equal(plan.state, "installed");
    const res = installAgentHooks(root, profile, ["codex"]);
    assert.equal(res[0].state, "installed");
  });

  // Directory at .codex/config.toml -> skipped conservatively.
  repo(({ top, root, profile }) => {
    mkdirSync(join(root, ".codex/config.toml"), { recursive: true });
    const was = snapshot(top);
    const plan = inspectHooks(root, profile).agents.find((a) => a.agent === "codex");
    assert.equal(plan.state, "skipped");
    assert.match(plan.reason, /not a regular file/);
    const res = installAgentHooks(root, profile, ["codex"]);
    assert.equal(res[0].state, "skipped");
    assert.deepEqual(snapshot(top), was);
  });

  // Symlinked .codex/config.toml -> skipped without following symlink (in both inspect and install).
  if (POSIX) {
    repo(({ top, root, profile }) => {
      const outside = join(dirname(top), "outside-codex.toml");
      writeFileSync(outside, 'model = "o3"\n');
      mkdirSync(join(root, ".codex"), { recursive: true });
      symlinkSync(outside, join(root, ".codex/config.toml"));
      const was = snapshot(top);
      const plan = inspectHooks(root, profile).agents.find((a) => a.agent === "codex");
      assert.equal(plan.state, "skipped");
      assert.match(plan.reason, /not a regular file/);
      const res = installAgentHooks(root, profile, ["codex"]);
      assert.equal(res[0].state, "skipped");
      assert.deepEqual(snapshot(top), was);
    });

    // Unreadable .codex/config.toml -> skipped conservatively.
    if (process.getuid?.() !== 0) {
      repo(({ root, put, profile }) => {
        put(".codex/config.toml", 'model = "o3"\n', root, false);
        const tomlPath = join(root, ".codex/config.toml");
        chmodSync(tomlPath, 0o000);
        try {
          const plan = inspectHooks(root, profile).agents.find((a) => a.agent === "codex");
          assert.equal(plan.state, "skipped");
          assert.match(plan.reason, /could not be read/);
          const res = installAgentHooks(root, profile, ["codex"]);
          assert.equal(res[0].state, "skipped");
          assert.equal(existsSync(join(root, ".codex/hooks.json")), false);
        } finally {
          chmodSync(tomlPath, 0o644);
        }
      });
    }
  }
});

test("hooks hardening (P2 #4): non-git project skips codex in inspect/install and excludes git & codex from interactive defaults", async () => {
  await repo(async ({ root, profile }) => {
    const inspected = inspectHooks(root, profile);
    assert.equal(inspected.git.state, "no-git");
    const codexPlan = inspected.agents.find((a) => a.agent === "codex");
    assert.equal(codexPlan.state, "skipped");
    assert.match(codexPlan.reason, /Codex hooks require a git work tree/);

    // Interactive default Enter confirms default selection: must NOT include git or codex.
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = installHooksInteractive(root, profile, {
      terminal: true,
      io: { input, output },
      env: { NO_COLOR: "1" },
    });
    input.write("\r");
    const summary = await promise;
    assert.equal(summary.selected.includes("git"), false);
    assert.equal(summary.selected.includes("codex"), false);
    assert.deepEqual(summary.selected, ["claude-code", "agy", "pi"]);
    assert.equal(existsSync(join(root, ".codex/hooks.json")), false);

    // Direct installAgentHooks also skips codex outside git.
    const codexRes = installAgentHooks(root, profile, ["codex"]);
    assert.equal(codexRes[0].state, "skipped");
    assert.match(codexRes[0].reason, /Codex hooks require a git work tree/);
    assert.equal(existsSync(join(root, ".codex/hooks.json")), false);
  }, { inGit: false });
});

test("hooks hardening (P2 #5): hooks -i excludes conflicted dirs from pre-selection and aborts on profile or target TOCTOU changes", async () => {
  // 1. Detected .claude/ with invalid JSON (conflict) is NOT pre-selected.
  await repo(async ({ root, put, profile }) => {
    put(".claude/settings.json", "{ broken", root, false);
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = installHooksInteractive(root, profile, {
      terminal: true,
      io: { input, output },
      env: { NO_COLOR: "1" },
    });
    input.write("\r");
    const summary = await promise;
    assert.equal(summary.selected.includes("claude-code"), false);
    assert.deepEqual(summary.selected, ["git"]);
    assert.equal(readFileSync(join(root, ".claude/settings.json"), "utf8"), "{ broken");
  });

  // 2. Profile autonomy mode changes from direct -> balanced while prompt is open -> aborts with zero writes.
  await repo(async ({ top, root, profile }) => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = installHooksInteractive(root, profile, {
      terminal: true,
      io: { input, output },
      env: { TERM: "dumb" },
    });
    await new Promise((r) => setTimeout(r, 20));
    const changedProfile = { ...profile, autonomy: "balanced" };
    writeFileSync(join(root, "docaxioms.json"), `${JSON.stringify(changedProfile, null, 2)}\n`);
    const snapAfterEdit = snapshot(top);
    input.write("claude-code\n");
    await assert.rejects(promise, /mode changed|mode holds only once/);
    assert.deepEqual(snapshot(top), snapAfterEdit);
  });

  // 3. Target state changes from new -> merge while prompt is open -> aborts with zero writes.
  await repo(async ({ top, root, put, profile }) => {
    const input = new PassThrough();
    const output = new PassThrough();
    const promise = installHooksInteractive(root, profile, {
      terminal: true,
      io: { input, output },
      env: { TERM: "dumb" },
    });
    await new Promise((r) => setTimeout(r, 20));
    put(".claude/settings.json", '{"permissions": {}}\n', root, false);
    const snapAfterEdit = snapshot(top);
    input.write("claude-code\n");
    await assert.rejects(promise, /target state changed while the prompt was open \(claude-code\).*Re-run docaxioms hooks -i/);
    assert.deepEqual(snapshot(top), snapAfterEdit);
  });
});

test("hooks hardening (P2 #6): batch failure midway reports completed, failed, and not-attempted targets and exits 1", { skip: !POSIX || process.getuid?.() === 0 }, () => {
  repo(({ root, hooks }) => {
    // Make .codex read-only so claude-code succeeds, codex fails with EACCES, and pi is not attempted.
    mkdirSync(join(root, ".codex"), { recursive: true });
    chmodSync(join(root, ".codex"), 0o555);
    try {
      const res = runHooksCli(["--root", root, "--git", "--agent", "claude-code,codex,pi"]);
      assert.equal(res.status, 1);
      assert.ok(existsSync(join(hooks, "pre-commit")));
      assert.ok(existsSync(join(root, ".claude/settings.json")));
      assert.equal(existsSync(join(root, ".codex/hooks.json")), false);
      assert.equal(existsSync(join(root, ".pi/extensions/docaxioms.js")), false);
      assert.match(res.err, /hooks installation failed on codex:/);
      assert.match(res.err, /completed before failure:/);
      assert.match(res.err, /made .*pre-commit/);
      assert.match(res.err, /made \.claude\/settings\.json \(claude-code\)/);
      assert.match(res.err, /not attempted: pi/);
    } finally {
      chmodSync(join(root, ".codex"), 0o755);
    }
  });
});

test("hooks hardening (P3 #9 & #10): rejects duplicate --print, splits hooks --help usage, and flags duplicate docaxioms entries", () => {
  // P3 #9: duplicate --print rejected (including when first value is bogus).
  const dup1 = runHooksCli(["--print", "claude-code", "--print", "codex"]);
  assert.equal(dup1.status, 1);
  assert.equal(dup1.out, "");
  assert.match(dup1.err, /--print may only be given once/);

  const dup2 = runHooksCli(["--print", "bogus", "--print", "codex"]);
  assert.equal(dup2.status, 1);
  assert.equal(dup2.out, "");
  assert.match(dup2.err, /--print may only be given once/);

  // Split usage lines in `hooks --help`.
  const help = runHooksCli(["--help"]);
  assert.equal(help.status, 0, help.err);
  assert.match(help.out, /docaxioms hooks\s+\[--root <dir>\] \[--git\] \[--agent <name\|all>\.\.\.\]\n/);
  assert.match(help.out, /docaxioms hooks\s+-i \[--root <dir>\]\n/);
  assert.match(help.out, /docaxioms hooks\s+--print <claude-code\|codex\|agy\|pi\|opencode>\n/);

  // P3 #10: duplicate identical template entries in SessionStart or Stop -> skipped, not already.
  repo(({ top, root, put, profile }) => {
    const claudeTpl = JSON.parse(agentHookContent("claude-code").toString("utf8"));
    const dupClaude = {
      hooks: {
        SessionStart: [claudeTpl.hooks.SessionStart[0], claudeTpl.hooks.SessionStart[0]],
        Stop: [claudeTpl.hooks.Stop[0]],
      },
    };
    const codexTpl = JSON.parse(agentHookContent("codex").toString("utf8"));
    const dupCodex = {
      hooks: {
        SessionStart: [codexTpl.hooks.SessionStart[0]],
        Stop: [codexTpl.hooks.Stop[0], codexTpl.hooks.Stop[0]],
      },
    };
    put(".claude/settings.json", `${JSON.stringify(dupClaude, null, 2)}\n`, root, false);
    put(".codex/hooks.json", `${JSON.stringify(dupCodex, null, 2)}\n`, root, false);

    const was = snapshot(top);
    const inspected = inspectHooks(root, profile);
    for (const id of ["claude-code", "codex"]) {
      const plan = inspected.agents.find((a) => a.agent === id);
      assert.equal(plan.state, "skipped", `inspect ${id}`);
      assert.match(plan.reason, /already has multiple docaxioms hook entries; deduplicate manually/, `inspect ${id}`);
    }
    const results = installAgentHooks(root, profile, ["claude-code", "codex"]);
    for (const res of results) {
      assert.equal(res.state, "skipped", `install ${res.agent}`);
      assert.match(res.reason, /already has multiple docaxioms hook entries; deduplicate manually/, `install ${res.agent}`);
    }
    assert.deepEqual(snapshot(top), was);
  });
});

test("hooks hardening (Wave 6b P0 #1): skips non-UTF-8 JSON configs without altering bytes, while valid UTF-8 with U+FFFD still merges", () => {
  const invalidUtf8 = Buffer.concat([Buffer.from('{"note":"'), Buffer.of(0xff), Buffer.from('"}\n')]);

  // 1. Invalid UTF-8 bytes in both hooks-array-json (.claude/settings.json) and docaxioms-key-json (.agents/hooks.json).
  repo(({ top, root, profile }) => {
    mkdirSync(join(root, ".claude"), { recursive: true });
    mkdirSync(join(root, ".agents"), { recursive: true });
    const claudePath = join(root, ".claude/settings.json");
    const agyPath = join(root, ".agents/hooks.json");
    writeFileSync(claudePath, invalidUtf8);
    writeFileSync(agyPath, invalidUtf8);

    const inspected = inspectHooks(root, profile);
    for (const id of ["claude-code", "agy"]) {
      const plan = inspected.agents.find((a) => a.agent === id);
      assert.equal(plan.state, "skipped", `inspect ${id}`);
      assert.match(plan.reason, /is not valid UTF-8/, `inspect ${id}`);
    }

    const results = installAgentHooks(root, profile, ["claude-code", "agy"]);
    for (const res of results) {
      assert.equal(res.state, "skipped", `install ${res.agent}`);
      assert.match(res.reason, /is not valid UTF-8/, `install ${res.agent}`);
    }
    assert.equal(readFileSync(claudePath).equals(invalidUtf8), true);
    assert.equal(readFileSync(agyPath).equals(invalidUtf8), true);
  });

  // 2. Valid UTF-8 containing literal \uFFFD escape or raw UTF-8 U+FFFD still merges cleanly.
  for (const [payload, label] of [
    [Buffer.from('{"note":"\\uFFFD"}\n', "utf8"), "escaped U+FFFD"],
    [Buffer.from('{"note":"\uFFFD"}\n', "utf8"), "raw UTF-8 U+FFFD"],
  ]) {
    repo(({ root, profile }) => {
      mkdirSync(join(root, ".claude"), { recursive: true });
      mkdirSync(join(root, ".agents"), { recursive: true });
      writeFileSync(join(root, ".claude/settings.json"), payload);
      writeFileSync(join(root, ".agents/hooks.json"), payload);

      const results = installAgentHooks(root, profile, ["claude-code", "agy"]);
      assert.deepEqual(results, [
        { agent: "claude-code", target: ".claude/settings.json", state: "merged" },
        { agent: "agy", target: ".agents/hooks.json", state: "merged" },
      ], label);
      const claude = JSON.parse(readFileSync(join(root, ".claude/settings.json"), "utf8"));
      const agy = JSON.parse(readFileSync(join(root, ".agents/hooks.json"), "utf8"));
      assert.equal(claude.note, "\uFFFD", label);
      assert.equal(claude.hooks.SessionStart.length, 1, label);
      assert.equal(agy.note, "\uFFFD", label);
      assert.ok(agy.docaxioms, label);
    });
  }
});
