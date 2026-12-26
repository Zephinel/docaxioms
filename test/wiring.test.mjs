// W6: three things every mode has (principle-agreed §2): the wiring aid between code and descriptions (item 3), the
// differences from the template that are new since the base and that no decision records, N (item 9; an aid in every
// mode for now), and a decision row of the base that does not record allow lines new in this batch (item 8).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { check } from "../src/check.mjs";
import { onboard } from "../src/onboard.mjs";

const WIRED = "code and descriptions are wired: code extensions are set, and each description has a pin or a codeToDocs mapping";
const NEW = "a difference from the template that is new since the base is recorded by a decision";

const temp = (name) => mkdtempSync(join(tmpdir(), `docaxioms-${name}-`));
const writer = (root) => (file, text) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), text);
};
const pick = (results, name) => {
  const one = results.find((result) => result.name === name);
  assert.ok(one, `a check named "${name}"`);
  assert.deepEqual(one.errors, []);
  // These fixtures set no autonomy, so N, a gate under balanced or delegated mode (W13), is an aid here.
  assert.equal(one.level, "aid");
  return { codes: one.findings.map((finding) => `${finding.code} ${finding.file}`), notes: one.notes, messages: one.findings.map((finding) => finding.message), checked: one.checked };
};

// --- The wiring aid -----------------------------------------------------------------------------------------------

