// The decision table, as every check reads it: its rows, their ids, places, status, landing and the text of each cell.
import { toString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";
import { parseMarkdown, withoutFences, withoutLinkTargets } from "./markdown.mjs";

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A pattern for a decision number as a word of its own: not part of a longer name such as foo-D-1 or D-1-beta. A dash
 * on its own still bounds it, as in D-1--D-3.
 */
export const citing = (number) => `(?<!\\w|\\w-)${number}(?!\\w|-\\w)`;

/** The decision numbers written in a file outside code blocks, as { name, line }; none in a file that citeExempt names. */
export function citations(p, file) {
  const { id, citeExempt } = p.profile.decisions;
  if (new RegExp(citeExempt ?? "^$").test(file)) return [];
  const text = file.endsWith(".md") ? p.markdown(file).withoutFences : withoutFences(p.read(file));
  return [...text.matchAll(new RegExp(citing(`${escape(id)}(\\d{1,4})`), "g"))]
    .map((match) => ({ name: match[0], line: text.slice(0, match.index).split("\n").length }));
}

// Table padding is spaces and tabs; other white space, such as a no-break space, is part of a cell.
const unpadded = (text) => text.replace(/^[ \t]+|[ \t]+$/g, "");

/**
 * The cells of a table row as written, by the table rules: a pipe after an even run of backslashes (none included) parts
 * two cells, and one at the start or the end of the row is no cell. Each cell is its text without padding.
 */
const splitRow = (line) => {
  const cells = unpadded(line).split(/(?<=(?:^|[^\\])(?:\\\\)*)\|/).map(unpadded);
  if (cells.length > 1 && cells[0] === "") cells.shift();
  if (cells.length > 1 && cells.at(-1) === "") cells.pop();
  return cells;
};

/** The cells, without the empty ones at the end, so that a missing cell and an empty one read the same. */
const trimmed = (cells) => {
  const out = [...cells];
  while (out.length && out.at(-1) === "") out.pop();
  return out;
};

/**
 * The link and footnote definitions of a parsed document, each written as a line by the identifier a reference to it
 * is matched under, so that the written label matches the same way. A link label gets a space, which the parser trims
 * before matching, where it ends in an odd run of backslashes, so that the backslash escapes no bracket, and where it
 * starts with a caret, so that it stays a link definition and not a footnote one.
 */
function definitionsOf(md) {
  const label = (id) => `${id.startsWith("^") ? " " : ""}${id}${/(?:^|[^\\])(?:\\\\)*\\$/.test(id) ? " " : ""}`;
  const destination = (url) => url.replace(/[\\<>&]/g, "\\$&").replace(/\n/g, "&#10;").replace(/\r/g, "&#13;");
  // A title the parser reads back as it is: punctuation escaped, line breaks as references, so none starts a block.
  const written = (text) => text.replace(/[!-/:-@[-`{-~]/g, "\\$&").replace(/\n/g, "&#10;").replace(/\r/g, "&#13;");
  // The first definition of a label is the one that counts, with its title.
  const seen = new Set();
  const defined = [];
  visit(md.tree, "definition", (node) => {
    const id = node.identifier.toLowerCase();
    if (seen.has(id)) return;
    seen.add(id);
    const title = node.title ? ` "${written(node.title)}"` : "";
    defined.push(`[${label(id)}]: <${destination(node.url)}>${title}`);
  });
  visit(md.tree, "footnoteDefinition", (node) => { defined.push(`[^${node.identifier}]: -`); });
  return defined;
}

/**
 * The cells as the guard against rewriting compares them: each without its link targets (`withoutLinkTargets`) and
 * its surrounding white space, read as inline text of a table cell with the document's definitions, all in one parse.
 * A cell is put after a word so that nothing in it starts a block, as nothing does in a table.
 */
function bareCells(cells, md) {
  const parts = withoutLinkTargets([...cells.map((cell) => `x ${cell}`), ...definitionsOf(md)].join("\n\n")).split("\n\n");
  return cells.map((_, index) => parts[index].slice(2).trim());
}

/**
 * The text of each By cell as it reads: its Markdown as inline text, without formatting, link targets or HTML (so
 * without comments), in one parse with the document's definitions (`definitionsOf`), as a table cell reads them. A
 * cell is put after a word so that nothing in it starts a block.
 */
function byTexts(cells, md) {
  const tree = parseMarkdown([...cells.map((cell) => `x ${cell}`), ...definitionsOf(md)].join("\n\n")).tree;
  return tree.children.slice(0, cells.length).map((node) => toString(node, { includeHtml: false }).slice(2).trim());
}

/**
 * Who made a decision, by its By cell as it reads (`text`): `{ kind: "owner", explicit }` when it is empty (not
 * explicit) or `owner` in any case; `{ kind: "agent", ref }` for `agent (<id>)`, an application of the decision `ref`
 * of the owner's delegation, its id written with the prefix `id`; undefined for any other text.
 */
export function byForm(text, id) {
  if (text === "") return { kind: "owner", explicit: false };
  if (text.toLowerCase() === "owner") return { kind: "owner", explicit: true };
  const agent = new RegExp(`^agent \\((${escape(id)}\\d+)\\)$`).exec(text);
  return agent ? { kind: "agent", ref: agent[1] } : undefined;
}

/** One By value as a key: the owner's, empty or written, are one; an agent's names its delegation. */
export const byKey = (form, text) => (form ? (form.kind === "owner" ? "owner" : `agent ${form.ref}`) : `text ${text}`);

/**
 * Headerless rows read as the body of one table, in a document of their own: a one-cell header (a body row keeps the
 * cells past it), the lines, a blank line, then the document's definitions (`definitionsOf`), which a table cell cannot
 * hold open. Returns the parsed document and the table's row nodes by the line they start
 * on, which is the index in `lines` while no line holds a line ending.
 */
function asTable(lines, md) {
  const text = ["| |", "|-|", ...lines, "", ...definitionsOf(md).flatMap((one) => [one, ""])].join("\n");
  const parsed = parseMarkdown(text);
  const table = parsed.tree.children[0];
  const rows = new Array(lines.length);
  if (table?.type === "table") for (const node of table.children.slice(1)) rows[node.position.start.line - 3] = node;
  return { parsed, rows };
}

// A headerless row read as table cells can reveal links that the surrounding paragraph hides.
const cellTargets = new WeakMap();
export const rowTargets = row => cellTargets.get(row);

/** Where in `md` the first heading whose line starts with `landedSection` is: Infinity without one, -1 when it is not set. */
export function landedOffset(md, landedSection) {
  return landedSection
    ? (md.sections.find((sec) => sec.line.startsWith(landedSection))?.node.position.start.offset ?? Infinity)
    : -1;
}

/**
 * Decision rows of a parsed decisions document (`parseMarkdown`), read with the profile's `decisions` settings: the body
 * rows of top-level GFM tables whose first cell is a decision id; then the lines that scan did not read which start
 * `| <id> |` outside fenced code blocks and HTML comments, each read as a row of a table. Status is the fourth cell's
 * text and landing the fifth cell, from `landedSection` onward (or all rows if unset). `cells` is the Markdown source of
 * each cell without padding, split by the table rules; `by` is the sixth cell, "" when it is missing or empty; `width`
 * is how many cells the row has as written; `columns` is the width of its table's header, undefined without one;
 * `landed` is whether the row is from `landedSection` onward, where rows have a status and a landing; `statusText` is
 * the fourth cell's text as `status` reads it, on every row (for a row that moved above `landedSection`); `bare` is each
 * cell as the guard against rewriting compares it (`bareCells`); `byText` is the sixth cell as it reads (`byTexts`) and
 * `byForm` who it says made the decision (`byForm`), undefined when it is none of the forms.
 */
export function parseDecisionRows(md, { id, landedSection }) {
  const idRegex = new RegExp(`^${escape(id)}(\\d+)$`);
  const lineIdRegex = new RegExp(`^\\| ${escape(id)}(\\d+) \\|`);
  // Rows are placed by where they start in the source, which both readings agree on whatever counts as a line ending.
  const landedAt = landedOffset(md, landedSection);
  const rowsAt = new Map();
  const add = (offset, number, lineIndex, line, nodes, links, columns) => {
    const written = splitRow(line);
    const cells = trimmed(written);
    const landed = offset >= landedAt;
    rowsAt.set(offset, {
      number: Number(number),
      name: `${id}${number}`,
      line: lineIndex + 1,
      status: landed && nodes[3] ? toString(nodes[3]).trim() : undefined,
      statusText: nodes[3] ? toString(nodes[3]).trim() : undefined,
      landing: landed ? written[4] : undefined,
      landingTargets: landed && nodes[4] ? links(nodes[4]) : undefined,
      landed,
      cells,
      by: cells[5] ?? "",
      width: written.length,
      columns,
    });
    cellTargets.set(rowsAt.get(offset), nodes.flatMap(links));
  };

  // Primary: real GFM table rows from the AST; their cells are read from the row's source.
  for (const node of md.tree.children) {
    if (node.type !== "table") continue;
    const columns = node.children[0].children.length;
    for (const rowNode of node.children.slice(1)) {
      const nodes = rowNode.children;
      const match = idRegex.exec(nodes[0] ? toString(nodes[0]).trim() : "");
      if (!match) continue;
      const line = md.text.slice(rowNode.position.start.offset, rowNode.position.end.offset);
      add(rowNode.position.start.offset, match[1], rowNode.position.start.line - 1, line, nodes, md.linksIn, columns);
    }
  }

  // Fallback: lines written as rows outside any table. A line counts where it starts `| <id> |` as written, and that
  // start is neither blanked as part of a fenced code block nor inside an HTML comment.
  const visible = md.withoutFencesAndComments.split("\n");
  const comments = [...md.htmlComments].sort((a, b) => a.start - b.start);
  const candidates = [];
  for (let lineIndex = 0, start = 0, next = 0; lineIndex < visible.length; lineIndex += 1) {
    const newline = md.text.indexOf("\n", start);
    const end = newline === -1 ? md.text.length : newline;
    // A byte order mark is not text: the first line is read without it.
    const from = lineIndex === 0 && md.text.startsWith("\uFEFF") ? 1 : 0;
    const at = start + from;
    const line = md.text.slice(at, end).replace(/\r$/, "");
    start = end + 1;
    const match = lineIdRegex.exec(line);
    // The tool splits lines on line feeds only, so a line that still holds a carriage return is not read as one row.
    if (!match || line.includes("\r") || rowsAt.has(at) || !lineIdRegex.test(visible[lineIndex].slice(from))) continue;
    while (next < comments.length && comments[next].end <= at) next += 1;
    if (next < comments.length && comments[next].start <= at) continue;
    candidates.push({ at, lineIndex, line, number: match[1] });
  }
  if (candidates.length) {
    const { parsed, rows } = asTable(candidates.map((one) => one.line), md);
    candidates.forEach(({ at, lineIndex, line, number }, index) => add(at, number, lineIndex, line, rows[index]?.children ?? [], parsed.linksIn, undefined));
  }

  const rows = [...rowsAt.entries()].sort((a, b) => a[0] - b[0]).map(([, one]) => one);
  const bare = bareCells(rows.flatMap((row) => row.cells), md);
  let at = 0;
  for (const row of rows) { row.bare = bare.slice(at, at + row.cells.length); at += row.cells.length; }
  const written = rows.filter((row) => row.by !== "");
  const texts = written.length ? byTexts(written.map((row) => row.by), md) : [];
  for (const row of rows) row.byText = "";
  written.forEach((row, index) => { row.byText = texts[index]; });
  for (const row of rows) row.byForm = byForm(row.byText, id);
  return rows;
}

/**
 * The form of a decision status, for decisions numbered `id` followed by digits: `active`, `superseded` (by <id>),
 * `partly` (superseded, with `parts`, the text in its brackets), or `withdrawn` (`bare` when it gives no when or why).
 * Undefined for any other text.
 */
export function statusForm(status, id) {
  const number = `${escape(id)}\\d+`;
  if (status === "active") return { kind: "active" };
  if (new RegExp(`^superseded by ${number}$`).test(status)) return { kind: "superseded" };
  const partly = new RegExp(`^partly superseded \\((.+ by ${number})\\)$`).exec(status);
  if (partly) return { kind: "partly", parts: partly[1] };
  if (status === "withdrawn") return { kind: "withdrawn", bare: true };
  if (/^withdrawn \(\S.*\)$/.test(status)) return { kind: "withdrawn", bare: false };
  return undefined;
}

/**
 * Whether a decision's status may go from `before` (the base's) to `after`: forward only. `active` may become any
 * other form; `partly superseded` may add parts after the ones it gives, or become `superseded` or `withdrawn`;
 * `superseded` and `withdrawn` are final, except that a bare `withdrawn` may gain its when and why; nothing goes back
 * to `active`. A status that was not valid may become anything: the status check reports one that still is not.
 */
export function statusMoves(before, after, id, idAfter = id) {
  if (before === after) return true;
  const from = statusForm(before ?? "", id);
  const to = statusForm(after ?? "", idAfter);
  if (!from) return true;
  if (!to || to.kind === "active") return false;
  if (from.kind === "active") return true;
  // Parts are added after the ones given, past a mark that is not part of an id, so `by D-4` cannot become `by D-40`.
  if (from.kind === "partly") return to.kind !== "partly" || (to.parts.startsWith(from.parts) && /^[^\w-]/.test(to.parts.slice(from.parts.length)));
  return from.kind === "withdrawn" && from.bare && to.kind === "withdrawn";
}

/**
 * Each row of `before` (the base) and `after` (now) to the row of the other side it pairs with: by id, in order where
 * an id is written more than once. A row with no partner is not in the map.
 */
export function pairs(before, after) {
  const waiting = new Map();
  for (const row of after) waiting.set(row.name, [...(waiting.get(row.name) ?? []), row]);
  const paired = new Map();
  for (const row of before) {
    const now = waiting.get(row.name)?.shift();
    if (now) paired.set(row, now).set(now, row);
  }
  return paired;
}

/**
 * The rows of the base (`before`) that the current table (`after`) rewrote, each as `{ row, now, change }`: `gone`
 * when no row has its id any more; `cells` when a row from `landedSection` onward changed what was asked or what was
 * decided (the second and third cells), or a row from before it changed anywhere; `status` when its status moved in a
 * way `statusMoves` does not allow, each side's status read with its own id prefix (`id`, `idAfter`); `unlanded` when
 * a row from `landedSection` onward, otherwise kept, is now above it, where neither its status nor its landing is
 * checked; `by` when its By cell names another maker (`byKey`: empty, missing and `owner` are one, and an agent's names
 * its delegation; a By of none of the forms is compared as `bare` has it). Rows are paired by id, in order where an id
 * is written more than once. Cells are compared as `bare` has them: link targets, the landing of a row with a status,
 * and a missing cell against an empty one are no change. A status cell that reads the same is no move.
 */
export function rewrittenRows(before, after, id, idAfter = id) {
  const paired = pairs(before, after);
  return before.flatMap((row) => {
    const now = paired.get(row);
    if (!now) return [{ row, now, change: "gone" }];
    const cell = (one, index) => one.bare[index] ?? "";
    // The By cell is compared by who it names (`byKey`), apart from the rest.
    const compared = row.landed ? [1, 2] : [...Array(Math.max(row.cells.length, now.cells.length)).keys()].filter((index) => index !== 5);
    if (compared.some((index) => cell(row, index) !== cell(now, index))) return [{ row, now, change: "cells" }];
    if (byKey(row.byForm, row.bare[5] ?? "") !== byKey(now.byForm, now.bare[5] ?? "")) return [{ row, now, change: "by" }];
    // A row out of the landed section has lost both status and landing checks, whatever its status says.
    if (row.landed && !now.landed) return [{ row, now, change: "unlanded" }];
    // A status that is not valid where the status check reads it is that check's to report.
    const unread = !statusForm(now.statusText ?? "", idAfter);
    if (row.landed && cell(row, 3) !== cell(now, 3) && !unread && !statusMoves(row.status, now.statusText, id, idAfter)) return [{ row, now, change: "status" }];
    return [];
  });
}

const rowsOnce = new WeakMap();
/** Returns the parsed decision rows of `profile.decisions.file`, cached per project. Treat the returned array as read-only. */
export function decisionRows(p) {
  if (!rowsOnce.has(p)) rowsOnce.set(p, parseDecisionRows(p.markdown(p.profile.decisions.file), p.profile.decisions));
  return rowsOnce.get(p);
}
