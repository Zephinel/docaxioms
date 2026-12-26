// Interactive terminal prompts rendered in a rail layout (`◆`, `◇`, `│`, `└`) on real TTYs and injected streams.
import { createInterface, emitKeypressEvents } from "node:readline";

/** The prompt stopped before every answer was in: Ctrl-C / Esc exits 130, input that ended exits 1. */
export class Stopped extends Error {
  constructor(interrupted, what = "init", key) {
    super(
      interrupted
        ? `${what} stopped at ${key ?? "Ctrl-C"}; nothing was written`
        : `the input ended before ${what} had its answers; nothing was written`,
    );
    this.exitCode = interrupted ? 130 : 1;
  }
}

/** Whether ANSI colour sequences should be written to `output` under `env`. */
export function supportsColor(output, env = process.env) {
  if (
    (env.NO_COLOR !== undefined && env.NO_COLOR !== "")
    || (env.NODE_DISABLE_COLORS !== undefined && env.NODE_DISABLE_COLORS !== "")
    || env.TERM === "dumb"
    || env.FORCE_COLOR === "0"
  ) {
    return false;
  }
  if (env.FORCE_COLOR !== undefined && env.FORCE_COLOR !== "") return true;
  if (output?.isTTY) return true;
  return typeof env.TERM === "string" && env.TERM !== "";
}

/** ANSI styling helpers, or identity functions when colour is off. */
export function palette(color) {
  if (!color) {
    const id = (text) => text;
    return { cyan: id, green: id, yellow: id, dim: id, bold: id };
  }
  return {
    cyan: (text) => `\x1b[36m${text}\x1b[39m`,
    green: (text) => `\x1b[32m${text}\x1b[39m`,
    yellow: (text) => `\x1b[33m${text}\x1b[39m`,
    dim: (text) => `\x1b[2m${text}\x1b[22m`,
    bold: (text) => `\x1b[1m${text}\x1b[22m`,
  };
}

/**
 * Wraps `text` into lines so each line with its plain prefix fits within `columns`.
 * The first visual line receives `styledFirst` (`plainFirst`), and continuation lines receive `styledNext` (`plainNext`).
 */
export function wrapPrefixed(plainFirst, styledFirst, plainNext, styledNext, text, columns = 80, styleBody = (s) => s) {
  const width = Math.max(12, columns || 80);
  const out = [];
  let first = true;
  const push = (body) => {
    const prefix = first ? styledFirst : styledNext;
    first = false;
    out.push(body ? `${prefix}${styleBody(body)}` : prefix.replace(/ +$/, ""));
  };
  for (const paragraph of String(text ?? "").split(/\r?\n/)) {
    if (paragraph === "") {
      push("");
      continue;
    }
    const words = paragraph.split(/\s+/).filter(Boolean);
    let current = "";
    let avail = Math.max(1, width - (first ? plainFirst.length : plainNext.length));
    for (let word of words) {
      if (!current) {
        while (word.length > avail) {
          push(word.slice(0, avail));
          word = word.slice(avail);
          avail = Math.max(1, width - plainNext.length);
        }
        current = word;
      } else if (current.length + 1 + word.length <= avail) {
        current += ` ${word}`;
      } else {
        push(current);
        avail = Math.max(1, width - plainNext.length);
        while (word.length > avail) {
          push(word.slice(0, avail));
          word = word.slice(avail);
        }
        current = word;
      }
    }
    if (current) push(current);
  }
  return out;
}

function createRenderer(output) {
  let prevLines = 0;
  const erase = () => (prevLines > 0 ? `\x1b[${prevLines}A\x1b[G\x1b[J` : "");
  return {
    render(lines) {
      const prefix = erase();
      prevLines = lines.length;
      output.write(`${prefix}${lines.join("\n")}\n`);
    },
    submit(lines) {
      const prefix = erase();
      prevLines = 0;
      output.write(`${prefix}${lines.join("\n")}\n`);
    },
  };
}

