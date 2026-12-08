// The questions init asks at a terminal: the mode, then the documents folder. Nothing is written here; init takes
// the answers and checks every place it would write before writing anything.
import { createInterface, emitKeypressEvents } from "node:readline";
import select from "@inquirer/select";
import { coreFolder, docsFolder, initRefusal } from "./manage.mjs";
import { MODES } from "./profile.mjs";

/** What each mode means, shown under the menu for the mode the cursor is on. */
export const ABOUT = {
  direct: [
    "Who decides: you set the technical direction; the agent advises and builds.",
    "Always yours: every decision; looser check settings are reported to you.",
    "Suits: a stack you know, with changes you review yourself.",
  ].join("\n"),
  balanced: [
    "Who decides: you pick the architecture; the agent sets conventions within it.",
    "Always yours: product intent, data, privacy, accounts, releases and the rules.",
    "The agent stops and asks before any architecture-level choice.",
    "It cannot loosen the protected floors of the check,",
    "and every other looser setting needs your confirmation too.",
    "Needs: the project in Git, with a base the check can compare against.",
    "Suits: you know engineering, but the stack is new to you.",
  ].join("\n"),
  delegated: [
    "Who decides: the agent sets the technical direction within your delegation.",
    "Always yours: product intent, data, privacy, accounts, releases and the rules.",
    "The agent may confirm looser settings under your delegation,",
    "but it cannot loosen the protected floors of the check.",
    "Needs: the project in Git, with a base the check can compare against.",
    "Suits: you judge the result by using it, not by reading the code.",
  ].join("\n"),
};

export const MODE_QUESTION = "Choose a mode: who decides what";
export const DOCS_QUESTION = "Folder for the documents init makes; yours are not moved (docs): ";

/**
 * The mode, documents folder and core folder init is to use in `project`, from the command's `values` (`mode`, `docs`,
 * `core`, `defaults` for -d). Everything that refuses does so before any question: what init would refuse, a mode
 * that is not one, a core or documents folder that cannot be. At a `terminal` it asks on `io` for what no flag
 * names; -d names both. With no terminal it takes the defaults and says so through `say`.
 */
export async function initAnswers(project, { mode, docs, core: coreValue, defaults = false }, { terminal, io, say }) {
  if (defaults && docs !== undefined) throw new Error("pass --docs <folder> or -d, not both: -d takes the default folder");
  if (defaults && mode !== undefined) throw new Error("pass --mode <mode> or -d, not both: -d takes direct");
  const core = coreFolder(coreValue);
  const refusal = initRefusal(project, core);
  if (refusal) throw new Error(refusal);
  if (mode !== undefined && !MODES.includes(mode)) throw new Error(`--mode is direct, balanced or delegated, not "${mode}"`);
  if (docs !== undefined) docsFolder(docs, core);
  const which = defaults ? {} : { mode: mode === undefined, docs: docs === undefined };
  if (terminal && (which.mode || which.docs)) {
    ({ mode = mode, docs = docs } = await ask(io, which));
  } else if (!terminal) {
    // Refuse before saying what was taken.
    if (which.docs) docsFolder(undefined, core);
    if (which.mode) say("mode: direct (nothing to ask with no terminal; choose another with --mode <direct|balanced|delegated>, or pass -d to take the defaults quietly)");
    if (which.docs) say("documents folder: docs/ (nothing to ask with no terminal; choose another with --docs <folder>, or pass -d to take the defaults quietly)");
  }
  return { mode: mode ?? MODES[0], docs, core };
}

/** The questions stopped before every answer was in: Ctrl-C exits 130, input that ended exits 1. */
export class Stopped extends Error {
  constructor(interrupted) {
    super(interrupted ? "init stopped at Ctrl-C; nothing was written" : "the input ended before init had its answers; nothing was written");
    this.exitCode = interrupted ? 130 : 1;
  }
}

// Readline reads a \n that comes this soon after a \r as the same line end.
const CRLF_DELAY = 100;

/**
 * Asks, in order, the questions `which` names (`mode`, `docs`) on `input` and `output`, and returns the answers: a
 * mode, and a folder or undefined for the default. Each question is cleaned up before the next one starts.
 */
export async function ask({ input, output, env = process.env }, which) {
  // The last two keys, across both questions: a \n split from the \r that answered one question is not an answer to the next.
  let previous;
  let last;
  const keys = (_, key = {}) => { previous = last; last = { name: key.name, at: Date.now() }; };
  emitKeypressEvents(input);
  input.on("keypress", keys);
  const ended = () => input.readableEnded && Promise.reject(new Stopped(false));

  const line = (question) => ended() || new Promise((resolve, reject) => {
    const rl = createInterface({ input, output, terminal: true });
    let settled = false;
    const finish = (settle) => { if (settled) return; settled = true; rl.close(); settle(); };
    rl.on("line", (text) => {
      // What was typed when the input ended was not sent with Enter.
      if (input.readableEnded) return finish(() => reject(new Stopped(false)));
      if (text === "" && last?.name === "enter" && previous?.name === "return" && last.at - previous.at <= CRLF_DELAY) return rl.prompt();
      finish(() => resolve(text));
    });
    rl.on("SIGINT", () => finish(() => reject(new Stopped(true))));
    rl.on("close", () => finish(() => reject(new Stopped(false))));
    rl.setPrompt(question);
    rl.prompt();
  });

  const menu = async () => {
    // The library stops at Ctrl-C, but not when the input ends: it would wait for ever.
    const controller = new AbortController();
    let gone = false;
    const end = () => { gone = true; controller.abort(); };
    const eof = (_, key) => { if (key?.ctrl && key.name === "d") end(); };
    input.on("keypress", eof);
    input.once("end", end);
    try {
      return await (ended() || select({
        message: MODE_QUESTION,
        choices: MODES.map((value) => ({ value, name: value, description: ABOUT[value] })),
        default: MODES[0],
        loop: false,
        // A cursor that shows without colour; once chosen, the menu folds to one line.
        theme: { icon: { cursor: ">" }, prefix: { idle: "?", done: "" }, style: { message: (text, status) => (status === "done" ? "Mode:" : text) } },
      }, { input, output, signal: controller.signal }));
    } catch (error) {
      if (error?.name === "ExitPromptError") throw new Stopped(true);
      if (gone) throw new Stopped(false);
      throw error;
    } finally {
      input.off("keypress", eof);
      input.off("end", end);
    }
  };

  // A terminal that cannot move the cursor gets a numbered list and a line to type in.
  const numbered = async () => {
    output.write(`${MODE_QUESTION}\n${MODES.map((mode, index) => `${index + 1}. ${mode}\n${ABOUT[mode].replace(/^/gm, "  ")}`).join("\n")}\n`);
    for (;;) {
      const answer = (await line(`Mode, 1-${MODES.length} or its name (1): `)).trim().toLowerCase();
      const mode = answer === "" ? MODES[0] : /^\d+$/.test(answer) ? MODES[Number(answer) - 1] : MODES.find((one) => one === answer);
      if (mode) return mode;
      output.write(`"${answer}" is not one of 1-${MODES.length} or ${MODES.join(", ")}\n`);
    }
  };

  try {
    const answers = {};
    if (which.mode) answers.mode = env.TERM === "dumb" ? await numbered() : await menu();
    if (which.docs) answers.docs = (await line(DOCS_QUESTION)).trim() || undefined;
    return answers;
  } finally {
    input.off("keypress", keys);
  }
}
