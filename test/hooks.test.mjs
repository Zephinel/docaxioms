// W18: git hooks that run the check (AD-20, AD-26, AD-27, AD-28). `docaxioms hooks` writes `pre-commit` and `pre-push`
// into git's own hooks folder, under direct after the owner's yes and under balanced or delegated once the owner's
// row records the mode; it sets no git setting, never overwrites, and turns no other hook on or off.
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
  try {
    for (const [file, text] of Object.entries(files(mode, recorded))) put(file, text, root, false);
    if (inGit) git("init", "-q", "-b", "main");
    before({ put, git, top, root, hooks });
    return body({ top, root, put, git, hooks, cli, profile: JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")) });
  } finally { rmSync(outer, { recursive: true, force: true }); }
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

test("hooks: hooks of the project, a hooks setting, or a folder that is a link change nothing", () => {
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
      [({ top, root, hooks }) => writeFileSync(join(hooks, "pre-push"), hookScript(root, top), { mode: 0o644 }), /hooks[\\/]pre-push is there, made by docaxioms hooks for this project but not executable for this user/],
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
  cases.push(
    // One this command made for another project folder: not replaced, and the reason names that folder.
    [({ top, hooks }) => writeFileSync(join(hooks, "pre-commit"), hookScript(join(top, "elsewhere"), top), { mode: 0o755 }), /pre-commit is there, made by docaxioms hooks for the folder '\.\/elsewhere': one project of a repository holds these hooks/],
    // One this command made and the owner added to: only "is there", no advice to remove it.
    [({ top, root, hooks }) => writeFileSync(join(hooks, "pre-commit"), `${hookScript(root, top)}make lint\n`, { mode: 0o755 }), /pre-commit is there$/m],
  );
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
    assert.throws(() => installHooks(root, profile), /git config --list failed/);
    assert.deepEqual(snapshot(top), was);
    assert.equal(existsSync(join(hooks, "pre-commit")), false);
  });
});

test("hooks: a hooks setting that the new folder turns on takes the hooks away again", { skip: !POSIX }, () => {
  repo(({ top, root, hooks, profile }) => {
    // git's configuration includes a file through a link that leads nowhere until git's hooks folder is there.
    rmSync(hooks, { recursive: true, force: true });
    writeFileSync(join(top, ".git", "redirect"), "[core]\n\thooksPath = elsewhere\n");
    symlinkSync("hooks/../redirect", join(top, ".git", "optional"));
    appendFileSync(join(top, ".git", "config"), "[include]\n\tpath = optional\n");
    const was = snapshot(top);
    assert.throws(() => installHooks(root, profile), /with the hooks written, git's configuration sets core\.hooksPath/);
    assert.deepEqual(snapshot(top), was);
  });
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
    put("node_modules/.bin/docaxioms", STAND_IN("ran in $(basename \"$PWD\")"));
    const ran = spawnSync(join(hooks, "pre-push"), { cwd: top, encoding: "utf8" });
    assert.equal(ran.status, 1);
    assert.match(ran.stderr, /ran in app/);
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
    // A folder in the work tree whose profile is a link, which may be another project's.
    rmSync(root);
    mkdirSync(root);
    symlinkSync(join(other, "docaxioms.json"), join(root, "docaxioms.json"));
    const linked = spawnSync(join(hooks, "pre-push"), { cwd: top, encoding: "utf8" });
    assert.equal(linked.status, 0);
    assert.match(linked.stderr, /\.\/app\/docaxioms\.json is a link; the check is skipped/);
  }, { under: "app" });
});

test("hooks: a project folder whose name ends in a line break runs its own check, not its neighbour's", { skip: !POSIX }, () => {
  repo(({ top, root, put, hooks, profile }) => {
    installHooks(root, profile);
    put("node_modules/.bin/docaxioms", STAND_IN("the right one"));
    put("app/docaxioms.json", "{}\n", top, false);
    put("app/node_modules/.bin/docaxioms", STAND_IN("the neighbour"), top);
    const ran = spawnSync(join(hooks, "pre-commit"), { cwd: top, encoding: "utf8" });
    assert.equal(ran.status, 1);
    assert.match(ran.stderr, /the right one/);
  }, { under: "app\n" });
});

test("hooks: a profile that is a link is refused", { skip: !POSIX }, () => {
  repo(({ top, root, hooks, profile }) => {
    writeFileSync(join(top, "profile.json"), readFileSync(join(root, "docaxioms.json")));
    rmSync(join(root, "docaxioms.json"));
    symlinkSync(join(top, "profile.json"), join(root, "docaxioms.json"));
    const was = snapshot(top);
    assert.throws(() => installHooks(root, profile), /docaxioms\.json is a link/);
    assert.deepEqual(snapshot(top), was);
    assert.equal(existsSync(join(hooks, "pre-commit")), false);
  });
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
  assert.match(part, /- Under balanced or delegated, run it once the owner's row records the mode; before that it refuses\./);
  assert.match(part, /- Under direct, ask the owner once, with yes as the default answer: "[^"]+\?" Run it only after a yes\. After a no, install nothing; show the owner the local hook in "Run the check" instead\./);
  assert.match(part, /prints `hooks not installed: this repository has its own hooks or hooks setting` and says why, when [^\n]*\. Under balanced or delegated, write that line and the reasons in line 3 of the acceptance sheet; under direct, in the log\./);
  // The README's local hook, which the guide shows after a no.
  const readme = readFileSync(fileURLToPath(new URL("../README.md", import.meta.url)), "utf8");
  assert.match(readme, /\*\*A local hook, optional\.\*\* `docaxioms hooks` adds `pre-commit` and `pre-push` to git's hooks folder[^\n]*By hand, at the root:\n\n  ```sh\n  #!\/bin\/sh\n  npx --no-install docaxioms check\n  ```\n/);
});