function normalizeOptions(options) {
  return options.map((opt) => {
    const value = opt.value ?? opt.name;
    const label = opt.name ?? opt.label ?? String(value);
    const badge = opt.badge ?? "";
    const description = opt.description ?? "";
    const keywords = Array.isArray(opt.keywords) ? opt.keywords.join(" ") : (opt.keywords ?? "");
    return {
      value,
      label,
      badge,
      description,
      searchText: `${label} ${badge} ${description} ${keywords}`.toLowerCase(),
    };
  });
}

/**
 * Interactive single-choice rail menu (`◆` active, `│` rail, `> ●` / `  ○` items, `Description` block, `└` footer).
 * Folds in-place to `◇  <submitLabel>: <choice>` (or `◇  <title>\n│  <choice>`) on Enter.
 */
export async function singleSelect(
  {
    title,
    subtitle = "↑↓ move, enter confirm",
    options,
    initial = 0,
    submitLabel,
    what = "init",
  },
  { input = process.stdin, output = process.stdout, env = process.env } = {},
) {
  if (!Array.isArray(options) || options.length === 0) {
    throw new Error("singleSelect requires at least one option");
  }
  if (input.readableEnded) throw new Stopped(false, what);

  const items = normalizeOptions(options);
  let index = Math.min(Math.max(0, initial), items.length - 1);
  const s = palette(supportsColor(output, env));
  const renderer = createRenderer(output);

  const buildFrame = () => {
    const cols = output?.columns || 80;
    const rail = `${s.dim("│")}  `;
    const lines = [
      ...wrapPrefixed("◆  ", `${s.cyan("◆")}  `, "│  ", rail, title, cols, s.bold),
    ];
    if (subtitle) {
      lines.push(...wrapPrefixed("│  ", rail, "│  ", rail, subtitle, cols, s.dim));
    }
    for (const [i, item] of items.entries()) {
      const text = item.badge ? `${item.label} ${item.badge}` : item.label;
      if (i === index) {
        const plainPrefix = "│ > ● ";
        const styledPrefix = `${s.dim("│")} ${s.cyan(">")} ${s.green("●")} `;
        lines.push(...wrapPrefixed(plainPrefix, styledPrefix, "│     ", `${s.dim("│")}     `, text, cols, s.bold));
      } else {
        const plainPrefix = "│   ○ ";
        const styledPrefix = `${s.dim("│")}   ${s.dim("○")} `;
        lines.push(...wrapPrefixed(plainPrefix, styledPrefix, "│     ", `${s.dim("│")}     `, text, cols));
      }
    }
    const focused = items[index];
    if (focused?.description) {
      lines.push(s.dim("│"));
      lines.push(...wrapPrefixed("│  ", rail, "│  ", rail, "Description", cols, s.dim));
      lines.push(...wrapPrefixed("│  ", rail, "│  ", rail, focused.description, cols));
    }
    lines.push(s.dim("└"));
    return lines;
  };

  return runKeyLoop({
    input,
    output,
    what,
    onStart() {
      renderer.render(buildFrame());
    },
    onResize() {
      renderer.render(buildFrame());
    },
    onKey(str, key, { resolve, reject }) {
      if (key?.ctrl && key.name === "c") return reject(new Stopped(true, what));
      if (key?.ctrl && key.name === "d") return reject(new Stopped(false, what));
      if (key?.name === "escape") return reject(new Stopped(true, what, "Esc"));
      if (key?.name === "up" || (key?.ctrl && key.name === "p") || (!key?.ctrl && !key?.meta && str === "k")) {
        index = (index - 1 + items.length) % items.length;
        renderer.render(buildFrame());
        return;
      }
      if (key?.name === "down" || (key?.ctrl && key.name === "n") || (!key?.ctrl && !key?.meta && str === "j")) {
        index = (index + 1) % items.length;
        renderer.render(buildFrame());
        return;
      }
      if (key?.name === "return" || key?.name === "enter") {
        const chosen = items[index];
        const cols = output?.columns || 80;
        const rail = `${s.dim("│")}  `;
        const folded = submitLabel
          ? wrapPrefixed("◇  ", `${s.green("◇")}  `, "   ", "   ", `${submitLabel}: ${chosen.label}`, cols)
          : [
              ...wrapPrefixed("◇  ", `${s.green("◇")}  `, "│  ", rail, title, cols),
              ...wrapPrefixed("│  ", rail, "│  ", rail, chosen.label, cols, s.dim),
            ];
        renderer.submit(folded);
        resolve(chosen.value);
      }
    },
  });
}

