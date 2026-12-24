// Markdown parsing built on remark (CommonMark + GFM), parse5 for the HTML in it, and github-slugger.
// Replaces regex-based Markdown scanning while preserving exact source offsets and line ranges.
import GithubSlugger from "github-slugger";
import { parse, postprocess, preprocess } from "micromark";
import { gfm } from "micromark-extension-gfm";
import { toString } from "mdast-util-to-string";
import { html, parseFragment } from "parse5";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";

const parser = unified().use(remarkParse).use(remarkGfm);

/**
 * Whether a link or import target is an address of another site rather than a path: a scheme of two characters or more, the first a letter,
 * or `//`. One letter and a colon is a drive.
 */
export const isAddress = (target) => /^(?:[a-z][a-z0-9+.-]+:|\/\/)/i.test(target);

const safeDecode = (text) => {
  try { return decodeURIComponent(text); } catch { return text; }
};

// The parser drops one leading byte order mark and counts its offsets without it; a second one is text. Every offset
// taken from the parser goes through `treeOf` or `tokensOf`, which move it by this much onto the text as written.
const dropped = (text) => (text.startsWith("\uFEFF") ? 1 : 0);
const moved = (point, by) => ({ ...point, offset: point.offset + by });

/** The syntax tree of `text`, with every offset on the text as written. */
function treeOf(text) {
  const tree = parser.parse(text);
  const by = dropped(text);
  if (by) visit(tree, (node) => {
    if (node.position) node.position = { ...node.position, start: moved(node.position.start, by), end: moved(node.position.end, by) };
  });
  return tree;
}

/** The parser's tokens of `text` in order, each as { type, start, end }, with offsets on the text as written. */
function tokensOf(text) {
  const by = dropped(text);
  return postprocess(parse({ extensions: [gfm()] }).document().write(preprocess()(text, undefined, true)))
    .filter(([kind]) => kind === "enter")
    .map(([, token]) => ({ type: token.type, start: token.start.offset + by, end: token.end.offset + by }));
}

