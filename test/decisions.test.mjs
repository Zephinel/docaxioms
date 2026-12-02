// The decision table as the checks read it: one module gives every row its id, its place, its status and landing, and
// the text of each cell, the optional sixth (By) included.
import assert from "node:assert/strict";
import test from "node:test";
import { citing, parseDecisionRows } from "../src/decisions.mjs";
import { decisionRows } from "../src/index.mjs";
import { parseMarkdown } from "../src/markdown.mjs";

const rows = (text, decisions = { id: "D-" }) => parseDecisionRows(parseMarkdown(text), decisions);
const HEAD5 = "| Id | Question | Decision | Status | Landing |\n|---|---|---|---|---|\n";
const HEAD6 = "| Id | Question | Decision | Status | Landing | By |\n|---|---|---|---|---|---|\n";

test("a row of five cells gives each cell's text, and By is empty", () => {
  const [row] = rows(`${HEAD5}| D-1 | Units | metric | active | [design](design.md#units) |\n`);
  assert.deepEqual(row, {
    number: 1,
    name: "D-1",
    line: 3,
    status: "active",
    landing: "[design](design.md#units)",
    landingTargets: ["design.md#units"],
    cells: ["D-1", "Units", "metric", "active", "[design](design.md#units)"],
    by: "",
  });
});

test("a row of six cells gives By as written", () => {
  const found = rows(`${HEAD6}| D-1 | Units | metric | active | [d](d.md#u) | owner |\n| D-2 | Cache | disk | active | [d](d.md#c) | agent (D-1) |\n`);
  assert.deepEqual(found.map((row) => row.by), ["owner", "agent (D-1)"]);
  assert.deepEqual(found[1].cells, ["D-2", "Cache", "disk", "active", "[d](d.md#c)", "agent (D-1)"]);
});

test("under a six-cell header, a row of five cells and one with an empty sixth read the same", () => {
  const [short, padded] = rows(`${HEAD6}| D-1 | Units | metric | active | [d](d.md#u) |\n| D-1 | Units | metric | active | [d](d.md#u) |  |\n`);
  assert.deepEqual({ ...padded, line: short.line }, short);
  assert.equal(short.by, "");
  assert.equal(short.cells.length, 5);
});

test("a row of a table without a header row reads as the same row under a header", () => {
  const row = "| D-1 | Units \\| scale | metric | active | [a](a.md#x) [b](b.md#y) | agent (D-9) |\n";
  const [headerless] = rows(`# Decisions\n\n${row}`);
  const [tabled] = rows(`# Decisions\n\n${HEAD6}${row}`);
  assert.deepEqual({ ...headerless, line: tabled.line }, tabled);
  assert.deepEqual(headerless.cells, ["D-1", "Units \\| scale", "metric", "active", "[a](a.md#x) [b](b.md#y)", "agent (D-9)"]);
  assert.equal(headerless.by, "agent (D-9)");
});

test("a landing with more than one link gives every target, and the landing is the cell's text", () => {
  const [row] = rows(`${HEAD5}| D-1 | Units | metric | active | [a](a.md#x), [b][b] |\n\n[b]: b.md#y\n`);
  assert.deepEqual(row.landingTargets, ["a.md#x", "b.md#y"]);
  assert.equal(row.landing, "[a](a.md#x), [b][b]");
});

test("rows above landedSection have no status or landing, and still give their cells", () => {
  const text = `# Decisions\n\n${HEAD5}| D-1 | Units | metric | kept |\n\n## Landed\n\n${HEAD5}| D-2 | Cache | disk | active | [d](d.md#c) |\n`;
  const [old, landed] = rows(text, { id: "D-", landedSection: "## Landed" });
  assert.equal(old.status, undefined);
  assert.equal(old.landing, undefined);
  assert.deepEqual(old.cells, ["D-1", "Units", "metric", "kept"]);
  assert.equal(landed.status, "active");
});

test("an id prefix of # is read as written, and cited only as a word of its own", () => {
  const [row] = rows(`${HEAD6}| #16 | Units | metric | active | [d](d.md#u) | agent (#3) |\n`, { id: "#" });
  assert.equal(row.name, "#16");
  assert.equal(row.by, "agent (#3)");
  const cites = (text) => [...text.matchAll(new RegExp(citing("#(\\d{1,4})"), "g"))].map((one) => one[1]);
  assert.deepEqual(cites("See #16, (#17) and #18--#19. Not issue#20, #21-beta or #22x."), ["16", "17", "18", "19"]);
});

test("the package's decisionRows reads the project's decisions file with its profile", () => {
  const text = `${HEAD6}| X-1 | Units | metric | active | [d](d.md#u) | owner |\n`;
  const read = [];
  const p = { profile: { decisions: { file: "docs/adr.md", id: "X-" } }, markdown: (file) => (read.push(file), parseMarkdown(text)) };
  assert.deepEqual(decisionRows(p), rows(text, { id: "X-" }));
  assert.deepEqual(read, ["docs/adr.md"]);
});
