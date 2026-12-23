// onboard: read-only mechanical acceptance of a project's move to docaxioms.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { init, templateProfile } from "../src/manage.mjs";
import { onboard } from "../src/onboard.mjs";
import { check } from "../src/check.mjs";

const CLI = fileURLToPath(new URL("../bin/docaxioms.mjs", import.meta.url));

const inProject = (name, run) => test(name, async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-"));
  const at = (file) => join(root, file);
  const read = (file) => readFileSync(at(file), "utf8");
  const write = (file, text) => {
    mkdirSync(dirname(at(file)), { recursive: true });
    writeFileSync(at(file), text);
  };
  const profile = () => JSON.parse(read("docaxioms.json"));
  try {
    await run({
      root,
      at,
      read,
      write,
      profile,
      set: (change) => {
        const next = profile();
        change(next);
        write("docaxioms.json", JSON.stringify(next));
      },
      run: () => onboard(root, profile()),
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

const codes = ({ failing }) => failing.map((one) => `${one.code} ${one.file ?? ""}`.trim()).sort();
const snapshot = (root, dir = "") => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
  const path = dir ? `${dir}/${entry.name}` : entry.name;
  return entry.isDirectory() ? snapshot(root, path) : [[path, readFileSync(join(root, path), "utf8")]];
}).sort();

inProject("a project just set up passes, with nothing replaced", async ({ root, run }) => {
  init(root, null);
  const before = snapshot(root);
  const out = await run();
  assert.deepEqual(out.failing, []);
  assert.deepEqual(out.replaced, []);
  assert.deepEqual(snapshot(root), before);
});

const newTable = (id) =>
  "| Id | What was asked | What was decided | Status | Landing | By |\n|---|---|---|---|---|---|\n" +
  `| ${id} | Format | Plain text | active | [Format](README.md#format) | owner |\n`;

const checkOldDecisions = async ({ root, profile, run }, setting) => {
  const results = await check(root, profile());
  assert.deepEqual(results.flatMap((one) => one.errors), []);
  assert.deepEqual(results.filter((one) => one.level !== "aid").flatMap((one) => one.findings), []);
  const out = await run();
  assert.deepEqual(out.failing, []);
  assert.deepEqual(out.pending.map(JSON.parse), [setting]);
};

inProject("old ADR rows move beside the new table, which may start at D-7", async (project) => {
  const { root, at, read, write, set } = project;
  const rows = [1, 2, 3, 4, 5, 6].map((id) => `| ADR-${id} | Choice ${id} |`).join("\n");
  const old = `# Decisions\n\n| Id | Choice |\n|---|---|\n${rows}\n`;
  write("docs/decisions.md", old);
  init(root, null);
  assert.equal(read("docs/decisions.md"), old);
  renameSync(at("docs/decisions.md"), at("docs/old.md"));
  const log = ["docs/log.md", "docs/old.md"];
  set((p) => { p.log = log; });
  write("docs/README.md", read("docs/README.md") + "\n[Old decisions](old.md)\n\n## Format\n\nD-7: Use plain text.\n");
  write("docs/decisions.md", "# Decisions\n\n[Old decisions](old.md)\n\n" + newTable("D-7"));
  await checkOldDecisions(project, { set: "log", template: ["docs/log.md"], now: log });
});

inProject("old D- rows without status stay before decisions.landedSection", async (project) => {
  const { root, read, write, set } = project;
  const old = "# Decisions\n\n| Id | Choice |\n|---|---|\n| D-1 | First |\n| D-2 | Second |\n";
  write("docs/decisions.md", old);
  init(root, null);
  assert.equal(read("docs/decisions.md"), old);
  const heading = "## Decisions since docaxioms";
  set((p) => { p.decisions.landedSection = heading; });
  write("docs/README.md", read("docs/README.md") + "\n## Format\n\nD-3: Use plain text, in place of D-1.\n");
  write("docs/decisions.md", read("docs/decisions.md") + `\n${heading}\n\n` + newTable("D-3"));
  await checkOldDecisions(project, { set: "decisions.landedSection", now: heading });
});

const daily = [
  "each current document that reachable does not cover is led to by an entry, or has a role of its own",
  "an import leads to a current file of the project; AGENTS.md imports none, the root CLAUDE.md only the entry and files still to retire, and another CLAUDE.md only an AGENTS.md",
  "the entry links to the axioms and the guide, and to each part of the guide once it links to one",
];

for (const [name, file, body, expected] of [
  [daily[0], "design/notes.md", "# Notes\n", "uncovered"],
  [daily[1], "AGENTS.md", "@docs/plan.md\n", "entry-import"],
  [daily[1], "CLAUDE.md", "More\n@AGENTS.md\n@missing.md\n", "bridge-form"],
  [daily[2], "AGENTS.md", "# Entry\n", "entry-specification"],
]) {
  inProject(`check advises and onboard fails for ${expected}`, async ({ root, profile, read, write, run }) => {
    init(root, null);
    const aid = async () => (await check(root, profile())).find((one) => one.name === name);
    write(".claude/commands/release.md", "# Command\n");
    write(".changeset/x.md", "# Change\n");
    const clean = await aid();
    assert.equal(clean.level, "aid");
    assert.equal(clean.axioms, "A3, M4");
    assert.deepEqual(clean.findings, []);
    assert.ok(clean.checked > 0);
    write(file, expected === "entry-import" ? read(file) + body : body);
    const result = await aid();
    assert.equal(result.findings[0].code, expected);
    assert.deepEqual(result.findings, (await run()).failing);
  });
}

inProject("each daily aid names an invalid setting and compares nothing", async ({ root, profile }) => {
  init(root, null);
  for (const [bad, affected, reason] of [
    [{ ignore: "bad" }, daily, /ignore is not valid/],
    [{ init: { replace: {} } }, daily.slice(0, 2), /init\.replace is not valid/],
    [{ log: 5 }, daily.slice(0, 2), /log is not valid/],
    [{ reachable: "[" }, [daily[0]], /reachable is not valid/],
  ]) {
    const results = await check(root, { ...profile(), ...bad });
    for (const name of daily) {
      const one = results.find((result) => result.name === name);
      assert.deepEqual(one.errors, []);
      if (!affected.includes(name)) {
        assert.ok(one.checked > 0);
        continue;
      }
      assert.deepEqual([one.checked, one.findings], [0, []]);
      assert.equal(one.notes.length, 1);
      assert.match(one.notes[0], reason);
    }
  }
});

const idle = async (root, settings) => {
  const results = await check(root, settings);
  for (const name of daily.slice(1)) {
    const one = results.find((result) => result.name === name);
    assert.deepEqual([one.checked, one.findings, one.notes, one.errors], [0, [], [], []], name);
  }
};

inProject("the import and entry aids need core.dir and a readable entry", async ({ root, write, profile }) => {
  init(root, null);
  write("AGENTS.md", "# Entry\n");
  for (const settings of [{}, { ...profile(), ignore: ["AGENTS.md"] }]) await idle(root, settings);
});

inProject("with a profile written by hand and no AGENTS.md, a CLAUDE.md that imports README.md is not reported", async ({ root, write }) => {
  write("README.md", "# p\n");
  write("CLAUDE.md", "@README.md\n");
  await idle(root, { entries: ["README.md"] });
});

inProject("while the project's own CLAUDE.md is still to retire, check lets the root CLAUDE.md import it", async ({ root, read, write, profile }) => {
  write("CLAUDE.md", "# Mine\n\nRun the tests.\n");
  init(root, null);
  assert.equal(read("CLAUDE.md"), "@AGENTS.md\n@CLAUDE.project.md\n");
  const one = (await check(root, profile())).find((result) => result.name === daily[1]);
  assert.ok(one.checked > 0);
  assert.deepEqual([one.findings, one.notes, one.errors], [[], [], []]);
});

inProject("a file renamed at init must be retired into history, not left and not just deleted", async ({ root, at, read, write, run }) => {
  write("AGENTS.md", "# Ours\n\nRun the tests.\n");
  write("docs/plan.md", "# Plan\n");
  init(root, null);
  let out = await run();
  assert.deepEqual(out.replaced.map((one) => [one.from, one.to, one.state]), [
    ["AGENTS.md", "AGENTS.project.md", "here"],
    ["docs/plan.md", "docs/plan.project.md", "here"],
  ]);
  assert.ok(codes(out).includes("transition-left AGENTS.project.md"));
  assert.ok(codes(out).includes("transition-left docs/plan.project.md"));

  write("AGENTS.md", read("AGENTS.md").replace(/\*\*Read first\.\*\*[\s\S]*?\n\n(?:- .*\n)+\n/, ""));
  write("CLAUDE.md", "@AGENTS.md\n");
  rmSync(at("docs/plan.project.md"));
  mkdirSync(at("docs/history/onboarding"), { recursive: true });
  renameSync(at("AGENTS.project.md"), at("docs/history/onboarding/AGENTS.project.md"));
  write("docs/history/onboarding/AGENTS.project.md", "# Ours\n\nOut of date.\n\nRun the tests.\n");
  out = await run();
  assert.deepEqual(out.replaced.map((one) => one.state), ["retired", "gone"]);
  assert.deepEqual(codes(out), ["transition-gone docs/plan.project.md"]);

  write("docs/history/onboarding/docs/plan.project.md", "# Plan\n\nOut of date.\n");
  assert.deepEqual((await run()).failing, []);

  // Nothing current may load the old text again; the log records where things came from.
  write("docs/log.md", `${read("docs/log.md")}\n[before](history/onboarding/AGENTS.project.md)\n`);
  assert.deepEqual((await run()).failing, []);
  write("docs/notes.md", "# Notes\n\n[old](history/onboarding/AGENTS.project.md) [all](history/onboarding/)\n");
  write("docs/README.md", `${read("docs/README.md")}\n[notes](notes.md)\n`);
  assert.deepEqual(codes(await run()), ["archive-linked docs/notes.md", "archive-linked docs/notes.md"]);
});

inProject("the entry leads to the specification, and CLAUDE.md loads the entry and nothing old", async ({ root, read, write, run }) => {
  init(root, null);
  const entry = read("AGENTS.md");
  write("AGENTS.md", entry.replace(/docaxioms\/GUIDE\.md(?:#[^)]*)?\)/g, "docs/README.md)"));
  assert.deepEqual(codes(await run()), ["entry-specification AGENTS.md"]);
  // An entry that leads to parts of the guide leads to every part; one that links the whole guide only is enough.
  const head = "# For agents\n\nRead [axioms](docaxioms/AXIOMS.lock.md), then [the guide](docaxioms/GUIDE.md).\n";
  write("AGENTS.md", head);
  assert.deepEqual((await run()).failing, []);
  write("AGENTS.md", `${head}\n[Before work](docaxioms/GUIDE.md#before-work)\n`);
  const partial = (await run()).failing;
  assert.deepEqual(partial.map((one) => one.code), ["entry-guide-parts"]);
  assert.match(partial[0].message, /not to #which-document-owns-what, #retire-a-document, #code-pins-review-aids-and-gardening, #accept-a-change, #a-new-rule-or-check, #the-profile: .*or link only the whole guide$/);
  // A part is named as the link check reads its anchor: in any case, percent-encoded, or by reference. An image names
  // nothing.
  write("AGENTS.md", `${head}
[a](docaxioms/GUIDE.md#BEFORE-WORK) [b][owns] ![c](docaxioms/GUIDE.md#retire-a-document)
[d](./docaxioms/GUIDE.md#code-pins-review-aids-and-gardening) [e](docaxioms/GUIDE.md#accept-a-change)
[f](docaxioms/GUIDE.md#a-new-rule-or-check) [g](docaxioms/GUIDE.md#the%2Dprofile)

[owns]: docaxioms/GUIDE.md#which-document-owns-what
`);
  const imaged = (await run()).failing;
  assert.deepEqual(imaged.map((one) => one.code), ["entry-guide-parts"]);
  assert.match(imaged[0].message, /not to #retire-a-document: /);
  // A link written with `//` is an address, so it names no part and links no file. When dropping the extra slashes
  // would make it a link to the axioms or the guide, it is a slip for a path, and the entry says so instead of passing
  // in silence. Other repository files, even one named like a host, are no proof of a slip, and a scheme is meant. One
  // spelling is reported once, however often it is written; an image counts too.
  write("docs/extra.md", "# Extra\n");
  write("cdn.example.com/guide.md", "# Guide\n");
  write("AGENTS.md", `${head}
[Before work](//docaxioms/GUIDE.md#before-work) [again][w] [w2][w] [three](///docaxioms/AXIOMS.lock.md)
[enc](//docaxioms/GUIDE%2Emd?x=1#accept-a-change) [far](//example.com/x.md) [cdn](//cdn.example.com/guide.md)
[extra](//docs/extra.md) [none](//) [here](//#top) ![pic](//docaxioms/GUIDE.md#before-work) ![only](//docaxioms/GUIDE.md/)
[web](https://docaxioms/GUIDE.md) [bare](//docaxioms/GUIDE.md)

[w]: //docaxioms/GUIDE.md#the-profile
`);
  // The two extra files are linked from nowhere else, so other steps report them; that is not this rule.
  const slipped = (await run()).failing.filter((one) => one.code.startsWith("entry-"));
  assert.deepEqual(slipped.map((one) => one.code), Array(6).fill("entry-address"), JSON.stringify(slipped));
  const said = slipped.map((one) => one.message).join("\n");
  assert.match(said, /\/\/docaxioms\/GUIDE\.md#before-work is an address, not a path to docaxioms\/GUIDE\.md: drop the extra slashes, \/docaxioms\/GUIDE\.md#before-work/);
  assert.match(said, /\/\/\/docaxioms\/AXIOMS\.lock\.md is an address, not a path to docaxioms\/AXIOMS\.lock\.md: drop the extra slashes, \/docaxioms\/AXIOMS\.lock\.md/);
  assert.match(said, /GUIDE%2Emd\?x=1#accept-a-change is an address/);
  assert.match(said, /\/\/docaxioms\/GUIDE\.md#the-profile is an address/);
  // The fix is given as a clean path: no trailing slash, whatever was written.
  assert.match(said, /\/\/docaxioms\/GUIDE\.md\/ is an address, not a path to docaxioms\/GUIDE\.md: drop the extra slashes, \/docaxioms\/GUIDE\.md$/m);
  assert.match(said, /: \/\/docaxioms\/GUIDE\.md is an address, not a path to docaxioms\/GUIDE\.md: drop the extra slashes, \/docaxioms\/GUIDE\.md$/m);
  rmSync(join(root, "cdn.example.com"), { recursive: true });
  rmSync(join(root, "docs/extra.md"));
  // A guide that is not a file of the repository is not read for its parts; the other checks say what is wrong with it.
  const guide = read("docaxioms/GUIDE.md");
  write("AGENTS.md", `${head}\n[Before work](docaxioms/GUIDE.md#before-work)\n`);
  const at = join(root, "docaxioms/GUIDE.md");
  const unix = process.platform !== "win32";
  for (const make of [
    () => mkdirSync(at),
    ...(unix ? [() => symlinkSync(join(tmpdir(), "nowhere.md"), at)] : []),
  ]) {
    rmSync(at, { recursive: true, force: true });
    make();
    const out = await run();
    assert.ok(out.failing.length && !out.failing.some((one) => one.code === "entry-guide-parts"), JSON.stringify(out.failing));
    rmSync(at, { recursive: true, force: true });
  }
  // Two parts that read the same are two parts.
  write("docaxioms/GUIDE.md", `${guide}\n## Notes\n\nSame.\n\n## Notes\n\nSame.\n`);
  write("AGENTS.md", `${entry}\n[Notes](docaxioms/GUIDE.md#notes)\n`);
  assert.match((await run()).failing.find((one) => one.code === "entry-guide-parts")?.message ?? "", /not to #notes-1: /);
  write("docaxioms/GUIDE.md", guide);
  write("AGENTS.md", entry);

  write("CLAUDE.md", "Read AGENTS.md first.\n");
  assert.deepEqual(codes(await run()), ["bridge-form CLAUDE.md"]);
  write("CLAUDE.md", "@AGENTS.md\n");

  // In code, and as a person's name, `@` imports nothing; a document's imports are read where it is, not followed.
  write("docs/history/old.md", "# Old\n\nOut of date.\n");
  write("docs/bridge.md", "# Bridge\n\n`@history/old.md` and ask @alice or a@b.md.\n\n```\n@history/old.md\n```\n\n@../AGENTS.md @history/old.md\n");
  write("docs/README.md", `${read("docs/README.md")}\n[bridge](bridge.md)\n`);
  write("frontend/CLAUDE.md", "@../docs/history/old.md\n@missing.md\n");
  assert.deepEqual(codes(await run()), [
    "import-history docs/bridge.md",
    "import-history frontend/CLAUDE.md",
    "import-missing frontend/CLAUDE.md",
  ]);
});

inProject("documents outside what the check reaches are listed, and repository files are not", async ({ root, write, run, set }) => {
  init(root, null);
  write("design/notes.md", "# Notes\n");
  write(".github/pull_request_template.md", "# PR\n");
  write("CHANGELOG.md", "# Changes\n");
  write("sub/AGENTS.md", "# Sub\n");
  assert.deepEqual(codes(await run()), ["uncovered CHANGELOG.md", "uncovered design/notes.md"]);
  set((p) => { p.ignore = ["CHANGELOG.md", "design"]; });
  assert.deepEqual((await run()).failing, []);
});

inProject("every AGENTS.md and CLAUDE.md is under a budget that measures it", async ({ root, write, run, set }) => {
  init(root, null);
  write("sub/agents.md", "# Sub\n");
  write("sub/CLAUDE.md", "@../AGENTS.md\n");
  assert.deepEqual(codes(await run()), ["agent-file-name sub/agents.md"]);
  set((p) => { p.budgets = [{ files: "**/AGENTS.md", maxLines: 100, exempt: "AGENTS.md" }]; });
  assert.deepEqual(codes(await run()), [
    "agent-file-name sub/agents.md",
    "agent-file-unbudgeted AGENTS.md",
    "agent-file-unbudgeted CLAUDE.md",
    "agent-file-unbudgeted sub/CLAUDE.md",
  ]);
});

inProject("a failing gate or a check that cannot run does not pass, and an aid does", async ({ root, write, read, run, set }) => {
  init(root, null);
  set((p) => { p.evolutionary = { phrases: ["used to"] }; });
  write("docs/old.md", "# Old\n\nIt used to be so.\n");
  write("docs/README.md", `${read("docs/README.md")}\n[old](old.md)\n`);
  assert.deepEqual((await run()).failing, []);
  write("docs/README.md", `${read("docs/README.md")}\n[none](none.md)\n`);
  let out = await run();
  assert.deepEqual(codes(out), ["check docs/README.md"]);
  assert.match(out.failing[0].message, /links and anchors resolve: .*none\.md/);
  set((p) => { p.projectChecks = "missing.mjs"; });
  out = await run();
  assert.ok(out.failing.some((one) => one.code === "check-not-run"));
});

inProject("the command prints what was replaced first and exits by what does not pass", async ({ root, write }) => {
  write("AGENTS.md", "# Ours\n");
  init(root, null);
  const out = spawnSync("node", [CLI, "onboard", "--root", root], { encoding: "utf8" });
  assert.equal(out.status, 1);
  assert.match(out.stdout, /^replaced at init: AGENTS\.md \(still at AGENTS\.project\.md\)\n/);
  assert.match(out.stdout, /AGENTS\.project\.md: .*docs\/history\/onboarding\/AGENTS\.project\.md/);
});

inProject("the command passes on a new project", async ({ root }) => {
  init(root, null, { docs: "handbook" });
  const out = execFileSync("node", [CLI, "onboard", "--root", root], { encoding: "utf8" });
  assert.match(out, /^replaced at init: nothing\n/);
  assert.match(out, /mechanical acceptance passed/);
});

inProject("a CLAUDE.md that is a link is read where it leads, and a link to the entry is the entry", async ({ root, at, write, run, set }) => {
  init(root, null);
  write("docs/history/old.md", "# Old\n\nOut of date. @gone.md\n");
  write("shared.md", "@docs/history/old.md\n");
  write("docs/README.md", "# Index\n\n[plan](plan.md) [decisions](decisions.md) [log](log.md) [shared](../shared.md)\n");
  if (process.platform !== "win32") {
    rmSync(at("CLAUDE.md"));
    symlinkSync("shared.md", at("CLAUDE.md"));
    assert.deepEqual(codes(await run()), ["bridge-import CLAUDE.md", "bridge-unread CLAUDE.md", "import-history shared.md"]);
    rmSync(at("CLAUDE.md"));
    symlinkSync("AGENTS.md", at("CLAUDE.md"));
    assert.deepEqual(codes(await run()), ["import-history shared.md"]);
  }
  write("shared.md", "# Shared\n");
  // The log is the log however the profile writes its name.
  write("docs/history/onboarding/CURRENT.project.md", "# Card\n\nOut of date.\n");
  write("docs/log.md", "# Log\n\n[card](history/onboarding/CURRENT.project.md)\n");
  set((p) => { p.log = "./docs/log.md"; p.init.replaced = { "CURRENT.md": "CURRENT.project.md" }; });
  assert.deepEqual((await run()).failing, []);
});

// What onboard lists for the owner to confirm, parsed, after `change` to a new project's profile.
const pendingAfter = async ({ set, run }, change) => {
  set(change);
  return (await run()).pending.map((line) => JSON.parse(line));
};

test("every key of the template profile has a rule for what is looser than it", () => {
  // A key added to the template needs a rule in src/relaxations.mjs; codeExtensions only adds to what is checked.
  assert.deepEqual(Object.keys(templateProfile()).sort(), [
    "budgets", "card", "codeExtensions", "decisions", "entries", "garden", "history", "log", "pathPrefixes", "reachable", "research",
  ]);
});

// A file that cannot be read fails the step that reads it, as a check that cannot run does; the other steps still run,
// and what a step could not find out is unknown, never "nothing" (A6).
test("a current document that cannot be read fails onboard's steps that read it, and no others", { skip: process.platform === "win32" || process.getuid?.() === 0 }, async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-"));
  const read = () => JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8"));
  try {
    init(root, null);
    writeFileSync(join(root, "docs/notes.md"), "# Notes\n");
    // A finding of a step that still runs: an agent file in other letters.
    mkdirSync(join(root, "sub"));
    writeFileSync(join(root, "sub/agents.md"), "# Sub\n");
    const names = new Set(["files replaced at init", "settings looser than the template", "the specification", "the roles of the profile",
      "files still to retire", "the entry", "imports", "archives", "coverage", "budgets"]);
    const steps = (out) => out.failing.filter((one) => one.code === "check-not-run")
      .map((one) => one.message.split(/: (?:could not run|not run)/)[0]).filter((one) => names.has(one));
    for (const [file, stopped] of [
      ["docs/notes.md", ["imports", "archives"]],
      ["docaxioms/GUIDE.md", ["the entry", "coverage"]],
      ["AGENTS.md", ["the entry", "imports", "archives", "coverage"]],
      // The decisions: the comparison with the template too, so what the owner is to confirm is unknown.
      ["docs/decisions.md", ["settings looser than the template", "imports", "archives", "coverage"]],
    ]) {
      chmodSync(join(root, file), 0o000);
      const out = await onboard(root, read());
      chmodSync(join(root, file), 0o644);
      assert.deepEqual(steps(out), stopped, file);
      assert.ok(out.failing.some((one) => one.code === "agent-file-name"), file);
      assert.ok(Array.isArray(out.replaced), file);
      assert.equal(out.pending === null, stopped.includes("settings looser than the template"), file);
    }
    // A profile that cannot be read: what init replaced and what the owner is to confirm are unknown, and what the
    // checks found about it is kept, said once.
    writeFileSync(join(root, "docaxioms.json"), "[]");
    const out = await onboard(root, []);
    assert.deepEqual([out.replaced, out.pending, out.recorded], [null, null, null]);
    assert.ok(out.failing.some((one) => one.code === "check" && /the profile must be a JSON object/.test(one.message)));
    assert.ok(!out.failing.some((one) => /could not run: not run/.test(one.message)));
    const cli = spawnSync(process.execPath, [CLI, "onboard", "--root", root], { encoding: "utf8" });
    assert.equal(cli.status, 1);
    assert.match(cli.stdout, /^replaced at init: unknown \(see the FAIL lines\)\n/);
    assert.match(cli.stdout, /\nowner to confirm: unknown, and so is what is recorded \(see the FAIL lines\)\n/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// A setting the checks drop as invalid leaves what rests on it unknown: init's record, and the comparison with the
// template; the steps that need what init replaced do not run, and say so (A6).
inProject("an invalid setting in the profile leaves what reads it unknown, not absent, and no more", async ({ root, read, write }) => {
  // A file of the project's own that init renames aside, so that a step run without knowing would misread it.
  write("AGENTS.md", "# Ours\n");
  init(root, null);
  const profile = JSON.parse(read("docaxioms.json"));
  const run = (bad) => {
    write("docaxioms.json", JSON.stringify(bad));
    return onboard(root, bad);
  };
  for (const bad of [
    { ...profile, init: { ...profile.init, replaced: "bad" } },
    { ...profile, init: "bad" },
    { ...profile, init: { docs: profile.init.docs, replace: { "AGENTS.md": "AGENTS.project.md" } } },
    { ...profile, history: { ...profile.history, dir: "./docs/history" } },
    { ...profile, ignore: "bad" },
  ]) {
    const out = await run(bad);
    assert.deepEqual([out.replaced, out.pending, out.recorded], [null, null, null], JSON.stringify(bad));
    const said = out.failing.filter((one) => one.code === "check-not-run").map((one) => one.message.split(":")[0]);
    for (const name of ["files replaced at init", "settings looser than the template", "files still to retire", "the entry", "imports", "archives", "coverage"]) {
      assert.ok(said.includes(name), `${name} ${JSON.stringify(bad)}`);
    }
    assert.ok(!out.failing.some((one) => one.code === "uncovered"), JSON.stringify(out.failing));
  }
  // What the comparison with the template reads, and nothing more: a command rule only makes a check stricter.
  let out = await run({ ...profile, decisions: { file: "./docs/decisions.md", id: "D-" } });
  assert.ok(Array.isArray(out.replaced));
  assert.equal(out.pending, null);
  out = await run({ ...profile, commands: [{ prefix: "npm run " }], init: { ...profile.init, docs: "./docs" } });
  assert.equal(out.pending, null, "init.docs is read by the comparison");
  out = await run({ ...profile, commands: [{ prefix: "npm run " }] });
  assert.ok(Array.isArray(out.pending) && Array.isArray(out.replaced));
  // Each step reads its own settings: one that is invalid stops that step, with why, instead of a wrong way to fix it.
  for (const [bad, stopped, never] of [
    [{ budgets: [{ files: "**/AGENTS.md", maxLines: 0 }] }, "budgets", "agent-file-unbudgeted"],
    [{ core: { ...profile.core, version: 5 } }, "the specification", "core-unpinned"],
    [{ log: 5 }, "archives", "archive-linked"],
    [{ decisions: { file: "docs/decisions.md" } }, "imports", "import-history"],
  ]) {
    out = await run({ ...profile, ...bad });
    assert.ok(out.failing.some((one) => one.message.startsWith(`${stopped}: not run: docaxioms.json has an invalid setting`)), JSON.stringify(bad));
    assert.ok(!out.failing.some((one) => one.code === never), JSON.stringify(out.failing));
  }
  // An invalid setting is named as written, an empty key too.
  out = await run({ ...profile, "": 1 });
  assert.ok(out.failing.some((one) => one.message.includes('invalid setting ("")')), JSON.stringify(out.failing));
  // A profile with no record of init renamed nothing, whatever else is wrong in it; a null record is none.
  const { init: _, ...noInit } = profile;
  out = await run({ ...noInit, init: null, ignore: "bad" });
  assert.equal(out.replaced, undefined);
  out = await run({ ...noInit, ignore: "bad" });
  assert.equal(out.replaced, undefined);
  assert.ok(!out.failing.some((one) => one.message.startsWith("files replaced at init")), JSON.stringify(out.failing));
  // The same on the command line.
  write("docaxioms.json", JSON.stringify({ ...profile, init: "bad" }));
  const cli = spawnSync(process.execPath, [CLI, "onboard", "--root", root], { encoding: "utf8" });
  assert.equal(cli.status, 1);
  assert.match(cli.stdout, /^replaced at init: unknown \(see the FAIL lines\)\n/);
  assert.match(cli.stdout, /\nFAIL files replaced at init: not run: docaxioms.json has an invalid setting \(init\)/);
});

inProject("a new project has nothing for the owner to confirm, whatever its folders", async ({ root, run }) => {
  init(root, null, { docs: "handbook", core: "spec/docaxioms" });
  const out = await run();
  assert.deepEqual([out.failing, out.pending, out.recorded, out.inferred], [[], [], { count: 0, by: [] }, undefined]);
});

inProject("autonomy above direct is listed against a template without it; direct, written or not, is not", async (project) => {
  init(project.root, null);
  for (const value of [undefined, "direct"]) assert.deepEqual(await pendingAfter(project, (p) => { p.autonomy = value; }), []);
  for (const value of ["balanced", "delegated"]) {
    assert.deepEqual(await pendingAfter(project, (p) => { p.autonomy = value; }), [{ set: "autonomy", now: value }]);
  }
  // A value docaxioms does not know is an invalid setting, not a mode: it is not taken for direct without a word.
  project.set((p) => { p.autonomy = "Balanced"; });
  const out = await project.run();
  assert.match(out.failing.map((one) => one.message).join("\n"), /autonomy must be one of "direct", "balanced" or "delegated"/);
  // It leaves the comparison with the template unknown, rather than read as direct.
  assert.deepEqual([out.pending, out.recorded], [null, null]);
});

inProject("what is looser than the template is listed, and what is stricter is not", async (project) => {
  init(project.root, null);
  assert.deepEqual(await pendingAfter(project, (p) => {
    p.card.maxLines = 30;
    p.budgets[0].maxChars = 5000;
    p.entries.splice(1, 1);
    p.codeExtensions = [".js"];
    p.pathPrefixes = ["docs/", "src/"];
    p.commands = [{ prefix: "npm run ", list: ["test"] }];
    p.evolutionary = { phrases: ["used to"] };
    p.research.openUntil = "## Later";
    p.log = ["docs/log.md"];
    delete p.garden;
  }), [{ set: "entries", template: "README.md", now: null }]);

  assert.deepEqual(await pendingAfter(project, (p) => {
    p.entries = ["AGENTS.md", "README.md", "docs/README.md", "NOTES.md"];
    p.card.maxLines = 60;
    delete p.card.maxChars;
    p.reachable = "^docs/";
    p.ignore = ["vendor"];
    p.gonePaths = ["docs/old.md"];
    p.pathPrefixes = [];
    p.pathExempt = "^x";
    p.codeDocExempt = "^y";
    p.decisions.citeExempt = "^z";
    p.decisions.landedSection = "## Landed";
    p.garden = { exempt: ["CLAUDE.md", "docs/api.md"] };
    p.history.base = "HEAD";
    p.log = ["docs/log.md", "docs/notes/*.md"];
    delete p.research;
  }), [
    { set: "card.maxLines", template: 45, now: 60 },
    { set: "card.maxChars", template: 4000, now: null },
    { set: "ignore", now: "vendor" },
    { set: "gonePaths", now: "docs/old.md" },
    { set: "garden.exempt", now: "docs/api.md" },
    { set: "pathExempt", now: "^x" },
    { set: "codeDocExempt", now: "^y" },
    { set: "decisions.citeExempt", now: "^z" },
    { set: "decisions.landedSection", now: "## Landed" },
    { set: "entries", template: null, now: "NOTES.md" },
    { set: "pathPrefixes", template: "docs/", now: null },
    { set: "reachable", template: "(^|/)docs/", now: "^docs/" },
    { set: "log", template: ["docs/log.md"], now: ["docs/log.md", "docs/notes/*.md"] },
    { set: "research", template: { dir: "docs/research", items: "docs/plan.md" }, now: null },
    { set: "history.base", template: "origin/main", now: "HEAD" },
  ]);
});

inProject("a template budget holds when one rule over the same files is at least as strict", async (project) => {
  init(project.root, null);
  const [agents, bridge] = ["**/AGENTS.md", "**/CLAUDE.md"];
  const template = { maxLines: 100, maxChars: 6000 };
  const after = (budgets) => pendingAfter(project, (p) => { p.budgets = budgets; });
  // Split, and one of them stricter than the template: nothing. More rules never loosen it.
  assert.deepEqual(await after([
    { files: agents, maxLines: 80, maxChars: 6000 },
    { files: [bridge], maxLines: 10, maxChars: 500 },
    { files: agents, maxLines: 900, exempt: "AGENTS.md" },
    { files: "docs/**", maxLines: 300 },
  ]), []);
  // No rule over the same files, in whatever words.
  assert.deepEqual(await after([{ files: "AGENTS.md", maxLines: 100, maxChars: 6000 }, { files: bridge, ...template }]), [
    { set: "budgets", files: agents, template, now: null },
  ]);
  // One rule: each looser part of it.
  assert.deepEqual(await after([{ files: [agents, bridge], maxLines: 120, exempt: ["sub/AGENTS.md"] }]), [
    { set: "budgets.maxLines", files: agents, template: 100, now: 120 },
    { set: "budgets.maxChars", files: agents, template: 6000, now: null },
    { set: "budgets.exempt", files: agents, now: "sub/AGENTS.md" },
    { set: "budgets.maxLines", files: bridge, template: 100, now: 120 },
    { set: "budgets.maxChars", files: bridge, template: 6000, now: null },
    { set: "budgets.exempt", files: bridge, now: "sub/AGENTS.md" },
  ]);
  // Several, none as strict alone: all of them, in one order however they are written.
  const two = [{ files: agents, maxLines: 100 }, { files: agents, maxChars: 6000 }, { files: bridge, ...template }];
  const one = await after(two);
  assert.deepEqual(one, [{
    set: "budgets", files: agents, template,
    now: [{ files: [agents], maxChars: 6000 }, { files: [agents], maxLines: 100 }],
  }]);
  assert.deepEqual(await after([two[1], two[0], two[2]]), one);
});

inProject("a template upgrade keeps confirmations for unchanged settings, including removed budgets and roles", async ({ root, read, write, run, set }) => {
  init(root, null);
  set((p) => {
    p.card.maxLines = 60;
    delete p.budgets;
    p.reachable = "^docs/";
    delete p.research;
  });
  const { pending } = await run();
  assert.deepEqual([...new Set(pending.map((line) => JSON.parse(line).set))].sort(), ["budgets", "card.maxLines", "reachable", "research"]);
  const old = pending.map((line) => {
    const one = JSON.parse(line);
    return JSON.stringify({ ...one, template: {
      "card.maxLines": 40, budgets: { maxLines: 90 }, reachable: "^old/", research: { dir: "old" },
    }[one.set] });
  });
  write("docs/decisions.md", `${read("docs/decisions.md").trimEnd()}\n| D-1 | Limits | Looser | active | [here](README.md#limits) | owner |\n`);
  write("docs/README.md", `${read("docs/README.md")}\n## Limits\n\nD-1 allows these.\n\n\`\`\`docaxioms-allow\n${old.join("\n")}\n\`\`\`\n`);
  assert.deepEqual((await run()).pending, []);
  set((p) => { p.card.maxLines = 61; });
  assert.deepEqual((await run()).pending.map(JSON.parse), [{ set: "card.maxLines", template: 45, now: 61 }]);
});

inProject("a confirmation is an active decision that links to a section holding the lines", async ({ root, read, write, run, set }) => {
  init(root, null);
  set((p) => { p.card.maxLines = 60; p.ignore = ["vendor"]; });
  const [card, ignore] = (await run()).pending;
  const table = read("docs/decisions.md");
  const block = (...lines) => `\`\`\`docaxioms-allow\n${lines.join("\n")}\n\`\`\`\n`;
  const decide = (status, link, body, file = "docs/allowed.md") => {
    write("docs/decisions.md", `${table.trimEnd()}\n| D-1 | Limits | Looser | ${status} | [here](${link}) |\n`);
    write(file, body);
  };
  write("docs/README.md", `${read("docs/README.md")}\n[allowed](allowed.md)\n`);
  const section = (lines) => `# Allowed\n\n## Limits\n\nD-1 allows these.\n\n${lines}`;
  const left = async () => {
    const { pending, recorded, failing } = await run();
    return { pending, recorded, failing: codes({ failing }) };
  };

  decide("active", "allowed.md#limits", section(block('{"set":"card.maxLines","now":60}')));
  assert.deepEqual((await left()).pending, [card, ignore]);

  // Keys in another order and spaces between them name the same thing.
  const respelt = `{ "now": 60, "template": 45, "set": "card.maxLines" }`;
  decide("active", "allowed.md#limits", section(block(respelt, "not json", "")));
  let out = await run();
  assert.deepEqual([out.pending, out.recorded], [[ignore], { count: 1, by: ["D-1"] }]);
  assert.match(out.notes.join("\n"), /D-1: .*not json/);
  assert.deepEqual(out.failing, []);

  for (const status of ["superseded by D-2", "withdrawn", "partly superseded (one by D-2)"]) {
    decide(status, "allowed.md#limits", section(block(card, ignore)));
    assert.deepEqual((await left()).pending, [card, ignore], status);
  }
  // No section named; another section of the same file; prose and other blocks.
  for (const [link, body] of [
    ["allowed.md", section(block(card, ignore))],
    ["allowed.md#limits", `${section("Nothing here.\n")}\n## Others\n\n${block(card, ignore)}`],
    ["allowed.md#limits", section(`\`${card}\`\n\n\`\`\`json\n${ignore}\n\`\`\`\n`)],
  ]) {
    decide("active", link, body);
    assert.deepEqual((await left()).pending, [card, ignore], body);
  }
  // History is a record, not what holds now.
  decide("active", "history/allowed.md#limits", `# Allowed\n\nOut of date.\n\n## Limits\n\nD-1.\n\n${block(card, ignore)}`, "docs/history/allowed.md");
  assert.deepEqual((await left()).pending, [card, ignore]);

  decide("active", "allowed.md#limits", section(block(card, ignore)));
  assert.deepEqual(await left(), { pending: [], recorded: { count: 2, by: ["D-1"] }, failing: [] });
  // A value that changed is confirmed again.
  set((p) => { p.card.maxLines = 61; });
  out = await run();
  assert.deepEqual(out.pending.map((line) => JSON.parse(line).now), [61]);
});

inProject("without a record of the documents folder, the one the decisions are in is taken, and said so", async ({ root, run, set }) => {
  init(root, null, { docs: "handbook" });
  set((p) => { delete p.init; });
  let out = await run();
  assert.deepEqual([out.inferred, out.pending], ["handbook", []]);
  set((p) => { p.decisions.file = "records.md"; });
  out = await run();
  assert.equal(out.inferred, "docs");
  assert.ok(out.pending.length);
  // A core folder named like the default documents folder does not stop the comparison.
  set((p) => { p.core.dir = "docs"; });
  assert.equal((await run()).inferred, "docs");
});

inProject("the command lists what the owner has to confirm without failing on it", async ({ root, set }) => {
  init(root, null);
  set((p) => { p.card.maxLines = 60; delete p.init; });
  const out = execFileSync("node", [CLI, "onboard", "--root", root], { encoding: "utf8" });
  // Without init's record, what was replaced is not known; it is not "nothing".
  assert.match(out, /^replaced at init: no record\n/);
  assert.match(out, /the documents folder was not recorded.*docs\//);
  assert.match(out, /owner to confirm: 1\n  \{"set":"card\.maxLines","template":45,"now":60\}\n/);
  assert.match(out, /status active[\s\S]*docaxioms-allow/);
  assert.match(out, /mechanical acceptance passed/);
});

// The root's CLAUDE.md is read line by line as written: a line is an import only when it is `@` and a path, and nothing else.
inProject("a line of the root CLAUDE.md is an import only as a whole", async ({ root, write, run }) => {
  init(root, null);
  for (const bridge of ['"@AGENTS.md"\n', "See @AGENTS.md.\n", "<!-- @AGENTS.md -->\n", "@AGENTS.md and more\n"]) {
    write("CLAUDE.md", bridge);
    assert.deepEqual(codes(await run()), ["bridge-form CLAUDE.md"], bridge);
  }
  write("CLAUDE.md", "@AGENTS.md#start\n");
  assert.deepEqual((await run()).failing, []);
});

inProject("an import is followed to the file it really is, and one that leads nowhere is reported", async ({ root, at, write, run }) => {
  init(root, null);
  write("docs/history/old.md", "# Old\n\nOut of date.\n");
  write("CLAUDE.md", "@AGENTS.md\n@../elsewhere.md\n@~/mine.md\n@~/.config\n");
  assert.deepEqual(codes(await run()), ["import-outside CLAUDE.md", "import-outside CLAUDE.md", "import-outside CLAUDE.md"]);
  if (process.platform === "win32") return;
  symlinkSync("docs/history/old.md", at("old.md"));
  symlinkSync("nowhere.md", at("broken.md"));
  write("CLAUDE.md", "@AGENTS.md\n@old.md\n@broken.md\n");
  assert.deepEqual(codes(await run()), ["import-history CLAUDE.md", "import-missing CLAUDE.md"]);
});

inProject("what is loaded in every session must be a file the check reads", async ({ root, at, write, read, run, set }) => {
  init(root, null);
  set((p) => { p.ignore = ["AGENTS.md"]; });
  assert.deepEqual(codes(await run()), ["entry-unread AGENTS.md"]);
  set((p) => { delete p.ignore; });
  execFileSync("git", ["init", "-q"], { cwd: root });
  write(".gitignore", "CLAUDE.md\n");
  assert.deepEqual(codes(await run()), ["bridge-unread CLAUDE.md"]);
  write(".gitignore", "");
  write("docs/history/old.md", "# Old\n\nOut of date.\n");
  write("sub/claude.md", "@../docs/history/old.md\n");
  set((p) => { p.budgets.push({ files: "**/claude.md", maxLines: 100 }); });
  assert.deepEqual(codes(await run()), ["agent-file-name sub/claude.md", "import-history sub/claude.md"]);
  if (process.platform === "win32") return;
  rmSync(at("sub/claude.md"));
  write("docs/entry.md", read("AGENTS.md").replace(/\]\(/g, "](../"));
  rmSync(at("AGENTS.md"));
  symlinkSync("docs/entry.md", at("AGENTS.md"));
  assert.ok(codes(await run()).includes("entry-unread AGENTS.md"));
});

inProject("a retired file must be one the check reads, and nothing current leads to it however it is written", async ({ root, at, write, read, run, set }) => {
  write("CURRENT.md", "# Ours\n");
  init(root, null);
  write("AGENTS.md", read("AGENTS.md").replace(/\*\*Read first\.\*\*[\s\S]*?\n\n(?:- .*\n)+\n/, ""));
  rmSync(at("CURRENT.project.md"));
  write("docs/history/onboarding/CURRENT.project.md", "# Ours\n\nOut of date.\n");
  assert.deepEqual((await run()).failing, []);
  set((p) => { p.ignore = ["docs/history/onboarding"]; });
  assert.deepEqual(codes(await run()), ["transition-unread docs/history/onboarding/CURRENT.project.md"]);
  set((p) => { delete p.ignore; });

  const index = read("docs/README.md");
  write("docs/notes.md", "# Notes\n\nAs before: @history/onboarding/CURRENT.project.md\n");
  write("docs/README.md", `${index}\n[notes](notes.md)\n`);
  assert.deepEqual(codes(await run()), ["import-history docs/notes.md"]);
  write("docs/notes.md", "# Notes\n");
  // Without the record of what was renamed, the archive is no more current.
  write("docs/README.md", `${index}\n[notes](notes.md) [old](history/onboarding/CURRENT.project.md)\n`);
  set((p) => { delete p.init.replaced; });
  assert.deepEqual(codes(await run()), ["archive-linked docs/README.md"]);
  // Another case of the name is the same file where the file system says so.
  write("docs/README.md", `${index}\n[notes](notes.md) [old](HISTORY/Onboarding/current.project.md)\n`);
  if (existsSync(at("DOCS/README.MD"))) assert.deepEqual(codes(await run()), ["archive-linked docs/README.md"]);
});

inProject("the specification stays pinned whole", async ({ root, run, set, profile }) => {
  init(root, null);
  const { core } = profile();
  set((p) => { delete p.core.version; });
  assert.deepEqual(codes(await run()), ["core-unpinned docaxioms.json"]);
  set((p) => { p.core = { ...core, files: { "AXIOMS.lock.md": core.files["AXIOMS.lock.md"] } }; });
  assert.ok(codes(await run()).includes("core-unpinned docaxioms.json"));
  set((p) => { delete p.core; p.ignore = ["docaxioms"]; });
  assert.ok(codes(await run()).includes("core-unpinned docaxioms.json"));
});

inProject("what the check could not compare is said", async ({ root, run }) => {
  init(root, null);
  assert.match((await run()).notes.join("\n"), /a history file .*no commit to compare with/);
});

inProject("a confirmation is read under the heading it links to, and no further", async ({ root, read, write, run, set }) => {
  init(root, null);
  set((p) => { p.card.maxLines = 60; });
  const [card] = (await run()).pending;
  const table = read("docs/decisions.md");
  write("docs/README.md", `${read("docs/README.md")}\n[allowed](allowed.md)\n`);
  const block = (line) => `\`\`\`docaxioms-allow\n${line}\n\`\`\`\n`;
  const decide = async (body, link = "allowed.md#allowed") => {
    write("docs/decisions.md", `${table.trimEnd()}\n| D-1 | Limits | Looser | active | [here](${link}) |\n`);
    write("docs/allowed.md", body);
    return run();
  };
  // A block under a lower heading belongs to that heading, here one of a decision since withdrawn.
  let out = await decide(`# Allowed\n\nD-1 is about something else.\n\n## Before\n\nD-2, withdrawn.\n\n${block(card)}`);
  assert.deepEqual(out.pending, [card]);
  // In a list item too, a block is read as it stands in the document.
  out = await decide(`# Allowed\n\n1. D-1 allows:\n\n    \`\`\`docaxioms-allow\n    ${card}\n    \`\`\`\n`);
  assert.deepEqual(out.pending, []);
  out = await decide(`# Notes\n\n<a id="allowed"></a>D-1 allows this:\n\n${block(card)}`);
  assert.deepEqual(out.pending, [card]);
  assert.match(out.notes.join("\n"), /D-1: .*not a heading/);
  out = await decide(`# Allowed\n\nD-1.\n\n${block('"card.maxLines"')}`);
  assert.match(out.notes.join("\n"), /D-1: .*not a line onboard prints/);
});

inProject("the recorded documents folder is used however the core has moved", async ({ root, run, set }) => {
  init(root, null);
  set((p) => { p.core.dir = "docs/spec"; });
  assert.equal((await run()).inferred, undefined);
});

// A link to a folder of the project, for a second way to write a path. Not on Windows, where links need a right.
const alias = (at, name, target) => symlinkSync(target, at(name));
const posix = process.platform === "win32" ? test.skip : inProject;

posix("a path is the file it leads to, however it is written", async ({ root, at, read, write, run, set }) => {
  init(root, null);
  alias(at, "spec", "docaxioms");
  write("AGENTS.md", read("AGENTS.md").replaceAll("](docaxioms/", "](spec/"));
  write("notes/one.md", "# One\n");
  alias(at, "also", "notes");
  alias(at, "seen", "docs");
  write("docs/README.md", `${read("docs/README.md")}\n[one](../also/one.md) [allowed](allowed.md)\n`);
  set((p) => { p.card.maxLines = 60; });
  const [card] = (await run()).pending;
  write("docs/allowed.md", `# Allowed\n\n## Limits\n\nD-1 allows.\n\n\`\`\`docaxioms-allow\n${card}\n\`\`\`\n`);
  write("docs/decisions.md", `${read("docs/decisions.md").trimEnd()}\n| D-1 | Limits | Looser | active | [here](../seen/allowed.md#limits) |\n`);
  const whole = `${root}-alias`;
  symlinkSync(root, whole);
  try {
    write("CLAUDE.md", `@${whole}/AGENTS.md\n`);
    const out = await run();
    assert.deepEqual([out.failing, out.recorded], [[], { count: 1, by: ["D-1"] }]);
  } finally {
    rmSync(whole);
  }
});


inProject("what is not a file is not read, and an entry the check skips is said so", async ({ root, at, write, run }) => {
  init(root, null);
  mkdirSync(at("folder.md"));
  write("CLAUDE.md", "@AGENTS.md\n@folder.md\n");
  write("sub/AGENTS.MD", "# Sub\n");
  assert.deepEqual(codes(await run()), ["agent-file-name sub/AGENTS.MD", "import-missing CLAUDE.md"]);
  rmSync(at("sub"), { recursive: true });
  rmSync(at("CLAUDE.md"));
  mkdirSync(at("CLAUDE.md"));
  assert.deepEqual(codes(await run()), ["bridge-import CLAUDE.md", "bridge-unread CLAUDE.md"]);
});

inProject("a root CLAUDE.md in other letters is one file", async ({ root, at, write, run }) => {
  init(root, null);
  rmSync(at("CLAUDE.md"));
  write("claude.md", "@AGENTS.md\n@missing.md\n");
  assert.deepEqual(codes(await run()), ["agent-file-name claude.md", "import-missing claude.md"]);
});

inProject("a decision that no longer holds may still link to what was retired", async ({ root, read, write, run }) => {
  init(root, null);
  write("docs/history/onboarding/old.md", "# Old\n\nOut of date.\n");
  const table = read("docs/decisions.md").trimEnd();
  const decide = (status) => write("docs/decisions.md", `${table}\n| D-1 | Old | [then](history/onboarding/old.md) | ${status} | [here](history/onboarding/old.md) |\n`);
  for (const status of ["superseded by D-2", "withdrawn (later, not wanted)"]) {
    decide(status);
    assert.deepEqual(codes(await run()).filter((one) => one.startsWith("archive")), [], status);
  }
  decide("partly superseded (one by D-2)");
  assert.deepEqual(codes(await run()).filter((one) => one.startsWith("archive")), ["archive-linked docs/decisions.md", "archive-linked docs/decisions.md"]);
});

inProject("a confirmation block ends with what holds its heading, and one not read is said so", async ({ root, read, write, run, set }) => {
  init(root, null);
  set((p) => { p.card.maxLines = 60; });
  const [card] = (await run()).pending;
  const block = `\`\`\`docaxioms-allow\n${card}\n\`\`\`\n`;
  write("docs/README.md", `${read("docs/README.md")}\n[allowed](allowed.md)\n`);
  write("docs/decisions.md", `${read("docs/decisions.md").trimEnd()}\n| D-1 | Limits | Looser | active | [here](allowed.md#limits) |\n`);
  write("docs/allowed.md", `# Allowed\n\n> ## Limits\n>\n> D-1 allows.\n\nOther things.\n\n${block}`);
  assert.equal((await run()).recorded.count, 0);
  write("docs/allowed.md", `# Allowed\n\n## Limits\n\n${block}\n### Why\n\nD-1.\n`);
  const out = await run();
  assert.equal(out.recorded.count, 0);
  assert.match(out.notes.join("\n"), /D-1: .*not read/);
});

test("onboard --guide prints the guide, also where nothing is set up", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-"));
  try {
    const guide = spawnSync("node", [CLI, "onboard", "--guide"], { cwd: root, encoding: "utf8" });
    assert.equal(guide.status, 0);
    assert.match(guide.stdout, /^# Move a project to docaxioms\n/);
    assert.deepEqual(readdirSync(root), []);
    assert.equal(spawnSync("node", [CLI, "onboard", "--guide", "--root", "."], { cwd: root }).status, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

inProject("the guide shows a confirmation as onboard reads it", async ({ root, read, write, run, set }) => {
  init(root, null);
  const guide = execFileSync("node", [CLI, "onboard", "--guide"], { encoding: "utf8" });
  const example = /```docaxioms-allow\n([\s\S]*?)```/.exec(guide)?.[1];
  set((p) => { p.card.maxLines = 60; });
  assert.equal(example, `${(await run()).pending.join("\n")}\n`);
  write("docs/README.md", `${read("docs/README.md")}\n[allowed](allowed.md)\n`);
  write("docs/allowed.md", `# Allowed\n\n## Limits\n\nD-1.\n\n\`\`\`docaxioms-allow\n${example}\`\`\`\n`);
  write("docs/decisions.md", `${read("docs/decisions.md").trimEnd()}\n| D-1 | Limits | Looser | active | [here](allowed.md#limits) |\n`);
  assert.deepEqual([(await run()).recorded.count, (await run()).pending], [1, []]);
});



inProject("an import that leaves the project's folder and comes back is one of its files", async ({ root, at, write, run }) => {
  init(root, null);
  write("CLAUDE.md", `@../${basename(root)}/AGENTS.md\n`);
  assert.deepEqual((await run()).failing, []);
  write("CLAUDE.md", `@AGENTS.md\n@../${basename(root)}/missing.md\n@../elsewhere/missing.md\n`);
  assert.deepEqual(codes(await run()), ["import-missing CLAUDE.md", "import-outside CLAUDE.md"]);
  if (process.platform === "win32") return;
  const whole = `${root}-alias`;
  symlinkSync(root, whole);
  try {
    write("CLAUDE.md", `@AGENTS.md\n@${whole}/missing.md\n@/nowhere/missing.md\n`);
    assert.deepEqual(codes(await run()), ["import-missing CLAUDE.md", "import-outside CLAUDE.md"]);
  } finally {
    rmSync(whole);
  }
});

inProject("a record in the decisions table may name what was retired, also as an import", async ({ root, read, write, run, set }) => {
  init(root, null);
  write("docs/history/onboarding/old.md", "# Old\n\nOut of date.\n");
  const table = read("docs/decisions.md").trimEnd();
  const archive = async () => codes(await run()).filter((one) => one.startsWith("archive") || one.startsWith("import"));
  write("docs/decisions.md", `${table}\n| D-1 | Old | Load @history/onboarding/old.md first | withdrawn (later) | - |\n`);
  assert.deepEqual(await archive(), []);
  write("docs/decisions.md", `${table}\n| D-1 | Old | Load @history/onboarding/old.md first | active | - |\n`);
  assert.deepEqual(await archive(), ["import-history docs/decisions.md"]);
  // Rows from before the table had a status are records too.
  set((p) => { p.decisions.landedSection = "## Landed"; });
  write("docs/decisions.md", `# Decisions\n\n| Id | What |\n|---|---|\n| D-1 | [then](history/onboarding/old.md) |\n\n## Landed\n`);
  assert.deepEqual(await archive(), []);
});

inProject("a retired file is retired however the disk spells its name", async ({ root, at, write, run }) => {
  write("CURRENT.md", "# Ours\n");
  init(root, null);
  write("docs/history/onboarding/CURRENT.Project.md", "# Ours\n\nOut of date.\n");
  rmSync(at("CURRENT.project.md"));
  // Only a disk that ignores case gives the same file for both names.
  const same = existsSync(at("docs/history/onboarding/CURRENT.project.md"));
  assert.equal((await run()).replaced[0].state, same ? "retired" : "gone");
});

posix("a path the profile gives a role is written as the disk has it", async ({ root, at, write, run, set }) => {
  init(root, null);
  const roles = async () => (await run()).failing.filter((one) => one.code === "profile-path").map((one) => one.message.split(" names ")[1].split(",")[0]).sort();
  assert.deepEqual(await roles(), []);
  alias(at, "seen", "docs");
  set((p) => { p.log = ["./seen/log.md", "docs/notes/*.md", "docs/none.md"]; p.card.file = "seen/../CURRENT.md"; p.decisions.file = "seen/decisions.md"; });
  assert.deepEqual(await roles(), ["seen/decisions.md as decisions.file", "seen/log.md as log"]);
  set((p) => { p.log = "docs/log.md"; p.decisions.file = "docs/decisions.md"; p.card.file = "CURRENT.md"; });
  rmSync(at("docs/history"), { recursive: true });
  write("attic/old.md", "# Old\n\nOut of date.\n");
  alias(at, "docs/history", "../attic");
  renameSync(at("docaxioms"), at("spec"));
  alias(at, "docaxioms", "spec");
  assert.deepEqual(await roles(), ["docaxioms as core.dir", "docs/history as history.dir"]);
});

inProject("a retired file must be one the history checks hold", async ({ root, at, write, run }) => {
  write("CURRENT.md", "# Ours\n");
  init(root, null);
  write("docs/history/onboarding/CURRENT.project.MD", "# Ours\n");
  rmSync(at("CURRENT.project.md"));
  const same = existsSync(at("docs/history/onboarding/CURRENT.project.md"));
  assert.equal((await run()).replaced[0].state, same ? "unread" : "gone");
});

inProject("a record row is passed over without changing what the rows around it say", async ({ root, write, read, run }) => {
  init(root, null);
  write("docs/history/onboarding/old.md", "# Old\n\nOut of date.\n");
  write("docs/decisions.md", `${read("docs/decisions.md").trimEnd()}
| D-1 | A | \` | active | - |
| D-2 | Old | text | withdrawn (later) | - |
| D-3 | B | @history/onboarding/old.md \` | active | - |
`);
  assert.deepEqual(codes(await run()).filter((one) => one.startsWith("archive")), []);
});

inProject("the imports of a CLAUDE.md in other letters are read at once", async ({ root, write, run }) => {
  init(root, null);
  write("sub/CLAUDE.MD", "@missing.md\n");
  assert.deepEqual(codes(await run()), ["agent-file-name sub/CLAUDE.MD", "import-missing sub/CLAUDE.MD"]);
});

inProject("a record row is passed over by the lines its imports are on, the text read as it is", async ({ root, write, read, run }) => {
  init(root, null);
  write("docs/history/onboarding/old.md", "# Old\n\nOut of date.\n");
  write("docs/decisions.md", `${read("docs/decisions.md").trimEnd()}
| D-1 | A | <x@ foo=" | withdrawn (later) | - |
| D-2 | B | @history/onboarding/old.md "> | active | - |
`);
  assert.deepEqual(codes(await run()).filter((one) => one.startsWith("import")), ["import-history docs/decisions.md"]);
});

posix("the files the profile names are written as the disk has them, entries too", async ({ root, at, run, set }) => {
  init(root, null);
  alias(at, "seen", "docs");
  set((p) => { p.entries = ["AGENTS.md", "seen/README.md"]; });
  assert.ok((await run()).failing.some((one) => one.code === "profile-path" && one.message.includes("seen/README.md as entries")));
});

inProject("a root CLAUDE.md in any letters must import the entry, and an agent file in other letters is to be renamed", async ({ root, at, write, run }) => {
  init(root, null);
  rmSync(at("CLAUDE.md"));
  write("claude.md", "Use tabs.\n");
  write("sub/agents.md", "# Sub\n");
  const out = await run();
  assert.deepEqual(codes(out), ["agent-file-name claude.md", "agent-file-name sub/agents.md", "bridge-form claude.md"]);
  assert.match(out.failing.find((one) => one.file === "sub/agents.md").message, /rename it to AGENTS\.md/);
});

// The checks of `@` imports are docaxioms' own: a thin bridge, no import in an entry, and a literal scan of the rest.
inProject("a root CLAUDE.md holds only import lines, and one of them leads straight to the entry", async ({ root, write, read, run }) => {
  init(root, null);
  write("docs/bridge.md", "# Bridge\n\n@../AGENTS.md\n");
  write("docs/README.md", `${read("docs/README.md")}\n[bridge](bridge.md)\n`);
  const found = async (bridge) => {
    write("CLAUDE.md", bridge);
    return codes(await run());
  };
  // Through another file it is not straight to the entry: imports are not followed.
  assert.deepEqual(await found("@docs/bridge.md\n"), ["bridge-import CLAUDE.md"]);
  assert.deepEqual(await found("@AGENTS.md\n\nUse tabs.\n"), ["bridge-form CLAUDE.md"]);
  assert.deepEqual(await found("Read AGENTS.md first.\n"), ["bridge-form CLAUDE.md"]);
  assert.deepEqual(await found("\n"), ["bridge-import CLAUDE.md"]);
  assert.deepEqual(await found("  @AGENTS.md  \n\n"), []);
  // Every other line leads to a file still to be retired; one that names no file of the project is not an import of one.
  assert.deepEqual(await found("@AGENTS.md\n@~/.config/rules\n@alice\n"), ["bridge-target CLAUDE.md", "import-outside CLAUDE.md"]);
});

inProject("an entry links to documents and imports none", async ({ root, write, read, run }) => {
  init(root, null);
  const entry = read("AGENTS.md");
  write("AGENTS.md", `${entry}\nAlso @docs/plan.md and \`@docs/log.md\`.\n\n    @docs/log.md\n`);
  write("sub/AGENTS.md", "# Sub\n\n@../docs/README.md\n");
  write("sub/CLAUDE.md", "@AGENTS.md\n");
  assert.deepEqual(codes(await run()), ["entry-import AGENTS.md", "entry-import sub/AGENTS.md"]);
});

inProject("a CLAUDE.md in a subfolder imports only an AGENTS.md", async ({ root, write, run }) => {
  init(root, null);
  write("sub/AGENTS.md", "# Sub\n");
  write("sub/CLAUDE.md", "@AGENTS.md\n@../AGENTS.md\n");
  assert.deepEqual((await run()).failing, []);
  write("sub/CLAUDE.md", "@AGENTS.md\n@../docs/README.md\n");
  assert.deepEqual(codes(await run()), ["bridge-target sub/CLAUDE.md"]);
});

inProject("every current document is read for imports as written, with its code left out and nothing followed", async ({ root, write, read, run }) => {
  init(root, null);
  write("docs/history/old.md", "# Old\n\nOut of date.\n");
  write("docs/notes.md", [
    "# Notes", "",
    "@history/old.md", "Then @missing.md and @~/mine.md and @/nowhere/far.md", "",
    "Ask @alice about @types/node.", "",
    "```", "@history/old.md", "```", "",
    "    @history/old.md", "",
    "And `@history/old.md` here.", "",
  ].join("\n"));
  write("docs/README.md", `${read("docs/README.md")}\n[notes](notes.md)\n`);
  assert.deepEqual(codes(await run()), [
    "import-history docs/notes.md", "import-missing docs/notes.md", "import-outside docs/notes.md", "import-outside docs/notes.md",
  ]);
  // Records may name what is gone: the log whole, and the rows of decisions that no longer hold.
  write("docs/notes.md", "# Notes\n");
  write("docs/log.md", `${read("docs/log.md")}\nLoaded @history/old.md and @gone.md before.\n`);
  const table = read("docs/decisions.md").trimEnd();
  write("docs/decisions.md", `${table}\n| D-1 | Old | Load @gone.md | withdrawn (later) | - |\n`);
  assert.deepEqual((await run()).failing, []);
  // A row that still partly holds is read; the decision check has its own findings about this row.
  write("docs/decisions.md", `${table}\n| D-1 | Old | Load @gone.md | partly superseded (one by D-2) | - |\n`);
  assert.deepEqual(codes(await run()).filter((one) => one.startsWith("import")), ["import-missing docs/decisions.md"]);
});

inProject("an import is judged by the file on the disk, and each one is reported once", async ({ root, write, read, run, set }) => {
  init(root, null);
  write("docs/history/old.md", "# Old\n\nOut of date.\n");
  write("docs/README.md", `${read("docs/README.md")}\n[notes](notes.md)\n`);
  const found = async (notes) => {
    write("docs/notes.md", `# Notes\n\n${notes}\n`);
    return codes(await run());
  };
  // Code is left out without making a space: what follows it is not at the start of a word.
  assert.deepEqual(await found("Write `<user>`@example.md here."), []);
  // A path from a home folder leads out of the project, whatever it ends in.
  assert.deepEqual(await found("Read @~/.claude/rules first."), ["import-outside docs/notes.md"]);
  // The same import on two lines is one finding.
  assert.deepEqual(await found("@history/old.md\n\nAgain @history/old.md"), ["import-history docs/notes.md"]);
  // Comments and front matter are text as written.
  assert.deepEqual(await found("<!-- @history/old.md -->"), ["import-history docs/notes.md"]);
  write("docs/notes.md", "---\nsee: @history/old.md\n---\n\n# Notes\n");
  assert.deepEqual(codes(await run()), ["import-history docs/notes.md"]);
  // Only documents are read.
  write("docs/notes.md", "# Notes\n");
  write("docs/notes.txt", "@history/old.md\n");
  assert.deepEqual((await run()).failing, []);
  // A CLAUDE.md in a subfolder imports an AGENTS.md the check reads.
  write("hidden/AGENTS.md", "# Hidden\n");
  write("sub/AGENTS.md", "# Sub\n");
  write("sub/CLAUDE.md", "@../hidden/AGENTS.md\n");
  set((p) => { p.ignore = ["hidden"]; });
  assert.deepEqual(codes(await run()), ["bridge-target sub/CLAUDE.md"]);
});

inProject("a root CLAUDE.md is found in any letters, and one of prose is one finding", async ({ root, at, write, run, set }) => {
  init(root, null);
  write("CLAUDE.md", "@AGENTS.md\n@#top\n");
  assert.deepEqual(codes(await run()), ["bridge-form CLAUDE.md"]);
  write("CLAUDE.md", "Read AGENTS.md first.\n");
  assert.deepEqual(codes(await run()), ["bridge-form CLAUDE.md"]);
  rmSync(at("CLAUDE.md"));
  write("claude.md", "@AGENTS.md\n");
  set((p) => { p.ignore = ["claude.md"]; });
  assert.deepEqual(codes(await run()), ["bridge-unread claude.md"]);
});

inProject("a renamed CLAUDE.md is imported until it is retired, and an import of a file still to retire says so", async ({ root, at, read, write, run }) => {
  write("CLAUDE.md", "Use tabs.\n");
  write("AGENTS.md", "# Ours\n");
  init(root, null);
  assert.equal(read("CLAUDE.md"), "@AGENTS.md\n@CLAUDE.project.md\n");
  write("docs/notes.md", "# Notes\n\n@../AGENTS.project.md\n");
  write("docs/README.md", `${read("docs/README.md")}\n[notes](notes.md)\n`);
  write("AGENTS.md", `${read("AGENTS.md")}\n@AGENTS.project.md\n`);
  assert.deepEqual(codes(await run()), [
    "import-transition AGENTS.md", "import-transition docs/notes.md", "transition-left AGENTS.project.md", "transition-left CLAUDE.project.md",
  ]);
  write("AGENTS.md", read("AGENTS.md").replace(/\*\*Read first\.\*\*[\s\S]*?\n\n(?:- .*\n)+\n/, "").replace("\n@AGENTS.project.md\n", "\n"));
  write("docs/notes.md", "# Notes\n");
  for (const name of ["AGENTS.project.md", "CLAUDE.project.md"]) {
    mkdirSync(at("docs/history/onboarding"), { recursive: true });
    write(`docs/history/onboarding/${name}`, `${read(name)}\nOut of date.\n`);
    rmSync(at(name));
  }
  assert.deepEqual(codes(await run()), ["import-missing CLAUDE.md"]);
  write("CLAUDE.md", "@AGENTS.md\n");
  assert.deepEqual((await run()).failing, []);
});

inProject("a root CLAUDE.md gets one finding for each thing to fix", async ({ root, at, write, run }) => {
  init(root, null);
  write("docs/history/old.md", "# Old\n\nOut of date.\n");
  // Prose and an old import: both are said at once.
  write("CLAUDE.md", "# Claude\n@AGENTS.md\n@docs/history/old.md\n");
  assert.deepEqual(codes(await run()), ["bridge-form CLAUDE.md", "import-history CLAUDE.md"]);
  // A line that names no file is not called an import of one, and a retired file's line is to be removed.
  write("CLAUDE.md", "@AGENTS.md\n@alice\n@gone.md\n");
  const out = await run();
  assert.deepEqual(codes(out), ["bridge-target CLAUDE.md", "import-missing CLAUDE.md"]);
  assert.match(out.failing.find((one) => one.code === "bridge-target").message, /imports no file of the project/);
  assert.match(out.failing.find((one) => one.code === "import-missing").message, /remove the line$/);
  // With the entry gone, the line that imports it is right, and the others are still read.
  write("CLAUDE.md", "@AGENTS.md\n@gone.md\n");
  rmSync(at("AGENTS.md"));
  assert.deepEqual(codes(await run()).filter((one) => one.endsWith(" CLAUDE.md")), ["import-missing CLAUDE.md"]);
  write("CLAUDE.md", "@gone.md\n");
  assert.deepEqual(codes(await run()).filter((one) => one.endsWith(" CLAUDE.md")), ["bridge-import CLAUDE.md"]);
  // An entry that leads out of the project is unread, not missing from the bridge.
  if (process.platform !== "win32") {
    write("CLAUDE.md", "@AGENTS.md\n@gone.md\n");
    symlinkSync(join(tmpdir(), "nowhere-docaxioms.md"), at("AGENTS.md"));
    assert.deepEqual(codes(await run()).filter((one) => one.endsWith(" CLAUDE.md")), ["import-missing CLAUDE.md"]);
  }
});

inProject("an address is not a file, a home folder is outside however it is written, and a byte order mark moves nothing", async ({ root, write, read, run }) => {
  init(root, null);
  write("docs/history/old.md", "# Old\n\nOut of date.\n");
  write("docs/README.md", `${read("docs/README.md")}\n[notes](notes.md)\n`);
  write("docs/notes.md", "# Notes\n\nSee @https://example.com/a.md and @//host/b.md.\n");
  assert.deepEqual((await run()).failing, []);
  // One letter and a colon is a drive, not an address.
  write("docs/notes.md", "# Notes\n\nSee C:/x.md as @C:/outside/x.md\n");
  if (process.platform === "win32") assert.deepEqual(codes(await run()), ["import-outside docs/notes.md"]);
  else assert.deepEqual(codes(await run()), ["import-missing docs/notes.md"]);
  write("docs/notes.md", "# Notes\n\nSee @~alice/notes.md\n");
  assert.deepEqual(codes(await run()), ["import-outside docs/notes.md"]);
  write("docs/notes.md", "﻿# Notes\n\n@history/old.md `note`\n");
  assert.deepEqual(codes(await run()), ["import-history docs/notes.md"]);
});

inProject("a root CLAUDE.md that git and the disk spell in other letters is checked once", async ({ root, at, write, run }) => {
  init(root, null);
  write("docs/history/old.md", "# Old\n\nOut of date.\n");
  write("CLAUDE.md", "@AGENTS.md\n@docs/history/old.md\n");
  execFileSync("git", ["init", "-q"], { cwd: root });
  execFileSync("git", ["add", "-A"], { cwd: root });
  renameSync(at("CLAUDE.md"), at("moving.md"));
  renameSync(at("moving.md"), at("claude.md"));
  const found = codes(await run()).filter((one) => one.startsWith("import"));
  assert.deepEqual(found, ["import-history claude.md"]);
});

inProject("a file with a colon in its name is a file before it is an address", async ({ root, write, read, run }) => {
  if (process.platform === "win32") return;
  init(root, null);
  write("notes:draft.md", "# Draft\n");
  write("AGENTS.md", `${read("AGENTS.md")}\n@notes:draft.md\n`);
  assert.ok(codes(await run()).includes("entry-import AGENTS.md"));
});

// Defect 28, onboard's side: an agent file that is a link is loaded as one, so it must be under a budget too.
inProject("an agent file that is a link is under a budget, by its own name", async ({ root, at, write, run, set }) => {
  if (process.platform === "win32") return;
  init(root, null);
  set((p) => { p.budgets = [{ files: ["**/AGENTS.md", "CLAUDE.md"], maxLines: 100 }]; });
  write("notes/rules.md", "# Rules\n");
  mkdirSync(at("sub"));
  symlinkSync("../notes/rules.md", at("sub/CLAUDE.md"));
  const budgetCodes = async () => codes(await run()).filter((one) => one.startsWith("agent-file"));
  assert.deepEqual(await budgetCodes(), ["agent-file-unbudgeted sub/CLAUDE.md"]);
  rmSync(at("sub/CLAUDE.md"));
  symlinkSync("../notes/rules.md", at("sub/agents.md"));
  assert.deepEqual(await budgetCodes(), ["agent-file-name sub/agents.md"]);
});

inProject("an agent file that links to another is named as a tool looks for it, and measured once", async ({ root, at, write, run, set }) => {
  if (process.platform === "win32") return;
  init(root, null);
  set((p) => { p.budgets = [{ files: "**/AGENTS.md", maxLines: 100 }, { files: "**/CLAUDE.md", maxLines: 100 }]; });
  write("sub/AGENTS.md", "# Sub\n");
  symlinkSync("AGENTS.md", at("sub/claude.md"));
  assert.deepEqual(codes(await run()).filter((one) => one.startsWith("agent-file")), ["agent-file-name sub/claude.md"]);
  // It is measured as the file it leads to, so no rule for its own name is needed.
  set((p) => { p.budgets = [{ files: "**/AGENTS.md", maxLines: 100 }]; });
  assert.deepEqual(codes(await run()).filter((one) => one.startsWith("agent-file")), ["agent-file-name sub/claude.md", "agent-file-unbudgeted CLAUDE.md"]);
});

// On a disk that ignores case, git may record an agent file in other letters than the disk has. The name a tool finds is
// the disk's: onboard asks for that file to be renamed, not for the profile to follow the wrong letters (A3, M4).
test("an agent file named in other letters on disk than in git is renamed, whatever git records", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-"));
  try {
    writeFileSync(join(root, "probe"), "");
    if (!existsSync(join(root, "PROBE"))) return t.skip("this disk tells case apart");
    rmSync(join(root, "probe"));
    init(root, null);
    execFileSync("git", ["init", "-q"], { cwd: root });
    execFileSync("git", ["add", "-A"], { cwd: root });
    const profile = () => JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8"));
    const recase = (from, to) => {
      renameSync(join(root, from), join(root, "moving"));
      renameSync(join(root, "moving"), join(root, to));
    };
    recase("CLAUDE.md", "claude.md");
    let out = await onboard(root, profile());
    assert.ok(out.failing.some((one) => one.code === "agent-file-name" && one.message.startsWith("claude.md:")), JSON.stringify(out.failing));
    recase("claude.md", "CLAUDE.md");
    recase("AGENTS.md", "agents.md");
    out = await onboard(root, profile());
    assert.ok(out.failing.some((one) => one.code === "agent-file-name" && one.message.startsWith("agents.md:")), JSON.stringify(out.failing));
    assert.ok(!out.failing.some((one) => one.code === "profile-path"), JSON.stringify(out.failing));
    // A finding names the file as the disk has it.
    assert.ok(out.failing.filter((one) => one.code === "agent-file-name").every((one) => one.file === "agents.md"), JSON.stringify(out.failing));
    // A right disk and a profile that names the entry in other letters: the profile is wrong, as for any path.
    recase("agents.md", "AGENTS.md");
    const wrong = { ...profile(), entries: profile().entries.map((one) => (one === "AGENTS.md" ? "agents.md" : one)) };
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify(wrong));
    out = await onboard(root, wrong);
    assert.ok(out.failing.some((one) => one.code === "profile-path" && one.message.includes("names agents.md as entries")), JSON.stringify(out.failing));
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify({ ...wrong, entries: profile().entries.map((one) => (one === "agents.md" ? "AGENTS.md" : one)) }));
    // The disk right and git in other letters: record the disk's name in git.
    recase("AGENTS.md", "agents.md");
    execFileSync("git", ["rm", "-q", "--cached", "AGENTS.md"], { cwd: root });
    execFileSync("git", ["add", "agents.md"], { cwd: root });
    recase("agents.md", "AGENTS.md");
    out = await onboard(root, profile());
    const recorded = out.failing.find((one) => one.code === "agent-file-name");
    assert.ok(recorded && recorded.file === "AGENTS.md" && recorded.message.includes("git rm --cached agents.md, then git add AGENTS.md"), JSON.stringify(out.failing));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// The name of an agent file is the disk's, and onboard does not guess it: two agent files whose names differ only in case
// are one too many, not one to rename onto the other (A6).
test("an agent file with a twin in other letters is not told to take its twin's name", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-"));
  try {
    init(root, null);
    const profile = JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8"));
    mkdirSync(join(root, "sub"));
    writeFileSync(join(root, "sub/AGENTS.md"), "# Sub\n");
    writeFileSync(join(root, "sub/agents.md"), "# Sub too\n");
    if (readdirSync(join(root, "sub")).length === 2) {
      const out = await onboard(root, profile);
      assert.deepEqual(out.failing.filter((one) => one.code === "agent-file-ambiguous").map((one) => one.file), ["sub/AGENTS.md"]);
      assert.ok(!out.failing.some((one) => one.code === "agent-file-name"), JSON.stringify(out.failing));
      // One that git leaves out is not a file of the project, so not a twin.
      writeFileSync(join(root, ".gitignore"), "sub/agents.md\n");
      execFileSync("git", ["init", "-q"], { cwd: root });
      execFileSync("git", ["add", "-A"], { cwd: root });
      const ignored = await onboard(root, profile);
      assert.ok(!ignored.failing.some((one) => one.code === "agent-file-ambiguous"), JSON.stringify(ignored.failing));
    }
    else t.skip("this disk does not tell case apart");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// In a git repository a folder can be entered but not listed: the name of an agent file in it is then not known (A6).
test("an agent file in a folder that cannot be listed is not given a guessed name", { skip: process.platform === "win32" || process.getuid?.() === 0 }, async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-"));
  try {
    init(root, null);
    mkdirSync(join(root, "sub"));
    writeFileSync(join(root, "sub/AGENTS.md"), "# Sub\n");
    execFileSync("git", ["init", "-q"], { cwd: root });
    execFileSync("git", ["add", "-A"], { cwd: root });
    chmodSync(join(root, "sub"), 0o111);
    const out = await onboard(root, JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")));
    chmodSync(join(root, "sub"), 0o755);
    assert.ok(out.failing.some((one) => one.code === "check-not-run" && one.message.startsWith("budgets: could not run: the folder of sub/AGENTS.md")), JSON.stringify(out.failing));
    assert.ok(!out.failing.some((one) => one.code === "agent-file-name"), JSON.stringify(out.failing));
  } finally {
    chmodSync(join(root, "sub"), 0o755);
    rmSync(root, { recursive: true, force: true });
  }
});

// W20: a folder moved into history with plain file moves and `git add -A` leaves behind what .gitignore matches: the
// base tracked it, the disk still holds it, and git no longer does. onboard names it; a move git records, or a file
// deleted outright, is not this.
inProject("a file the base tracked, now on disk where git ignores it, fails onboard", async ({ root, at, write, run, set }) => {
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
  init(root, null);
  set((p) => { p.history.base = "base"; });
  write(".gitignore", "*.log\n");
  write("docs/reviews/run.log", "a run\n");
  write("docs/reviews/kept.log", "kept\n");
  write("docs/reviews/gone.log", "gone\n");
  // The same text as a file git still tracks after the move: lost all the same.
  write("docs/reviews/copy.log", "kept\n");
  git("init", "-q");
  git("add", "-A");
  git("add", "-f", "docs/reviews/run.log", "docs/reviews/kept.log", "docs/reviews/gone.log", "docs/reviews/copy.log");
  git("commit", "-qm", "base");
  git("branch", "base");
  // A step that could not run is not "nothing found".
  const lost = async () => (await run()).failing.filter((one) => one.code === "untracked" || one.code === "check-not-run");
  assert.deepEqual(await lost(), []);
  // Moved by git: still tracked. Deleted: not on disk. Moved by the file system and added: ignored, so no longer tracked.
  mkdirSync(at("docs/history/reviews"), { recursive: true });
  git("mv", "docs/reviews/kept.log", "docs/history/reviews/kept.log");
  git("rm", "-q", "docs/reviews/gone.log");
  renameSync(at("docs/reviews/run.log"), at("docs/history/reviews/run.log"));
  renameSync(at("docs/reviews/copy.log"), at("docs/history/reviews/copy.log"));
  git("add", "-A");
  const found = await lost();
  assert.deepEqual(found.map((one) => one.file).sort(), ["docs/history/reviews/copy.log", "docs/history/reviews/run.log"]);
  assert.match(found.find((one) => one.file.endsWith("run.log")).message, /holds what docs\/reviews\/run\.log held/);
  // Committed, the same.
  git("commit", "-qm", "move");
  assert.deepEqual((await lost()).map((one) => one.file).sort(), ["docs/history/reviews/copy.log", "docs/history/reviews/run.log"]);
  // Added after all: nothing to report.
  git("add", "-f", "docs/history/reviews/run.log", "docs/history/reviews/copy.log");
  assert.deepEqual(await lost(), []);
  // An ignored file with the name of one that is gone, but other text, is not that file.
  writeFileSync(at("docs/history/reviews/gone.log"), "other\n");
  assert.deepEqual(await lost(), []);
});

// The first real project (2026-12-23) moved its pinned core to another folder, and the installed package holds the same files.
inProject("a file that git moved is not lost because an ignored folder holds a copy of it, and one of two that were alike still is", async ({ root, at, write, run, set }) => {
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
  init(root, null);
  set((p) => { p.history.base = "base"; });
  write(".gitignore", "node_modules/\n");
  write("old/LICENSE", "terms\n");
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "base");
  git("branch", "base");
  const lost = async () => (await run()).failing.filter((one) => one.code === "untracked" || one.code === "check-not-run").map((one) => one.file);
  write("node_modules/pkg/LICENSE", "terms\n");
  mkdirSync(at("new"));
  git("mv", "old/LICENSE", "new/LICENSE");
  assert.deepEqual(await lost(), []);
  // Two alike in the base, and git tracks a new place of only one. A place that the base had already is no new one.
  git("mv", "new/LICENSE", "old/LICENSE");
  write("other/LICENSE", "terms\n");
  write("kept/LICENSE", "terms\n");
  git("add", "-A");
  git("commit", "-qm", "two more");
  git("branch", "-f", "base");
  mkdirSync(at("new"), { recursive: true });
  git("mv", "old/LICENSE", "new/LICENSE");
  git("rm", "-q", "other/LICENSE");
  assert.deepEqual(await lost(), ["node_modules/pkg/LICENSE"]);
  // Moved to a path where the base had another text: that is a new place too.
  git("reset", "-q", "--hard");
  write("other/LICENSE", "other terms\n");
  git("add", "-A");
  git("commit", "-qm", "another text");
  git("branch", "-f", "base");
  git("mv", "-f", "old/LICENSE", "other/LICENSE");
  assert.deepEqual(await lost(), []);
});

// The same, for a project in a folder of its repository: paths are the project's, and a file of the same name at the
// top of the repository, with other text, is not read in its place.
test("a file the base tracked, now ignored on disk, fails onboard in a project inside a repository", async () => {
  const top = mkdtempSync(join(tmpdir(), "docaxioms-"));
  const root = join(top, "app");
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
  const write = (file, text) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  try {
    mkdirSync(root);
    execFileSync("git", ["init", "-q"], { cwd: top });
    init(root, null);
    const profile = JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8"));
    profile.history.base = "base";
    write("docaxioms.json", JSON.stringify(profile));
    write(".gitignore", "*.log\n");
    write("docs/reviews/run.log", "a run\n");
    writeFileSync(join(top, "run.log"), "not the run\n");
    mkdirSync(join(top, "docs/history/reviews"), { recursive: true });
    writeFileSync(join(top, "docs/history/reviews/run.log"), "not the run\n");
    git("add", "-A");
    git("add", "-f", "docs/reviews/run.log");
    git("commit", "-qm", "base");
    git("branch", "base");
    mkdirSync(join(root, "docs/history/reviews"), { recursive: true });
    renameSync(join(root, "docs/reviews/run.log"), join(root, "docs/history/reviews/run.log"));
    git("add", "-A");
    const found = (await onboard(root, JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")))).failing
      .filter((one) => one.code === "untracked" || one.code === "check-not-run");
    assert.deepEqual(found.map((one) => `${one.code} ${one.file}`), ["untracked docs/history/reviews/run.log"]);
    // With nothing of that name at the top of the repository, the same: the file is read from the project's folder.
    rmSync(join(top, "docs"), { recursive: true });
    const again = (await onboard(root, JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")))).failing
      .filter((one) => one.code === "untracked" || one.code === "check-not-run");
    assert.deepEqual(again.map((one) => `${one.code} ${one.file}`), ["untracked docs/history/reviews/run.log"]);
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
});
