// W15: the questions to ask the owner first, printed once by onboard in the change where balanced or delegated mode
// takes effect (mode-agreed §1); gardening falling due (principle-agreed §2, item 4; GARDEN.md); a decision new since
// the base named in the log (principle-agreed §2, item 7); and what onboard gives for line 5 of the acceptance sheet
// (mode-agreed §5).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";
import { mappedChanges } from "../src/project.mjs";
import { onboard } from "../src/onboard.mjs";

const GARDEN = "gardening is due for a document after 10 commits that touch code, or for 3 or more codeToDocs mappings with changed code and findings";
const LOGGED = "a decision new since the base is named in the log";
const GUIDE = "# Guide\n";
const BIN = new URL("../bin/docaxioms.mjs", import.meta.url).pathname;
const VERSION = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const PROFILE = {
  entries: ["README.md"],
  reachable: "^docs/",
  pathPrefixes: ["docs/"],
  codeExtensions: [".mjs"],
  log: "docs/log.md",
  history: { dir: "docs/old", banner: "OLD", erratum: "## Erratum ", base: "main" },
  card: { file: "CURRENT.md", maxLines: 45 },
  decisions: { file: "docs/decisions.md", id: "D-", landedSection: "## Now" },
  core: { dir: "law", version: VERSION, files: { "GUIDE.md": createHash("sha256").update(GUIDE).digest("hex") } },
  init: { docs: "docs" },
  autonomy: "delegated",
};
const { autonomy: _, ...DIRECT } = PROFILE;
const as = (mode) => ({ ...PROFILE, autonomy: mode });
const MODE = (mode) => JSON.stringify({ set: "autonomy", now: mode });
const block = (...lines) => `\`\`\`docaxioms-allow\n${lines.join("\n")}\n\`\`\`\n`;
const design = (mode = "delegated", other = "") => `# Design\n\n## Mode\n\nD-1 sets the mode.\n\n${block(MODE(mode))}\n## Other\n\n${other || "Nothing yet.\n"}`;
const HEAD = "| Id | Asked | Decided | Status | Landing | By |\n|---|---|---|---|---|---|\n";
const row = (id, by, status = "active", landing = "[design](design.md#other)") => `| ${id} | Q${id} | A${id} | ${status} | ${landing} | ${by} |\n`;
const DELEGATION = row("D-1", "owner", "active", "[design](design.md#mode)");
const table = (...rows) => `# Decisions\n\n## Now\n\n${HEAD}${rows.join("")}`;
const FILES = {
  "README.md": "# p\n\n[a](docs/a.md) [log](docs/log.md) [d](docs/decisions.md) [e](docs/design.md)\n",
  "docs/a.md": "# A\n",
  "docs/log.md": "# Log\n\n## 2026-12-01\n\n- D-1 decided.\n",
  "docs/decisions.md": table(DELEGATION),
  "docs/design.md": design(),
  "CURRENT.md": "# Now\n",
  "src/a.mjs": "export const a = 1;\n",
  "law/GUIDE.md": GUIDE,
};

/**
 * A repository whose base (main) holds FILES with `files` over them (undefined leaves one out) and `base` as its
 * profile (none when null), and a branch `work` that `change` edits; it returns the profile to read (`base` when it
 * returns nothing). The project is the folder `under` of the repository (its root by default); `commit: false` leaves
 * the repository with no commit; `at` gives another folder to check, such as a clone. Returns the two checks' results,
 * onboard's when asked (`again`: twice, on the same project) and what the command prints when asked.
 */
async function run(change = () => {}, options = {}) {
  const { files = {}, git: inGit = true, commit = true, withOnboard = false, again = false, cli = false, under = "", at } = options;
  const base = Object.hasOwn(options, "base") ? options.base : PROFILE;
  const top = mkdtempSync(join(tmpdir(), "docaxioms-upkeep-"));
  const root = join(top, under);
  try {
    const put = (file, text) => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); };
    const git = (...args) => execFileSync("git", ["-C", top, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    // `count` commits, each touching `file` of the project (a new line each time).
    const commits = (count, file = "src/a.mjs") => {
      for (let one = 0; one < count; one += 1) {
        put(file, `${existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8") : ""}// ${one}\n`);
        git("add", "-A");
        git("commit", "-qm", `${file} ${one}`);
      }
    };
    for (const [file, text] of Object.entries({ ...FILES, ...(base && { "docaxioms.json": JSON.stringify(base) }), ...files })) if (text !== undefined) put(file, text);
    if (inGit) {
      git("init", "-q", "-b", "main");
      if (commit) {
        git("add", "-A");
        git("commit", "-qm", "base");
        git("switch", "-qc", "work");
      }
    }
    const profile = change({ put, git, commits, root, top }) ?? base;
    if (profile) put("docaxioms.json", JSON.stringify(profile));
    const dir = at ? at(top) : root;
    const results = await check(dir, profile);
    const pick = (name) => {
      const one = results.find((result) => result.name === name);
      assert.ok(one, `a check named "${name}"`);
      assert.deepEqual(one.errors, [], name);
      return { level: one.level, codes: one.findings.map((finding) => finding.code), notes: one.notes, messages: one.problems, checked: one.checked };
    };
    // The command prints what onboard finds; it exits 1 while something fails.
    const printed = () => {
      try { return execFileSync(process.execPath, [BIN, "onboard", "--root", dir], { encoding: "utf8" }); } catch (error) { return error.stdout; }
    };
    return {
      garden: pick(GARDEN), logged: pick(LOGGED),
      ...(withOnboard && { onboard: await onboard(dir, profile) }),
      ...(again && { twice: [await onboard(dir, profile), await onboard(dir, profile)] }),
      ...(cli && { printed: printed() }),
    };
  } finally { rmSync(top, { recursive: true, force: true }); }
}

