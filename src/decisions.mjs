// The decision table, as every check reads it: its rows, their ids, places, status, landing and the text of each cell.
import { toString } from "mdast-util-to-string";
import { extractLinkTargets } from "./markdown.mjs";

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A pattern for a decision number as a word of its own: not part of a longer name such as foo-D-1 or D-1-beta. A dash
 * on its own still bounds it, as in D-1--D-3.
 */
export const citing = (number) => `(?<!\\w|\\w-)${number}(?!\\w|-\\w)`;

/**
 * The cells of a table row as written, by the table rules: a pipe after an even run of backslashes (none included) parts
 * two cells, and one at the start or the end of the row is no cell. Each cell is trimmed.
 */
const splitRow = (line) => {
  const parts = line.trim().split(/(?<=(?:^|[^\\])(?:\\\\)*)\|/);
  if (parts[0] === "") parts.shift();
  if (parts.length > 1 && parts.at(-1) === "") parts.pop();
  return parts.map((cell) => cell.trim());
};

/** The trimmed cells, without the empty ones at the end, so that a missing cell and an empty one read the same. */
const trimmed = (cells) => {
  const out = [...cells];
  while (out.length && out.at(-1) === "") out.pop();
  return out;
};

/**
 * Decision rows of a parsed decisions document (`parseMarkdown`), read with the profile's `decisions` settings: the body
 * rows of top-level GFM tables whose first cell is a decision id, then rows written `| <id> |` that are in no such
 * table, outside fenced code blocks and HTML comments. Status is the fourth cell and landing the fifth, from
 * `landedSection` onward (or all rows if unset). `cells` is the trimmed Markdown source of each cell, split by the table
 * rules in both cases; `by` is the sixth cell, "" when it is missing or empty; `columns` is the width of the row's
 * table header, undefined for a row without one.
 */
export function parseDecisionRows(md, { id, landedSection }) {
  const idRegex = new RegExp(`^${escape(id)}(\\d+)$`);
  const lineIdRegex = new RegExp(`^\\| ${escape(id)}(\\d+) \\|`);
  const landedAtLine = landedSection
    ? (md.sections.find((sec) => sec.line.startsWith(landedSection))?.start ?? Infinity)
    : -1;
  const isLanded = (lineIndex) => lineIndex >= landedAtLine;
  // The text keeps a leading byte order mark so that its offsets hold; as lines, the first one is read without it.
  const source = md.text.replace(/^\uFEFF/, "").split("\n");
  const row = (number, lineIndex, texts, status, landingTargets, columns) => {
    const cells = trimmed(texts);
    return {
      number: Number(number),
      name: `${id}${number}`,
      line: lineIndex + 1,
      status,
      landing: isLanded(lineIndex) ? texts[4] : undefined,
      landingTargets,
      cells,
      by: cells[5] ?? "",
      columns,
    };
  };

  const rowsByLine = new Map();

  // Primary: real GFM table rows from the AST; their cells are read from the row's source line.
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
      const texts = splitRow(source[lineIndex]);
      const landed = isLanded(lineIndex);
      const status = landed && nodes[3] ? toString(nodes[3]).trim() : undefined;
      rowsByLine.set(lineIndex, row(match[1], lineIndex, texts, status, landed && nodes[4] ? md.linksIn(nodes[4]) : undefined, columns));
    }
  }

  // Fallback: headerless pipe rows outside fenced code blocks and HTML comments, read from the source line.
  const visible = md.withoutFencesAndComments.replace(/^\uFEFF/, "").split("\n");
  for (let lineIndex = 0; lineIndex < visible.length; lineIndex += 1) {
    if (rowsByLine.has(lineIndex)) continue;
    const match = lineIdRegex.exec(visible[lineIndex]);
    if (!match) continue;
    const texts = splitRow(source[lineIndex]);
    const landed = isLanded(lineIndex);
    const landing = landed ? texts[4] : undefined;
    rowsByLine.set(lineIndex, row(match[1], lineIndex, texts, landed ? texts[3] : undefined,
      landing !== undefined ? extractLinkTargets(landing, md.definitions) : undefined, undefined));
  }

  return [...rowsByLine.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, one]) => one);
}

/** The rows of the project's decisions file (`profile.decisions.file`). */
export const decisionRows = (p) => parseDecisionRows(p.markdown(p.profile.decisions.file), p.profile.decisions);
