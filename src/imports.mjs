// The `@path` imports of a document, read as Claude Code reads them from CLAUDE.md: the same Markdown lexer, without
// GFM; text only, never code; a block that is HTML only for what is outside its comments; `@` at the start of a
// text or after a space; nothing trimmed from the path but an anchor; `\ ` is a space. As there, the own text of a
// tight list item is read as written, so a path in its code or comments counts.
import { Lexer } from "marked";

/** How many files deep imports are loaded, the file they start from included. */
export const LOADED_DEPTH = 5;

const WRITTEN = /(?:^|\s)@((?:[^\s\\]|\\ )+)/g;
const FRONT_MATTER = /^---\s*\n[\s\S]*?---\s*\n?/;

const isPath = (path) => path.startsWith("./") || path.startsWith("~/") || (path.startsWith("/") && path !== "/")
  || (!path.startsWith("@") && !/^[#%^&*()]+/.test(path) && /^[a-zA-Z0-9._-]/.test(path));

/**
 * Each import `text` makes, once per line, as { path, line }: the path as written, and the line it is on, from 1. The lines come from
 * where each token is in the source, so that a caller can pass over some lines without changing what the text says.
 */
export function importSites(text) {
  const sites = [];
  const front = FRONT_MATTER.exec(text)?.[0] ?? "";
  const source = text.slice(front.length);
  const lineAt = (offset) => front.split("\n").length + source.slice(0, offset).split("\n").length - 1;
  const scan = (part, line) => {
    for (const match of part.matchAll(WRITTEN)) {
      const path = match[1].split("#")[0].replaceAll("\\ ", " ");
      if (path && isPath(path)) sites.push({ path, line: line + part.slice(0, match.index + match[0].indexOf("@")).split("\n").length - 1 });
    }
  };
  // Each token is where its source is found, after the one before it; one not found is taken to be at the cursor.
  const walk = (tokens, raw, offset) => {
    let cursor = 0;
    for (const token of tokens) {
      const found = token.raw === undefined ? -1 : raw.indexOf(token.raw, cursor);
      const at = found === -1 ? cursor : found;
      if (found !== -1) cursor = found + token.raw.length;
      const line = lineAt(offset + at);
      if (token.type === "code" || token.type === "codespan") continue;
      if (token.type === "html") {
        if (token.raw.trimStart().startsWith("<!--") && token.raw.includes("-->")) scan(token.raw.replace(/<!--[\s\S]*?-->/g, ""), line);
        continue;
      }
      if (token.type === "text") scan(token.text ?? "", line);
      if (token.tokens) walk(token.tokens, token.raw ?? "", offset + at);
      if (token.items) walk(token.items, token.raw ?? "", offset + at);
    }
  };
  walk(new Lexer({ gfm: false }).lex(source), source, 0);
  // A tight list item's text is read both whole and token by token, as the loader reads it: one site each.
  return [...new Map(sites.map((one) => [`${one.line}\0${one.path}`, one])).values()];
}

/** The paths `text` imports, as written, each once. */
export function importsIn(text) {
  return [...new Set(importSites(text).map((one) => one.path))];
}
