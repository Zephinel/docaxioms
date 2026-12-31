// The machine-readable result of `check --json`: a stable code for each finding, its file and line where it has one,
// and for each check the number of objects it looked at, so that a check that looked at nothing can be seen (A6).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";

const FILES = {
  "law/LAW.md": "changed\n",
  "src/a.py": "# ADR-9 design 4.2 docs/gone.md\nx = 1\n",
  "README.md": "# p\n\n[d](docs/design.md) [n](docs/plan.md)\n\n[gone](docs/gone.md)\n[out](../out.md) [anchor](docs/design.md#nope)\n\nSee `src/b.py` and run `make deploy`.\nIt used to work.\n",
  "docs/design.md": "# Design\n\n<!-- pin: src/a.py#L2@000000000000 -->\n\n<!-- pin: src/a.py#L2 -->\n",
  "docs/adr.md": "# D\n\n| Id | W | D | Status | Landing |\n|---|---|---|---|---|\n| ADR-1 | a | b | done | - |\n| ADR-1 | a | b | active | [x](design.md) |\n",
  "docs/plan.md": "# Plan\n",
  "docs/research/r.md": "# R\n\nStatus: open (r)\n",
  "docs/old/o.md": "# O\n",
  "docs/lost.md": "# Lost\n",
  "NOW.md": "# Now\n\nx\n",
  Makefile: "test:\n",
};
const PROFILE = {
  "x-unused": 1,
  unknown: 1,
  core: { dir: "law", files: { "LAW.md": createHash("sha256").update("locked\n").digest("hex") } },
  entries: ["README.md"],
  codeExtensions: [".py"],
  pathPrefixes: ["src/"],
  decisions: { file: "docs/adr.md", id: "ADR-" },
  sections: [{ cite: "\\bdesign (\\d+(?:\\.\\d+)*)\\b", files: "^src/", document: "docs/design.md" }],
  commands: [{ prefix: "make ", makefile: "Makefile" }],
  research: { dir: "docs/research", items: "docs/plan.md" },
  history: { dir: "docs/old", banner: "OUT OF DATE", erratum: "## Erratum ", base: "main" },
  card: { file: "NOW.md", maxLines: 1 },
  budgets: [{ files: "README.md", maxChars: 1 }, { files: "nothing/*.md", maxLines: 1 }],
  codeToDocs: [{ code: "src/**", docs: "docs/missing.md" }],
  evolutionary: { phrases: ["used to"] },
  projectChecks: "checks.mjs",
};

async function run(files = FILES, profile = PROFILE) {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-findings-"));
  try {
    for (const [file, text] of Object.entries({ ...files, "checks.mjs": "export default [{ name: 'own', axioms: 'A6', run: () => ['own finding'] }];\n" })) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), text);
    }
    execFileSync("git", ["-C", root, "init", "-q", "-b", "main"]);
    execFileSync("git", ["-C", root, "add", "-A"]);
    execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "base"]);
    execFileSync("git", ["-C", root, "switch", "-q", "-c", "work"]);
    if (files["docs/old/o.md"]) writeFileSync(join(root, "docs/old/o.md"), "# O\n\nchanged\n");
    if (files["src/a.py"]) writeFileSync(join(root, "src/a.py"), `${files["src/a.py"]}y = 2\n`);
    return await check(root, profile);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

const where = ({ code, file, line }) => [code, file, line].filter((one) => one !== undefined).join(" ");

