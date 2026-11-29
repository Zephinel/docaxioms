// onboard: read-only mechanical acceptance of a project's move to docaxioms.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { init } from "../src/manage.mjs";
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
