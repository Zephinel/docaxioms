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
    statusText: "active",
    landed: true,
    cells: ["D-1", "Units", "metric", "active", "[design](design.md#units)"],
    bare: ["D-1", "Units", "metric", "active", "\u0001[design\u0001\"\u0001]"],
    by: "",
    byText: "",
    byForm: { kind: "owner", explicit: false },
    width: 5,
    columns: 5,
  });
});

test("a row of six cells gives By as written", () => {
  const found = rows(`${HEAD6}| D-1 | Units | metric | active | [d](d.md#u) | owner |\n| D-2 | Cache | disk | active | [d](d.md#c) | agent (D-1) |\n`);
  assert.deepEqual(found.map((row) => row.by), ["owner", "agent (D-1)"]);
  assert.deepEqual(found[1].cells, ["D-2", "Cache", "disk", "active", "[d](d.md#c)", "agent (D-1)"]);
});

test("under a six-cell header, a row of five cells and one with an empty sixth read the same", () => {
  const [short, padded] = rows(`${HEAD6}| D-1 | Units | metric | active | [d](d.md#u) |\n| D-1 | Units | metric | active | [d](d.md#u) |  |\n`);
  assert.deepEqual({ ...padded, line: short.line, width: 5 }, short);
  assert.deepEqual([short.width, padded.width], [5, 6]);
  assert.equal(short.by, "");
  assert.equal(short.cells.length, 5);
});