// --- The questions to ask the owner first --------------------------------------------------------------------------

const asks = async (change, options) => (await run(change, { ...options, withOnboard: true })).onboard;

test("onboard prints the questions to ask first in the change where balanced or delegated mode takes effect", async () => {
  // This change adds the owner's row and sets the mode.
  let out = await asks(({ put }) => { put("docs/decisions.md", table(DELEGATION)); put("docs/design.md", design()); return PROFILE; },
    { base: DIRECT, files: { "docs/decisions.md": table(), "docs/design.md": design("delegated").replace(/```docaxioms-allow[^`]*```\n/, "") } });
  assert.equal(out.askFirst?.mode, "delegated");
  assert.match(out.askFirst.text, /Stop and ask the owner/);
  // The links name the project's core folder, as init writes them.
  assert.match(out.askFirst.text, /\(law\/GUIDE\.md#the-profile\)/);
  assert.doesNotMatch(out.askFirst.text, /docaxioms\//);
  // The owner's row was at the base already, and this change sets the value: written direct at the base, and not written.
  for (const base of [as("direct"), DIRECT]) {
    out = await asks(() => PROFILE, { base });
    assert.equal(out.askFirst?.mode, "delegated", JSON.stringify(base.autonomy));
  }
  // The value was the same at the base, but no valid row of the owner recorded it there; this change adds the row.
  out = await asks(({ put }) => put("docs/decisions.md", table(DELEGATION)), { files: { "docs/decisions.md": table(row("D-1", "", "active", "[design](design.md#mode)")) } });
  assert.equal(out.askFirst?.mode, "delegated");
  // A first onboarding: the base has no profile; nor one that is usable.
  out = await asks(() => PROFILE, { base: null });
  assert.equal(out.askFirst?.mode, "delegated");
  out = await asks(() => PROFILE, { base: null, files: { "docaxioms.json": "[]" } });
  assert.equal(out.askFirst?.mode, "delegated");
  // Balanced also asks before an architectural choice.
  out = await asks(() => as("balanced"), { base: DIRECT, files: { "docs/design.md": design("balanced") } });
  assert.equal(out.askFirst?.mode, "balanced");
  assert.match(out.askFirst.text, /architectural choice/);
});

test("onboard does not print the questions again once the mode is in effect, under direct mode, or before the owner records it", async () => {
  // In effect at the base already.
  let out = await asks();
  assert.equal(out.askFirst, null);
  assert.ok(!out.notes.some((one) => /takes effect in this change/.test(one)), out.notes.join("\n"));
  // Direct mode.
  out = await asks(() => DIRECT, { base: DIRECT });
  assert.equal(out.askFirst, null);
  // Set, but no row of the owner records it: the check fails, and nothing takes effect.
  out = await asks(({ put }) => put("docs/decisions.md", table()), { base: DIRECT });
  assert.equal(out.askFirst, null);
});

test("a setting the questions step reads that is not valid leaves it not worked out, said in a note", async () => {
  let out = await asks(() => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: "x" } }), { base: DIRECT });
  assert.equal(out.askFirst, null);
  assert.ok(out.notes.some((one) => /card\.maxLines is not valid, so whether delegated mode takes effect in this change was not worked out/.test(one)), out.notes.join("\n"));
  // One that recorded() reads.
  out = await asks(() => ({ ...PROFILE, decisions: { ...PROFILE.decisions, id: 5 } }), { base: DIRECT });
  assert.equal(out.askFirst, null);
  assert.ok(out.notes.some((one) => /decisions(?:\.id)? is not valid, so whether delegated mode takes effect in this change was not worked out/.test(one)), out.notes.join("\n"));
  out = await asks(() => ({ ...PROFILE, autonomy: "delgated" }), { base: DIRECT });
  assert.equal(out.askFirst, null);
  assert.ok(out.notes.some((one) => /the questions to ask the owner first: not worked out/.test(one)), out.notes.join("\n"));
});

test("without a base, whether the mode takes effect in this change is not known: a note points to the questions, every time", async () => {
  const { twice } = await run(() => PROFILE, { git: false, again: true });
  for (const out of twice) {
    assert.equal(out.askFirst, null);
    assert.equal(out.notes.filter((one) => /whether delegated mode takes effect in this change is not known/.test(one)).length, 1, out.notes.join("\n"));
  }
});

test("the command prints line 5 in every mode, and the questions once, after it, where the mode takes effect", async () => {
  const LINE5 = /^checks loosened or changed, for line 5 of the acceptance sheet \(what waits for the owner, and what is new since the base\): (?:\d+|none)$/m;
  const QUESTIONS = /^delegated mode takes effect in this change\. Ask the owner first, as the entry says:\n {2}If `docaxioms\.json` sets `autonomy`/m;
  let { printed } = await run(() => PROFILE, { base: DIRECT, cli: true });
  assert.match(printed, LINE5);
  assert.match(printed, QUESTIONS);
  assert.equal(printed.match(/takes effect in this change/g).length, 1);
  assert.ok(printed.search(LINE5) < printed.search(QUESTIONS));
  for (const base of [PROFILE, as("balanced"), DIRECT]) {
    const files = { "docs/design.md": design(base.autonomy ?? "delegated") };
    ({ printed } = await run(() => {}, { base, files, cli: true }));
    assert.match(printed, LINE5, JSON.stringify(base.autonomy));
    assert.doesNotMatch(printed, /takes effect in this change/);
  }
  ({ printed } = await run(() => PROFILE, { base: null, cli: true }));
  assert.match(printed, /^checks loosened or changed, for line 5 of the acceptance sheet \(what waits for the owner, and what the agent records; no base profile was compared with\): /m);
});

test("the command prints line 5 as unknown where the project cannot be read, and goes on", () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-upkeep-"));
  try {
    writeFileSync(join(root, "docaxioms.json"), "[]");
    let printed;
    try { printed = execFileSync(process.execPath, [BIN, "onboard", "--root", root], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (error) { printed = error.stdout; assert.equal(error.stderr, ""); }
    assert.match(printed, /^checks loosened or changed, for line 5 of the acceptance sheet: unknown/m);
    assert.match(printed, /to fix before mechanical acceptance passes$/m);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

// --- Line 5 of the acceptance sheet --------------------------------------------------------------------------------

const LOOSE = { set: "card.maxLines", template: 45, now: 60 };
const LOOSER = { set: "card.maxLines", template: 45, now: 80 };
const OTHER = { set: "ignore", now: "gen" };

test("line 5: with a base profile, what still waits for the owner and what this change set anew, each once", async () => {
  // The base allowed 60 by the owner (D-2); this change raises it to 80, which a new row of the owner (D-3) records,
  // and sets a value nobody records.
  const allowed = (line, more = "") => design("delegated", `D-2 allows it.\n\n${block(line)}${more}`);
  const out = (await run(({ put }) => {
    put("docs/decisions.md", table(DELEGATION, row("D-2", "owner"), row("D-3", "owner", "active", "[design](design.md#more)")));
    put("docs/design.md", allowed(JSON.stringify(LOOSE), `\n## More\n\nD-3 allows it.\n\n${block(JSON.stringify(LOOSER))}`));
    return { ...PROFILE, card: { file: "CURRENT.md", maxLines: 80 }, ignore: ["gen"] };
  }, { withOnboard: true, base: { ...PROFILE, card: { file: "CURRENT.md", maxLines: 60 } }, files: { "docs/decisions.md": table(DELEGATION, row("D-2", "owner")), "docs/design.md": allowed(JSON.stringify(LOOSE)) } })).onboard;
  assert.equal(out.changedChecks.base, true);
  // 80 is recorded, so not pending, and still line 5's: it is new since the base.
  assert.ok(!out.pending.includes(JSON.stringify(LOOSER)), out.pending.join("\n"));
  assert.ok(out.changedChecks.lines.includes(JSON.stringify(LOOSER)));
  assert.equal(out.changedChecks.lines.filter((one) => JSON.parse(one).set === "card.maxLines").length, 1);
  assert.ok(out.changedChecks.lines.includes(JSON.stringify(OTHER)));
  assert.deepEqual(out.changedChecks.lines.slice(0, out.pending.length), out.pending);
  assert.equal(new Set(out.changedChecks.lines).size, out.changedChecks.lines.length);
  // An allowance the base had already, unchanged, is not this change's.
  const kept = (await run(() => {}, { withOnboard: true, base: { ...PROFILE, card: { file: "CURRENT.md", maxLines: 60 } }, files: { "docs/decisions.md": table(DELEGATION, row("D-2", "owner")), "docs/design.md": allowed(JSON.stringify(LOOSE)) } })).onboard;
  assert.deepEqual(kept.changedChecks, { base: true, lines: kept.pending });
  assert.ok(!kept.pending.some((one) => JSON.parse(one).set === "card.maxLines"));
});