async function dumbMultiSelect({ title, foundLabel, items, selected, what }, { input, output }) {
  if (foundLabel) output.write(`Found ${items.length} ${foundLabel}\n`);
  output.write(`${title}\n`);
  for (const [index, item] of items.entries()) {
    const mark = selected.has(item.value) ? "[x]" : "[ ]";
    const badge = item.badge ? ` ${item.badge}` : "";
    output.write(`${index + 1}. ${mark} ${item.label}${badge}\n`);
    if (item.description) {
      output.write(`${item.description.replace(/^/gm, "   ")}\n`);
    }
  }
  const currentNames = items.filter((item) => selected.has(item.value)).map((item) => item.label);
  output.write(`Current selection: ${currentNames.length ? currentNames.join(", ") : "none"}\n`);

  const readLine = (promptText) => {
    if (input.readableEnded) return Promise.reject(new Stopped(false, what));
    return new Promise((resolve, reject) => {
      const rl = createInterface({ input, output, terminal: false });
      let settled = false;
      const finish = (settle) => {
        if (settled) return;
        settled = true;
        process.off("SIGINT", signal);
        rl.close();
        settle();
      };
      const interrupt = () => finish(() => reject(new Stopped(true, what)));
      const signal = () => {
        output.write("\n");
        interrupt();
      };
      process.once("SIGINT", signal);
      rl.on("line", (text) => {
        if (input.readableEnded) return finish(() => reject(new Stopped(false, what)));
        finish(() => resolve(text));
      });
      rl.on("SIGINT", interrupt);
      rl.on("close", () => finish(() => reject(new Stopped(false, what))));
      rl.setPrompt(promptText);
      rl.prompt();
    });
  };

  const validNames = items.map((item) => item.label).join(", ");
  const promptText = `Select 1-${items.length} or names (comma-separated), all, none, or Enter to keep current: `;
  const findItem = (token) => {
    if (/^\d+$/.test(token)) {
      const idx = Number(token) - 1;
      if (idx >= 0 && idx < items.length) return items[idx];
      return undefined;
    }
    const lower = token.toLowerCase();
    return items.find((item) => String(item.value).toLowerCase() === lower || item.label.toLowerCase() === lower);
  };

  for (;;) {
    const raw = (await readLine(promptText)).trim();
    if (raw === "") {
      return items.filter((item) => selected.has(item.value)).map((item) => item.value);
    }
    const lower = raw.toLowerCase();
    if (lower === "all") return items.map((item) => item.value);
    if (lower === "none") return [];

    let parts;
    if (raw.includes(",")) {
      parts = raw.split(",").map((part) => part.trim()).filter(Boolean);
    } else if (findItem(raw)) {
      parts = [raw];
    } else {
      parts = raw.split(/\s+/).filter(Boolean);
    }

    const chosen = new Set();
    let bad = null;
    for (const part of parts) {
      const match = findItem(part);
      if (match) {
        chosen.add(match.value);
      } else {
        bad = part;
        break;
      }
    }
    if (!bad && chosen.size > 0) {
      return items.filter((item) => chosen.has(item.value)).map((item) => item.value);
    }
    output.write(`"${bad ?? raw}" is not one of 1-${items.length}, ${validNames}, all, or none\n`);
  }
}

