// The questions init asks at a terminal: the mode, then the documents folder. Nothing is written here; init takes
// the answers and checks every place it would write before writing anything.
import { lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createInterface, emitKeypressEvents } from "node:readline";
import { checkDocsFolder, coreFolder, docsFolder, initRefusal } from "./manage.mjs";
import { MODES } from "./profile.mjs";
import { Stopped, palette, singleSelect, supportsColor } from "./tui.mjs";

export { Stopped };

/** What each mode means, shown under the menu for the mode the cursor is on. */
export const ABOUT = {
  direct: [
    "Who decides: you set the technical direction; the agent advises and builds.",
    "Always yours: every decision; looser check settings are reported to you.",
    "Suits: a stack you know, with changes you review yourself.",
  ].join("\n"),
  balanced: [
    "Who decides: you pick the architecture; the agent sets conventions in it.",
    "Always yours: product intent and UI, data and privacy, accounts and payment,",
    "releases, licences, anything irreversible, and the rules themselves.",
    "The agent stops and asks before any architecture-level choice.",
    "It cannot loosen the protected floors of the check,",
    "and every other looser setting needs your confirmation too.",
    "Needs: the project in Git, with a base the check can compare against.",
    "Suits: you know engineering, but the stack is new to you.",
  ].join("\n"),
  delegated: [
    "Who decides: the agent sets the technical direction within your delegation.",
    "Always yours: product intent and UI, data and privacy, accounts and payment,",
    "releases, licences, anything irreversible, and the rules themselves.",
    "The agent may confirm looser settings under your delegation,",
    "but it cannot loosen the protected floors of the check.",
    "Needs: the project in Git, with a base the check can compare against.",
    "Suits: you judge the result by using it, not by reading the code.",
  ].join("\n"),
};

export const MODE_QUESTION = "Choose a mode: who decides what";
export const DOCS_QUESTION = "Folder for the documents init makes; yours are not moved (docs): ";
export const DOCS_QUESTION_NO_DEFAULT = "Folder for the documents init makes; yours are not moved: ";

const SKIPPED_DIRS = new Set([".git", "node_modules"]);
const VALID_PART = /^[\w.-]+$/;
const within = (dir, outer) => `${dir.toLowerCase()}/`.startsWith(`${outer.toLowerCase()}/`);

function hasCompletableChild(absDir, relDir, core, depth = 0) {
  if (depth > 4) return false;
  let entries;
  try {
    entries = readdirSync(absDir, { withFileTypes: true });
  } catch {
    return false;
  }
  for (const entry of entries) {
    if (entry.isSymbolicLink() || !entry.isDirectory()) continue;
    if (!VALID_PART.test(entry.name) || entry.name === "." || entry.name === "..") continue;
    if (SKIPPED_DIRS.has(entry.name.toLowerCase()) || entry.name.startsWith(".")) continue;
    const childRel = `${relDir}/${entry.name}`;
    if (within(childRel, core)) continue;
    if (!within(core, childRel) || hasCompletableChild(join(absDir, entry.name), childRel, core, depth + 1)) {
      return true;
    }
  }
  return false;
}

/**
 * Readline Tab completer for the documents folder prompt, rooted at `project`.
 * Completes real subdirectories inside `project` while skipping symlinks, `.git`, `node_modules`,
 * hidden folders (unless typed), and `core` itself.
 */
