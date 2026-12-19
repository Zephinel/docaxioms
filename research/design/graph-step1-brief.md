# Implement dependency graph step 1: anchor pins (docaxioms)

You implement; another session reviews, commits and merges. Work only in the current folder, a throwaway clone with its packages installed. No network. Do not commit, push or change git settings. You may run tests.

## Spec
`research/design/graph-step0.md` is the contract (AD-30): sections 2, 3, 4, 5.4, 6, 7, 9. Read it whole first, then AGENTS.md, `src/pins.mjs`, `src/markdown.mjs`, `src/baseline.mjs`, the pin checks and the wiring check in `src/check.mjs`, the `pin` command in `bin/docaxioms.mjs`, `src/garden.mjs`, `test/check.test.mjs`, `test/findings.test.mjs`, `test/wiring.test.mjs`, `test/self.test.mjs`. If the spec cannot be met as written, keep to it as far as it goes and say where in your report; do not change the spec.

## In this step
1. The v1 digest, in one place, computed on a normalised copy of the whole document; edits are still made at original offsets.
2. Anchor pins parsed, checked and written: `#anchor` (no hash yet), `#anchor@v1:hash`, and the errors of section 3. Every form of code pin keeps its meaning and its digest. A target is a current document; a name that names two places fails by the AD-11 rule (`ambiguous`).
3. Levels: structure errors and a missing hash stay in the existing gate. A digest that no longer matches is a separate check, level `aid`. Rename the gate so that its name is true of both kinds of pin, and make the CLI's messages true of both.
4. `pin --write` fills and refreshes anchor pins under the present scopes (`--file`, `--pin`, `--all`) and prints the lines the passage covers, as for code pins. `pin --relocate` follows a renamed passage only under section 5.4; otherwise it reports.
5. An aid that reports pins that form a cycle, one finding per group (strongly connected component), in a stable order. A pin belongs to the nearest heading's section, before the first heading to the file. Passages that contain one another count as section 5.1 says.
6. The wiring aid and `garden` count anchor pins too.
7. `core/GUIDE.md`: the text of section 7, after the Code pins item. README is at its 8000-character budget: change a word only where it has become false, and stay within the budget. The core names no other tool or language.
8. Tests: every sample of section 6, each seen to fail without the code it tests; fixed input with fixed digests; each form in section 3; one case that relocates and one that must not for each condition in 5.4.

## Not in this step
`impact`, the reverse index, "waiting for upstream" and truncation (5.1 to 5.3 beyond what the cycle check needs), narrowing `pin --write --all`, generated files, new profile keys, a new command.

## How
- Smallest correct change, in the style of the code around it: plain sentences in comments, no new dependency, no unrelated refactoring.
- Odd hand-made input (strange HTML, odd names) needs a sane result, not a feature.
- Keep the exports of `src/index.mjs` working.
- AD-7: in this repository a new check only reports; `test/self.test.mjs` says what blocks. Do not widen it, except that an anchor pin whose document is missing is a path that leads nowhere, as a code pin's is.
- Run `npm run check` at the end; it takes several minutes. While working run single test files with `node --no-warnings --test test/<file>`.

## Report
Your final reply, in Chinese: what changed by file, decisions you made that the spec left open, the last `npm run check` result as printed, and what you did not do or could not verify.