test("a row of a table without a header row reads as the same row under a header", () => {
  const row = "| D-1 | Units \\| scale | metric | active | [a](a.md#x) [b](b.md#y) | agent (D-9) |\n";
  const [headerless] = rows(`# Decisions\n\n${row}`);
  const [tabled] = rows(`# Decisions\n\n${HEAD6}${row}`);
  assert.deepEqual({ ...headerless, line: tabled.line, columns: 6 }, tabled);
  assert.equal(headerless.columns, undefined);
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

test("a headerless row reads its cells as a table row does: without a closing pipe, with a comment, after two backslashes", () => {
  for (const written of [
    "| D-1 | Units | metric | active | [x](x.md#u) | agent (D-9)",
    "| D-1 | yes<!--old-->now | metric | active | [x](x.md#u) | ag<!--x-->ent (D-9) |",
    "| D-1 | Units\\\\| metric | active | [x](x.md#u) | agent (D-9) |",
    "| D-1 | q | d | active <!-- kept --> | <!-- moved --> [x](x.md#u) | owner |",
    "| D-1 | q <!-- a | b --> d | metric | active | [x](x.md#u) |",
    "| D-1 | q | d | **active** | [local](rules.md#x) https://example.com/a|",
    "| D-1 | q | d | code` | [x](rules.md#x)` |",
    "| D-1 | q | d | active | www&#46;example.com |",
    "| D-1 | `a|b` | metric | active | [x](x.md#u) |",
  ]) {
    const [headerless] = rows(`# Decisions\n\n${written}\n`);
    const [tabled] = rows(`# Decisions\n\n${HEAD6}${written}\n`);
    assert.deepEqual({ ...headerless, line: tabled.line, columns: 6 }, tabled, written);
  }
  const [open] = rows("# Decisions\n\n| D-1 | Units | metric | active | [x](x.md#u) | agent (D-9)\n");
  assert.equal(open.by, "agent (D-9)");
  assert.deepEqual(open.landingTargets, ["x.md#u"]);
  const [commented] = rows("# Decisions\n\n| D-1 | yes<!--old-->now | metric | active | [x](x.md#u) |\n");
  assert.equal(commented.cells[1], "yes<!--old-->now");
  const [doubled] = rows("# Decisions\n\n| D-1 | Units\\\\| metric | active | [x](x.md#u) |\n");
  assert.deepEqual(doubled.cells, ["D-1", "Units\\\\", "metric", "active", "[x](x.md#u)"]);
});

test("a cell whose text the parser turns into a link it gives no place, such as an escaped www address, is read as written", () => {
  const [row] = rows(`${HEAD5}| D-1 | www&#46;example.com | metric | active | [d](d.md#u) |\n`);
  assert.equal(row.cells[1], "www&#46;example.com");
});

test("a headerless row's landing by reference resolves through the document's definitions, as a table row's does", () => {
  const tail = "\n\n[dest]: rules.md#decision\n";
  const [headerless] = rows(`# Decisions\n\n| D-1 | q | d | active | [here][dest] |${tail}`);
  const [tabled] = rows(`# Decisions\n\n${HEAD5}| D-1 | q | d | active | [here][dest] |${tail}`);
  assert.deepEqual(headerless.landingTargets, ["rules.md#decision"]);
  assert.deepEqual(tabled.landingTargets, ["rules.md#decision"]);
});

test("columns is the width of the row's own table header, so a row wider than it can be told", () => {
  const found = rows(`${HEAD5}| D-1 | q | d | active | [d](d.md#u) | owner |\n\n${HEAD6}| D-2 | q | d | active | [d](d.md#u) | owner |\n`);
  assert.deepEqual(found.map((row) => [row.columns, row.cells.length]), [[5, 6], [6, 6]]);
});

test("a missing status or landing stays apart from an empty one, as the checks read them", () => {
  const [empty, short] = rows(`${HEAD5}| D-1 | q | d | active |  |\n| D-2 | q | d |\n`);
  assert.equal(empty.landing, "");
  assert.deepEqual(empty.landingTargets, []);
  assert.equal(short.status, undefined);
  assert.equal(short.landing, undefined);
  assert.deepEqual(short.cells, ["D-2", "q", "d"]);
});

test("line endings and a byte order mark do not reach the cells", () => {
  const lf = rows(`${HEAD6}| D-1 | q | d | active | [x](x.md#u) | owner |\n`);
  const crlf = rows(`\uFEFF${HEAD6}| D-1 | q | d | active | [x](x.md#u) | owner |\n`.replace(/\n/g, "\r\n"));
  assert.deepEqual(crlf, lf);
  const [headerless] = rows("\uFEFF| D-1 | q | d | active | [x](x.md#u) | owner |\r\n");
  assert.deepEqual(headerless.cells, lf[0].cells);
});

test("a headerless landing that starts with a comment still gives its link, and a comment before the row makes it no row", () => {
  const [row] = rows("# Decisions\n\n| D-1 | q | d | active | <!-- moved --> [here](rules.md#x) |\n");
  assert.deepEqual(row.landingTargets, ["rules.md#x"]);
  assert.equal(row.landing, "<!-- moved --> [here](rules.md#x)");
  assert.deepEqual(rows("# Decisions\n\n<!--old-->| D-1 | q | d | active | [x](x.md) |\n"), []);
});

test("lines ended by a carriage return alone are read without an error", () => {
  const found = rows("| Id | Q | D | S | L |\r|---|---|---|---|---|\rD-1 | q | d | active | [x](x.md#u)\r");
  assert.deepEqual(found.map((row) => row.cells), [["D-1", "q", "d", "active", "[x](x.md#u)"]]);
});

test("a no-break space is part of a cell, not padding, so the cell it fills is there", () => {
  const [row] = rows(`${HEAD5}D-1|q|d|active|\u00A0\n`);
  assert.equal(row.landing, "\u00A0");
  assert.equal(row.width, 5);
});

test("width counts the cells as written, an empty one past the header included", () => {
  const [row] = rows(`${HEAD5}| D-1 | q | d | active | [d](d.md#u) |  |\n`);
  assert.deepEqual([row.columns, row.width, row.cells.length], [5, 6, 5]);
});

test("a headerless row reads its landing in a table cell, so a link the closing pipe ends, or one after a code span or comment opened in an earlier cell, is found", () => {
  const read = (row) => rows(`# Decisions\n\n${row}\n`)[0].landingTargets;
  assert.deepEqual(read("| D-1 | q | d | active | [local](rules.md#x) https://example.com/a|"), ["rules.md#x", "https://example.com/a"]);
  assert.deepEqual(read("| D-1 | q | d | code` | [x](rules.md#x)` |"), ["rules.md#x"]);
  assert.deepEqual(read("| D-1 | q | d | active | www&#46;example.com |"), ["http://www.example.com"]);
  assert.deepEqual(rows("# Decisions\n\n<div>\n| D-1 | q | d | active | [x](x.md#u) |\n</div>\n")[0].landingTargets, ["x.md#u"]);
});

test("a line whose start is inside a comment is no row, whatever follows the comment's end", () => {
  const text = "# Decisions\n\n<!-- hidden\n| D-1 | q | d | active | [wrong](wrong.md) | -->| D-2 | q | d | active | [right](right.md) |\n";
  assert.deepEqual(rows(text), []);
});

test("a headerless row reads footnotes and reference labels by the document's definitions", () => {
  const tail = "\n\n[^why]: Confirmed at review.\n\n[tag\\ ]: rules.md#x\n";
  const row = "| D-1 | q | d | active[^why] | [here][tag\\ ] |";
  const [headerless] = rows(`# Decisions\n\n${row}${tail}`);
  const [tabled] = rows(`# Decisions\n\n${HEAD5}${row}${tail}`);
  assert.equal(headerless.status, "active");
  assert.deepEqual(headerless.landingTargets, ["rules.md#x"]);
  assert.deepEqual({ ...headerless, line: tabled.line, columns: 5 }, tabled);
});

test("a headerless line that holds a carriage return of its own is no row, and the rows after it keep their own cells", () => {
  const found = rows("# Decisions\n\n| D-1 | q | d | active | [x](x.md#u) |\r| D-9 | q | d | withdrawn | [x](x.md#u) |\n| D-2 | q | d | active | [y](y.md#v) |\n");
  assert.deepEqual(found.map((row) => [row.name, row.status, row.landingTargets]), [["D-2", "active", ["y.md#v"]]]);
});

test("a headerless row tells definitions apart as the parser does, escapes and character references included", () => {
  const tail = "\n\n[a&amp;b]: approved.md#x\n[a&b]: missing.md#x\n\n[a\\]b]: escaped.md#x\n\n[\\^c]: caret.md#x\n\n[^a&amp;b]: checked\n";
  const row = "| D-1 | q | d | active[^a&amp;b] | [one][a&b] [two][A&AMP;B] [three][a\\]b] [four][\\^c] |";
  const [headerless] = rows(`# Decisions\n\n${row}${tail}`);
  const [tabled] = rows(`# Decisions\n\n${HEAD5}${row}${tail}`);
  assert.equal(headerless.status, "active");
  assert.deepEqual(headerless.landingTargets, ["missing.md#x", "approved.md#x", "escaped.md#x", "caret.md#x"]);
  assert.deepEqual({ ...headerless, line: tabled.line, columns: 5 }, tabled);
});

test("a table row is read once, even when an earlier lone carriage return makes the parser count lines otherwise", () => {
  assert.deepEqual(rows("intro\rmore\n\n| Id |\n|---|\n| D-1 |\n").map((row) => row.name), ["D-1"]);
});

test("a link label that starts with a caret after a space stays a link definition in a headerless row", () => {
  const tail = "\n\n[ ^why]: rules.md#x\n\n[ ^tag\\ ]: tag.md#x\n";
  const row = "| D-1 | q | d | active | [here][ ^why] [there][ ^tag\\ ] |";
  assert.deepEqual(rows(`# Decisions\n\n${row}${tail}`)[0].landingTargets, ["rules.md#x", "tag.md#x"]);
  assert.deepEqual(rows(`# Decisions\n\n${HEAD5}${row}${tail}`)[0].landingTargets, ["rules.md#x", "tag.md#x"]);
});

test("a decision row that the parser reads as a table's header is still read, as before", () => {
  assert.deepEqual(rows("| D-1 | q | d | active | [x](missing.md) |\n|---|---|---|---|---|\n").map((row) => row.landingTargets), [["missing.md"]]);
});

test("rows are told apart by where they start, so a table row and a later headerless row both stay when lone carriage returns shift the line count", () => {
  const text = "a\rb\rc\n\n| Id |\n|---|\n| D-1 |\n\n| D-2 | q | d | active | [x](missing.md) |\n";
  assert.deepEqual(rows(text).map((row) => row.name), ["D-1", "D-2"]);
});
