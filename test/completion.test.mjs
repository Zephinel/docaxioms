// Declarative command specs, per-command --help, strict flag/positional checks, and static shell completions.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { AGENT_HOOK_NAMES, COMMANDS, COMMAND_NAMES, SHELLS, completionScript } from "../src/commands.mjs";

const CLI = fileURLToPath(new URL("../bin/docaxioms.mjs", import.meta.url));
const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

const hasBinary = (name) => spawnSync("which", [name], { stdio: "ignore" }).status === 0;

test("completion prints static zsh, bash and fish scripts and rejects missing, unknown or extra args", () => {
  for (const shell of SHELLS) {
    const res = run("completion", shell);
    assert.equal(res.status, 0, `${shell}: ${res.stderr}`);
    assert.equal(res.stderr, "");
    assert.equal(res.stdout, completionScript(shell));
    assert.ok(res.stdout.length > 200, `${shell} script too short`);
    // Static completion must never invoke node or run docaxioms at Tab time.
    assert.doesNotMatch(res.stdout, /\bnode\b/);
    assert.doesNotMatch(res.stdout, /^\s*docaxioms\b/m);
  }

  for (const bad of [["completion"], ["completion", "pwsh"], ["completion", "zsh", "extra"]]) {
    const res = run(...bad);
    assert.equal(res.status, 1, bad.join(" "));
    assert.equal(res.stdout, "", bad.join(" "));
    assert.match(res.stderr, /^usage:/, bad.join(" "));
  }
});

test("generated completion scripts cover every subcommand, public option and enum from src/commands.mjs", () => {
  for (const shell of SHELLS) {
    const script = completionScript(shell);
    for (const spec of COMMANDS) {
      assert.ok(script.includes(spec.name), `${shell} missing subcommand ${spec.name}`);
      for (const [optName, opt] of Object.entries(spec.options)) {
        assert.ok(script.includes(`--${optName}`), `${shell} missing --${optName} for ${spec.name}`);
        if (opt.short) {
          assert.ok(script.includes(`-${opt.short}`), `${shell} missing -${opt.short} for ${spec.name}`);
        }
        for (const choice of opt.choices ?? []) {
          assert.ok(script.includes(choice), `${shell} missing choice ${choice} for --${optName}`);
        }
      }
      for (const choice of spec.positionalChoices ?? []) {
        assert.ok(script.includes(choice), `${shell} missing positional choice ${choice} for ${spec.name}`);
      }
    }
    // Explicitly verify hooks batch/interactive/print flags and agent names appear in every shell completion.
    for (const token of ["--agent", "--git", "-i", "--interactive", "--print", "all", ...AGENT_HOOK_NAMES]) {
      assert.ok(script.includes(token), `${shell} completion missing hooks token ${token}`);
    }
  }
});

test("generated completion scripts pass shell syntax checks (zsh -n, bash -n, and fish --no-execute when installed)", { skip: process.platform === "win32" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "docaxioms-comp-"));
  try {
    const checks = [
      ["zsh", "zsh", ["-n"]],
      ["bash", "bash", ["-n"]],
      ["fish", "fish", ["--no-execute"]],
    ];
    for (const [shell, bin, flags] of checks) {
      if (!hasBinary(bin)) continue;
      const file = join(dir, `docaxioms.${shell}`);
      writeFileSync(file, completionScript(shell));
      execFileSync(bin, [...flags, file], { stdio: "pipe" });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("every subcommand supports --help and -h and exits 0", () => {
  for (const name of COMMAND_NAMES) {
    for (const flag of ["--help", "-h"]) {
      const res = run(name, flag);
      assert.equal(res.status, 0, `${name} ${flag}: ${res.stderr}`);
      assert.equal(res.stderr, "");
      assert.match(res.stdout, new RegExp(`^docaxioms ${name} — `));
      assert.match(res.stdout, /\nusage:\n {2}docaxioms /);
      assert.match(res.stdout, /\noptions:\n/);
    }
  }
});

test("init and update reject mismatched flags and extra positionals before writing anything", () => {
  const dir = mkdtempSync(join(tmpdir(), "docaxioms-args-"));
  try {
    const target = join(dir, "proj");
    mkdirSync(target);

    const initFlag = run("init", target, "--accept-axioms");
    assert.equal(initFlag.status, 1);
    assert.equal(initFlag.stdout, "");
    assert.match(initFlag.stderr, /--accept-axioms/);
    assert.deepEqual(readdirSync(target), []);

    const initExtra = run("init", target, "extra");
    assert.equal(initExtra.status, 1);
    assert.equal(initExtra.stdout, "");
    assert.match(initExtra.stderr, /^usage:/);
    assert.match(initExtra.stderr, /unexpected argument: extra/);
    assert.deepEqual(readdirSync(target), []);

    const updateExtra = run("update", target, "extra");
    assert.equal(updateExtra.status, 1);
    assert.equal(updateExtra.stdout, "");
    assert.match(updateExtra.stderr, /^usage:/);
    assert.match(updateExtra.stderr, /unexpected argument: extra/);
    assert.deepEqual(readdirSync(target), []);

    for (const flagArgs of [["--mode", "direct"], ["--docs", "notes"], ["--core", "spec"], ["-d"]]) {
      const updateFlag = run("update", target, ...flagArgs);
      assert.equal(updateFlag.status, 1, flagArgs.join(" "));
      assert.equal(updateFlag.stdout, "");
      assert.match(updateFlag.stderr, /only for init/, flagArgs.join(" "));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