test("each finding has a stable code, and its file and line where it has one", async () => {
  const results = await run();
  assert.deepEqual(results.flatMap((result) => result.findings.map(where)).sort(), [
    "budget-exceeded README.md",
    "card-too-long NOW.md",
    "command-unknown README.md 8",
    "core-changed law/LAW.md",
    "decision-duplicate docs/adr.md 6",
    "decision-status docs/adr.md 5",
    "decision-unknown src/a.py 1",
    "doc-unwired docs/lost.md",
    "history-banner docs/old/o.md",
    "history-changed docs/old/o.md",
    "landing-unmentioned docs/adr.md 6",
    "link-anchor-missing README.md 6",
    "link-missing README.md 5",
    "link-outside README.md 6",
    "mapped-doc-missing docs/missing.md",
    "named-doc-missing src/a.py 1",
    "narrates-past README.md 9",
    "path-missing README.md 8",
    "pin-changed docs/design.md 3",
    "pin-unpinned docs/design.md 5",
    "profile-invalid docaxioms.json",
    "project",
    "research-unlinked docs/research/r.md",
    "section-unknown src/a.py 1",
    "unreachable docs/adr.md",
    "unreachable docs/lost.md",
    "unreachable docs/research/r.md",
  ]);
  // The findings and the messages are one list, read two ways.
  for (const result of results) assert.deepEqual(result.findings.map((one) => one.message), result.problems, result.name);
});

test("each check of its own says how many objects it looked at", async () => {
  const counts = Object.fromEntries((await run()).map((result) => [result.name, result.checked]));
  assert.deepEqual(counts, {
    "the profile has only known keys and valid values": 1,
    "core files are the pinned version": 1,
    "anchors are unique in a document": 7,
    "links and anchors resolve": 6,
    "decision numbers are unique, and every cited decision exists": 5,
    "cited sections exist": 1,
    "documents named in code exist": 1,
    "paths named in current documents exist": 1,
    "paths named in documents and documents named in code are in a clean checkout": 2,
    "pins are valid and code pins match the current source": 2,
    "anchor pins match their passages": 0,
    "anchor pins form no cycles": 0,
    "commands named in current documents exist": 1,
    "open research is linked from an open item, open items never link into history, and history files have banners": 2,
    "every current document is reachable from an entry point": 5,
    "a decision links, while active or partly superseded, to a passage outside history that mentions it": 2,
    "a decision row of the base keeps what was asked and decided, and its status only moves forward": 2,
    "a decision row's By cell is empty, owner or agent (<id>), within its table's header": 2,
    "a decision the agent made names a decision of the owner, not itself": 0,
    "under balanced or delegated mode, a decision says who made it, and the agent decides only under the owner's delegation": 0,
    "under balanced or delegated mode, an active decision of the owner records the mode, and no other mode is recorded": 0,
    "a change that leaves balanced or delegated mode is decided by the owner in a new row that supersedes the delegation": 0,
    "the stage card stays within its size limits": 1,
    "documents with a size budget stay within it": 1,
    "a history file changes only in link targets, or grows by a dated erratum": 1,
    "a log keeps its head and its earlier records, adding new ones after or before them": 0,
    "each current document that reachable does not cover is led to by an entry, or has a role of its own": 2,
    "an import leads to a current file of the project; AGENTS.md imports none, the root CLAUDE.md only the entry and files still to retire, and another CLAUDE.md only an AGENTS.md": 0,
    "the entry links to the axioms and the guide, and to each part of the guide once it links to one": 0,
    "a current document of the base is still read, or retired into history, or left out by a decision of the owner": 0,
    "the core version of the base is kept and does not go down, and under balanced or delegated mode it is set": 0,
    "code and descriptions are wired: code extensions are set, and each description has a pin or a codeToDocs mapping": 2,
    "a difference from the template that is new since the base is recorded by a decision": 0,
    "a size budget of the base is not raised or removed, and exempts nothing more": 0,
    "under balanced or delegated mode, no exemption is set or rewritten, and garden.exempt lists nothing more": 0,
    "what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept": 0,
    "under balanced or delegated mode, the base's card, decisions, research and history settings are kept": 0,
    "history.base names a base that resolves, not one counted from HEAD": 1,
    "no protected document is hidden from the checks by ignore, .gitignore or log": 8,
    "no other Markdown file newly goes unread, left out by ignore or git": 0,
    "the core's folder, source and axioms are kept, and a pinned copy changes only with the core version": 0,
    "the code the base's checks read is still read: no code extension removed, none of it ignored": 0,
    "a rule or check that the base's profile turned on is still in docaxioms.json": 0,
    "under balanced or delegated mode, a relaxation the agent records does not come in the change that edits what it lets through": 0,
    "code changed, but the documents mapped to it did not": 1,
    "gardening is due for a document after 10 commits that touch code, or for 3 or more codeToDocs mappings with changed code and findings": 1,
    "a decision new since the base is named in the log": 0,
    "current descriptions narrate past changes": 3,
    own: undefined,
  });
});

