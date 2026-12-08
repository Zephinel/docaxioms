# Review brief: W14, interactive `init` (docaxioms, branch w14-interactive-init, round 1)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w14-interactive-init on top of main c1ab3b9; the working tree is the commit and will not change while you read. The change is `git diff main`: src/ask.mjs (new: the questions and `initAnswers`, the whole flow before writing), bin/docaxioms.mjs (init calls `initAnswers`, then `init`; `--mode`; the closing lines), src/manage.mjs (`init` takes `mode` and writes `autonomy` outside direct), src/profile.mjs (`MODES`), package.json and package-lock.json (`@inquirer/select` ^4.4.2), test/init-ask.test.mjs (new), README.md, AGENTS.md, docs/decisions.md (AD-23; AD-8 partly superseded), and the W14 note.

Spec: the W14 paragraph in research/design/modes-impl.md and its "实现（2026-12-08）" note, which implement balanced-agreed §5 (research/design/balanced-agreed.md); criterion 1 of modes-impl §0 is the acceptance. Where documents conflict the order is principle-agreed, balanced-agreed, mode-agreed. The library's own code is in node_modules/@inquirer/select and node_modules/@inquirer/core (create-prompt.js, screen-manager.js).

## Decided (not findings)
- `init` writes only `autonomy` (none for direct); no decision row, no change to the decisions table, no hook. The check failing on floor 1 until the owner records the mode is intended.
- The onboarding guide's text (src/onboarding.md), GUIDE, templates and the README's account of the modes are W17. Do not report them as missing.
- Measured, not to be re-derived: on main, the folder question exits 1 on Ctrl-C and Ctrl-D in a real terminal (Node 24). The new flow was run in a real terminal on Node 24 and 22.0.0: menu, arrows, both questions' Ctrl-C (130) and Ctrl-D (1) leaving the folder empty, `TERM=dumb`. Windows was not run (no machine); a finding there is welcome but name it as unverified.
- The library does not end the prompt when the input ends or on Ctrl-D; the caller aborts it through its `signal`. The library ends an injected output stream (it pipes with `end: true`); `process.stdout` is never ended that way, so the tests' output ignores `end()`.
- A `\n` arriving apart from the `\r` that chose the mode is skipped by readline's own rule (within 100 ms), across the two questions; the prompt is printed again then. Keys typed ahead before a question is shown are not kept.
- A Node 22.0.0 failure of `check exits 1 when a check cannot run…` is on main too.

## What to look for
- Any order in which something is asked before a refusal, or written after a cancel or a wrong answer; any exit code not as the spec says (Ctrl-C 130, end of input non-zero) at either question, in the menu or `TERM=dumb`.
- Flags: `--mode`, `--docs`, `-d`, `--core`, their combinations, at a terminal and without; `update --mode`; an invalid `--mode`.
- The menu: order, default, the explanation's content against balanced-agreed §5 and the W14 bullets (who sets direction, what the agent does, what always comes back to the person, who it suits; for balanced and delegated the Git base and the floors; for balanced the other relaxations), folding, cursor without colour, NO_COLOR, narrow window, resize.
- The second question: wording, Ctrl-C, end of input, a partial line, `\r\n` in one chunk or two.
- The terminal left in a bad state (raw mode, hidden cursor) after any path; a listener or stream left that keeps the process alive or eats input.
- The decision rows: AD-23's form and AD-8's status against AD-21 and GUIDE's form; whether the self-check still passes.
- A test that does not hold what its name says, depends on timing in a way that can flake, or would pass on the old code; an input form in balanced-agreed §5's test list with no test.

List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, or a wrong result.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