test("line 5: without a base profile, what waits for the owner and what the agent records, and that there was no base", async () => {
  const both = design("delegated", `D-2 allows it.\n\n${block(JSON.stringify(LOOSE))}\n## More\n\nD-3 allows it.\n\n${block(JSON.stringify(OTHER))}`);
  const files = { "docs/decisions.md": table(DELEGATION, row("D-2", "agent (D-1)"), row("D-3", "owner", "active", "[design](design.md#more)")), "docs/design.md": both };
  // A first onboarding, and no base at all.
  for (const options of [{ base: null }, { git: false }]) {
    const out = (await run(() => ({ ...PROFILE, card: { file: "CURRENT.md", maxLines: 60 }, ignore: ["gen", "tmp"] }), { ...options, withOnboard: true, files })).onboard;
    assert.equal(out.changedChecks.base, false);
    // What is pending, tmp too, then the agent's maxLines; the owner's gen is not the agent's.
    assert.ok(out.pending.includes(JSON.stringify({ set: "ignore", now: "tmp" })));
    assert.deepEqual(out.changedChecks.lines, [...out.pending, JSON.stringify(LOOSE)], JSON.stringify(options));
  }
});

// --- Gardening falls due -------------------------------------------------------------------------------------------

// Counted, and not due: the commits were counted (not a failure turned into a note), and fewer than 10 touched code.
const counted = (out) => {
  assert.deepEqual(out.garden.codes, []);
  assert.equal(out.garden.checked, 1, out.garden.notes.join("\n"));
  assert.ok(!out.garden.notes.some((one) => /not counted|could not/.test(one)), out.garden.notes.join("\n"));
};
const put2 = (root, file, text) => writeFileSync(join(root, file), text);
const logged = (root, line) => writeFileSync(join(root, "docs/log.md"), `${readFileSync(join(root, "docs/log.md"), "utf8")}\n## 2026-12-10\n\n${line}\n`);
const AUDIT = '- Garden: ["README.md","docs/a.md","docs/design.md","CURRENT.md"]; 1 finding; by the owner';

