# Review: W8 `check --require-base` (branch `w8-require-base`, round 1)

Read-only: no git, no build, no tests, no temporary folders. Everything below is read from the files and traced by hand. I could not see `git diff 1bd61c1`; I reconstructed the pre-W8 behaviour from `research/design/pi-w2-1.md`, `pi-w2-2.md`, `agy-mode14.md` and the W2/W5 bullets in `modes-impl.md`, which quote the old `resolveBase` text and the old two-call-site fallback.

## Findings

### P3-1 — `test/require-base.test.mjs:89-95`: the test cannot fail for the reason its name gives

`--require-base resolves the base even when no check has anything to compare` uses `{ entries: ["README.md"] }` and asserts one problem. But `p.baseline()` is called unconditionally as the *first statement* of the core-version aid (`src/check.mjs:1089`), and again by the N aid (`:1152`) and by every floor through `against()` (`src/floors.mjs:29`), for any usable profile. So the base is always already resolved (and memoised at `src/check.mjs:332-334`) before the row runs; an implementation that resolved a base only where a check needed one — the exact thing this test is named after — would still find the memoised `state: "none"` and report the same single problem. There is no profile in which the row is the only resolver, so the claim is not observable from outside.

Fix: either drop the claim from the name/comment (the guarantee is really "other checks always resolve, and the row reads the same memoised result"), or test the row in isolation — export `BASES` for the test or add a project check-free unit call with a stub `p` whose `baseline()`/`baseCommit()` record calls and whose `profile.codeToDocs` is empty — and assert the row calls one of them once.

### P3-2 — no test for the second half of the decided rule at `src/check.mjs:1354`

The brief's decided rule: the history item fails "when the baseline profile cannot be told in a shallow clone (`readBaseline`'s `degraded` with a base commit)". That branch is `p.baseline()` returning `degraded` while `base` is non-null (`src/baseline.mjs:132-140`, the `cut` case). The only shallow test (`test/require-base.test.mjs:147-170`) exercises `findBase`'s own degraded (`base === null`, "where they meet may be past an edge"), never this one.

Concrete input that would reach it: the fixture of `test/baseline.test.mjs:401-422` (depth-2 clone, `docaxioms.json` at the base broken, a usable 40-line version on the merged side branch), plus `--require-base`. Expected: `FAIL ... does not have all of the base's history`; the tests only assert the `readBaseline` side of it.

Why it matters: if `:1354` were changed to `p.baseCommit(p.baseRef())` for the history ref too (an easy "simplification", since the other items use `baseCommit`), `readBaseline`'s cut would never reach the row and the gate would pass in exactly the shallow-clone case it was added for — and no test would fail.

Fix: one `inRepo` fixture asserting that failure, alongside the existing shallow test.

### P3-3 — `test/baseline.test.mjs:42`: `assert.doesNotMatch(empty.degraded, /HEAD was used/)` is now vacuous

After W8 no string in `src/` contains "HEAD was used": `findBase`'s tails are "so nothing was compared" (`src/baseline.mjs:70`) and "so there is no baseline and nothing was compared with one" (`:71`, `:79`). The assertion cannot fail any more, so it no longer guards the property it was written for (that `readBaseline` does not reuse a fallback wording). The real property is already covered by `:40` (`base === null`).

Fix: replace it with a positive assertion on the new wording (e.g. `assert.match(empty.degraded, /so there is no baseline and nothing was compared with one/)`), or delete the line.

### P3-4 — `README.md:32`: the command table omits the new flag

The row reads `Runs every check; exits 1 on a failing gate. --strict-aids also fails on review aids; --report fails only on errors`, while `README.md:57` tells CI users to run `--require-base`. `bin/docaxioms.mjs:3,21` list it. The table is where a reader looks flags up, and it is the only place the flag is missing.

Fix: append `` `--require-base` fails when a base the checks compare with is not found`` to the row (the README is at its 8000-character budget, so trim elsewhere).

### P3-5 — `src/onboarding.md:34`: the guide tells the reader a base that does not resolve is fine, and never mentions the new gate

The row says: "If there is no remote, or no such branch, keep the value `init` wrote: the checks that compare with a base then print a note instead". That is still true of a plain `check`, but not of `check --require-base`, which W8 makes fail. A project set up by following this row (no remote), then wired for CI as `README.md:57` advises, gets a red build whose cause this guide has just told it was acceptable, and the guide mentions `--require-base` nowhere. The W8 note says the guide's "compared with HEAD" wording was synced; this is the half that was left.

Fix: extend the row, e.g. "…then print a note instead; `check --require-base`, which a CI may run, fails there, so a CI that requires a base needs one that resolves (a remote, or a fixed commit)".

### P3-6 — `research/design/modes-impl.md`, W2 bullet: still presents `resolveBase` as live

It says "`check` 里的两处仍用 `resolveBase` 原来的结果，本包不改" and, in the review left-overs, "`resolveBase` 给 `check` 的两处退回 HEAD 的说法与本模块'没有基线'的说法不同". After W8 there is no `resolveBase` (`src/` contains none) and no HEAD fallback anywhere, so a reader looking for the function the W2 note names is sent to nothing. The W5 bullet in the same file was amended in place ("W8 起改用 `baseCommit()`"), so the document does maintain itself; W2's was not.

Fix: add the same parenthetical to W2 ("W8 并进 `findBase`，两处不再退回 HEAD"), or mark the two sentences as historical. A reviewer could accept the dated-record reading, but the W5 precedent makes the omission visible.

## Checked, and sound

