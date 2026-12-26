// Declarative command specs, per-command --help, strict flag/positional checks, and static shell completions.
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { AGENT_HOOK_NAMES, COMMANDS, COMMAND_NAMES, SHELLS, completionScript } from "../src/commands.mjs";
import { AGENT_HOOK_NAMES as HOOKS_AGENT_HOOK_NAMES } from "../src/hooks.mjs";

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
    // Must never recommend executing npx in shell startup files via eval or source.
    assert.doesNotMatch(res.stdout, /eval\s+"\$\(npx|source\s+<\(npx|\|\s*source\b/);
  }

  const commandsDoc = readFileSync(new URL("../docs/commands.md", import.meta.url), "utf8");
  assert.doesNotMatch(commandsDoc, /eval\s+"\$\(npx|source\s+<\(npx|\|\s*source\b/);
  assert.match(commandsDoc, /~\/\.zsh\/completions\/_docaxioms/);
  assert.match(commandsDoc, /~\/\.local\/share\/bash-completion\/completions\/docaxioms/);
  assert.match(commandsDoc, /~\/\.config\/fish\/completions\/docaxioms\.fish/);

  for (const bad of [["completion"], ["completion", "pwsh"], ["completion", "zsh", "extra"]]) {
    const res = run(...bad);
    assert.equal(res.status, 1, bad.join(" "));
    assert.equal(res.stdout, "", bad.join(" "));
    assert.match(res.stderr, /^usage:/, bad.join(" "));
  }
});