test("a check with nothing to look at says it looked at nothing", async () => {
  const results = await run({ "README.md": "# p\n" }, { entries: ["README.md"] });
  const idle = results.find((result) => result.name === "pins are valid and code pins match the current source");
  assert.equal(idle.checked, 0);
  assert.equal(results.find((result) => result.name === "the stage card stays within its size limits").checked, 0);
});

test("a pinned commit that nothing was compared with is not counted as looked at", async () => {
  const results = await run({ "README.md": "# p\n" }, { entries: ["README.md"], core: { commit: "abc" } });
  assert.equal(results.find((result) => result.name.startsWith("core files")).checked, 0);
});

test("a check that reports something says it looked at something", async () => {
  const results = await run(
    { "README.md": "# p\n", "adr.md": "| ADR-1 | a |\n| ADR-1 | b |\n", "x/gone/a": "a", "log.md": "Garden: [bad]\n" },
    { entries: ["README.md"], core: { version: "0.0.0" }, decisions: { file: "adr.md", id: "ADR-", citeExempt: "." }, gonePaths: ["x/gone/"], log: "log.md", codeToDocs: [{ code: "x/**", docs: "gone.md" }] },
  );
  for (const name of ["core files", "decision numbers", "paths named", "code changed", "gardening is due"]) {
    const one = results.find((result) => result.name.startsWith(name));
    assert.ok(one.findings.length && one.checked > 0, `${name}: ${one.findings.length} findings, ${one.checked} looked at`);
  }
});

test("only open link uses and current decision landings must stay out of history", async () => {
  const results = await run({
    "README.md": "[old](docs/old/record.md)",
    "docs/plan.md": "# Plan\n\n[old][a] ![image][a] [direct](old/record.md#o)\n\n[b]: old/record.md\n\n## Done\n\n[closed][b]\n\n[a]: old/record.md\n",
    "docs/old/record.md": "# O\n\nOUT OF DATE\n\nADR-1 and ADR-2.\n",
    "docs/adr.md": [
      "| Id | W | D | Status | Landing |", "|---|---|---|---|---|",
      "| ADR-1 | a | b | active | [x](old/record.md) |",
      "| ADR-2 | a | b | partly superseded (x by ADR-1) | [x][o] |",
      "| ADR-3 | a | b | withdrawn | [x](old/record.md) |",
      "| ADR-4 | a | b | superseded by ADR-1 | [x](old/record.md) |",
      "| ADR-5 | [x](old/record.md) | b | active | [here](adr.md) |",
      "", "[o]: old/record.md",
    ].join("\n"),
  }, { history: PROFILE.history, decisions: PROFILE.decisions, research: { ...PROFILE.research, openUntil: "## Done" } });
  const gates = results.filter((one) => one.level === "gate" && /^(open research|a decision links)/.test(one.name));
  assert.deepEqual(gates.flatMap((one) => one.findings.map(where)), [
    "open-item-history docs/plan.md 3", "open-item-history docs/plan.md 3", "landing-history docs/adr.md 3", "landing-history docs/adr.md 4",
  ]);
  assert.equal(gates.find((one) => one.name.startsWith("open research")).checked, 3);
});