test("gardening is due after 10 commits that touch code, counted for each named document", async () => {
  // Without a Garden: line, from the first commit on, which touches code too: 1 and 8 are not due, 1 and 9 are.
  let out = await run(({ commits }) => commits(8));
  counted(out);
  assert.equal(out.garden.level, "aid");
  out = await run(({ commits }) => commits(9));
  assert.deepEqual(out.garden.codes, ["garden-due-commits"]);
  assert.match(out.garden.messages[0], /4 of 4 documents.*no Garden: line names 4/);
  // A Garden: line after 5 commits: 9 more are not due, 10 are.
  const audited = (more) => ({ git, commits, root }) => {
    commits(5);
    logged(root, AUDIT);
    git("commit", "-qam", "garden");
    commits(more);
  };
  out = await run(audited(9));
  counted(out);
  out = await run(audited(10));
  assert.deepEqual(out.garden.codes, ["garden-due-commits"]);
  assert.match(out.garden.messages[0], /4 of 4 documents.*no Garden: line names 0/);
  // A Garden: line not committed yet: the audit is now.
  out = await run(({ commits, root }) => { commits(12); logged(root, AUDIT.slice(2)); });
  counted(out);
  // In a log that HEAD does not have yet.
  out = await run(({ commits, root }) => { commits(12); writeFileSync(join(root, "docs/log2.md"), `# Log 2\n\n${AUDIT}\n`); },
    { base: { ...PROFILE, log: ["docs/log.md", "docs/log2.md"] }, files: { "README.md": `${FILES["README.md"]}[l2](docs/log2.md)\n` } });
  counted(out);
});

test("a Garden: line not committed yet is an audit just made, also when its text is the same as an earlier one's", async () => {
  const out = await run(({ git, commits, root }) => { logged(root, AUDIT); git("commit", "-qam", "garden"); commits(12); logged(root, AUDIT); });
  counted(out);
});

test("a Garden: line taken out of the log is not an audit: counting goes back to the one before, or to the first commit", async () => {
  let out = await run(({ git, commits, root }) => {
    logged(root, AUDIT);
    git("commit", "-qam", "garden");
    commits(9);
    writeFileSync(join(root, "docs/log.md"), FILES["docs/log.md"]);
    git("commit", "-qam", "drop it");
  });
  assert.deepEqual(out.garden.codes, ["garden-due-commits"]);
  // Two audits, the newest taken out: counted from the first one.
  out = await run(({ git, commits, root }) => {
    logged(root, AUDIT);
    git("commit", "-qam", "garden 1");
    commits(5);
    const before = readFileSync(join(root, "docs/log.md"), "utf8");
    logged(root, AUDIT.replace("owner", "agent"));
    git("commit", "-qam", "garden 2");
    commits(5);
    writeFileSync(join(root, "docs/log.md"), before);
    git("commit", "-qam", "drop the second");
  });
  assert.deepEqual(out.garden.codes, ["garden-due-commits"]);
});

test("of several logs, the latest Garden: line counts, in whichever log and in either order", async () => {
  const README = { "README.md": `${FILES["README.md"]}[l2](docs/log2.md)\n` };
  const audit = (root, file) => writeFileSync(join(root, file), `${existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8") : "# Log 2\n"}\n## 2026-12-11\n\n${AUDIT}\n`);
  // An audit in one log, 5 commits, an audit in the other, then `more`: the later audit in either log, listed either way.
  const two = (first, second, more) => ({ git, commits, root }) => {
    audit(root, first);
    git("add", "-A");
    git("commit", "-qm", "garden 1");
    commits(5);
    audit(root, second);
    git("add", "-A");
    git("commit", "-qm", "garden 2");
    commits(more);
  };
  for (const [first, second] of [["docs/log.md", "docs/log2.md"], ["docs/log2.md", "docs/log.md"]]) {
    for (const log of [["docs/log.md", "docs/log2.md"], ["docs/log2.md", "docs/log.md"]]) {
      const base = { ...PROFILE, log };
      counted(await run(two(first, second, 9), { base, files: README }));
      assert.deepEqual((await run(two(first, second, 10), { base, files: README })).garden.codes, ["garden-due-commits"], `${first} then ${second}; ${log.join()}`);
    }
  }
});

test("commits that touch only documents, the core or ignored code are not counted; one that moves code out is", async () => {
  let out = await run(({ commits }) => { commits(4, "docs/a.md"); commits(4, "law/x.mjs"); commits(4, "gen/g.mjs"); commits(8); },
    { files: { "law/x.mjs": "x\n", "gen/g.mjs": "g\n" }, base: { ...PROFILE, ignore: ["gen"] } });
  counted(out);
  // Moving code into an ignored folder touches code: 1 and 8, and the move, are 10.
  out = await run(({ git, commits }) => { commits(8); git("mv", "src/a.mjs", "gen/a.mjs"); git("commit", "-qm", "move"); },
    { files: { "gen/keep.md": "k\n" }, base: { ...PROFILE, ignore: ["gen"] } });
  assert.deepEqual(out.garden.codes, ["garden-due-commits"]);
});

test("in a project inside a larger repository, the core and ignored folders are the project's", async () => {
  const out = await run(({ commits }) => { commits(4, "law/x.mjs"); commits(4, "src/gen/g.mjs"); commits(8); },
    { under: "app", files: { "law/x.mjs": "x\n", "src/gen/g.mjs": "g\n" }, base: { ...PROFILE, ignore: ["src/gen"] } });
  counted(out);
  // And the project's own code counts there: 1 and 9.
  const due = await run(({ commits }) => commits(9), { under: "app" });
  assert.deepEqual(due.garden.codes, ["garden-due-commits"]);
});

test("a file named as the core folder once was code, before the folder took its place", async () => {
  // 1 and 7 commits of src/a.mjs, one that adds a file spec.mjs, and one that replaces it with the core folder
  // spec.mjs, deleting the file: 10, and each of the two is needed.
  const out = await run(({ git, commits, put, root }) => {
    commits(7);
    put("spec.mjs", "code\n");
    git("add", "-A");
    git("commit", "-qm", "a file");
    rmSync(join(root, "spec.mjs"));
    put("spec.mjs/GUIDE.md", GUIDE);
    git("add", "-A");
    git("commit", "-qm", "the core folder");
    return { ...PROFILE, core: { ...PROFILE.core, dir: "spec.mjs" } };
  });
  assert.deepEqual(out.garden.codes, ["garden-due-commits"]);
});