/**
 * Interactive searchable multi-select rail menu matching `macraft skills setup`:
 * `Search: <query>█`, `Select All (<selected>/<total>)` (`●`/`◐`/`○`), divider, viewport scrolling,
 * `Description`, and `Selected: <summary>`, folding cleanly on Enter.
 */
export async function searchMultiSelect(
  {
    title,
    foundLabel,
    options,
    initialSelected = [],
    maxVisible = 8,
    selectAllDescription = "Select or clear all matching items.",
    what = "init",
  },
  { input = process.stdin, output = process.stdout, env = process.env } = {},
) {
  if (!Array.isArray(options) || options.length === 0) {
    throw new Error("searchMultiSelect requires at least one option");
  }
  if (input.readableEnded) throw new Stopped(false, what);

  const items = normalizeOptions(options);
  const selected = new Set(initialSelected);
  if (env.TERM === "dumb") {
    return dumbMultiSelect({ title, foundLabel, items, selected, what }, { input, output });
  }
  let query = "";
  let cursor = 0;
  let scrollOffset = 0;

  const s = palette(supportsColor(output, env));
  const renderer = createRenderer(output);

  const getFiltered = () => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((item) => item.searchText.includes(q)) : items;
  };

  const toggleAllVisible = (filtered) => {
    if (!filtered.length) return;
    const allSelected = filtered.every((item) => selected.has(item.value));
    for (const item of filtered) {
      if (allSelected) selected.delete(item.value);
      else selected.add(item.value);
    }
  };

  const selectedLabels = () => items.filter((item) => selected.has(item.value)).map((item) => item.label);

  const buildFrame = () => {
    const cols = output?.columns || 80;
    const rail = `${s.dim("│")}  `;
    const filtered = getFiltered();
    const lines = [];

    if (foundLabel) {
      lines.push(...wrapPrefixed("◇  ", `${s.green("◇")}  `, "│  ", rail, `Found ${items.length} ${foundLabel}`, cols));
      lines.push(s.dim("│"));
    }
    lines.push(...wrapPrefixed("◆  ", `${s.cyan("◆")}  `, "│  ", rail, title, cols, s.bold));
    lines.push(...wrapPrefixed("│  ", rail, "│  ", rail, `Search: ${query}█`, cols));
    lines.push(...wrapPrefixed("│  ", rail, "│  ", rail, "↑↓ move, space select, ctrl+a select all, enter confirm", cols, s.dim));
    lines.push(s.dim("│"));

    if (filtered.length === 0) {
      lines.push(...wrapPrefixed("│   ", `${s.dim("│")}   `, "│   ", `${s.dim("│")}   `, `No matches for "${query}"`, cols, s.dim));
    } else {
      const visibleSelected = filtered.filter((item) => selected.has(item.value)).length;
      const allGlyph = visibleSelected === 0 ? s.dim("○") : visibleSelected === filtered.length ? s.green("●") : s.yellow("◐");
      const allPlain = `│ ${cursor === 0 ? ">" : " "} ● Select All (${visibleSelected}/${filtered.length})`;
      const allPrefixPlain = "│ > ● ";
      const allPrefixStyled = `${s.dim("│")} ${cursor === 0 ? s.cyan(">") : " "} ${allGlyph} `;
      const allLabel = `Select All (${visibleSelected}/${filtered.length})`;
      if (allPlain.length <= cols) {
        lines.push(`${allPrefixStyled}${cursor === 0 ? s.bold(allLabel) : allLabel}`);
      } else {
        lines.push(...wrapPrefixed(allPrefixPlain, allPrefixStyled, "│     ", `${s.dim("│")}     `, allLabel, cols, cursor === 0 ? s.bold : (x) => x));
      }

      const ruleLen = Math.max(4, Math.min(36, cols - 4));
      lines.push(`${s.dim("│")}   ${s.dim("─".repeat(ruleLen))}`);

      const limit = Math.max(1, maxVisible);
      if (filtered.length <= limit) {
        scrollOffset = 0;
      } else {
        const focusIdx = cursor === 0 ? 0 : cursor - 1;
        if (focusIdx < scrollOffset) scrollOffset = focusIdx;
        if (focusIdx >= scrollOffset + limit) scrollOffset = focusIdx - limit + 1;
        scrollOffset = Math.max(0, Math.min(scrollOffset, filtered.length - limit));
      }
      const start = scrollOffset;
      const end = Math.min(filtered.length, start + limit);

      for (let i = start; i < end; i += 1) {
        const item = filtered[i];
        const active = cursor === i + 1;
        const checked = selected.has(item.value);
        const text = item.badge ? `${item.label} ${s.dim(item.badge)}` : item.label;
        const plainText = item.badge ? `${item.label} ${item.badge}` : item.label;
        const prefixPlain = "│ > ● ";
        const prefixStyled = `${s.dim("│")} ${active ? s.cyan(">") : " "} ${checked ? s.green("●") : s.dim("○")} `;
        if (prefixPlain.length + plainText.length <= cols) {
          lines.push(`${prefixStyled}${active ? s.bold(item.label) : item.label}${item.badge ? ` ${s.dim(item.badge)}` : ""}`);
        } else {
          lines.push(...wrapPrefixed(prefixPlain, prefixStyled, "│     ", `${s.dim("│")}     `, plainText, cols, active ? s.bold : (x) => x));
        }
      }

      if (start > 0 || end < filtered.length) {
        const more = [];
        if (start > 0) more.push(`↑ ${start} more`);
        if (end < filtered.length) more.push(`↓ ${filtered.length - end} more`);
        lines.push(...wrapPrefixed("│   ", `${s.dim("│")}   `, "│   ", `${s.dim("│")}   `, more.join("  "), cols, s.dim));
      }
    }

    const desc = cursor === 0 ? selectAllDescription : (filtered[cursor - 1]?.description ?? "");
    if (desc) {
      lines.push(s.dim("│"));
      lines.push(...wrapPrefixed("│  ", rail, "│  ", rail, "Description", cols, s.dim));
      lines.push(...wrapPrefixed("│  ", rail, "│  ", rail, desc, cols));
    }

    const chosen = selectedLabels();
    const summary = chosen.length ? chosen.join(", ") : "none";
    if (!desc) lines.push(s.dim("│"));
    lines.push(...wrapPrefixed("│  ", rail, "│  ", rail, `Selected: ${summary}`, cols, s.dim));
    lines.push(s.dim("└"));
    return lines;
  };

  return runKeyLoop({
    input,
    output,
    what,
    onStart() {
      renderer.render(buildFrame());
    },
    onResize() {
      renderer.render(buildFrame());
    },
    onKey(str, key, { resolve, reject }) {
      if (key?.ctrl && key.name === "c") return reject(new Stopped(true, what));
      if (key?.ctrl && key.name === "d") return reject(new Stopped(false, what));
      if (key?.name === "escape") {
        if (query.length > 0) {
          query = "";
          cursor = 0;
          scrollOffset = 0;
          renderer.render(buildFrame());
          return;
        }
        return reject(new Stopped(true, what, "Esc"));
      }
      if (key?.ctrl && key.name === "u") {
        query = "";
        cursor = 0;
        scrollOffset = 0;
        renderer.render(buildFrame());
        return;
      }
      if (key?.ctrl && key.name === "a") {
        toggleAllVisible(getFiltered());
        renderer.render(buildFrame());
        return;
      }
      if (key?.name === "up" || (key?.ctrl && key.name === "p")) {
        const filtered = getFiltered();
        const total = filtered.length + 1;
        cursor = (cursor - 1 + total) % total;
        renderer.render(buildFrame());
        return;
      }
      if (key?.name === "down" || (key?.ctrl && key.name === "n")) {
        const filtered = getFiltered();
        const total = filtered.length + 1;
        cursor = (cursor + 1) % total;
        renderer.render(buildFrame());
        return;
      }
      if (key?.name === "space" || (!key?.ctrl && !key?.meta && str === " ")) {
        const filtered = getFiltered();
        if (filtered.length > 0) {
          if (cursor === 0) {
            toggleAllVisible(filtered);
          } else {
            const target = filtered[cursor - 1];
            if (target) {
              if (selected.has(target.value)) selected.delete(target.value);
              else selected.add(target.value);
            }
          }
        }
        renderer.render(buildFrame());
        return;
      }
      if (key?.name === "backspace" || str === "\x7f" || str === "\b") {
        if (query.length > 0) {
          query = Array.from(query).slice(0, -1).join("");
          const filtered = getFiltered();
          cursor = Math.min(cursor, filtered.length);
          renderer.render(buildFrame());
        }
        return;
      }
      if (key?.name === "return" || key?.name === "enter") {
        const chosen = selectedLabels();
        const summary = chosen.length ? chosen.join(", ") : "none";
        const cols = output?.columns || 80;
        const rail = `${s.dim("│")}  `;
        const folded = [];
        if (foundLabel) {
          folded.push(...wrapPrefixed("◇  ", `${s.green("◇")}  `, "│  ", rail, `Found ${items.length} ${foundLabel}`, cols));
        }
        folded.push(...wrapPrefixed("◇  ", `${s.green("◇")}  `, "│  ", rail, title, cols));
        folded.push(...wrapPrefixed("│  ", rail, "│  ", rail, summary, cols, s.dim));
        renderer.submit(folded);
        resolve(items.filter((item) => selected.has(item.value)).map((item) => item.value));
        return;
      }
      if (typeof str === "string" && str.length > 0 && !key?.ctrl && !key?.meta && str >= " " && str !== "\x7f") {
        query += str;
        const filtered = getFiltered();
        if (filtered.length === 0) cursor = 0;
        else if (cursor === 0) cursor = 1;
        else if (cursor > filtered.length) cursor = filtered.length;
        renderer.render(buildFrame());
      }
    },
  });
}