/** Parses a Markdown document once and returns AST-derived queries for headings, anchors, links, inline code and HTML comments. */
export function parseMarkdown(text) {
  const tree = treeOf(text);
  // Lines are read as the text they hold, so the first one does not start with a byte order mark.
  const lines = text.slice(dropped(text)).split("\n");

  const definitionOffsets = new Map();
  const definitions = new Map();
  visit(tree, "definition", (node) => {
    const id = node.identifier.toLowerCase();
    if (!definitions.has(id)) {
      definitions.set(id, node.url);
      definitionOffsets.set(id, node.position.start.offset);
    }
  });

  // Headings with GitHub-identical anchors and section text slices. A section ends at the next heading of its level
  // or higher in the same container, or with that container: a heading in a quote or a list item ends no other one.
  const slugger = new GithubSlugger();
  const sections = [];
  visit(tree, "heading", (node, index, parent) => {
    const start = node.position.start.line - 1;
    // As the anchor is made from what is shown, HTML in a heading, a comment included, is no part of it.
    const title = toString(node, { includeHtml: false }).trim();
    const next = parent.children.slice(index + 1).find((one) => one.type === "heading" && one.depth <= node.depth);
    const end = next ? next.position.start.line - 1 : parent.type === "root" ? lines.length : parent.position.end.line;
    sections.push({
      level: node.depth,
      line: lines[start] ?? "",
      title,
      anchor: slugger.slug(title),
      start,
      end,
      top: parent.type === "root",
      // Where what holds the heading ends: a quote or a list item, or the document.
      held: parent.type === "root" ? text.length : parent.position.end.offset,
      text: lines.slice(start, end).join("\n"),
      node,
    });
  });

  // Extract link and image targets from any AST subtree (inline + resolved references; footnotes excluded),
  // each with the line where it is written and whether it is an image.
  const linkSitesIn = (subtree, detailed = false) => {
    const ranges = new Map();
    if (detailed) rewriteDestinations(text, (_, start, end, owner) => {
      ranges.set(owner, { start, end });
    });
    const sites = [];
    visit(subtree, (node) => {
      const url = node.type === "link" || node.type === "image" ? node.url
        : node.type === "linkReference" || node.type === "imageReference" ? definitions.get(node.identifier.toLowerCase())
        : undefined;
      const definition = node.type === "definition";
      const target = detailed && definition ? node.url : url;
      if (target === undefined || (!target && !detailed)) return;
      const site = { url: target, line: node.position?.start.line, image: node.type.startsWith("image") };
      if (!detailed) { sites.push(site); return; }
      // GFM can generate an external autolink with no source position. It has no editable destination.
      if (!node.position && isAddress(target)) return;
      const at = node.position.start.offset;
      const owner = node.type.endsWith("Reference") ? definitionOffsets.get(node.identifier.toLowerCase()) : at;
      sites.push({ ...site, at, until: node.position.end.offset, owner, definition, ...ranges.get(owner) });
    });
    return sites;
  };
  const linksIn = (subtree) => linkSitesIn(subtree).map((site) => site.url);

  // The `href` and `src` of each HTML element outside code, as written, with the line its tag starts on. A link
  // rewrite (rewriteDestinations) does not reach these.
  const htmlLinkSites = (detailed = false) => {
    const sites = [];
    visit(tree, "html", (node) => {
      const base = node.position.start.offset;
      const held = withoutPrefixes(text.slice(base, node.position.end.offset), node.value);
      for (const element of htmlContent(held).elements) {
        for (const { name, value } of element.attrs) {
          if ((name === "href" || name === "src") && value) sites.push({
            url: value, line: node.position.start.line + element.sourceCodeLocation.startLine - 1,
            ...(detailed && { at: base + element.sourceCodeLocation.attrs[name].startOffset, until: base + element.sourceCodeLocation.attrs[name].endOffset, html: name }),
          });
        }
      }
    });
    return sites;
  };

  const anchors = anchorsOf(tree, text, sections);
  // Inline code spans (fenced code blocks are `code` nodes and never included here).
  const inlineCodes = [];
  visit(tree, "inlineCode", (node) => {
    inlineCodes.push({ value: node.value, line: node.position?.start.line ?? 1 });
  });

  // HTML comments outside code blocks, matched against the raw source slice so offsets and line numbers
  // stay exact even when remark strips blockquote prefixes or list indentation from `node.value`.
  const htmlComments = [];
  visit(tree, "html", (node) => {
    const baseOffset = node.position.start.offset;
    const rawSlice = text.slice(baseOffset, node.position.end.offset);
    const held = withoutPrefixes(rawSlice, node.value);
    for (const comment of htmlContent(held).comments) {
      const raw = rawSlice.slice(comment.start, comment.end);
      // `<!x>` and `<?x>` are read as comments too, but are not written as one.
      if (!raw.startsWith("<!--")) continue;
      const start = baseOffset + comment.start;
      const line = text.slice(0, start).split("\n").length;
      // A comment that is never closed reaches the end of its block.
      const open = !/^<!--(?:-?>|[\s\S]*?--!?>)$/.test(raw);
      htmlComments.push({ raw, body: held.slice(comment.start, comment.end).replace(/^<!--|--!?>$/g, ""), open, start, end: baseOffset + comment.end, line });
    }
  });

  // Helper to blank offset ranges while preserving line numbers.
  const blankRanges = (ranges, filler = "") => {
    if (!ranges.length) return text;
    ranges.sort((a, b) => a[0] - b[0]);
    let out = "";
    let cursor = 0;
    for (const [start, end] of ranges) {
      if (start < cursor) continue;
      out += text.slice(cursor, start);
      out += text.slice(start, end).replace(/[^\n]/g, filler);
      cursor = end;
    }
    out += text.slice(cursor);
    return out;
  };

  // Source text with ONLY fenced code blocks (``` / ~~~) blanked out, preserving newlines.
  const fencedRanges = [];
  visit(tree, "code", (node) => {
    if (!node.position) return;
    const slice = text.slice(node.position.start.offset, node.position.end.offset);
    if (/^[ \t]{0,3}(?:`{3,}|~{3,})/.test(slice)) {
      fencedRanges.push([node.position.start.offset, node.position.end.offset]);
    }
  });
  const withoutFencesText = blankRanges(fencedRanges, "");

  // Source text with fenced code blocks and HTML comments blanked out (for fallback table row scanning).
  const withoutFencesAndComments = blankRanges(
    [...fencedRanges, ...htmlComments.map((c) => [c.start, c.end])],
    "",
  );

  // Source text with fenced code blocks and inline code blanked out, preserving newlines.
  const codeRanges = [...fencedRanges];
  visit(tree, "inlineCode", (node) => {
    if (node.position) codeRanges.push([node.position.start.offset, node.position.end.offset]);
  });
  const withoutCode = blankRanges(codeRanges, " ");

  // Source text with every code block, indented ones too, and all inline code blanked out, preserving lines. The code is
  // filled with a letter, not a space, so that what follows it is still not at the start of a word.
  const allCode = [];
  visit(tree, ["code", "inlineCode"], (node) => {
    if (node.position) allCode.push([node.position.start.offset, node.position.end.offset]);
  });
  const withoutAnyCode = blankRanges(allCode, "x");

  // Prose text nodes (for review aids such as evolutionary phrasing detection).
  const proseSegments = [];
  visit(tree, "text", (node) => {
    proseSegments.push({ value: node.value, line: node.position?.start.line ?? 1 });
  });

  // The declarations a link to `anchor` can mean: those of exactly that name, else those that differ only in case.
  // A fragment is read as written first, then percent-decoded, as a browser reads it.
  const readings = (anchor) => [anchor, safeDecode(anchor)];
  const named = (anchor) => {
    for (const wanted of readings(anchor)) {
      const exact = anchors.filter((one) => one.name === wanted);
      const found = exact.length ? exact : anchors.filter((one) => one.name.toLowerCase() === wanted.toLowerCase());
      if (found.length) return found;
    }
    return [];
  };
  const passage = (anchor) => named(anchor)[0]?.passage;
  // Where the place `anchor` names starts in the text: one offset for every name of one place.
  const place = (anchor) => named(anchor)[0]?.at;
  // What stands under the heading `anchor` names, before the next heading of any level and inside what holds it: its
  // source, and what each of its code blocks marked `lang` holds. Undefined when the anchor names no heading.
  const under = (anchor, lang) => {
    const at = named(anchor)[0]?.at;
    const head = sections.find((one) => one.node.position.start.offset === at);
    if (!head) return undefined;
    const starts = sections.map((one) => one.node.position.start.offset).filter((offset) => offset > at);
    const end = Math.min(head.held, ...starts);
    const blocks = [];
    visit(tree, "code", (node) => {
      const offset = node.position.start.offset;
      if (node.lang === lang && offset > at && offset < end) blocks.push(node.value);
    });
    return { text: text.slice(at, end), blocks };
  };
  const has = (lang) => {
    let found = false;
    visit(tree, "code", (node) => { found ||= node.lang === lang; });
    return found;
  };
  // Whether `anchor` is a name that names more than one place, in any case of letters.
  const ambiguous = (anchor) => {
    const wanted = named(anchor)[0]?.name.toLowerCase();
    return Boolean(clash(anchors.filter((one) => one.name.toLowerCase() === wanted)));
  };

  return {
    tree,
    text,
    lines,
    definitions,
    sections,
    links: () => linksIn(tree),
    linkSites: (detailed) => linkSitesIn(tree, detailed),
    htmlLinkSites,
    linksIn,
    passage,
    place,
    anchorName: (anchor) => named(anchor)[0]?.name,
    under,
    hasBlock: has,
    anchors,
    ambiguous,
    inlineCodes,
    htmlComments,
    withoutFences: withoutFencesText,
    withoutFencesAndComments,
    withoutCode,
    withoutAnyCode,
    proseSegments,
  };
}

/**
 * What a piece of HTML holds, read by an HTML parser: its elements in the order they are written, its comments, and
 * whether a reader sees anything besides `<a>` tags and comments. The content of a `<template>` is not part of the
 * document, so it gives no element.
 */
function htmlContent(source) {
  const elements = new Map();
  const comments = [];
  let seen = false;
  const walk = (parent, inert) => {
    for (const node of parent.childNodes) {
      const at = node.sourceCodeLocation;
      if (node.nodeName === "#comment") {
        if (at) comments.push({ start: at.startOffset, end: at.endOffset, line: at.startLine });
      } else if (node.nodeName === "#text") {
        if (/[^\t\n\f\r ]/.test(node.value)) seen = true;
      } else if (node.childNodes) {
        if (node.tagName !== "a") seen = true;
        // HTML can rebuild one written tag as several elements, all at the place it is written.
        if (!inert && at && !elements.has(at.startOffset)) elements.set(at.startOffset, node);
        walk(node, inert);
        if (node.content) walk(node.content, true);
      }
    }
  };
  walk(parseFragment(source, { sourceCodeLocationInfo: true }), false);
  return { elements: [...elements].sort(([a], [b]) => a - b).map(([, node]) => node), comments: comments.sort((a, b) => a.start - b.start), seen };
}

/** The names each `<a>` of `source` declares with `id` or `name`, and the line of `source` the tag starts on (from 0). */
function* declared(source) {
  for (const element of htmlContent(source).elements) {
    if (element.tagName !== "a") continue;
    // `id` and `name` of one tag that differ only in case are one name, as names are read without case.
    const names = new Map();
    for (const { name: key, value } of element.attrs) {
      // `name` names a place only on an `<a>` of HTML, not on one of SVG or MathML.
      const naming = key === "id" || (key === "name" && element.namespaceURI === html.NS.HTML);
      if (naming && value && !names.has(value.toLowerCase())) names.set(value.toLowerCase(), value);
    }
    if (names.size) yield { names: [...names.values()], line: element.sourceCodeLocation.startLine - 1 };
  }
}

/**
 * The source of a piece of HTML with the prefix of its container on each line (the `>` of a quote, the indent of a
 * list item) blanked, so that it reads as the HTML the parser gave as `value` and every offset stays where it was.
 * The space a line starts with in `value` is left out of the comparison: a tab that is partly prefix becomes spaces
 * there that the source does not have. A NUL is compared as the character the parser puts in its place.
 */
function withoutPrefixes(source, value) {
  const lines = value.split("\n");
  return source.split("\n").map((line, index) => {
    const held = lines[index]?.replace(/^[ \t]+/, "");
    return held !== undefined && line.replaceAll("\0", "\uFFFD").endsWith(held) ? " ".repeat(line.length - held.length) + held : line;
  }).join("\n");
}

// A block with nothing a reader sees: comments and `<a>` tags only, or a link definition.
const isShell = (node) => {
  if (node.type === "definition") return true;
  if (node.type === "html") return !htmlContent(node.value).seen;
  if (node.type === "text") return !node.value.trim();
  return node.type === "break" || (node.type === "paragraph" && node.children.every(isShell));
};

const HOLDERS = new Set(["paragraph", "listItem", "tableRow", "blockquote"]);
const FLOW = new Set(["root", "listItem", "blockquote", "footnoteDefinition"]);

/**
 * Every anchor of a document: { name, line, at, passage, heading }, headings first as their slugs, then each name an
 * `<a id>` or `<a name>` declares. `at` is where its passage starts, so that two names for one place can be told from
 * one name for two places. The passage of an `<a>` on its own is the next block with something to see in the same
 * container, past other such anchors and comments; when that block is a heading, it is the heading's section.
 */
function anchorsOf(tree, text, sections) {
  const sectionOf = new Map(sections.map((one) => [one.node, one]));
  const parents = new Map();
  visit(tree, (node, index, parent) => { if (parent) parents.set(node, parent); });
  const slice = (node) => ({ at: node.position.start.offset, passage: text.slice(node.position.start.offset, node.position.end.offset) });
  const section = (heading) => ({ at: heading.position.start.offset, passage: sectionOf.get(heading).text });
  const after = (block) => {
    const siblings = parents.get(block).children;
    const next = siblings.slice(siblings.indexOf(block) + 1).find((one) => !isShell(one));
    if (!next) return { at: block.position.start.offset, passage: "" };
    return next.type === "heading" ? section(next) : slice(next);
  };
  const placeOf = (node) => {
    const chain = [];
    for (let one = node; one; one = parents.get(one)) chain.push(one);
    const heading = chain.find((one) => one.type === "heading");
    if (heading) return section(heading);
    // An `<a>` that is a block of its own, or a paragraph that holds nothing to see.
    const alone = FLOW.has(parents.get(node).type) ? node : chain.find((one) => one.type === "paragraph" && FLOW.has(parents.get(one).type));
    if (alone && isShell(alone)) return after(alone);
    return slice(chain.find((one) => HOLDERS.has(one.type)) ?? node);
  };

  const anchors = sections.map((one) => ({ name: one.anchor, line: one.start + 1, at: one.node.position.start.offset, passage: section(one.node).passage, heading: true }));
  visit(tree, "html", (node) => {
    for (const { names, line: within } of declared(node.value)) {
      const line = node.position.start.line + within;
      const place = placeOf(node);
      for (const name of names) anchors.push({ name, line, ...place, heading: false });
    }
  });
  return anchors;
}

/**
 * Why the declarations of one name (compared without case) name more than one place, or undefined: an id declared
 * twice, or an id that is also the anchor of a heading somewhere else.
 */
export function clash(declarations) {
  const explicit = declarations.filter((one) => !one.heading);
  if (explicit.length > 1) return { second: explicit[1], first: explicit[0] };
  const heading = declarations.find((one) => one.heading);
  return heading && explicit[0] && explicit[0].at !== heading.at ? { second: explicit[0], first: heading } : undefined;
}

// Marks for what a link is made of besides its text. Each is the character U+0001 and one more; a U+0001 in the text
// is written twice, so no text reads as a mark.
const MARK = { link: "\u0001[", image: "\u0001!", title: "\u0001\"", end: "\u0001]", definition: "\u0001:", autolink: "\u0001<", footnote: "\u0001^" };
const escapeMarks = (text) => text.replaceAll("\u0001", "\u0001\u0001");
// A title a mark carries holds no line break, so that it never reads as a break in the text; any line ending is the
// same one, as a file's line endings are no change.
const carried = (text) => escapeMarks(text).replace(/\r\n|\r|\n/g, "\u0001n");
/**
 * What of `text` is a link's target rather than what it shows, as [start, end, mark] in order, from the parser's own
 * tokens. A link or an image (inline, or a reference in any form, `[a][p]`, `[a][]` or `[a]`) keeps its text; the rest
 * of it (the brackets, the destination, the reference label) becomes marks that carry its title as the parser read it,
 * wherever and however it is written. A link definition, an autolink `<...>` (not one inside an image's text, which is
 * alternative text) and the label of a footnote call or definition are wholly targets: a footnote call is a reference,
 * and its footnote is compared where it is written. A link or footnote call that does not resolve is text, and stays as written.
 * A bare address is visible prose, so it is not a target here.
 */
export function linkTargetRanges(text) {
  const entered = tokensOf(text);
  // The title the reader sees of a link, as the parser resolved it: by where the link starts.
  const shown = new Map();
  const titles = new Map();
  const tree = treeOf(text);
  visit(tree, "definition", (node) => { if (!titles.has(node.identifier)) titles.set(node.identifier, node.title ?? ""); });
  visit(tree, (node) => {
    const at = node.position?.start.offset;
    if (node.type === "link" || node.type === "image") shown.set(at, node.title ?? "");
    else if (node.type === "linkReference" || node.type === "imageReference") shown.set(at, titles.get(node.identifier) ?? "");
  });
  const ranges = [];
  const imageTexts = [];
  let waiting;
  for (const token of entered) {
    const { type } = token;
    if (type === "link" || type === "image") waiting = token;
    else if (type === "labelText" && waiting) {
      // A link's own text comes first in it, before any link inside that text.
      ranges.push([waiting.start, token.start, MARK[waiting.type]]);
      ranges.push([token.end, waiting.end, `${MARK.title}${carried(shown.get(waiting.start) ?? "")}${MARK.end}`]);
      if (waiting.type === "image") imageTexts.push(token);
      waiting = undefined;
    } else if (type === "definition") ranges.push([token.start, token.end, MARK.definition]);
    else if (type === "gfmFootnoteCall" || type === "gfmFootnoteDefinitionLabel") ranges.push([token.start, token.end, MARK.footnote]);
    else if (type === "autolink") ranges.push([token.start, token.end, MARK.autolink]);
  }
  const inImageText = (range) => range[2] === MARK.autolink && imageTexts.some((one) => range[0] >= one.start && range[1] <= one.end);
  const sorted = ranges.filter((range) => !inImageText(range)).sort((a, b) => a[0] - b[0]);
  const kept = [];
  for (const range of sorted) if (!kept.length || range[0] >= kept.at(-1)[1]) kept.push(range);
  return kept;
}

/**
 * `text` from `from` to `to` (all of it by default) with each link target in `ranges` (`linkTargetRanges` of the whole
 * text) replaced by its mark. A link whose target changed reads the same; a link made into text that looks like it
 * (`[a][p]` into `[a][]` or `[a]` with no definition), text made into a link, or a link whose title changed does not.
 */
export function withoutLinkTargets(text, ranges = linkTargetRanges(text), from = 0, to = text.length) {
  const kept = (start, end) => escapeMarks(text.slice(start, end));
  let out = "";
  let cursor = from;
  for (const [start, end, mark] of ranges) {
    if (end <= from || start >= to) continue;
    out += kept(cursor, Math.max(start, from)) + (start >= from ? mark : "");
    cursor = Math.min(end, to);
  }
  return out + kept(cursor, to);
}

const DESTINATION_STRINGS = new Set(["resourceDestinationString", "definitionDestinationString"]);

/** `text` with each link, image and definition destination that `change` gives a new one for; nothing else changes. */
export function rewriteDestinations(text, change) {
  let out = "";
  let cursor = 0;
  const containers = [];
  for (const { type, start, end } of tokensOf(text)) {
    while (containers.length && containers.at(-1).end <= start) containers.pop();
    if (["link", "image", "definition"].includes(type)) containers.push({ start, end });
    if (!DESTINATION_STRINGS.has(type)) continue;
    const next = change(text.slice(start, end), start, end, containers.at(-1)?.start);
    if (next === undefined) continue;
    out += text.slice(cursor, start) + next;
    cursor = end;
  }
  return out + text.slice(cursor);
}

/** Blanks fenced code blocks (``` or ~~~) in `text` while preserving line numbers and indented code. */
export function withoutFences(text) {
  // A byte order mark at the start is not text: a fence on the first line still opens there.
  const mark = text.startsWith("\uFEFF") ? "\uFEFF" : "";
  return mark + text.slice(mark.length).replace(/^(```|~~~)[\s\S]*?^\1[^\n]*$/gm, (block) => block.replace(/[^\n]/g, ""));
}

/** Extracts Markdown link and image target URLs from `snippet` using the same AST rules as the link checker. */
export function extractLinkTargets(snippet, extraDefinitions = new Map()) {
  const parsed = parseMarkdown(snippet);
  const targets = [];
  visit(parsed.tree, (node) => {
    if ((node.type === "link" || node.type === "image") && node.url) {
      targets.push(node.url);
    } else if (node.type === "linkReference" || node.type === "imageReference") {
      const id = node.identifier.toLowerCase();
      const url = parsed.definitions.get(id) ?? extraDefinitions.get(id);
      if (url) targets.push(url);
    }
  });
  return targets;
}

/** The tags that only name a place. Inline HTML often puts the closing tag in a separate node. */
export function namingTags(md) {
  const ranges = [];
  let naming = false;
  visit(md.tree, "html", (node) => {
    const base = node.position.start.offset;
    const source = withoutPrefixes(md.text.slice(base, node.position.end.offset), node.value);
    if (/^<\/a\s*>$/i.test(source)) {
      if (naming) ranges.push([base, node.position.end.offset]);
      naming = false;
    }
    for (const element of htmlContent(source).elements) {
      if (element.tagName !== "a") continue;
      const { startTag, endTag } = element.sourceCodeLocation;
      naming = element.attrs.length > 0 && element.attrs.every(({ name }) => name === "id" || name === "name");
      if (!naming) continue;
      ranges.push([base + startTag.startOffset, base + startTag.endOffset]);
      if (endTag) {
        ranges.push([base + endTag.startOffset, base + endTag.endOffset]);
        naming = false;
      }
    }
  });
  return ranges;
}

/** For a passage digest the address of an autolink is text and a definition leaves no mark. */
export function passageLinks(text) {
  return linkTargetRanges(text).filter(([, , mark]) => mark !== MARK.autolink)
    .map(([start, end, mark]) => [start, end, mark === MARK.definition ? "" : mark]);
}