test("a commit whose code a merge left out still touched code", async () => {
  // 1 and 8 on work, and 1 on a side branch whose merge keeps work's tree: 10.
  let out = await run(({ git, commits }) => {
    commits(8);
    git("switch", "-qc", "side");
    commits(1, "src/side.mjs");
    git("switch", "-q", "work");
    git("merge", "-q", "-s", "ours", "--no-edit", "side");
  });
  assert.deepEqual(out.garden.codes, ["garden-due-commits"]);
});

test("a file whose name starts with a control character or a line break is a file like any other, and a commit counts once", async () => {
  // 1 and 7, and one commit of three code files, two named with a control character first: 9, not due.
  let out = await run(({ put, git, commits }) => {
    commits(7);
    for (const name of ["\u0001a.mjs", "\u0001b.mjs", "c.mjs"]) put(name, "x\n");
    git("add", "-A");
    git("commit", "-qm", "odd names");
  });
  counted(out);
  // A code file whose name starts with a line break is code: 1, 8 and it are 10.
  out = await run(({ commits }) => { commits(8); commits(1, "\nodd.mjs"); });
  assert.deepEqual(out.garden.codes, ["garden-due-commits"]);
});

test("in a shallow clone, the commit at its edge is not counted, and a note says so", async () => {
  // 1 and 12 commits; a clone of the last 10 has 9 with parents, and its edge.
  const out = await run(({ commits }) => commits(12), {
    at: (top) => {
      const clone = join(top, "clone");
      execFileSync("git", ["clone", "-q", "--depth", "10", "--branch", "work", `file://${top}`, clone], { stdio: "ignore" });
      return clone;
    },
  });
  assert.deepEqual(out.garden.codes, []);
  assert.ok(out.garden.notes.some((one) => /does not hold the whole history/.test(one)), out.garden.notes.join("\n"));
});

test("without a log, outside git, with no commit, or with no extensions, commits are not counted, and a note says why", async () => {
  const notes = async (change, options) => (await run(change, options)).garden;
  const { log, ...noLog } = PROFILE;
  for (const [out, why] of [
    [await notes(() => noLog), /there is no log \(log is not set\)/],
    [await notes(() => PROFILE, { git: false }), /the project is not in git/],
    [await notes(() => PROFILE, { commit: false }), /the repository has no commit yet/],
    [await notes(() => ({ ...PROFILE, codeExtensions: [] })), /codeExtensions lists no extension/],
    [await notes(() => ({ ...PROFILE, codeExtensions: 7 })), /codeExtensions is not valid/],
  ]) {
    assert.deepEqual(out.codes, []);
    assert.equal(out.checked, 0);
    assert.ok(out.notes.some((one) => why.test(one) && /commits that touch code were not counted/.test(one)), out.notes.join("\n"));
  }
});

test("gardening is due when one check reports findings for 3 or more codeToDocs mappings, not 3 findings", async () => {
  const mapped = (count, docs = ["docs/a.md"]) => ({ ...PROFILE, codeToDocs: Array.from({ length: count }, (_, at) => ({ code: `src/m${at}.mjs`, docs })) });
  const files = Object.fromEntries([0, 1, 2].map((at) => [`src/m${at}.mjs`, "export {};\n"]));
  const touch = (count) => ({ put }) => { for (let at = 0; at < count; at += 1) put(`src/m${at}.mjs`, "export const x = 1;\n"); };
  let out = await run(touch(2), { base: mapped(3), files });
  assert.deepEqual(out.garden.codes, []);
  out = await run(touch(3), { base: mapped(3), files });
  assert.deepEqual(out.garden.codes, ["garden-due-mappings"]);
  // One mapping with three documents is one mapping.
  out = await run(touch(1), { base: mapped(1, ["docs/a.md", "docs/design.md", "CURRENT.md"]), files });
  assert.deepEqual(out.garden.codes, []);
  // Mappings compared with nothing count nothing, and a note says so.
  out = await run(touch(3), { base: mapped(3), files, git: false });
  assert.deepEqual(out.garden.codes, []);
  assert.ok(out.garden.notes.some((one) => /no codeToDocs mapping was compared/.test(one)), out.garden.notes.join("\n"));
});

// --- A new decision is named in the log ----------------------------------------------------------------------------

const withD2 = (by = "owner") => ({ put }) => { put("docs/decisions.md", table(DELEGATION, row("D-2", by))); put("docs/design.md", design("delegated", "D-2 here.\n")); };

test("a decision new since the base that no log names is reported, the owner's or the agent's; named, or only its status changed, it is not", async () => {
  for (const by of ["owner", "agent (D-1)"]) {
    const out = await run(withD2(by));
    assert.deepEqual(out.logged.codes, ["decision-not-logged"], by);
    assert.equal(out.logged.level, "aid");
  }
  let out = await run((tools) => { withD2()(tools); tools.put("docs/log.md", `${FILES["docs/log.md"]}\n## 2026-12-12\n\n- Decided D-2.\n`); });
  assert.deepEqual(out.logged.codes, []);
  // D-20 is not D-2.
  out = await run((tools) => { withD2()(tools); tools.put("docs/log.md", `${FILES["docs/log.md"]}\n## 2026-12-12\n\n- Decided D-20.\n`); });
  assert.deepEqual(out.logged.codes, ["decision-not-logged"]);
  // A row of the base whose status alone changes is not new.
  out = await run(({ put }) => { put("docs/decisions.md", table(DELEGATION, row("D-2", "owner", "withdrawn (2026-12-12, by owner: no)"))); put("docs/design.md", design("delegated", "D-2 here.\n")); },
    { files: { "docs/decisions.md": table(DELEGATION, row("D-2", "owner")), "docs/design.md": design("delegated", "D-2 here.\n"), "docs/log.md": "# Log\n" } });
  assert.deepEqual(out.logged.codes, []);
});