function runKeyLoop({ input, output, what, onStart, onResize, onKey }) {
  return new Promise((resolve, reject) => {
    emitKeypressEvents(input);
    const wasRaw = Boolean(input.isRaw);
    const canRaw = Boolean(input.isTTY && typeof input.setRawMode === "function");
    const hideCursor = Boolean(output?.isTTY);
    let settled = false;

    const cleanup = () => {
      try {
        input.off("keypress", handleKey);
        input.off("end", handleEnd);
        input.off("close", handleEnd);
        output?.off?.("resize", handleResize);
      } catch { /* ignore listener cleanup errors */ }
      try {
        if (canRaw) input.setRawMode(wasRaw);
      } catch { /* ignore raw mode restore errors */ }
      try {
        if (hideCursor) output.write("\x1b[?25h");
      } catch { /* ignore cursor restore errors */ }
    };

    const finishResolve = (value) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    };

    const finishReject = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };

    const handleKey = (str, key = {}) => {
      if (settled) return;
      try {
        onKey(str, key, { resolve: finishResolve, reject: finishReject });
      } catch (error) {
        finishReject(error);
      }
    };

    const handleEnd = () => {
      setImmediate(() => {
        if (!settled) finishReject(new Stopped(false, what));
      });
    };

    const handleResize = () => {
      if (settled) return;
      try {
        onResize?.();
      } catch (error) {
        finishReject(error);
      }
    };

    try {
      if (canRaw) input.setRawMode(true);
      if (hideCursor) output.write("\x1b[?25l");
      input.resume?.();
      input.on("keypress", handleKey);
      input.once("end", handleEnd);
      input.once("close", handleEnd);
      output?.on?.("resize", handleResize);
      onStart();
    } catch (error) {
      finishReject(error);
    }
  });
}