test("generated completion scripts cover every subcommand, public option and enum from src/commands.mjs", () => {
  assert.deepEqual(AGENT_HOOK_NAMES, HOOKS_AGENT_HOOK_NAMES);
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

test("check --hook rejects incompatible flags before reading stdin and still allows --help", () => {
  for (const flag of ["--require-base", "--json", "--strict-aids", "--report"]) {
    const res = spawnSync(process.execPath, [CLI, "check", "--hook", flag], {
      encoding: "utf8",
      input: '{"since":0}',
      stdio: ["pipe", "pipe", "pipe"],
    });
    assert.equal(res.status, 1, flag);
    assert.equal(res.stdout, "", flag);
    assert.match(res.stderr, /--hook cannot be combined/, flag);
  }

  const helpRes = run("check", "--hook", "--help");
  assert.equal(helpRes.status, 0, helpRes.stderr);
  assert.match(helpRes.stdout, /^docaxioms check — /);
});

test("bash completion preserves spaces/brackets, resolves project-relative paths, and excludes conflicting check flags", { skip: process.platform === "win32" || !hasBinary("bash") }, () => {
  const dir = mkdtempSync(join(tmpdir(), "docaxioms-bash-comp-"));
  try {
    const scriptFile = join(dir, "docaxioms.bash");
    writeFileSync(scriptFile, completionScript("bash"));

    // Parent workspace fixtures (including spaces & literal brackets).
    mkdirSync(join(dir, "my docs"), { recursive: true });
    writeFileSync(join(dir, "my docs", "spec [v1].md"), "# Spec\n");
    writeFileSync(join(dir, "my docs", "notes.txt"), "not markdown\n");
    mkdirSync(join(dir, "other"), { recursive: true });
    writeFileSync(join(dir, "other", "outside.md"), "# Outside\n");
    // Target project folder under parent.
    mkdirSync(join(dir, "app", "manual"), { recursive: true });
    mkdirSync(join(dir, "app", "my docs"), { recursive: true });
    writeFileSync(join(dir, "app", "my docs", "spec [v1].md"), "# App Spec\n");
    writeFileSync(join(dir, "app", "README.md"), "# App\n");
    writeFileSync(join(dir, "app", "plain.txt"), "plain\n");

    const complete = (words, cword = words.length - 1) => {
      const res = execFileSync(
        "bash",
        [
          "-c",
          'source "$1"; shift; COMP_CWORD="$1"; shift; COMP_WORDS=("$@"); _docaxioms_completions; for _r in "${COMPREPLY[@]}"; do printf "%s\\0" "$_r"; done',
          "_",
          scriptFile,
          String(cword),
          ...words,
        ],
        { cwd: dir, encoding: "utf8" },
      );
      return res ? res.split("\0").slice(0, -1).sort() : [];
    };

    // Cwd-relative dirs preserve spaces as single array elements.
    assert.deepEqual(complete(["docaxioms", "init", ""]), ["app", "my docs", "other"]);
    assert.deepEqual(complete(["docaxioms", "pin", "--root", ""]), ["app", "my docs", "other"]);

    // Project-relative docs in cwd preserve spaces and literal brackets [v1] without splitting or globbing.
    assert.deepEqual(complete(["docaxioms", "pin", "--file", "my docs/"]), ["my docs/spec [v1].md"]);
    assert.deepEqual(complete(["docaxioms", "retire", "my docs/"]), ["my docs/spec [v1].md"]);

    // Project-relative options resolve relative to `init <project>` or `--root <dir>` and strip root prefix.
    assert.deepEqual(complete(["docaxioms", "init", "app", "--docs", ""]), ["manual", "my docs"]);
    assert.deepEqual(complete(["docaxioms", "init", "--docs", ""]), []);
    assert.deepEqual(complete(["docaxioms", "pin", "--root", "app", "--file", ""]), ["README.md", "manual", "my docs"]);
    assert.deepEqual(complete(["docaxioms", "pin", "--root", "app", "--file", "my docs/"]), ["my docs/spec [v1].md"]);
    assert.deepEqual(complete(["docaxioms", "retire", "--root", "app", "my docs/"]), ["my docs/spec [v1].md"]);

    // `check` excludes `--hook` when regular flags are present, and vice versa.
    const regularFlags = complete(["docaxioms", "check", "--require-base", "--"]);
    assert.equal(regularFlags.includes("--hook"), false);
    assert.ok(regularFlags.includes("--json"));
    assert.ok(regularFlags.includes("--root"));

    const hookFlags = complete(["docaxioms", "check", "--hook", "--"]);
    assert.equal(hookFlags.includes("--require-base"), false);
    assert.equal(hookFlags.includes("--json"), false);
    assert.equal(hookFlags.includes("--strict-aids"), false);
    assert.equal(hookFlags.includes("--report"), false);
    assert.ok(hookFlags.includes("--root"));
    assert.ok(hookFlags.includes("--help"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("zsh completion avoids zsh/parameter $commands clash and resolves project-relative helpers cleanly", { skip: process.platform === "win32" || !hasBinary("zsh") }, () => {
  const script = completionScript("zsh");
  assert.doesNotMatch(script, /\blocal\s+-a\s+commands\b/);
  assert.match(script, /\blocal\s+-a\s+_docaxioms_cmds\b/);
  assert.match(script, /_docaxioms_project_dirs/);
  assert.match(script, /_docaxioms_project_docs/);
  assert.match(script, /\(--report --strict-aids --require-base --json\)--hook\[/);
  assert.match(script, /\(--hook\)--require-base\[/);

  const dir = mkdtempSync(join(tmpdir(), "docaxioms-zsh-comp-"));
  try {
    const scriptFile = join(dir, "_docaxioms");
    const dumpFile = join(dir, "zcompdump");
    writeFileSync(scriptFile, script);

    const out = execFileSync(
      "zsh",
      [
        "-f",
        "-c",
        `
        zmodload zsh/parameter
        autoload -Uz compinit
        compinit -D -d "$2"
        source "$1"
        (( $+functions[_docaxioms] )) || exit 11
        [[ "\${(t)commands}" == association* ]] || exit 12

        # Stub compsys hooks to invoke _docaxioms directly with zsh/parameter loaded (first & second level).
        _arguments() { state=command; }
        _describe() { print -r -- "DESCRIBE:$4:\${(P)#4}"; }
        _docaxioms

        _arguments() {
          if [[ "$1" == "-C" ]]; then
            state=args
          else
            print -r -- "ARGS:$words[1]:$#"
          fi
        }
        words=(check --hook '')
        _docaxioms

        # Verify project-relative root extractors without eval.
        words=(init app --docs '')
        CURRENT=4
        REPLY=""
        _docaxioms_find_init_project
        print -r -- "INIT_ROOT:$REPLY"

        words=(init --docs '')
        CURRENT=3
        REPLY=""
        _docaxioms_find_init_project
        print -r -- "INIT_MISSING:$REPLY"

        words=(pin --root app --file '')
        CURRENT=5
        REPLY=""
        _docaxioms_find_root
        print -r -- "PIN_ROOT:$REPLY"
        `,
        "_",
        scriptFile,
        dumpFile,
      ],
      { cwd: dir, encoding: "utf8" },
    );

    assert.match(out, new RegExp(`DESCRIBE:_docaxioms_cmds:${COMMANDS.length}`));
    assert.match(out, /ARGS:check:\d+/);
    assert.match(out, /INIT_ROOT:app/);
    assert.match(out, /INIT_MISSING:\n/);
    assert.match(out, /PIN_ROOT:app/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("fish completion avoids -F arbitrary file fallback, uses project-relative helpers, and guards check --hook", () => {
  const script = completionScript("fish");
  assert.doesNotMatch(script, /\s-F(?:\s|$)/);
  assert.match(script, /__docaxioms_complete_project_dirs/);
  assert.match(script, /__docaxioms_complete_project_docs/);
  assert.match(script, /not __fish_seen_argument -l report -l strict-aids -l require-base -l json/);
  assert.match(script, /not __fish_seen_argument -l hook/);
});

test("completion flushes stdout completely over a backpressured pipe without truncation", async () => {
  const expected = completionScript("bash");
  const child = spawn(process.execPath, [CLI, "completion", "bash"], { stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.pause();
  let stdout = "";
  let stderr = "";
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  await new Promise((done) => setTimeout(done, 40));
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stdout.resume();
  const code = await new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  assert.equal(code, 0, stderr);
  assert.equal(stderr, "");
  assert.equal(stdout, expected);
});
