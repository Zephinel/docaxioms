# W15 review · Round 3

**Verdict — 0 P0, 0 P1, 2 P2 and 2 P3 findings.** The round‑2 production fixes hold on static inspection. Two gardening regression tests remain weaker than intended.

## P2

### 1. The multiple-log test reverses configuration order without reversing audit discovery order

**`test/upkeep.test.mjs:315–331`**, `src/garden.mjs:108`, `src/check.mjs:250–254,416–421`

Both iterations commit the earlier audit to `docs/log.md` and the later audit to `docs/log2.md`. Only the order of the profile’s `log` array changes.

The implementation obtains logs through `p.all.filter(logFiles(p))`. The matcher tests membership, while `p.all` retains the file listing’s order. Reversing the configuration therefore leaves the traversal order unchanged.

An implementation that retained only the last discovered audit would pass both iterations, including the nine- and ten-commit assertions.

**Fix:** Repeat the fixture with the earlier audit committed to `docs/log2.md` and the later audit to `docs/log.md`. Keep both threshold assertions. This exercises both possible positions of the latest audit in the discovered file list.

### 2. The repeated-text uncommitted audit still passes when counting fails

**`test/upkeep.test.mjs:286–289`**, `src/garden.mjs:145–150,173`

The new `counted()` helper correctly distinguishes successful counting below the threshold from a counting failure. This particular regression test still asserts only:

```js
assert.deepEqual(out.garden.codes, []);
```

If blame fails on the repeated entry, gardening returns no findings, a failure note and `checked: 0`. The test passes despite the missing comparison.

This was specifically identified in round 2 and remains an incomplete fix.

**Fix:** Replace the assertion at line 288 with `counted(out)`.

## P3

### 3. The historical core-path fixture contains eleven qualifying commits

**`test/upkeep.test.mjs:353–366`**, `src/garden.mjs:122–129`

The fixture comment describes ten qualifying commits. Its actual history contains:

| Change | Qualifying commits |
|---|---:|
| Initial code and eight subsequent edits | 9 |
| Creation of `spec.mjs` | 1 |
| Deletion of `spec.mjs` when the directory replaces it | 1 |
| **Total** | **11** |

The replacement commit also touches the historical code path. The predicate excludes descendants of `spec.mjs/`, while the deleted file named exactly `spec.mjs` qualifies.

The test catches exclusion of both historical occurrences, but an implementation missing either occurrence individually would still reach ten.

**Fix:** Use seven subsequent edits and correct the comment to include creation and deletion. Both historical occurrences then become necessary to reach ten.

### 4. The line-5 unknown message points readers to the wrong diagnostic

**`bin/docaxioms.mjs:206`**, `src/onboard.mjs:628–630,651,657`

The new advisory boundary records a failed line‑5 calculation in `notes`. The CLI still prints:

> checks loosened or changed, for line 5 of the acceptance sheet: unknown (see the FAIL lines)

The line‑5 diagnostic itself appears among the notes. Other checks may independently produce failures, but the advisory calculation does not add a `FAIL` line.

The `onboard()` return-value documentation at `src/onboard.mjs:539–540` also describes only the earlier reason for returning null.

**Fix:** Change the CLI suffix to `unknown (see the notes and FAIL lines)` and document that `changedChecks` is also null when its own calculation fails. Extend the unreadable-base witness to check the CLI guidance.

## Checked without further findings

| Round‑2 change | Static review result |
|---|---|
| Line‑5 error boundary | `advise()` catches the calculation error, records the reason and returns `undefined`, which becomes null. The `unsure` array is incorporated into `notes` after this calculation. Existing suggestion, enabled and question callers retain their behaviour. |
| Unreadable-base witness | Removing the base profile blob while omitting the decisions setting allows `recorded()` to return before reading the baseline. The fixture reaches the intended advisory failure path. |
| Invalid `ignore` | The guard runs before selecting rows or logs. `none()` returns zero comparisons, no findings and the explanatory note. The new fixture checks all three. |
| Text conversion | Blame explicitly receives `--no-textconv`. The fixture removes three introductory lines through a configured driver, and `counted()` rejects a missing blame attribution converted into a note. |
| Historical core path | The candidate pathspec no longer excludes the core directory. The per-file predicate retains the intended distinction between a file at that exact path and descendants of the directory. |
| New uncommitted log | The fixture creates the second log after twelve code commits, without adding it to HEAD. The project listing includes untracked files, and the assertion requires successful counting. |
| Nested project | The negative fixture checks exclusion of core and ignored paths. The second fixture reaches exactly ten qualifying commits within the nested project. |
| Gardening wording | The committed-audit message now attributes the surviving lines to their respective commits. The first-commit message explicitly covers the absence of audit lines. |
| Printed order | Notes precede suggestions and enabled values. Pending and recorded results precede line 5, followed by the questions, governance report and mechanical summary. |
| Finding counts | `test/findings.test.mjs:139–140` remains consistent. Gardening checks one mapping branch because there is no configured log. The decision-log aid checks zero rows. |

## Verification limits

I read the locked axioms, README, W15 implementation note, previous review findings, relevant source paths and test fixtures.

I did not edit files, run Git, build, execute tests or create temporary directories. The branch identity, commit boundaries and exact diff are supplied by the brief. Git behaviour, fixture execution, CLI exit codes and test-suite results remain unverified dynamically.

P1 or worse: 0