export function docsCompleter(project, core = "docaxioms") {
  return (line) => {
    if (!project || typeof line !== "string") return [[], line];
    const trimmed = line.replace(/^\s+/, "");
    if (trimmed.startsWith("/") || trimmed.includes("\\") || trimmed.includes("\0")) return [[], line];

    const slash = trimmed.lastIndexOf("/");
    const parentRel = slash === -1 ? "" : trimmed.slice(0, slash);
    const partial = slash === -1 ? trimmed : trimmed.slice(slash + 1);
    if (partial === "..") return [[], line];

    let targetDir = project;
    try {
      const rootStat = lstatSync(project, { throwIfNoEntry: false });
      if (!rootStat || !rootStat.isDirectory()) return [[], line];
    } catch {
      return [[], line];
    }

    if (parentRel !== "") {
      const parts = parentRel.split("/");
      if (!parts.every((p) => VALID_PART.test(p) && p !== "." && p !== ".." && !SKIPPED_DIRS.has(p.toLowerCase()))) {
        return [[], line];
      }
      if (within(parentRel, core)) return [[], line];
      try {
        for (const part of parts) {
          targetDir = join(targetDir, part);
          const stat = lstatSync(targetDir, { throwIfNoEntry: false });
          if (!stat || stat.isSymbolicLink() || !stat.isDirectory()) return [[], line];
        }
      } catch {
        return [[], line];
      }
    }

    let entries;
    try {
      entries = readdirSync(targetDir, { withFileTypes: true });
    } catch {
      return [[], line];
    }

    const showHidden = partial.startsWith(".");
    const hits = [];
    for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      if (entry.isSymbolicLink() || !entry.isDirectory()) continue;
      if (!VALID_PART.test(entry.name) || entry.name === "." || entry.name === "..") continue;
      if (SKIPPED_DIRS.has(entry.name.toLowerCase())) continue;
      if (!showHidden && entry.name.startsWith(".")) continue;
      if (!entry.name.startsWith(partial)) continue;

      const rel = parentRel ? `${parentRel}/${entry.name}` : entry.name;
      if (within(rel, core)) continue;

      const absChild = join(targetDir, entry.name);
      const hasKids = hasCompletableChild(absChild, rel, core);
      if (within(core, rel)) {
        if (hasKids) hits.push(`${rel}/`);
      } else {
        hits.push(hasKids ? `${rel}/` : rel);
      }
    }
    return [hits, trimmed];
  };
}

/**
 * The mode, documents folder and core folder init is to use in `project`, from the command's `values` (`mode`, `docs`,
 * `core`, `defaults` for -d). Flags and folders are refused before any question: what init would refuse, a mode
 * that is not one, a core folder that cannot be, or an explicit/non-interactive documents folder that cannot be.
 * When interactive without `--docs` or `-d`, a `--core` conflict with default `docs/` defers refusal and asks the user
 * to enter another documents folder. With no terminal it takes the defaults and says so through `say`.
 */
export async function initAnswers(project, { mode, docs, core: coreValue, defaults = false }, { terminal, io, say }) {
  if (defaults && docs !== undefined) throw new Error("pass --docs <folder> or -d, not both: -d takes the default folder");
  if (defaults && mode !== undefined) throw new Error("pass --mode <mode> or -d, not both: -d takes direct");
  const core = coreFolder(coreValue);
  const refusal = initRefusal(project, core);
  if (refusal) throw new Error(refusal);
  if (mode !== undefined && !MODES.includes(mode)) throw new Error(`--mode is direct, balanced or delegated, not "${mode}"`);
  // Validate immediately when --docs is explicit, -d takes defaults, or there is no terminal to ask.
  if (docs !== undefined || defaults || !terminal) {
    docsFolder(docs, core);
  }
  const which = defaults ? {} : { mode: mode === undefined, docs: docs === undefined };
  if (terminal && (which.mode || which.docs)) {
    ({ mode = mode, docs = docs } = await ask(io, which, { project, core }));
  } else if (!terminal) {
    if (which.mode) say("mode: direct (nothing to ask with no terminal; choose another with --mode <direct|balanced|delegated>, or pass -d to take the defaults quietly)");
    if (which.docs) say("documents folder: docs/ (nothing to ask with no terminal; choose another with --docs <folder>, or pass -d to take the defaults quietly)");
  }
  return { mode: mode ?? MODES[0], docs, core };
}

// Readline reads a \n that comes this soon after a \r as the same line end.
const CRLF_DELAY = 100;

/**
 * Asks, in order, the questions `which` names (`mode`, `docs`) on `input` and `output`, and returns the answers: a
 * mode, and a folder or undefined for the default. Each question is cleaned up before the next one starts. `env`
 * and `now` are the process's unless given.
 */
