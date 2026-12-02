// The decision table, as every check reads it: its rows, their ids, places, status, landing and the text of each cell.
import { toString } from "mdast-util-to-string";
import { SKIP, visit } from "unist-util-visit";

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A pattern for a decision number as a word of its own: not part of a longer name such as foo-D-1 or D-1-beta. A dash
 * on its own still bounds it, as in D-1--D-3.
 */
export const citing = (number) => `(?<!\\w|\\w-)${number}(?!\\w|-\\w)`;

// Table padding is spaces and tabs; other white space, such as a no-break space, is part of a cell.
const PAD = /^[ \t]+|[ \t]+$/g;
const unpadded = (text) => text.replace(PAD, "");

/**
 * The cells of a table row as written, by the table rules: a pipe after an even run of backslashes (none included) parts
 * two cells, and one at the start or the end of the row is no cell. Each cell is { text, start, end }: its text without
 * padding, and where that text is in `line`.
 */
const splitRow = (line) => {
  const cells = [];
  const delimiters = [...line.matchAll(/(?<=(?:^|[^\\])(?:\\\\)*)\|/g)].map((one) => one.index);
  const bounds = [-1, ...delimiters, line.length];
  for (let i = 0; i + 1 < bounds.length; i += 1) {
    const raw = line.slice(bounds[i] + 1, bounds[i + 1]);
    const lead = raw.length - raw.replace(/^[ \t]+/, "").length;
    const text = unpadded(raw);
    cells.push({ text, start: bounds[i] + 1 + lead, end: bounds[i] + 1 + lead + text.length });
  }
  if (cells.length > 1 && cells[0].text === "" && delimiters.length && !unpadded(line.slice(0, delimiters[0]))) cells.shift();
  if (cells.length > 1 && cells.at(-1).text === "" && delimiters.length && !unpadded(line.slice(delimiters.at(-1) + 1))) cells.pop();
  return cells;
};

/** The cells' texts, without the empty ones at the end, so that a missing cell and an empty one read the same. */
const trimmed = (cells) => {
  const out = cells.map((cell) => cell.text);
  while (out.length && out.at(-1) === "") out.pop();
  return out;
};

/**
 * Decision rows of a parsed decisions document (`parseMarkdown`), read with the profile's `decisions` settings: the body
 * rows of top-level GFM tables whose first cell is a decision id, then the lines that scan did not read which are
 * written `| <id> |` outside fenced code blocks and HTML comments, read as a table row would be. Status is the fourth
 * cell and landing the fifth, from `landedSection` onward (or all rows if unset); status is a table cell's text as
 * `toString` gives it (HTML kept) and a headerless row's cell as written. `cells` is the Markdown source of each cell
 * without padding, split by the table rules in both cases; `by` is the sixth cell, "" when it is missing or empty;
 * `width` is how many cells the row has as written; `columns` is the width of its table's header, undefined without one.
 */
export function parseDecisionRows(md, { id, landedSection }) {
  const idRegex = new RegExp(`^${escape(id)}(\\d+)$`);
  const lineIdRegex = new RegExp(`^\\| ${escape(id)}(\\d+) \\|`);
  const landedAtLine = landedSection
    ? (md.sections.find((sec) => sec.line.startsWith(landedSection))?.start ?? Infinity)
    : -1;
  const isLanded = (lineIndex) => lineIndex >= landedAtLine;
  const row = (number, lineIndex, cells, status, landingTargets, columns) => {
    const texts = trimmed(cells);
    return {
      number: Number(number),
      name: `${id}${number}`,
      line: lineIndex + 1,
      status,
      landing: isLanded(lineIndex) ? cells[4]?.text : undefined,
      landingTargets,
      cells: texts,
      by: texts[5] ?? "",
      width: cells.length,
      columns,
    };
  };

  const rowsByLine = new Map();

  // Primary: real GFM table rows from the AST; their cells are read from the row's source.
  for (const node of md.tree.children) {
    if (node.type !== "table") continue;
    const columns = node.children[0].children.length;
    for (let i = 1; i < node.children.length; i += 1) {
      const rowNode = node.children[i];
      const lineIndex = rowNode.position.start.line - 1;
      const nodes = rowNode.children;
      const first = nodes[0] ? toString(nodes[0]).trim() : "";
      const match = idRegex.exec(first);
      if (!match) continue;
      const cells = splitRow(md.text.slice(rowNode.position.start.offset, rowNode.position.end.offset));
      const landed = isLanded(lineIndex);
      const status = landed && nodes[3] ? toString(nodes[3]).trim() : undefined;
      rowsByLine.set(lineIndex, row(match[1], lineIndex, cells, status, landed && nodes[4] ? md.linksIn(nodes[4]) : undefined, columns));
    }
  }

  // Fallback: headerless pipe rows, from the source line. Their links are the document's own, read where the landing
  // cell is written, so references resolve and HTML around them is read as in the document.
  const visible = md.withoutFencesAndComments.split("\n");
  const starts = [0];
  for (let at = md.text.indexOf("\n"); at !== -1; at = md.text.indexOf("\n", at + 1)) starts.push(at + 1);
  for (let lineIndex = 0; lineIndex < visible.length; lineIndex += 1) {
    if (rowsByLine.has(lineIndex)) continue;
    // A byte order mark is not text: the first line is read without it, and its offsets after it.
    const start = starts[lineIndex] + (lineIndex === 0 && md.text.startsWith("\uFEFF") ? 1 : 0);
    const line = md.text.slice(start, (starts[lineIndex + 1] ?? md.text.length + 1) - 1).replace(/\r$/, "");
    const match = lineIdRegex.exec(visible[lineIndex].slice(start - starts[lineIndex]));
    if (!match || !lineIdRegex.test(line)) continue;
    const cells = splitRow(line);
    const landed = isLanded(lineIndex);
    const landing = landed ? cells[4] : undefined;
    rowsByLine.set(lineIndex, row(match[1], lineIndex, cells, landed ? cells[3]?.text : undefined,
      landing && md.linksIn(within(md.tree, start + landing.start, start + landing.end)), undefined));
  }

  return [...rowsByLine.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, one]) => one);
}

/** The outermost nodes of `tree` written wholly between offsets `start` and `end`, as one tree. */
function within(tree, start, end) {
  const inside = (node) => node.position && node.position.start.offset >= start && node.position.end.offset <= end;
  const children = [];
  visit(tree, (node) => {
    if (node.type === "root" || !inside(node)) return undefined;
    children.push(node);
    return SKIP;
  });
  return { type: "root", children };
}

/** The rows of the project's decisions file (`profile.decisions.file`). */
export const decisionRows = (p) => parseDecisionRows(p.markdown(p.profile.decisions.file), p.profile.decisions);