test("a base profile that sets no decisions file has no rows, as the By rules read it: a row added now is new", async () => {
  const { decisions, autonomy, ...bare } = PROFILE;
  const out = await run((tools) => { withD2()(tools); return DIRECT; },
    { base: bare, files: { "docs/decisions.md": "# Decisions\n\nD-1 and D-2 are planned.\n" } });
  assert.deepEqual(out.logged.codes, ["decision-not-logged"]);
});

test("in a first onboarding, without a base or without a log, new decisions are not looked for in the log: a note", async () => {
  for (const options of [{ base: null }, { git: false }]) {
    const out = await run((tools) => { withD2()(tools); return PROFILE; }, options);
    assert.deepEqual(out.logged.codes, [], JSON.stringify(options));
    assert.ok(out.logged.notes.length, JSON.stringify(options));
  }
  const out = await run((tools) => { withD2()(tools); const { log, ...rest } = PROFILE; return rest; });
  assert.deepEqual(out.logged.codes, []);
  assert.ok(out.logged.notes.some((one) => /no log/.test(one)), out.logged.notes.join("\n"));
});

test("the codeToDocs comparison runs once per project, and a failure is kept: every reader gets the same error", () => {
  let reads = 0;
  const p = { profile: { get codeToDocs() { reads += 1; throw new Error("cannot read"); } } };
  const first = (() => { try { mappedChanges(p); } catch (error) { return error; } })();
  const second = (() => { try { mappedChanges(p); } catch (error) { return error; } })();
  assert.equal(first?.message, "cannot read");
  assert.equal(second, first);
  assert.equal(reads, 1);
});

test("a base that cannot be read leaves line 5 not worked out, said in a note, and onboard still gives its whole result", async () => {
  const { decisions, autonomy, ...bare } = PROFILE;
  // The base's docaxioms.json is a blob only main has; with it gone from the object store, reading the base fails.
  const out = (await run(({ git, root, top }) => {
    const blob = execFileSync("git", ["-C", top, "rev-parse", "main:docaxioms.json"], { encoding: "utf8" }).trim();
    put2(root, "docaxioms.json", JSON.stringify({ ...bare, budgets: [] }));
    git("commit", "-qam", "profile");
    rmSync(join(top, ".git", "objects", blob.slice(0, 2), blob.slice(2)));
    return { ...bare, budgets: [] };
  }, { base: bare, withOnboard: true })).onboard;
  assert.equal(out.changedChecks, null);
  assert.ok(out.notes.some((one) => /checks loosened or changed, for line 5: not worked out/.test(one)), out.notes.join("\n"));
  // The rest is there: what is looser than the template was worked out.
  assert.ok(Array.isArray(out.failing) && Array.isArray(out.pending) && out.recorded !== null);
});

test("an ignore that is not valid leaves new decisions not looked for in the log, said in a note", async () => {
  const out = await run((tools) => { withD2()(tools); return { ...PROFILE, ignore: "docs/old" }; });
  assert.deepEqual(out.logged.codes, []);
  assert.equal(out.logged.checked, 0);
  assert.ok(out.logged.notes.some((one) => /ignore is not valid/.test(one)), out.logged.notes.join("\n"));
});

test("blame numbers the log's lines as the file has them, whatever text conversion the project sets for it", async () => {
  // A conversion that drops the log's first 3 lines would shift every line blame numbers.
  const out = await run(({ git, commits, root, top }) => {
    git("config", "diff.strip.textconv", "sed 1,3d");
    writeFileSync(join(root, ".gitattributes"), "docs/log.md diff=strip\n");
    git("add", "-A");
    git("commit", "-qm", "attributes");
    commits(4);
    logged(root, AUDIT);
    git("commit", "-qam", "garden");
    commits(9);
  });
  counted(out);
});

test("the guide says that onboard prints the questions once, and only notes them without a base", () => {
  const guide = readFileSync(new URL("../core/GUIDE.md", import.meta.url), "utf8");
  assert.match(guide, /In the change where balanced or delegated mode takes effect, `docaxioms onboard` prints these questions once, as the entry asks them\. Without a base it cannot tell which change that is, and only notes where the questions are\./);
});

const command = (root, name, ...args) => execFileSync(process.execPath, [BIN, name, "--root", root, ...args], { encoding: "utf8" });
const json = (root, name) => JSON.parse(command(root, name, "--json"));

test("missing targets are grouped even without changes or a base; only changed mappings count", async () => {
  const codeToDocs = Array.from({ length: 3 }, () => ({ code: "src/**", docs: ["gone.md", "docs/a.md"] }));
  const base = { ...PROFILE, codeToDocs };
  for (const git of [false, true]) {
    const out = await run(({ root }) => {
      const { findings } = json(root, "impact").mappings;
      assert.deepEqual(findings.map((one) => one.code), ["mapped-doc-missing"]);
      assert.match(findings[0].message, /gone.md.*codeToDocs\[0\].*codeToDocs\[1\].*codeToDocs\[2\]/);
    }, { base, git });
    assert.deepEqual(out.garden.codes, []);
  }
  const out = await run(({ root, put }) => {
    put("src/a.mjs", "2");
    put("docs/a.md", "# B");
    assert.deepEqual(json(root, "garden").batch, ["docs/a.md"]);
    assert.deepEqual(json(root, "start").garden.batch, ["docs/a.md"]);
  }, { base });
  assert.deepEqual(out.garden.codes, ["garden-due-mappings"]);
});

