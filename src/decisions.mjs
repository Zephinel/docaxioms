// The decision table, as every check reads it: its rows, their ids, places, status, landing and the text of each cell.
import { toString } from "mdast-util-to-string";
import { extractLinkTargets } from "./markdown.mjs";

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A pattern for a decision number as a word of its own: not part of a longer name such as foo-D-1 or D-1-beta. A dash
 * on its own still bounds it, as in D-1--D-3.
 */
export const citing = (number) => `(?<!\\w|\\w-)${number}(?!\\w|-\\w)`;

/** The cells as written, without the empty ones at the end, so that a missing cell and an empty one read the same. */
const trimmed = (cells) => {
  const out = [...cells];
  while (out.length && out.at(-1) === "") out.pop();
  return out;
};

/**
 * Decision rows of a parsed decisions document (`parseMarkdown`), read with the profile's `decisions` settings: GFM table
 * rows first, then pipe rows outside fenced code blocks and HTML comments that no table holds. Status is the fourth cell
 * and landing the fifth, from `landedSection` onward (or all rows if unset). `cells` is the trimmed Markdown of each
 * cell, links as written; `by` is the sixth cell, "" when it is missing or empty.
 */
export function parseDecisionRows(md, { id, landedSection }) {
  const idRegex = new RegExp(`^${escape(id)}(\\d+)$`);
  const lineIdRegex = new RegExp(`^\\| ${escape(id)}(\\d+) \\|`);
  const landedAtLine = landedSection
    ? (md.sections.find((sec) => sec.line.startsWith(landedSection))?.start ?? Infinity)
    : -1;
  const isLanded = (lineIndex) => lineIndex >= landedAtLine;
  const row = (number, lineIndex, texts, status, landingTargets) => {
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
    };
  };

  const rowsByLine = new Map();

  // Primary: real GFM table rows from the AST. A cell's text runs from its first child to its last, without the pipes.
  for (const node of md.tree.children) {
    if (node.type !== "table") continue;
    for (let i = 1; i < node.children.length; i += 1) {
      const rowNode = node.children[i];
      const lineIndex = rowNode.position.start.line - 1;
      const cells = rowNode.children;
      const first = cells[0] ? toString(cells[0]).trim() : "";
      const match = idRegex.exec(first);
      if (!match) continue;
      const texts = cells.map((cell) => (cell.children.length
        ? md.text.slice(cell.children[0].position.start.offset, cell.children.at(-1).position.end.offset).trim()
        : ""));
      const landed = isLanded(lineIndex);
      const status = landed && cells[3] ? toString(cells[3]).trim() : undefined;
      rowsByLine.set(lineIndex, row(match[1], lineIndex, texts, status, landed && cells[4] ? md.linksIn(cells[4]) : undefined));
    }
  }

  // Fallback: headerless pipe rows outside fenced code blocks and HTML comments.
  // The text keeps a leading byte order mark so that its offsets hold; as lines, the first one is read without it.
  const lines = md.withoutFencesAndComments.replace(/^﻿/, "").split("\n");
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    if (rowsByLine.has(lineIndex)) continue;
    const match = lineIdRegex.exec(lines[lineIndex]);
    if (!match) continue;
    const texts = lines[lineIndex].split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim());
    const landed = isLanded(lineIndex);
    const landing = landed ? texts[4] : undefined;
    rowsByLine.set(lineIndex, row(match[1], lineIndex, texts, landed ? texts[3] : undefined,
      landing !== undefined ? extractLinkTargets(landing, md.definitions) : undefined));
  }

  return [...rowsByLine.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, one]) => one);
}

/** The rows of the project's decisions file (`profile.decisions.file`). */
export const decisionRows = (p) => parseDecisionRows(p.markdown(p.profile.decisions.file), p.profile.decisions);
