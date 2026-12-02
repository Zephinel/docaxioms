// The decision table, as every check reads it: its rows, their ids, places, status, landing and the text of each cell.
import { toString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";
import { parseMarkdown } from "./markdown.mjs";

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
 * hold open. A definition is written by its identifier, which is how the parser matches a reference to it, so writing it
 * back gives the same identifier; one that ends in an odd run of backslashes gets a space, which the parser drops, so
 * that the backslash escapes no bracket. Returns the parsed document and the table's row nodes by the line they start
 * on, which is the index in `lines` while no line holds a line ending.
 */
function asTable(lines, md) {
  const label = (id) => (/(?:^|[^\\])(?:\\\\)*\\$/.test(id) ? `${id} ` : id);
  const destination = (url) => url.replace(/[\\<>&]/g, "\\$&").replace(/\n/g, "&#10;").replace(/\r/g, "&#13;");
  const defined = [...md.definitions].map(([id, url]) => `[${label(id)}]: <${destination(url)}>`);
  visit(md.tree, "footnoteDefinition", (node) => { defined.push(`[^${label(node.identifier)}]: -`); });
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
 * is how many cells the row has as written; `columns` is the width of its table's header, undefined without one.
 */
export function parseDecisionRows(md, { id, landedSection }) {
  const idRegex = new RegExp(`^${escape(id)}(\\d+)$`);
  const lineIdRegex = new RegExp(`^\\| ${escape(id)}(\\d+) \\|`);
  const landedAtLine = landedSection
    ? (md.sections.find((sec) => sec.line.startsWith(landedSection))?.start ?? Infinity)
    : -1;
  const isLanded = (lineIndex) => lineIndex >= landedAtLine;
  const rowsByLine = new Map();
  const add = (number, lineIndex, line, nodes, links, columns) => {
    const written = splitRow(line);
    const cells = trimmed(written);
    const landed = isLanded(lineIndex);
    rowsByLine.set(lineIndex, {
      number: Number(number),
      name: `${id}${number}`,
      line: lineIndex + 1,
      status: landed && nodes[3] ? toString(nodes[3]).trim() : undefined,
      landing: landed ? written[4] : undefined,
      landingTargets: landed && nodes[4] ? links(nodes[4]) : undefined,
      cells,
      by: cells[5] ?? "",
      width: written.length,
      columns,
    });
  };

  // Primary: real GFM table rows from the AST; their cells are read from the row's source.
  // Where each table row starts in the source, so that no line is read twice when the parser counts lines otherwise.
  const tableRows = new Set();
  for (const node of md.tree.children) {
    if (node.type !== "table") continue;
    for (const rowNode of node.children) tableRows.add(rowNode.position.start.offset);
    const columns = node.children[0].children.length;
    for (const rowNode of node.children.slice(1)) {
      const nodes = rowNode.children;
      const match = idRegex.exec(nodes[0] ? toString(nodes[0]).trim() : "");
      if (!match) continue;
      const line = md.text.slice(rowNode.position.start.offset, rowNode.position.end.offset);
      add(match[1], rowNode.position.start.line - 1, line, nodes, md.linksIn, columns);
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
    if (!match || line.includes("\r") || rowsByLine.has(lineIndex) || tableRows.has(at) || !lineIdRegex.test(visible[lineIndex].slice(from))) continue;
    while (next < comments.length && comments[next].end <= at) next += 1;
    if (next < comments.length && comments[next].start <= at) continue;
    candidates.push({ lineIndex, line, number: match[1] });
  }
  if (candidates.length) {
    const { parsed, rows } = asTable(candidates.map((one) => one.line), md);
    candidates.forEach(({ lineIndex, line, number }, index) => add(number, lineIndex, line, rows[index]?.children ?? [], parsed.linksIn, undefined));
  }

  return [...rowsByLine.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, one]) => one);
}

/** The rows of the project's decisions file (`profile.decisions.file`). */
export const decisionRows = (p) => parseDecisionRows(p.markdown(p.profile.decisions.file), p.profile.decisions);