test("unreadable arrays and tails are located even outside git; old records do not reset counts", async () => {
  const bad = ["[", "[]", '[""]', "[1]", '["../x"]', '["/x"]', '["a","a/../../x"]'];
  const lines = [...bad.map((one) => one + "; 1 finding; by me"), '["a"]; -1 findings; by me', '["a"]; 1.1 findings; by me', '["a"]; 1 finding; by '];
  const out = await run(({ put }) => put("docs/log.md", lines.map((one) => "1) Garden: " + one).join("\n")), { git: false });
  assert.deepEqual(out.garden.codes, lines.map(() => "garden-line-unread"));
  out.garden.messages.forEach((message, i) => assert.ok(message.startsWith("docs/log.md:" + (i + 1) + ": ")));
  const old = await run(({ commits, root }) => { commits(9); logged(root, "Garden: all"); });
  assert.deepEqual(old.garden.codes, ["garden-due-commits"]);
  assert.match(old.garden.notes.join(), /older Garden: lines do not name their documents/);
  await run(({ root }) => {
    logged(root, AUDIT);
    assert.match(command(root, "garden"), /docs\/a\.md.*date unknown[\s\S]*Nothing is due, as far as could be counted/);
  }, { git: false });
});

test("a batch resets only the paths named, with the same next three in check, garden and start", async () => {
  const odd = "docs/a, ;[] b.md";
  const batch = ["docs/design.md", "README.md", "docs/a.md"];
  const out = await run(({ root, commits }) => {
    commits(9);
    logged(root, '+ Garden: ["CURRENT.md","docs/a, ;[] b.md","retired.md"]; 1 finding; by the owner');
    const manifest = json(root, "garden");
    assert.equal(manifest.stageCard.lastNamed, "not committed yet");
    assert.equal(manifest.descriptions.find((one) => one.file === odd).lastNamed, "not committed yet");
    assert.deepEqual(manifest.batch, batch);
    assert.deepEqual(json(root, "start").garden.batch, batch);
    assert.match(command(root, "start"), /^Gardening is due.*docs\/design.md.*docaxioms garden$/m);
    assert.match(command(root, "garden"), /after the audit.*\nGarden: \["docs\/design.md","README.md","docs\/a.md"\]; <number> findings; by <who>\n$/);
  }, { files: { [odd]: "# odd", "z.md": "# Z" }, base: { ...PROFILE, codeToDocs: [{ code: "src/**", docs: "docs/design.md" }] }, cli: true });
  assert.deepEqual(out.garden.codes, ["garden-due-commits"]);
  assert.match(out.garden.messages[0], /4 of 6 documents.*no Garden: line names 4.*docs\/design.md.*README.md.*docs\/a.md/);
  assert.match(out.printed, /3 of 4 descriptions.*no pin.*codeToDocs.*\n.*4 of 6 documents.*Garden:/);
});

test("garden dates committed records, offers nothing early and orders the next batch", async () => {
  await run(({ root, git, commits }) => {
    logged(root, 'Garden: ["docs/design.md"]; 0 findings; by me');
    git("commit", "-qam", "first");
    assert.match(command(root, "garden"), /docs\/design.md.*\d{4}-\d\d-\d\d/);
    assert.match(command(root, "garden"), /Nothing is due/);
    assert.doesNotMatch(command(root, "start"), /docaxioms garden/);
    logged(root, 'Garden: ["README.md","CURRENT.md"]; 0 findings; by me');
    process.env.GIT_COMMITTER_DATE = "2030-01-01T00:00:00Z";
    try { git("commit", "-qam", "second"); } finally { delete process.env.GIT_COMMITTER_DATE; }
    commits(10);
    // Unnamed first, then the one whose mapped code changed, then the oldest record.
    assert.deepEqual(json(root, "garden").batch, ["docs/a.md", "README.md", "docs/design.md"]);
  }, { base: { ...PROFILE, codeToDocs: [{ code: "src/**", docs: "README.md" }] } });
});

test("documents due by their mappings are candidates beside those due by commits", async () => {
  const codeToDocs = ["a", "b", "c"].map((name) => ({ code: `src/${name}.mjs`, docs: "docs/design.md" }));
  await run(({ root, put, git, commits }) => {
    commits(10);
    logged(root, AUDIT.replace('"docs/a.md",', ""));
    git("commit", "-qam", "audit");
    for (const name of ["a", "b", "c"]) put(`src/${name}.mjs`, "changed");
    const { batch, findings } = json(root, "garden");
    assert.deepEqual(findings.map((one) => one.code), ["garden-due-commits", "garden-due-mappings"]);
    assert.deepEqual(batch, ["docs/a.md", "docs/design.md"]);
  }, { base: { ...PROFILE, codeToDocs } });
});

test("a log that cannot be read leaves what is due unknown, and the rest of the list stands", { skip: process.platform === "win32" || process.getuid?.() === 0 }, async () => {
  await run(({ root, put, commits }) => {
    commits(12);
    put("notes.txt", AUDIT);
    chmodSync(join(root, "notes.txt"), 0);
    try {
      const { due, counted, notes, descriptions } = json(root, "garden");
      assert.deepEqual([due, counted, descriptions.length], [false, false, 3]);
      assert.match(notes.join(), /commits that touch code could not be counted: .*notes\.txt/);
      assert.ok(descriptions.every((one) => one.lastNamed === "unknown, a log could not be read"));
      assert.match(command(root, "garden"), /Nothing is due, as far as could be counted/);
      assert.match(command(root, "start"), /Whether gardening is due is unknown: .*notes\.txt/);
    } finally { chmodSync(join(root, "notes.txt"), 0o644); }
  }, { base: { ...PROFILE, log: ["docs/log.md", "notes.txt"] } });
});