/** The wiring aid on a folder (no git) holding `files` and `profile`. */
async function wiring(files, profile) {
  const root = temp("wiring");
  try {
    const put = writer(root);
    for (const [file, text] of Object.entries(files)) put(file, text);
    put("docaxioms.json", JSON.stringify(profile));
    return pick(await check(root, profile), WIRED);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

const DOCS = {
  "README.md": "# p\n\n[d](docs/design.md)\n",
  "docs/design.md": "# Design\n\nHow it works.\n",
  "src/a.mjs": "export const a = 1;\n",
};

test("source code with no code extensions set is named once, with what looks like source and onboard pointer", async () => {
  const { codes, messages } = await wiring(DOCS, { entries: ["README.md"] });
  assert.ok(codes.includes("code-extensions-empty docaxioms.json"));
  const msg = messages.find((one) => one.includes("codeExtensions"));
  assert.match(msg, /src\/a\.mjs/);
  assert.match(msg, /docaxioms onboard/);
  const set = await wiring(DOCS, { entries: ["README.md"], codeExtensions: [".mjs"] });
  assert.ok(!set.codes.includes("code-extensions-empty docaxioms.json"));
});

test("a description with neither a pin nor a codeToDocs mapping is named, without saying it is stale", async () => {
  const { codes, messages } = await wiring(DOCS, { entries: ["README.md"], codeExtensions: [".mjs"] });
  assert.deepEqual(codes, ["doc-unwired docs/design.md"]);
  assert.match(messages[0], /no mechanical dependency/);
  assert.match(messages[0], /does not say it is out of date/);
});

test("the wiring aid offers garden.exempt only under valid direct mode: a floor forbids it under balanced/delegated, and an invalid autonomy waits to be fixed", async () => {
  const said = async (autonomy) => (await wiring(DOCS, { ...(autonomy !== undefined && { autonomy }), entries: ["README.md"], codeExtensions: [".mjs"] })).messages[0];
  for (const mode of [undefined, "direct"]) assert.match(await said(mode), /or list it in garden\.exempt when it describes no code$/);
  for (const mode of ["balanced", "delegated"]) {
    const message = await said(mode);
    assert.doesNotMatch(message, /list it in garden\.exempt/);
    assert.match(message, new RegExp(`if it describes no code, leave this aid finding as is, because under ${mode} mode garden\\.exempt cannot list more$`));
  }
  for (const invalid of ["balnced", 5]) {
    const message = await said(invalid);
    assert.doesNotMatch(message, /list it in garden\.exempt/);
    assert.match(message, /fix autonomy in docaxioms\.json first \(garden\.exempt can list more only under direct mode, and this finding is an aid\)$/);
  }
});

test("a pin, or a codeToDocs mapping that names the document, wires a description", async () => {
  const pinned = await wiring({ ...DOCS, "docs/design.md": "# Design\n\n<!-- pin: src/a.mjs@0000000000 -->\nHow it works.\n" }, { entries: ["README.md"], codeExtensions: [".mjs"] });
  assert.deepEqual(pinned.codes, []);
  const anchored = await wiring({ ...DOCS, "docs/design.md": "<!-- pin: README.md#p -->\n" }, { entries: ["README.md"], codeExtensions: [".mjs"] });
  assert.deepEqual(anchored.codes, []);
  const mapped = await wiring(DOCS, { entries: ["README.md"], codeExtensions: [".mjs"], codeToDocs: [{ code: "src/**", docs: ["docs/design.md"] }] });
  assert.deepEqual(mapped.codes, []);
  // docs names documents, as the code-changed aid and the garden read it: [1] is part of the name, and * is no glob.
  const bracket = { "README.md": "# p\n\n[d](<docs/design[1].md>)\n", "docs/design[1].md": "# Design\n", "src/a.mjs": "export const a = 1;\n" };
  const named = await wiring(bracket, { entries: ["README.md"], codeExtensions: [".mjs"], codeToDocs: [{ code: "src/**", docs: "docs/design[1].md" }] });
  assert.deepEqual(named.codes, []);
  const glob = await wiring(DOCS, { entries: ["README.md"], codeExtensions: [".mjs"], codeToDocs: [{ code: "src/**", docs: "docs/*.md" }] });
  assert.deepEqual(glob.codes, ["doc-unwired docs/design.md"]);
});

test("agent files at any depth, init's transition files, roles, entries and garden.exempt are not descriptions here", async () => {
  const { codes } = await wiring({
    ...DOCS,
    "pkg/AGENTS.md": "# Agents\n",
    "pkg/claude.md": "@AGENTS.md\n",
    "AGENTS.project.md": "# old\n",
    "docs/decisions.md": "# Decisions\n",
    "docs/log.md": "# Log\n",
    "CURRENT.md": "# Now\n",
    "docs/plan.md": "# Plan\n",
    "docs/research/r.md": "# R\n",
    "docs/spec.md": "# Spec\n",
    "docs/guide.md": "# Guide\n",
  }, {
    entries: ["README.md", "docs/guide.md"],
    codeExtensions: [".mjs"],
    init: { replaced: { "AGENTS.md": "AGENTS.project.md" } },
    decisions: { file: "docs/decisions.md", id: "D-" },
    log: "docs/log.md",
    card: { file: "CURRENT.md" },
    research: { dir: "docs/research", items: "docs/plan.md" },
    sections: [{ cite: "§(\\d+)", files: "\\.mjs$", document: "docs/spec.md" }],
    garden: { exempt: ["docs/design.md"] },
  });
  assert.deepEqual(codes, []);
});

test("without any source code, descriptions are not looked at, and a note says so", async () => {
  // A folder at the root whose name starts with a dot is a tool's own.
  const { codes, notes } = await wiring({ "README.md": "# p\n", "docs/design.md": "# Design\n", ".pi/extensions/docaxioms.js": "export default () => {};\n" }, { entries: ["README.md"] });
  assert.deepEqual(codes, []);
  assert.ok(notes.some((one) => /no source code/.test(one)));
});

test("an invalid setting the wiring reads leaves it unknown, not a finding", async () => {
  const { codes, notes } = await wiring(DOCS, { entries: ["README.md"], codeExtensions: [".mjs"], codeToDocs: [{ code: "src/**" }] });
  assert.deepEqual(codes, []);
  assert.ok(notes.some((one) => /codeToDocs/.test(one) && /not valid/.test(one)));
  const extensions = await wiring(DOCS, { entries: ["README.md"], codeExtensions: "mjs" });
  assert.ok(!extensions.codes.includes("code-extensions-empty docaxioms.json"));
  assert.ok(extensions.notes.some((one) => /codeExtensions/.test(one) && /not valid/.test(one)));
  // Not "no source code": with codeExtensions unknown, source in a language SOURCE lacks is not known to be absent.
  const solidity = await wiring({ "README.md": "# p\n", "docs/design.md": "# Design\n", "src/c.sol": "contract C {}\n" }, { entries: ["README.md"], codeExtensions: ".sol" });
  assert.deepEqual(solidity.codes, []);
  assert.ok(!solidity.notes.some((one) => /no source code/.test(one)));
  assert.ok(solidity.notes.some((one) => /codeExtensions/.test(one) && /not valid/.test(one)));
});

test("source the checks do not read is not called no source code; a finding on the setting counts as looked at", async () => {
  const left = await wiring(DOCS, { entries: ["README.md"], codeExtensions: [".mjs"], ignore: ["src"] });
  assert.deepEqual(left.codes, []);
  assert.ok(left.notes.some((one) => /no source code the checks read/.test(one)), left.notes.join("\n"));
  assert.ok(!left.notes.some((one) => /in the repository/.test(one)));
  const empty = await wiring({ "README.md": "# p\n", "src/a.mjs": "export const a = 1;\n" }, { entries: ["README.md"] });
  assert.deepEqual(empty.codes, ["code-extensions-empty docaxioms.json"]);
  assert.ok(empty.checked >= 1, `checked ${empty.checked}`);
});

test("an invalid ignore, history or core leaves which files are there unknown: a note, no finding", async () => {
  const files = { ...DOCS, "docs/old/retired.md": "# Retired\n\nOLD\n", "vendor/lib.js": "x\n", "vendor/guide.md": "# Guide\n" };
  const valid = { entries: ["README.md"], codeExtensions: [".mjs"], ignore: ["vendor"], history: { dir: "docs/old", banner: "OLD", erratum: "## Erratum " }, codeToDocs: [{ code: "src/**", docs: "docs/design.md" }] };
  assert.deepEqual((await wiring(files, valid)).codes, []);
  for (const [setting, profile] of [
    ["history", { ...valid, history: { dir: "docs/old" } }],
    ["ignore", { ...valid, ignore: "vendor", codeExtensions: undefined }],
    ["core", { ...valid, core: { dir: 7 } }],
  ]) {
    const { codes, notes } = await wiring(files, profile);
    assert.deepEqual(codes, [], setting);
    assert.ok(notes.some((one) => one.includes(setting) && /not valid/.test(one)), setting);
  }
});

// --- N and the rows of the base -----------------------------------------------------------------------------------

const PROFILE = {
  entries: ["README.md"],
  decisions: { file: "docs/decisions.md", id: "D-" },
  history: { dir: "docs/old", banner: "OLD", erratum: "## Erratum ", base: "main" },
  ignore: ["vendor"],
};
const row = (id, landing) => `| ${id} | Leave ${id} out? | Yes | active | [allow](allow.md#${landing}) |\n`;
const TABLE = "# Decisions\n\n| ID | Question | Decision | Status | Landing |\n|---|---|---|---|---|\n";
const block = (...lines) => `\`\`\`docaxioms-allow\n${lines.join("\n")}\n\`\`\`\n`;
const VENDOR = '{"set":"ignore","now":"vendor"}';
const TMP = '{"set":"ignore","now":"tmp"}';
const FILES = {
  "README.md": "# p\n\n[d](docs/decisions.md) [a](docs/allow.md)\n",
  "docs/decisions.md": TABLE + row("D-1", "d-1"),
  "docs/allow.md": `# Allow\n\n## D-1\n\nD-1 leaves vendor out.\n\n${block(VENDOR)}`,
};

/**
 * A repository whose base (main) holds FILES, `files` and `base` as its profile; `change` edits a branch from it and
 * returns the profile checked (else the base's). Returns the N aid and onboard's pending lines.
 */
async function batch(change = () => {}, options = {}) {
  const { files = {}, git: inGit = true } = options;
  const base = Object.hasOwn(options, "base") ? options.base : PROFILE;
  const root = temp("new");
  try {
    const put = writer(root);
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "ignore" });
    for (const [file, text] of Object.entries({ ...FILES, ...(base && { "docaxioms.json": JSON.stringify(base) }), ...files })) put(file, text);
    if (inGit) {
      git("init", "-q", "-b", "main");
      git("add", "-A");
      git("commit", "-qm", "base");
      git("switch", "-qc", "work");
    }
    const profile = change({ put }) ?? base;
    put("docaxioms.json", JSON.stringify(profile));
    const results = await check(root, profile);
    const { pending, notes } = await onboard(root, profile);
    return { n: pick(results, NEW), pending, onboardNotes: notes };
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test("nothing new since the base: no finding, and a difference the base had unrecorded is not raised", async () => {
  const { n } = await batch();
  assert.deepEqual(n.codes, []);
  const pendingBefore = await batch(() => {}, { base: { ...PROFILE, ignore: ["vendor", "tmp"] } });
  assert.deepEqual(pendingBefore.n.codes, []);
  assert.ok(pendingBefore.pending.includes(TMP));
});

test("a new difference no decision records is named, with its line", async () => {
  const { n, pending } = await batch(() => ({ ...PROFILE, ignore: ["vendor", "tmp"] }));
  assert.deepEqual(n.codes, ["difference-unrecorded docaxioms.json"]);
  assert.match(n.messages[0], /"set":"ignore"/);
  assert.match(n.messages[0], /"now":"tmp"/);
  assert.ok(pending.includes(TMP));
});

test("a new difference a new decision row records is not named", async () => {
  const { n, pending } = await batch(({ put }) => {
    put("docs/decisions.md", TABLE + row("D-1", "d-1") + row("D-2", "d-2"));
    put("docs/allow.md", `${FILES["docs/allow.md"]}\n## D-2\n\nD-2 leaves tmp out.\n\n${block(TMP)}`);
    return { ...PROFILE, ignore: ["vendor", "tmp"] };
  });
  assert.deepEqual(n.codes, []);
  assert.ok(!pending.includes(TMP));
});

test("a row of the base does not record a line new under its landing: the line stays unrecorded, and a note names the row", async () => {
  const { n, pending, onboardNotes } = await batch(({ put }) => {
    put("docs/allow.md", `# Allow\n\n## D-1\n\nD-1 leaves vendor out.\n\n${block(VENDOR, TMP)}`);
    return { ...PROFILE, ignore: ["vendor", "tmp"] };
  });
  assert.deepEqual(n.codes, ["difference-unrecorded docaxioms.json"]);
  assert.ok(n.notes.some((one) => one.startsWith("D-1:") && one.includes('{"set":"ignore","now":"tmp"}') && /new decision row/.test(one)));
  assert.ok(pending.includes(TMP));
  assert.ok(!pending.includes(VENDOR));
  // Said once in onboard, though both the check and onboard's own comparison find it.
  assert.equal(onboardNotes.filter((one) => one.includes("D-1:") && one.includes('"now":"tmp"')).length, 1);
});

test("a line a new row records under the landing of a row of the base gets no note", async () => {
  const { n, pending } = await batch(({ put }) => {
    put("docs/decisions.md", TABLE + row("D-1", "d-1") + row("D-2", "d-1"));
    put("docs/allow.md", `# Allow\n\n## D-1\n\nD-1 leaves vendor out; D-2 leaves tmp out.\n\n${block(VENDOR, TMP)}`);
    return { ...PROFILE, ignore: ["vendor", "tmp"] };
  });
  assert.deepEqual(n.codes, []);
  assert.ok(!pending.includes(TMP));
  assert.ok(!n.notes.some((one) => one.startsWith("D-1:")), n.notes.join("\n"));
});

test("a line moved from one row of the base to another is not one the second held at the base", async () => {
  const both = { ...PROFILE, ignore: ["vendor", "tmp"] };
  const { n, pending } = await batch(({ put }) => {
    put("docs/allow.md", `# Allow\n\n## D-1\n\nD-1 leaves vendor out.\n\n${block(VENDOR, TMP)}\n## D-2\n\nD-2 leaves tmp out.\n`);
  }, { base: both, files: { "docs/decisions.md": TABLE + row("D-1", "d-1") + row("D-2", "d-2"), "docs/allow.md": `# Allow\n\n## D-1\n\nD-1 leaves vendor out.\n\n${block(VENDOR)}\n## D-2\n\nD-2 leaves tmp out.\n\n${block(TMP)}` } });
  assert.ok(pending.includes(TMP));
  const note = n.notes.find((one) => one.startsWith("D-1:"));
  assert.ok(note, n.notes.join("\n"));
  assert.match(note, /not one it recorded at the base/);
  assert.doesNotMatch(note, /\bnew:/);
});

test("a row that links one heading twice gets its note once", async () => {
  const { n } = await batch(({ put }) => {
    put("docs/decisions.md", TABLE + row("D-1", "d-1").replace(" |\n", " [again](allow.md#d-1) |\n"));
    put("docs/allow.md", `# Allow\n\n## D-1\n\nD-1 leaves vendor out.\n\n${block(VENDOR, TMP)}`);
    return { ...PROFILE, ignore: ["vendor", "tmp"] };
  });
  assert.equal(n.notes.filter((one) => one.startsWith("D-1:")).length, 1, n.notes.join("\n"));
});

test("a row of the base whose status or landing changed still records what its landing held at the base", async () => {
  const { n, pending } = await batch(({ put }) => {
    put("docs/decisions.md", TABLE + row("D-1", "moved"));
    put("docs/allow.md", `# Allow\n\n## Moved\n\nD-1 leaves vendor out.\n\n${block(VENDOR)}`);
  });
  assert.deepEqual(n.codes, []);
  assert.ok(!pending.includes(VENDOR));
});

test("a value tightened since the base but still looser than the template is new", async () => {
  const base = { ...PROFILE, card: { file: "CURRENT.md", maxLines: 60 } };
  const { n } = await batch(() => ({ ...base, card: { file: "CURRENT.md", maxLines: 50 } }), { base, files: { "CURRENT.md": "# Now\n" } });
  assert.deepEqual(n.codes, ["difference-unrecorded docaxioms.json"]);
  assert.match(n.messages[0], /card\.maxLines/);
  // Back to the template's value is no difference at all.
  const back = await batch(() => ({ ...base, card: { file: "CURRENT.md", maxLines: 45 } }), { base, files: { "CURRENT.md": "# Now\n" } });
  assert.deepEqual(back.n.codes, []);
});

test("a first onboarding, no base, or an invalid setting it compares: N is not worked out, and a note says why", async () => {
  const first = await batch(() => ({ ...PROFILE, ignore: ["vendor", "tmp"] }), { base: undefined });
  assert.deepEqual(first.n.codes, []);
  assert.ok(first.n.notes.some((one) => /first onboarding/.test(one)));
  // The rows the base tree had still record only what they held there, and check says so too, as onboard does.
  const firstOld = await batch(({ put }) => {
    put("docs/allow.md", `# Allow\n\n## D-1\n\nD-1 leaves vendor out.\n\n${block(VENDOR, TMP)}`);
    return { ...PROFILE, ignore: ["vendor", "tmp"] };
  }, { base: undefined });
  assert.ok(firstOld.n.notes.some((one) => one.startsWith("D-1:") && one.includes('"now":"tmp"')), firstOld.n.notes.join("\n"));
  assert.equal(firstOld.onboardNotes.filter((one) => one.includes("D-1:") && one.includes('"now":"tmp"')).length, 1);
  const none = await batch(() => ({ ...PROFILE, ignore: ["vendor", "tmp"] }), { git: false });
  assert.deepEqual(none.n.codes, []);
  assert.ok(none.n.notes.length);
  const invalid = await batch(() => ({ ...PROFILE, ignore: "tmp" }));
  assert.deepEqual(invalid.n.codes, []);
  assert.ok(invalid.n.notes.some((one) => /ignore/.test(one) && /not valid/.test(one)));
  // Without a base, the notes on how decisions record are said too, as onboard says them.
  const unmentioned = await batch(({ put }) => {
    put("docs/decisions.md", TABLE + row("D-1", "vendor"));
    put("docs/allow.md", `# Allow\n\n## Vendor\n\nLeaves vendor out.\n\n${block(VENDOR)}`);
  }, { git: false });
  assert.ok(unmentioned.n.notes.some((one) => one.startsWith("D-1:") && /mention D-1/.test(one)), unmentioned.n.notes.join("\n"));
  // A setting that says which documents are current, not valid: nothing is read for what decisions record, as in onboard.
  for (const base of [PROFILE, undefined]) {
    const unknown = await batch(({ put }) => {
      put("docs/allow.md", `# Allow\n\n## D-1\n\nD-1 leaves vendor out.\n\n${block(VENDOR, TMP)}`);
      return { ...PROFILE, ignore: "vendor" };
    }, { base });
    assert.ok(!unknown.n.notes.some((one) => one.startsWith("D-1:")), unknown.n.notes.join("\n"));
    assert.ok(unknown.n.notes.some((one) => /ignore/.test(one) && /not valid/.test(one)));
  }
  const blank = await batch(() => ({ ...PROFILE, "": 1 }));
  assert.ok(blank.n.notes.some((one) => one.startsWith('"" is not valid')), blank.n.notes.join("\n"));
});

test("N counts the differences it compared, and leaves the base's decisions file to the check of old rows", async () => {
  const { n } = await batch(() => {}, { base: { ...PROFILE, ignore: ["vendor", "tmp"] } });
  assert.deepEqual(n.codes, []);
  assert.ok(n.checked >= 2, `checked ${n.checked}`);
  const gone = await batch(() => PROFILE, { base: { ...PROFILE, decisions: { file: "docs/gone.md", id: "D-" } } });
  assert.ok(!gone.n.notes.some((one) => one.includes("docs/gone.md")), gone.n.notes.join("\n"));
});

test("the note on a row of the base is said even where its landing is not a current document, which records nothing", async () => {
  const { n, pending } = await batch(({ put }) => {
    put("docs/decisions.md", TABLE + row("D-1", "d-1").replace("allow.md", "../vendor/allow.md"));
    put("vendor/allow.md", `# Allow\n\n## D-1\n\nD-1 leaves vendor out.\n\n${block(VENDOR, TMP)}`);
    return { ...PROFILE, ignore: ["vendor", "tmp"] };
  });
  assert.ok(n.notes.some((one) => one.startsWith("D-1:") && one.includes('"now":"tmp"')));
  assert.ok(!n.notes.some((one) => one.startsWith("D-1:") && one.includes('"now":"vendor"')));
  assert.ok(pending.includes(VENDOR) && pending.includes(TMP));
});
