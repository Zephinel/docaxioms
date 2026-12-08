Scope checked and not checked

Checked (read-only):

⚬ Changed implementation and config: src/ask.mjs, bin/docaxioms.mjs, src/manage.mjs, src/profile.mjs, src/index.mjs, package.json, package-lock.json (@inquirer/* entries).
⚬ Specs and docs: research/design/w14-review1.md, research/design/modes-impl.md (§0 criterion 1, W14 and its 2026-12-08 note), research/design/balanced-agreed.md (§5), README.md, AGENTS.md, docs/decisions.md (AD-8, AD-23), core/GUIDE.md, docaxioms.json.
⚬ Self-check and decision parsing: src/decisions.mjs (statusForm, statusMoves, rewrittenRows), test/self.test.mjs.
⚬ Tests: test/init-ask.test.mjs, test/docaxioms.test.mjs (init/CLI cases).
⚬ Dependencies: node_modules/@inquirer/select/dist/esm/index.js, node_modules/@inquirer/select/package.json, node_modules/@inquirer/core/dist/esm/lib/{create-prompt,screen-manager,theme,make-theme,use-prefix,use-keypress,key,utils}.js, node_modules/mute-stream/lib/index.js, node_modules/cli-width/index.js, node_modules/yoctocolors-cjs/index.js.

Could not check (read-only constraint):

⚬ Running git diff main, npm run check, test/init-ask.test.mjs, or interactive runs in a real POSIX or Windows terminal; exact AGENTS.md / README.md byte/char counts were estimated by hand (both comfortably under their docaxioms.json budgets of 50 lines / 2000 chars and 150 lines / 8000 chars).

Findings

1. P2 — src/ask.mjs:78,115-122 (and test/init-ask.test.mjs:136): TERM=dumb still runs readline with terminal: true, emitting ANSI CSI cursor escapes
  ⚬ What is wrong and evidence: src/ask.mjs:115 states "A terminal that cannot move the cursor gets a numbered list and a line to type in", and balanced-agreed.md §5 routes TERM=dumb away from @inquirer/select for that reason. However, numbered() calls line(...) (src/ask.mjs:118), which unconditionally passes terminal: true to createInterface({ input, output, terminal: true }) (src/ask.mjs:78). In Node's readline, terminal: true emits CSI cursor-positioning and erase sequences (e.g. \x1b[1G, \x1b[0J) on prompt and input even when TERM=dumb. Testing TERM=dumb inside an ANSI-capable terminal emulator hides these escapes, and test/init-ask.test.mjs:136 only asserts !term.raw().includes("\x1b[?25l") (no cursor-hide). On a genuinely dumb terminal (such as Emacs shell-mode or a non-VT terminal), those CSI sequences appear as literal escape garbage.
  ⚬ Fix: Pass terminal: env.TERM !== "dumb" to createInterface in line() (or when env.TERM === "dumb" on a real TTY, let canonical mode handle line editing and SIGINT/EOF without VT escapes; adjust the TERM=dumb test accordingly).
2. P2 — test/init-ask.test.mjs:114-127 (with node_modules/@inquirer/core/dist/esm/lib/create-prompt.js and screen-manager.js, node_modules/mute-stream/lib/index.js): resize test does not test resize redraw, and @inquirer/core ignores resize events
  ⚬ What is wrong and evidence: The test is named "a narrow window wraps the menu to its width, and a resize is drawn at the new width". On line 121 it emits term.output.emit("resize"), then on line 122 captures const before = term.raw().length after the resize event, and on line 123 sends DOWN to trigger a redraw. Neither @inquirer/core (create-prompt.js, screen-manager.js) nor MuteStream attaches a resize listener on output, so emit("resize") is a no-op; the menu only re-wraps at the new columns on the next keypress (and if the user shrinks the window before pressing a key, ScreenManager.height still reflects the previous width).
  ⚬ Fix: Either rename the test to match what it actually verifies (e.g. "a narrow window wraps the menu to its width, and a redraw after resize uses the new width") and remove the no-op term.output.emit("resize"), or document the library limitation that redraw waits for the next key.
3. P2 — test/init-ask.test.mjs:84-87 and test/init-ask.test.mjs:162-165: timing-dependent waits can flake under load, and NODE_DISABLE_COLORS is not cleared
  ⚬ What is wrong and evidence:
    ⚬ In "the \n of a \r\n that chose the mode does not answer the folder, in one chunk or two" (test/init-ask.test.mjs:84-87), the split = true branch writes "\r", awaits term.until(DOCS_QUESTION) (which polls every 5 ms via setTimeout), and then writes "\n". Because src/ask.mjs:70,84 only skips "\n" when last.at - previous.at <= 100 (CRLF_DELAY in wall-clock Date.now()), any >100 ms event-loop pause on a busy machine causes "\n" to be read as an empty answer to DOCS_QUESTION (docs: undefined), flaking the test.
    ⚬ In "with NO_COLOR the menu has no colour and still shows its cursor" (test/init-ask.test.mjs:162-163), the child script drives input with hardcoded setTimeout(..., 50) and setTimeout(..., 100) timers instead of waiting for rendered output. On line 165, env clears FORCE_COLOR and NO_COLOR but not NODE_DISABLE_COLORS; if NODE_DISABLE_COLORS=1 is set in the runner's environment, the control assertion on line 171 (assert.match(run({ TERM: "xterm-256color" }).text, colour)) fails.
  ⚬ Fix: In the split = true test, write "\n" from an immediate term.output "data" listener as soon as DOCS_QUESTION is written (eliminating the 5 ms polling delay), or inject a clock. In the NO_COLOR child script, trigger DOWN and \r from output.on("data", ...) once the menu and balanced explanation appear, and add NODE_DISABLE_COLORS: undefined to env.
4. P2 (unverified on Windows) — src/ask.mjs:78,100: Ctrl-Z (Windows console EOF) is not handled
  ⚬ What is wrong and evidence: menu() only listens for Unix EOF (key?.ctrl && key.name === "d", src/ask.mjs:100), and line() runs readline in raw mode (terminal: true, src/ask.mjs:78), where Ctrl-Z (\x1a) does not trigger EOF on Windows. Unverified on a real Windows terminal (no Windows machine available).
  ⚬ Fix: Verify Ctrl-C, Ctrl-D, and Ctrl-Z on Windows (cmd.exe, PowerShell, Windows Terminal) and, if Ctrl-Z should exit 1 as EOF on Windows, handle key?.ctrl && key.name === "z" on process.platform === "win32".
5. P2 — src/ask.mjs:99 (with node_modules/@inquirer/core/dist/esm/lib/create-prompt.js:68): input ending in the same tick as \r aborts menu() when only mode is asked
  ⚬ What is wrong and evidence: @inquirer/core resolves select() inside setImmediate(() => resolve(value)) (create-prompt.js:68), whereas controller.abort() rejects synchronously (create-prompt.js:40). If which is { mode: true, docs: false } (e.g. --docs was passed) and input emits end immediately after \r before the setImmediate callback runs (such as input.end("\r") on an injected stream or a closing PTY), input.once("end", end) (src/ask.mjs:99) aborts select() and throws Stopped(false) instead of returning the chosen mode.
  ⚬ Fix: Defer end with setImmediate (or ignore end once a return/enter keypress has settled the menu) so a pending select() resolution wins over a same-tick stream close.
6. P3 — test/init-ask.test.mjs:146-151: TERM=dumb stop check covers Ctrl-C but not Ctrl-D or input.end()
  ⚬ What is wrong and evidence: The TERM=dumb test asserts that CTRL_C exits with 130 and skips DOCS_QUESTION, but does not exercise CTRL_D or input.end() in TERM=dumb. (numbered() delegates to line(), which is tested for both on the folder question, so behaviour matches the spec.)
  ⚬ Fix: Loop over [[CTRL_C, true], [CTRL_D, false], [null, false]] in the TERM=dumb cancellation block as well.

Summary of verified items with no findings

⚬ Refusal order and writes: bin/docaxioms.mjs and initAnswers (src/ask.mjs) refuse missing/nonexistent target, dirty checkout, update with init flags, -d conflicts, invalid --core, initRefusal, invalid --mode, and invalid --docs before any question or non-terminal message; init writes nothing on cancel, EOF, invalid typed folder, preflight conflict, or write failure.
⚬ Flags and closing lines: --mode, --docs, -d, --core combinations at and outside a terminal, update --mode, USAGE, README.md, and the non-direct closing message (no run: ... check, points to owner decision and onboard --guide) all match balanced-agreed.md §5 and modes-impl.md §0 criterion 1.
⚬ Menu content and folding: Order (direct, balanced, delegated), default (direct), ABOUT coverage of all required points for all three modes, > cursor without colour, and Mode: <m> folding match the spec.
⚬ Terminal cleanup: @inquirer/core's .finally() runs screen.done() (writing cursorShow and calling rl.close()), clears the search timeout via useEffect cleanup, and removes prompt listeners; line() closes rl on every path; ask() and menu() remove their input listeners in finally.
⚬ Decision rows and self-check: AD-8's status partly superseded (what \-d` takes by AD-23)passesstatusFormandstatusMoves(AD-21) with cells 2–3 unchanged and matchescore/GUIDE.md; AD-23 has valid form and lands in AGENTS.md(which citesAD-23); all blocking checks in test/self.test.mjs` pass by inspection.

P1 or worse: 0