test("a log in a folder that cannot be read leaves unknown which documents a line names, and gives onboard no counts", { skip: process.platform === "win32" || process.getuid?.() === 0 }, async () => {
  await run(({ root, put }) => {
    put("logs/more.md", `# More\n\n${AUDIT}\n`);
    // The fixture's project is not accepted, so onboard exits with 1.
    const onboard = () => { try { return command(root, "onboard"); } catch (error) { return error.stdout; } };
    assert.match(onboard(), /no Garden: line that names/);
    chmodSync(join(root, "logs"), 0);
    try {
      assert.ok(json(root, "garden").descriptions.every((one) => one.lastNamed === "unknown, not everything was read"));
      const printed = onboard();
      assert.match(printed, /document counts: not worked out: .*logs/);
      assert.doesNotMatch(printed, /no Garden: line that names/);
    } finally { chmodSync(join(root, "logs"), 0o755); }
  }, { base: { ...PROFILE, log: ["docs/log.md", "logs/*.md"] } });
});

test("a mapping names a document by its path in the project, however it is written", async () => {
  const codeToDocs = ["a", "b", "c"].map((name) => ({ code: `src/${name}.mjs`, docs: ["./docs/design.md", "docs/design.md", name === "a" ? "gone.md" : "./gone.md"] }));
  const out = await run(({ root, put }) => {
    for (const name of ["a", "b", "c"]) put(`src/${name}.mjs`, "changed");
    assert.deepEqual(json(root, "garden").batch, ["docs/design.md"]);
    assert.equal(json(root, "impact").mappings.findings.filter((one) => one.code === "mapped-doc-missing").length, 1);
    assert.equal(json(root, "impact").mappings.findings.filter((one) => one.code === "mapped-doc-unchanged").length, 3);
    put("docs/design.md", "# Changed too");
    assert.deepEqual(json(root, "impact").mappings.findings.map((one) => one.code), ["mapped-doc-missing"]);
  }, { base: { ...PROFILE, codeToDocs }, cli: true });
  assert.match(out.printed, /1 of 2 descriptions have no pin and no codeToDocs mapping/);
});

test("when some mappings were not compared, nothing due is not said without a reserve", async () => {
  const codeToDocs = ["main", "nope", "nope"].map((base) => ({ code: "src/**", docs: "docs/design.md", base }));
  await run(({ root, put }) => {
    put("src/a.mjs", "changed");
    assert.match(command(root, "garden"), /note not every codeToDocs mapping could be compared: .*"nope"[\s\S]*Nothing is due, as far as could be counted/);
  }, { base: { ...PROFILE, codeToDocs } });
});

test("in a shallow clone, start says that due is not known, and a line at the edge has no date", async () => {
  await run(({ root, top, git, commits }) => {
    logged(root, AUDIT);
    git("commit", "-qam", "audit");
    commits(2);
    const clone = join(top, "shallow");
    execFileSync("git", ["clone", "-q", "--depth", "2", `file://${top}`, clone], { stdio: "ignore" });
    assert.equal(json(clone, "garden").stageCard.lastNamed, "date unknown");
    assert.match(command(clone, "start"), /Whether gardening is due is unknown: this clone does not hold the whole history/);
    assert.match(json(clone, "start").garden.reason, /whole history/);
    assert.match(json(root, "garden").stageCard.lastNamed, /^\d{4}-\d\d-\d\d$/);
    rmSync(clone, { recursive: true, force: true });
  });
});

test("onboard gives no counts when a setting that they need is not valid", async () => {
  const out = await run(() => {}, { base: { ...PROFILE, log: 7 }, cli: true });
  assert.match(out.printed, /document counts: not worked out: .*\(log\)/);
  assert.doesNotMatch(out.printed, /no Garden: line that names/);
  const { dir, ...core } = PROFILE.core;
  assert.doesNotMatch((await run(() => {}, { base: { ...PROFILE, core }, cli: true })).printed, /no Garden: line that names/);
});

test("a setting that decides which documents are audited is unknown when not valid, and commits are not counted", async () => {
  for (const bad of [{ garden: { exempt: 7 } }, { history: { ...PROFILE.history, dir: 7 } }, { card: { file: 7 } }]) {
    const out = await run(({ commits }) => { commits(12); return { ...PROFILE, ...bad }; });
    assert.deepEqual(out.garden.codes, []);
    assert.match(out.garden.notes.join(), /(garden|history|card)(\.\w+)? is not valid, so commits that touch code were not counted/);
  }
});

test("an unread folder leaves what is due unknown in start too", { skip: process.platform === "win32" || process.getuid?.() === 0 }, async () => {
  await run(({ root, commits }) => {
    commits(2);
    chmodSync(join(root, "docs"), 0);
    try {
      assert.match(command(root, "garden"), /Nothing is due, as far as could be counted/);
      assert.match(command(root, "start"), /Whether gardening is due is unknown: not everything was read: .*docs/);
    } finally { chmodSync(join(root, "docs"), 0o755); }
  });
});

test("an empty batch says that no mapping with findings names a document to audit, also when the document exists", async () => {
  const codeToDocs = ["a", "b", "c"].map((name) => ({ code: `src/${name}.mjs`, docs: "docs/decisions.md" }));
  await run(({ root, put }) => {
    for (const name of ["a", "b", "c"]) put(`src/${name}.mjs`, "changed");
    assert.match(command(root, "garden"), /Gardening is due, but no mapping with findings names a document to audit\./);
    assert.match(command(root, "start"), /Next batch: none, because no mapping with findings names a document to audit/);
  }, { base: { ...PROFILE, codeToDocs } });
});
