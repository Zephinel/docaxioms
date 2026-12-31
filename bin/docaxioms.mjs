#!/usr/bin/env node
// Unified CLI for docaxioms; command specs and shell completions live in src/commands.mjs.
import { join, resolve } from "node:path";
import { agentCheck } from "../src/agent-check.mjs";
import { initAnswers } from "../src/ask.mjs";
import { check } from "../src/check.mjs";
import { COMMAND_MAP, completionScript, formatCommandHelp, formatUsage, parseCommand } from "../src/commands.mjs";
import { exists, project } from "../src/project.mjs";
import { gardenManifest } from "../src/garden.mjs";
import { formatImpact, formatLookup, impact, lookup } from "../src/impact.mjs";
import { HOOKS, agentHookContent, formatHooksSummary, installHooks, installHooksInteractive, installSelectedHooks, parseAgentSelection } from "../src/hooks.mjs";
import { checkCommand, init, onboardingGuide, onboardingPrompt, packageVersion, source, update } from "../src/manage.mjs";
import { onboard } from "../src/onboard.mjs";
import { syncPins } from "../src/pins.mjs";
import { MODES, readProfile, refuseInvalid } from "../src/profile.mjs";
import { retire } from "../src/retire.mjs";
import { formatStart, start } from "../src/start.mjs";

const USAGE = formatUsage();

const writeStdout = (chunk) => new Promise((resolveWrite, rejectWrite) => {
  process.stdout.write(chunk, (error) => (error ? rejectWrite(error) : resolveWrite()));
});

function loadProfile(root, { strict = false } = {}) {
  const file = join(root, "docaxioms.json");
  if (!exists(file)) throw new Error(`${file} does not exist (run docaxioms init <project>, or pass --root <dir>)`);
  const profile = readProfile(root);
  // check reports problems in the profile as findings; pin and hooks, which write by it, refuse to run.
  if (strict) refuseInvalid(profile);
  return profile;
}

const [command, ...rest] = process.argv.slice(2);