export async function ask({ input, output, env = process.env, now = Date.now }, which, { project, core = "docaxioms" } = {}) {
  // A terminal that cannot move the cursor reads its own lines: readline draws nothing on it, and Ctrl-C there is a signal.
  const dumb = env.TERM === "dumb";
  const s = palette(!dumb && supportsColor(output, env));
  // The last two keys, across both questions: a \n split from the \r that answered one question is not an answer to the next.
  let previous;
  let last;
  const keys = (_, key = {}) => { previous = last; last = { name: key.name, at: now() }; };
  emitKeypressEvents(input);
  input.on("keypress", keys);
  const ended = () => input.readableEnded && Promise.reject(new Stopped(false));

  const completer = !dumb && project ? docsCompleter(project, core) : undefined;

  const line = (question, withCompleter = false) => ended() || new Promise((resolve, reject) => {
    // Node's createInterface inspects process.env.TERM directly in its constructor to decide whether to bind
    // _ttyWriteDumb; align it synchronously with the injected `env` while creating the interface.
    const overrideTerm = !dumb && process.env.TERM === "dumb";
    const savedTerm = process.env.TERM;
    if (overrideTerm) delete process.env.TERM;
    let rl;
    try {
      rl = createInterface({
        input,
        output,
        terminal: !dumb,
        ...(withCompleter && completer ? { completer } : {}),
      });
    } finally {
      if (overrideTerm) process.env.TERM = savedTerm;
    }
    const interrupt = () => finish(() => reject(new Stopped(true)));
    let settled = false;
    const finish = (settle) => { if (settled) return; settled = true; process.off("SIGINT", signal); rl.close(); settle(); };
    // The terminal echoes ^C and leaves the line open.
    const signal = () => { output.write("\n"); interrupt(); };
    if (dumb) process.once("SIGINT", signal);
    rl.on("line", (text) => {
      // What was typed when the input ended was not sent with Enter.
      if (input.readableEnded) return finish(() => reject(new Stopped(false)));
      if (text === "" && last?.name === "enter" && previous?.name === "return" && last.at - previous.at <= CRLF_DELAY) return rl.prompt();
      finish(() => resolve(text));
    });
    rl.on("SIGINT", interrupt);
    rl.on("close", () => finish(() => reject(new Stopped(false))));
    rl.setPrompt(question);
    rl.prompt();
  });

  const menu = () => ended() || singleSelect(
    {
      title: MODE_QUESTION,
      options: MODES.map((value) => ({ value, name: value, description: ABOUT[value] })),
      initial: 0,
      submitLabel: "Mode",
      what: "init",
    },
    { input, output, env },
  );

  // On a dumb terminal, a numbered list and a line to type in.
  const numbered = async () => {
    output.write(`${MODE_QUESTION}\n${MODES.map((mode, index) => `${index + 1}. ${mode}\n${ABOUT[mode].replace(/^/gm, "  ")}`).join("\n")}\n`);
    for (;;) {
      const answer = (await line(`Mode, 1-${MODES.length} or its name (1): `)).trim().toLowerCase();
      const mode = answer === "" ? MODES[0] : /^\d+$/.test(answer) ? MODES[Number(answer) - 1] : MODES.find((one) => one === answer);
      if (mode) return mode;
      output.write(`"${answer}" is not one of 1-${MODES.length} or ${MODES.join(", ")}\n`);
    }
  };

  const askDocs = async () => {
    let defaultConflict;
    try {
      checkDocsFolder(project, undefined, core);
    } catch (error) {
      defaultConflict = error.message;
    }

    const rail = `${s.dim("│")}  `;
    if (!dumb) {
      output.write(`${s.cyan("◆")}  ${s.bold("Documents folder")}\n`);
      output.write(`${rail}${s.dim(project ? "tab complete folders, enter confirm" : "enter confirm")}\n`);
      if (defaultConflict) {
        output.write(`${rail}${s.yellow("!")} default docs/ is unavailable (${defaultConflict})\n`);
      }
    } else if (defaultConflict) {
      output.write(`default docs/ is unavailable (${defaultConflict}); enter another folder\n`);
    }

    const promptText = defaultConflict
      ? (dumb ? DOCS_QUESTION_NO_DEFAULT : `${rail}${DOCS_QUESTION_NO_DEFAULT}`)
      : (dumb ? DOCS_QUESTION : `${rail}${DOCS_QUESTION}`);

    for (;;) {
      const raw = (await line(promptText, true)).trim();
      if (raw === "" && defaultConflict) {
        const msg = `${defaultConflict}; enter another folder`;
        output.write(dumb ? `${msg}\n` : `${rail}${s.yellow("!")} ${msg}\n`);
        continue;
      }
      try {
        const normalized = checkDocsFolder(project, raw || undefined, core);
        if (!dumb) {
          output.write(`${s.dim("└")}  ${s.green("◇")}  Documents folder: ${normalized}/\n`);
        }
        return raw === "" ? undefined : normalized;
      } catch (error) {
        output.write(dumb ? `${error.message}\n` : `${rail}${s.yellow("!")} ${error.message}\n`);
      }
    }
  };

  try {
    const answers = {};
    if (which.mode) answers.mode = dumb ? await numbered() : await menu();
    if (which.docs) answers.docs = await askDocs();
    return answers;
  } finally {
    input.off("keypress", keys);
  }
}
