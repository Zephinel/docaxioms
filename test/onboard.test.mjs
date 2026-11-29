// onboard: read-only mechanical acceptance of a project's move to docaxioms.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { init, templateProfile } from "../src/manage.mjs";
import { onboard } from "../src/onboard.mjs";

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
  write("AGENTS.md", entry.replace("docaxioms/GUIDE.md)", "docs/README.md)"));
  assert.deepEqual(codes(await run()), ["entry-specification AGENTS.md"]);
  write("AGENTS.md", entry);

  write("CLAUDE.md", "Read AGENTS.md first.\n");
  assert.deepEqual(codes(await run()), ["bridge-import CLAUDE.md"]);

  // Through another import it loads too; in code, and as a person's name, `@` imports nothing.
  write("CLAUDE.md", "@docs/bridge.md\n\n`@docs/history/no.md` and ask @alice or a@b.md.\n\n```\n@docs/history/no.md\n```\n");
  write("docs/bridge.md", "# Bridge\n\nSee @../AGENTS.md.\n");
  write("docs/README.md", `${read("docs/README.md")}\n[bridge](bridge.md)\n`);
  assert.deepEqual((await run()).failing, []);

  write("docs/history/old.md", "# Old\n\nOut of date.\n");
  write("frontend/CLAUDE.md", "@../docs/history/old.md\n@missing.md\n");
  write("docs/bridge.md", "# Bridge\n\n@../AGENTS.md @history/old.md\n");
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
  assert.deepEqual(codes(await run()), ["agent-file-unbudgeted sub/agents.md"]);
  set((p) => { p.budgets = [{ files: "**/AGENTS.md", maxLines: 100, exempt: "AGENTS.md" }]; });
  assert.deepEqual(codes(await run()), [
    "agent-file-unbudgeted AGENTS.md",
    "agent-file-unbudgeted CLAUDE.md",
    "agent-file-unbudgeted sub/CLAUDE.md",
    "agent-file-unbudgeted sub/agents.md",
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

inProject("a CLAUDE.md that is a link is read where it leads, and an import into history is followed no further", async ({ root, at, write, run, set }) => {
  init(root, null);
  write("docs/history/old.md", "# Old\n\nOut of date. @gone.md\n");
  write("shared.md", "@docs/history/old.md\n");
  write("docs/README.md", "# Index\n\n[plan](plan.md) [decisions](decisions.md) [log](log.md) [shared](../shared.md)\n");
  if (process.platform !== "win32") {
    rmSync(at("CLAUDE.md"));
    symlinkSync("shared.md", at("CLAUDE.md"));
    assert.deepEqual(codes(await run()), ["bridge-import CLAUDE.md", "import-history CLAUDE.md"]);
    rmSync(at("CLAUDE.md"));
    symlinkSync("AGENTS.md", at("CLAUDE.md"));
    assert.deepEqual((await run()).failing, []);
  }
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

inProject("a new project has nothing for the owner to confirm, whatever its folders", async ({ root, run }) => {
  init(root, null, { docs: "handbook", core: "spec/docaxioms" });
  const out = await run();
  assert.deepEqual([out.pending, out.recorded, out.notes, out.inferred], [[], { count: 0, by: [] }, [], undefined]);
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
