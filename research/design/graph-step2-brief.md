# Implement dependency graph step 2: waiting, impact, a narrower --all (docaxioms)

You implement; another session reviews, commits and merges. Work only in the current folder, a throwaway clone with its packages installed. No network. Do not commit, push or change git settings. You may run tests.

## Spec
`research/design/graph-step2.md` is the contract (AD-31), with section 5 of `research/design/graph-step0.md` (AD-30). Read both whole first, then AGENTS.md, `src/pins.mjs`, `src/pin-cycles.mjs`, `src/passages.mjs`, `src/baseline.mjs`, `src/decisions.mjs`, `project`, `changedFiles`, `mappingOutcome` and the pin checks in `src/check.mjs`, `bin/docaxioms.mjs`, and the tests `test/anchor-pins.test.mjs`, `test/check.test.mjs`, `test/docaxioms.test.mjs`, `test/findings.test.mjs`, `test/self.test.mjs`. If the spec cannot be met as written, keep to it as far as it goes and say where in your report; do not change it or anything else under `research/` or `docs/`.

## Order of work
1. `src/pin-graph.mjs` in place of `src/pin-cycles.mjs`: one graph, one computation of cycles, waiting, roots and levels, used by the cycle check, the hints, `pin --write` and `impact`. The cycle findings stay as they are.
2. `pin --write`: section 3, all five points, and the narrower `--all`. Reading upstream: only what the named pins depend on.
3. The hints: section 5. Levels and the number of findings stay.
4. `src/impact.mjs` and the command: section 4. The function returns the result; the CLI prints it or gives `--json`. It writes nothing.
5. `core/GUIDE.md`: the three replacements of section 6, word for word. README (budget: 8000 characters), the usage text, and the three places in `walkthrough/`. The core names no other tool or language.
6. Tests: every case of section 7 except the trial on Dex, which the reviewing session does. A test of new behaviour is seen to fail without the code it tests.

## Not in this step
Hooks, a drafting protocol, generated files, new profile keys, stored state, new checks, a recount after writing for whole-file code pins (a stated limit, section 9).

## How
- Smallest correct change, in the style of the code around it: plain sentences in comments, no new dependency, no unrelated refactoring. Do not add messages, options or special cases the spec does not ask for.
- A code pin's record gets no top-level `path`: `covered` relies on its absence (section 10).
- Odd hand-made input (strange HTML, odd names) needs a sane result, not a feature.
- Keep the exports of `src/index.mjs` working.
- AD-7: `test/self.test.mjs` says what blocks in this repository. Do not widen it.
- While working, run single test files with `node --no-warnings --test test/<file>`. Run `npm run check` once at the end; it takes several minutes.

## Report
Your final reply, in Chinese: what changed by file, decisions you made that the spec left open, how you saw the new tests fail without the code, the last `npm run check` result as printed, and what you did not do or could not verify.
