// AD-30. Resolve references and cut sections on a normalised copy of the whole document.
// None of these offsets are used to edit the original.
import { visit } from "unist-util-visit";
import { sha256, toLf } from "./eol.mjs";
import { namingTags, parseMarkdown, passageLinks, withoutLinkTargets } from "./markdown.mjs";

export function passages(source, parsePin) {
  const text = toLf(source.replace(/^\uFEFF/, ""));
  const md = parseMarkdown(text);
  const ranges = passageLinks(text);
  for (const [start, end] of namingTags(md)) ranges.push([start, end, ""]);
  for (const comment of md.htmlComments) {
    const pin = parsePin(comment);
    if (pin && !pin.malformed) ranges.push([pin.start, pin.end, ""]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const code = new Set();
  visit(md.tree, "code", ({ position }) => {
    for (let line = position.start.line; line <= position.end.line; line++) code.add(line);
  });
  const starts = [0];
  for (const line of md.lines) starts.push(starts.at(-1) + line.length + 1);

  function digest(from, to, first) {
    const lines = [];
    let blank = false;
    for (let line = first; from < to; line++) {
      let end = Math.min(starts[line] - 1, to);
      if (code.has(line)) {
        if (blank) lines.push("");
        lines.push(text.slice(from, end));
        blank = false;
      } else {
        // A link target spanning lines becomes a single mark. A removed comment or definition
        // leaves each of its lines to be judged on the text that remains.
        const edits = [];
        for (const range of ranges) {
          const [a, b, mark] = range;
          if (a >= end) break;
          if (b <= from) continue;
          edits.push(range);
          if (mark) while (end < b && end < to) end = Math.min(starts[++line] - 1, to);
        }
        let value = withoutLinkTargets(text, edits, from, end);
        if (edits.some(([a, b, mark]) => !mark && !text.slice(b, end).trim())) value = value.trimEnd();
        if (/^[> \t]*$/.test(value)) {
          if (!edits.length && lines.length) blank = true;
        } else {
          if (blank) lines.push("");
          lines.push(value);
          blank = false;
        }
      }
      from = end + 1;
    }
    return lines.length ? sha256(lines.join("\n")) : undefined;
  }

  const byPlace = new Map();
  function at(offset) {
    if (byPlace.has(offset)) return byPlace.get(offset);
    const anchor = md.anchors.find((one) => one.at === offset);
    if (!anchor) return undefined;
    const section = md.sections.find((one) => one.node.position.start.offset === offset);
    const first = section ? section.start + 1 : text.slice(0, offset).split("\n").length;
    const from = section ? starts[section.node.position.end.line] : offset;
    const to = section ? starts[section.end] - 1 : offset + anchor.passage.length;
    const last = Math.min(section ? section.end : first + anchor.passage.split("\n").length - 1, md.lines.length - Number(text.endsWith("\n")));
    const result = { first, last, full: digest(from, to, section ? section.node.position.end.line + 1 : first) };
    byPlace.set(offset, result);
    return result;
  }

  function unique(hash) {
    const places = new Set(md.anchors.map((one) => one.at));
    const matches = [...places].filter((offset) => at(offset).full?.startsWith(hash));
    return matches.length === 1 ? matches[0] : undefined;
  }
  // Direct prose stops at the next heading of any depth. The file root
  // starts on the first line and has no heading of its own.
  function direct(section, next) {
    const start = section?.node.position.end.line ?? 0;
    const end = Math.min(section?.end ?? md.lines.length, next?.start ?? md.lines.length);
    return { from: starts[start], to: starts[end], full: digest(starts[start], starts[end] - 1, start + 1) };
  }
  return { md, at, unique, direct };
}