try {
  if (!command || command === "-h" || command === "--help") {
    console.log(USAGE);
    process.exit(0);
  }

  if (!COMMAND_MAP.has(command)) {
    throw new Error(USAGE);
  }

  const { help, values, positionals } = parseCommand(command, rest);
  if (help) {
    console.log(formatCommandHelp(command));
    process.exit(0);
  }

  if (command === "completion") {
    await writeStdout(completionScript(positionals[0]));
  } else if (command === "check") {
    const root = resolve(values.root);
    if (values.hook) {
      await agentCheck(root);
      process.exit(0);
    }
    // The project's own checks can print, and with --json stdout holds only the list.
    let results;
    if (values.json) {
      const hadOwnWrite = Object.hasOwn(process.stdout, "write");
      const savedWrite = process.stdout.write;
      process.stdout.write = process.stderr.write.bind(process.stderr);
      try {
        results = await check(root, loadProfile(root), { requireBase: values["require-base"] });
      } finally {
        if (hadOwnWrite) process.stdout.write = savedWrite;
        else delete process.stdout.write;
      }
      await writeStdout(`${JSON.stringify(results, null, 2)}\n`);
    } else {
      results = await check(root, loadProfile(root), { requireBase: values["require-base"] });
      const missed = results[0]?.missed;
      if (missed) console.log(`Not everything was read, so no check covers it, and "part" stands for "ok": ${missed}`);
      for (const { name, axioms, level, problems, notes = [], errors = [] } of results) {
        const tag = errors.length ? "ERR " : problems.length ? (level === "aid" ? "aid " : "FAIL") : notes.length ? "note" : missed ? "part" : "ok  ";
        console.log(`${tag} ${name} (${axioms})${problems.length ? `: ${problems.length}` : ""}`);
        for (const error of errors) console.log(`       error: ${error}`);
        for (const problem of problems) console.log(`       ${problem}`);
        for (const note of notes) console.log(`       note: ${note}`);
      }
    }
    // A check that could not run fails even with --report: its findings are unknown (A6).
    const errored = results.some((result) => result.errors?.length);
    const failed = results.some((result) => result.problems.length && (result.level !== "aid" || values["strict-aids"]));
    process.exit(errored || (failed && !values.report) ? 1 : 0);
  }

  if (command === "pin") {
    if (values.write && !values.file.length && !values.pin.length && !values.all) {
      throw new Error(
        "pin --write requires an explicit scope (--file <doc>, --pin <doc>:<line>, or --all) so changed pins are only refreshed after review (A7); use --relocate for unchanged shifts or renames",
      );
    }
    const root = resolve(values.root);
    const p = project(root, loadProfile(root, { strict: true }));
    const changes = syncPins(p, {
      write: values.write,
      relocate: values.relocate,
      files: values.file,
      pins: values.pin,
      all: values.all,
    });
    if (p.missed) console.log(`Not everything was read: ${p.missed}`);
    if (!changes.length) {
      console.log(p.missed ? "the pins that were read are up to date" : "all pins are up to date");
      process.exit(0);
    }
    const printPreview = (preview) => {
      if (!preview?.lines?.length) return;
      for (const { line, text } of preview.lines) console.log(`       ${line} | ${text}`);
      if (preview.truncated) console.log(`       ... (+${preview.truncated} more lines)`);
    };
    let errors = 0;
    for (const change of changes) {
      if (change.line === undefined) {
        errors += 1;
        console.log(`ERR   ${change.detail}`);
      } else if (change.status === "waits") {
        errors += 1;
        console.log(`waits ${change.file}:${change.line} ${change.target}: first settle ${change.waits.join(", ")}`);
      } else if (!["added", "updated", "moved"].includes(change.status)) {
        errors += 1;
        console.log(`ERR   ${change.file}:${change.line} ${change.target}: ${change.detail ?? change.status}`);
      } else if (change.anchor) {
        const moved = change.status === "moved";
        const verb = moved ? "moved" : change.written ? "wrote" : "stale";
        const before = change.before ? `@v1:${change.before} -> ` : "";
        const diff = moved ? ` -> #${change.toAnchor} (@v1:${change.after} unchanged)` : ` (${before}@v1:${change.after})`;
        console.log(`${verb} ${change.file}:${change.line} ${change.target}#${change.anchor}${diff}`);
        if (change.written) printPreview(change.preview);
      } else if (change.status === "moved") {
        const verb = change.written ? "moved" : "shift";
        const from = change.fromRange[0] === change.fromRange[1] ? `L${change.fromRange[0]}` : `L${change.fromRange[0]}-L${change.fromRange[1]}`;
        const to = change.toRange[0] === change.toRange[1] ? `L${change.toRange[0]}` : `L${change.toRange[0]}-L${change.toRange[1]}`;
        console.log(`${verb} ${change.file}:${change.line} ${change.target}#${from} -> #${to} (@${change.hash} unchanged)`);
        if (change.written) printPreview(change.preview);
      } else {
        const verb = change.written ? "wrote" : "stale";
        const rangeTag = change.range
          ? (change.range[0] === change.range[1] ? `#L${change.range[0]}` : `#L${change.range[0]}-L${change.range[1]}`)
          : "";
        const diff = change.before ? `@${change.before} -> @${change.after}` : `@${change.after}`;
        console.log(`${verb} ${change.file}:${change.line} ${change.target}${rangeTag} (${diff})`);
        if (change.written) printPreview(change.preview);
      }
    }
    if (!values.relocate && changes.some((c) => c.status === "moved" && !c.written)) {
      console.log("run `docaxioms pin --relocate` to update shifted line numbers without altering hashes");
    }
    if (changes.some((c) => (c.status === "added" || c.status === "updated") && !c.written)) {
      console.log("review changed passages against their targets, then run `docaxioms pin --write --pin <doc>:<line>`");
    }
    process.exit(errors ? 1 : 0);
  }

  if (command === "garden") {
    const root = resolve(values.root);
    const manifest = gardenManifest(root, loadProfile(root));
    if (values.json) {
      await writeStdout(`${JSON.stringify(manifest, null, 2)}\n`);
      process.exit(0);
    }
    if (manifest.missed) console.log(`Not everything was read: ${manifest.missed}`);
    console.log(`Doc-gardening manifest (${manifest.descriptions.length} K3 description documents):`);
    if (manifest.guidePath) console.log(`Protocol: ${manifest.guidePath}`);
    if (manifest.stageCard) {
      console.log(`Stage card: ${manifest.stageCard.file} (${manifest.stageCard.lines} lines) — ${manifest.stageCard.lastNamed}`);
    }
    for (const item of manifest.descriptions) {
      const mapping = item.mappedCode.length ? ` | code: ${item.mappedCode.join(", ")}` : "";
      console.log(`  - ${item.file} (${item.lines} lines, ${item.pins} pins${mapping}) — ${item.lastNamed}`);
    }
    for (const note of manifest.notes) console.log(`note ${note}`);
    for (const finding of manifest.findings) if (finding.code === "garden-line-unread") console.log(finding.message);
    if (!manifest.due) console.log(manifest.counted ? "Nothing is due." : "Nothing is due, as far as could be counted.");
    else if (!manifest.batch.length) console.log("Gardening is due, but no mapping with findings names a document to audit.");
    else {
      const paths = JSON.stringify(manifest.batch);
      console.log(`Next batch: ${paths}`);
      console.log("Fill in and add this line to the log only after the audit:");
      console.log(`Garden: ${paths}; <number> findings; by <who>`);
    }
    process.exit(0);
  }

  if (command === "onboard") {
    if (values.guide) {
      if (values.root !== undefined) throw new Error("pass --guide or --root <dir>, not both: the guide is the same for every project");
      await writeStdout(onboardingGuide());
      process.exit(0);
    }
    const root = resolve(values.root ?? ".");
    const { replaced, failing, pending, recorded, notes, inferred, governance, suggestions, suggestedProfile, enabled, askFirst, changedChecks, coverage } = await onboard(root, loadProfile(root));
    // First, what init replaced: a record that was cut short shows here and in the diff, nowhere else.
    const where = ({ from, to, archive, state }) => `${from} (${{ here: `still at ${to}`, retired: `retired to ${archive}`, unread: `at ${archive}, unread`, gone: `${to} is gone` }[state]})`;
    console.log(`replaced at init: ${replaced === null ? "unknown (see the FAIL lines)" : replaced ? replaced.map(where).join(", ") || "nothing" : "no record"}`);
    for (const { message } of failing) console.log(`FAIL ${message}`);
    if (inferred !== undefined) {
      console.log(`note the documents folder was not recorded and cannot be verified; compared as if it were ${inferred}/, which may list too much or too little`);
    }
    for (const note of notes) console.log(`note ${note}`);
    // Never a failure: values worked out from the repository, links to look at, and what is on beyond the template.
    // Each line of what is enabled says so, so that none reads as a line to copy into a docaxioms-allow block.
    console.log(`suggestions: ${suggestions.length}`);
    // One line each: a line break in a name or a value the repository holds is shown, not printed.
    for (const { message } of suggestions) console.log(`  ${message.replace(/\r\n|\r|\n/g, "\\n")}`);
    if (suggestedProfile) {
      console.log("  suggested keys for docaxioms.json (merge after review):");
      for (const line of JSON.stringify(suggestedProfile, null, 2).split("\n")) console.log(`    ${line}`);
      if (suggestions.some((one) => one.code === "suggest-base" || one.code === "suggest-entries")) {
        console.log("  note: history.base and entries are listed above separately because changing them waits for the owner to confirm");
      }
    }
    console.log(`enabled beyond the template, read only: ${enabled === null ? "unknown (see the notes)" : enabled.length}`);
    for (const line of enabled ?? []) console.log(`  enabled: ${JSON.stringify(line)}`);
    // Reported, never a failure: whether to allow them is the owner's.
    if (pending === null) console.log("owner to confirm: unknown, and so is what is recorded (see the FAIL lines)");
    if (pending?.length) {
      console.log(`compared with the template of docaxioms ${packageVersion()}; owner to confirm: ${pending.length}`);
      for (const line of pending) console.log(`  ${line}`);
      console.log("to record what the owner allows: a decision with status active that links to a heading in a current document, by its anchor;");
      console.log("under it, before the next heading, mention the decision and hold these lines in a ```docaxioms-allow block");
    }
    if (recorded?.count) {
      console.log(`${recorded.count} looser than the template and recorded in ${recorded.by.join(", ")}; only the repository's record was read, not who approved it`);
    }
    // Line 5 of the acceptance sheet: lines of the same form as those to confirm.
    if (changedChecks === null) console.log("checks loosened or changed, for line 5 of the acceptance sheet: unknown (see the notes and FAIL lines)");
    else {
      const what = changedChecks.base ? "what waits for the owner, and what is new since the base" : "what waits for the owner, and what the agent records; no base profile was compared with";
      console.log(`checks loosened or changed, for line 5 of the acceptance sheet (${what}): ${changedChecks.lines.length || "none"}`);
      for (const line of changedChecks.lines) console.log(`  ${line}`);
    }
    // Once, in the change where balanced or delegated mode takes effect (mode-agreed §1).
    if (askFirst) {
      console.log(`${askFirst.mode} mode takes effect in this change. Ask the owner first, as the entry says:`);
      for (const line of askFirst.text.split("\n")) console.log(`  ${line}`);
    }
    // Read only: what this batch changed in what governs the checks. Not lines to copy into a docaxioms-allow block.
    if (governance) {
      const shown = (one) => JSON.stringify(one);
      const { compared, lines, core, decisions, sameBatch, notes: why, complete } = governance;
      const said = [
        ...lines.map((one) => `${compared === "template" ? "looser than the template" : "changed"}: ${shown(one)}`),
        ...core.map((one) => `core, listed and not judged: ${shown(one)}`),
        ...decisions.map((one) => `decision row changed: ${shown(one)}`),
        ...(sameBatch ? [`base files this batch changed while ${shown(sameBatch.sets)} changed or are not valid: ${shown(sameBatch.paths)}`] : []),
      ];
      // In a first onboarding only the settings are compared with the template; old decision rows are the base's.
      const against = { template: "settings against the template", base: "against the base" }[compared];
      const nothing = compared === "template" ? ": nothing looser than the template" : ": nothing changed";
      console.log(`governance report, read only${against ? ` (${against}; from is its value)` : ""}${!said.length && complete ? nothing : ""}`);
      for (const line of [...said, ...why.map((one) => `note ${one}`)]) console.log(`  ${line}`);
    }
    console.log(failing.length
      ? `${failing.length} to fix before mechanical acceptance passes`
      : "mechanical acceptance passed; whether what was moved is still right is for the owner to spot-check");
    if (coverage) {
      console.log(`${coverage.unwired} of ${coverage.descriptions} descriptions have no pin and no codeToDocs mapping.`);
      console.log(`${coverage.unnamed} of ${coverage.documents} documents have no Garden: line that names them.`);
    }
    process.exit(failing.length ? 1 : 0);
  }

  if (command === "hooks") {
    if (values.print !== undefined) {
      if (values.root !== undefined || values.git || values.agent.length > 0 || values.interactive) {
        throw new Error("pass --print <agent> alone: it cannot be combined with --root, --git, --agent or -i");
      }
      await writeStdout(agentHookContent(values.print));
      process.exit(0);
    }
    if (values.interactive && (values.git || values.agent.length > 0)) {
      throw new Error("pass -i or --git/--agent, not both");
    }
    const root = resolve(values.root ?? ".");
    if (values.interactive) {
      const profile = loadProfile(root, { strict: true });
      const terminal = Boolean(process.stdin.isTTY && process.stdout.isTTY);
      const summary = await installHooksInteractive(root, profile, {
        terminal,
        io: { input: process.stdin, output: process.stdout },
      });
      for (const line of formatHooksSummary(summary, { includeDshNote: true })) console.log(line);
      process.exit(0);
    }
    if (values.agent.length > 0) {
      const agents = parseAgentSelection(values.agent);
      const profile = loadProfile(root, { strict: true });
      const summary = installSelectedHooks(root, profile, { wantGit: values.git, wantAgents: agents });
      for (const line of formatHooksSummary(summary)) console.log(line);
      process.exit(0);
    }
    const { state, folder, wrote, reasons } = installHooks(root, loadProfile(root, { strict: true }));
    if (state === "own") {
      // The line for the owner: line 3 of the acceptance sheet, or the log under direct.
      console.log("hooks not installed: this repository has its own hooks or hooks setting");
      for (const reason of reasons) console.log(`  ${reason}`);
      console.log("nothing was changed");
    } else if (state === "already") {
      console.log(`hooks already installed: ${HOOKS.join(" and ")} in ${folder} run the check`);
    } else {
      for (const file of wrote) console.log(`made ${file}`);
      console.log("Nothing to commit: run docaxioms hooks again in each new clone. A hook is a reminder, not a gate: --no-verify skips it; a failed check, or no docaxioms for npx to find, stops the commit or push");
    }
    process.exit(0);
  }

  if (command === "init") {
    const target = positionals[0];
    if (!exists(target)) throw new Error(`${target} does not exist`);
    const root = resolve(target);
    const commit = source();
    const version = packageVersion();
    const label = commit ? `v${version} (${commit.slice(0, 8)})` : `v${version}`;
    const run = checkCommand(root);
    const onboardCmd = checkCommand(root, process.cwd(), "onboard");
    const guideCmd = checkCommand(root, process.cwd(), "onboard --guide");
    const hooksCmd = checkCommand(root, process.cwd(), "hooks");
    const terminal = Boolean(process.stdin.isTTY && process.stdout.isTTY);
    const { mode, docs, core } = await initAnswers(root, values, { terminal, io: { input: process.stdin, output: process.stdout }, say: console.log });
    const made = init(root, commit, { docs, core, mode });
    const renamed = loadProfile(root).init.replaced ?? {};
    for (const [from, to] of Object.entries(renamed)) console.log(`renamed ${from} to ${to}`);
    for (const one of made) console.log(`made ${one}`);
    if (mode === MODES[0]) {
      console.log(`${core}/ is pinned to ${label}; run: ${run}`);
    } else {
      // Until a decision of the owner records the mode, the check fails on purpose: nothing to run yet.
      console.log(`${core}/ is pinned to ${label}`);
      console.log(`mode ${mode} is written in docaxioms.json and takes effect once a decision of the owner records it; until then the check fails. How: ${guideCmd}`);
    }
    const hasRenamed = Object.keys(renamed).length > 0;
    console.log(hasRenamed
      ? `Next, inspect renamed files and suggested settings (codeExtensions, commands, pathPrefixes): ${onboardCmd}`
      : `Next, see suggested settings for this repository (codeExtensions, commands, pathPrefixes): ${onboardCmd}`);
    const hooksNote = mode === MODES[0]
      ? "optionally install git hooks once checks pass and the owner agrees"
      : "optionally install git and coding-agent hooks once a decision of the owner records the mode";
    console.log(`Nothing runs the check for you yet: call \`docaxioms check\` from the project's verify command, require it in CI, and ${hooksNote} (\`${hooksCmd}\`; onboard --guide, step 8).`);
    console.log("\"Run the check\" in the docaxioms README says what each holds.");
    console.log(hasRenamed
      ? `Put this and the move of the renamed files on a branch, merge once the move is done, and follow: ${guideCmd}`
      : `To move the project's own documents to docaxioms, put this and the move on a branch, merge it once the move is done, and follow: ${guideCmd}`);
    if (terminal && (hasRenamed || mode !== MODES[0])) {
      console.log("\nOr paste this prompt into your coding agent to finish onboarding:\n");
      console.log(onboardingPrompt());
    }
    process.exit(0);
  }

  if (command === "update") {
    const target = positionals[0] ?? ".";
    if (!exists(target)) throw new Error(`${target} does not exist`);
    const root = resolve(target);
    const commit = source();
    const version = packageVersion();
    const label = commit ? `v${version} (${commit.slice(0, 8)})` : `v${version}`;
    const run = checkCommand(root);
    const note = update(root, commit, { acceptAxioms: values["accept-axioms"] });
    console.log(`${loadProfile(root).core.dir}/ is pinned to ${label}; run: ${run}`);
    if (note) console.log(note);
    process.exit(0);
  }

  if (command === "retire") {
    const { root, successor, note, status, apply } = values;
    retire(resolve(root), { source: positionals[0], successor, note, status }, apply);
  } else if (command === "start") {
    const root = resolve(values.root);
    let profile;
    let unread = null;
    try { profile = loadProfile(root); } catch (error) { unread = error.message; }
    const report = start(root, profile, unread);
    if (values.json) await writeStdout(`${JSON.stringify(report, null, 2)}\n`);
    else console.log(formatStart(report));
  } else if (command === "impact") {
    const root = resolve(values.root);
    const byPath = values.path.length > 0;
    if (byPath && values.base !== undefined) throw new Error("--path compares nothing, so it cannot go with --base");
    const report = byPath ? lookup(root, loadProfile(root), values.path) : impact(root, loadProfile(root), { base: values.base });
    if (values.json) await writeStdout(`${JSON.stringify(report, null, 2)}\n`);
    else console.log(byPath ? formatLookup(report) : formatImpact(report));
  }
} catch (error) {
  console.error(error.message);
  // Ctrl-C at a question exits as an interrupted command does.
  process.exit(error.exitCode ?? 1);
}