- **The set of bases.** Every comparison goes through `p.baseline()` (`src/check.mjs:332`) or `p.baseCommit()` (`:325`): the history gate (`:970`), the codeToDocs aid (`:1230`), the decisions gate, the log aid, invariant A, `core.version`, N, and all six floors (`floors.mjs:29`, `:150`, `:286`). No code outside `src/baseline.mjs` runs `merge-base`; the only other `rev-parse` calls are floor 5's `commitOf(root, "HEAD")` and floor 6's plumbing, neither of which picks a base. So the row names exactly `history.base` (default `origin/main`) and the written `codeToDocs[].base` values, and nothing else resolves a base.
- **A base named that no check compares with.** Two shapes exist and both are the decided rule, not a defect: (a) a `codeToDocs` mapping with no written `base` is folded into the history item instead of being labelled (`tests:83` pins this label), as the design's "各条 `codeToDocs[].base`" says; (b) a written base whose aid bails early (`codeToDocs` aid returns at `:1120` when no code exists, or at `:1112` when another setting it reads is invalid) is still resolved. That is "resolves the base even when no check would", verbatim.
- **Dedup, order, labels.** `Map` insertion order is preserved on `set` of an existing key, so the history base is first, then bases in first-written order; `tests:65-66` asserts both, including the `codeToDocs[1].base, codeToDocs[3].base` grouping. Index labels cannot shift: any invalid `codeToDocs` item makes the *whole* list unknown (`src/profile.mjs:166-171` maps a dropped item to `["codeToDocs"]`, `usableProfile` drops that one item), so `mappings` is forced to `[]` exactly when `p.profile.codeToDocs` could disagree with the written indexes (`:1345`).
- **`baseline()` for the history item, `baseCommit()` for the rest.** Correct, and the stub at `:332-334` always carries a non-null `degraded`, so `base.slice(0, 12)` at `:1356` can never see `undefined`; `readBaseline`'s `cut` case (`base` non-null, `degraded` non-null) is handled by the `if (degraded)` test at `:1355`, never by a comparison of `base`.
- **Errors are not passes.** `findBase` tolerates only exit 1 (`:75`), `commitOf` only a silent exit 1 (`git.mjs:77-80`), `edgesBelow` only a non-commit id (`:38`); everything else throws into `runCheck` (`check.mjs:1318`) and the row reports an error. The three failure shapes are covered: profile not an object (`:1371`, `tests:117`), `project()` throwing (`:1378`), and a throwing git.
- **`--report`/`--json`/exit codes.** The row is a gate in `results`, so `--report` gives 0 on its findings and 1 on its errors, `--json` carries `code`/`message`/`file`, and without the flag the row is absent and the exit code is unchanged (`tests:43`).
- **`findBase` against the old start.** Same four states and same shallow rule as the W2 note: no repo/no commit; base ref missing or no merge base; a merge base that is one of the tips, or whose edges are all below it; otherwise none. Messages: one text now serves "ref not found" and "shares no history", which is exactly what `pi-w2-2.md` P3-4 asked W8 to settle (one base, one text), and the new tail ("nothing was compared with one") is true for every caller now that neither call site falls back to HEAD. The retained assertions still match: `baseline.test.mjs:33,41,67,177,191`, `check.test.mjs:413`.
- **`readBaseline`'s new third parameter and its edges.** `edgesBelow(root, [base])` (`baseline.mjs:132`) is the same set as `edgesBelow(root, ["HEAD", ref])` filtered by `isAncestor(edge, base)`, because `base` is an ancestor of both tips and ancestry within the fetched graph is transitive; no edge that could matter is lost or added. The `edge !== profileCommit && isAncestor(edge, profileCommit)` test is the "strictly below" rule from W2, and `profileCommit !== base` correctly exempts the base's own version.
- **The no-fallback change.** The history gate (`:970-971`) and the codeToDocs aid (`:1236`) now return `checked: 0` plus one note; `docaxioms.test.mjs:411-418` still passes (only notes, so `--strict-aids` still exits 0), and `tests:124-137` discriminates the old behaviour (old code rewrote `docs/old/first.md` against HEAD and produced `history-changed`/`mapped-doc-unchanged`).
- **The shallow fixture's arithmetic.** I re-derived the require-base clone: `topic` = merge(T3, S0) → depth 3 gives m, T3, T2 (edge), S0, and `origin/main` = B with root; merge-base is `root`, not a tip, and T2 is not its ancestor, so `findBase`'s `unsure` branch is the one that fires — the test's regex is on the right branch.
- **Only deliberate behaviour changes beyond the flag.** `README.md:57` is true of the new code ("the base is HEAD" on a complete base-branch checkout, so nothing committed is compared); `src/onboarding.md:34`'s "print a note instead" is true of a plain `check`.

## What I could not check

- The diff itself, and therefore which assertions in `test/baseline.test.mjs` were left untouched by this commit (I only traced that their regexes still match the current strings). If a message had been changed and a test silently kept matching for a different reason, I would have seen it only through `baseline.test.mjs:42` (P3-3 above).
- I did not run the suite. The two shallow fixtures (`baseline.test.mjs:443`, `require-base.test.mjs:147`) depend on how `git clone --depth 3 --no-single-branch` cuts this graph; I traced it to "T2 is the edge, merge base is root", which matches both tests, but a git version that fetches one level deeper would make both assert the wrong branch.
- Git's exact exit codes for degenerate refs (`""`, `"--help"`, a tree `<rev>:dir`) — none is reachable from a valid profile (`base` is a non-empty `text`, and a path-like value would throw in `commitOf`, which is pre-existing).

P1 or worse: 0
