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

/** The paths `text` imports, as written, each once. */
export function importsIn(text) {
  const found = new Set();
  const scan = (part) => {
    for (const [, written] of part.matchAll(WRITTEN)) {
      const path = written.split("#")[0].replaceAll("\\ ", " ");
      if (path && isPath(path)) found.add(path);
    }
  };
  const walk = (tokens) => {
    for (const token of tokens) {
      if (token.type === "code" || token.type === "codespan") continue;
      if (token.type === "html") {
        if (token.raw.trimStart().startsWith("<!--") && token.raw.includes("-->")) scan(token.raw.replace(/<!--[\s\S]*?-->/g, ""));
        continue;
      }
      if (token.type === "text") scan(token.text ?? "");
      if (token.tokens) walk(token.tokens);
      if (token.items) walk(token.items);
    }
  };
  walk(new Lexer({ gfm: false }).lex(text.replace(FRONT_MATTER, "")));
  return [...found];
}
