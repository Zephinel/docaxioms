// The decision table, as every check reads it: its rows, their ids, places, status, landing and the text of each cell.
import { toString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";
import { parseMarkdown, withoutLinkTargets } from "./markdown.mjs";

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A pattern for a decision number as a word of its own: not part of a longer name such as foo-D-1 or D-1-beta. A dash
 * on its own still bounds it, as in D-1--D-3.
 */
export const citing = (number) => `(?<!\\w|\\w-)${number}(?!\\w|-\\w)`;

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
 * Headerless rows read as the body of one table, in a document of their own: a one-cell header (a body row keeps the
 * cells past it), the lines, a blank line, then the document's link and footnote definitions, which a table cell cannot
 * hold open. A definition is written by the identifier a reference to it is matched under, so the written label matches
 * the same way. A link label gets a space, which the parser trims before matching, where it ends in an odd run of
 * backslashes, so that the backslash escapes no bracket, and where it starts with a caret, so that it stays a link
 * definition and not a footnote one. Returns the parsed document and the table's row nodes by the line they start
 * on, which is the index in `lines` while no line holds a line ending.
 */
function asTable(lines, md) {
  const label = (id) => `${id.startsWith("^") ? " " : ""}${id}${/(?:^|[^\\])(?:\\\\)*\\$/.test(id) ? " " : ""}`;
  const destination = (url) => url.replace(/[\\<>&]/g, "\\$&").replace(/\n/g, "&#10;").replace(/\r/g, "&#13;");
  const defined = [...md.definitions].map(([id, url]) => `[${label(id)}]: <${destination(url)}>`);
  visit(md.tree, "footnoteDefinition", (node) => { defined.push(`[^${node.identifier}]: -`); });
  const text = ["| |", "|-|", ...lines, "", ...defined.flatMap((one) => [one, ""])].join("\n");
  const parsed = parseMarkdown(text);
  const table = parsed.tree.children[0];
  const rows = new Array(lines.length);
  if (table?.type === "table") for (const node of table.children.slice(1)) rows[node.position.start.line - 3] = node;
  return { parsed, rows };
}

/**
 * Decision rows of a parsed decisions document (`parseMarkdown`), read with the profile's `decisions` settings: the body
 * rows of top-level GFM tables whose first cell is a decision id; then the lines that scan did not read which start
 * `| <id> |` outside fenced code blocks and HTML comments, each read as a row of a table. Status is the fourth cell's
 * text and landing the fifth cell, from `landedSection` onward (or all rows if unset). `cells` is the Markdown source of
 * each cell without padding, split by the table rules; `by` is the sixth cell, "" when it is missing or empty; `width`
 * is how many cells the row has as written; `columns` is the width of its table's header, undefined without one;
 * `landed` is whether the row is from `landedSection` onward, where rows have a status and a landing.
 */
export function parseDecisionRows(md, { id, landedSection }) {
  const idRegex = new RegExp(`^${escape(id)}(\\d+)$`);
  const lineIdRegex = new RegExp(`^\\| ${escape(id)}(\\d+) \\|`);
  // Rows are placed by where they start in the source, which both readings agree on whatever counts as a line ending.
  const landedAt = landedSection
    ? (md.sections.find((sec) => sec.line.startsWith(landedSection))?.node.position.start.offset ?? Infinity)
    : -1;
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
      landing: landed ? written[4] : undefined,
      landingTargets: landed && nodes[4] ? links(nodes[4]) : undefined,
      landed,
      cells,
      by: cells[5] ?? "",
      width: written.length,
      columns,
    });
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

  return [...rowsAt.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, one]) => one);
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
export function statusMoves(before, after, id) {
  if (before === after) return true;
  const from = statusForm(before ?? "", id);
  const to = statusForm(after ?? "", id);
  if (!from) return true;
  if (!to || to.kind === "active") return false;
  if (from.kind === "active") return true;
  if (from.kind === "partly") return to.kind !== "partly" || to.parts.startsWith(from.parts);
  return from.kind === "withdrawn" && from.bare && to.kind === "withdrawn";
}

// A cell as the guard compares it: without its link targets and its surrounding white space.
const comparable = (cell) => withoutLinkTargets(cell ?? "").trim();

/**
 * The rows of the base (`before`) that the current table (`after`) rewrote, each as `{ row, now, change }`: `gone`
 * when no row has its id any more; `cells` when a row from `landedSection` onward changed what was asked or what was
 * decided (the second and third cells), or a row from before it changed anywhere; `status` when its status moved in a
 * way `statusMoves` does not allow. Rows are paired by id, in order where an id is written more than once. Link
 * targets, the landing of a row with a status, and a missing cell against an empty one are no change.
 */
export function rewrittenRows(before, after, id) {
  const waiting = new Map();
  for (const row of after) waiting.set(row.name, [...(waiting.get(row.name) ?? []), row]);
  return before.flatMap((row) => {
    const now = waiting.get(row.name)?.shift();
    if (!now) return [{ row, now, change: "gone" }];
    const compared = row.landed ? [1, 2] : [...Array(Math.max(row.cells.length, now.cells.length)).keys()];
    if (compared.some((index) => comparable(row.cells[index]) !== comparable(now.cells[index]))) return [{ row, now, change: "cells" }];
    if (row.landed && !statusMoves(row.status, now.status, id)) return [{ row, now, change: "status" }];
    return [];
  });
}

/** The rows of the project's decisions file (`profile.decisions.file`). */
export const decisionRows = (p) => parseDecisionRows(p.markdown(p.profile.decisions.file), p.profile.decisions);
