# W20 fixes review — Round 2

**Verdict: No P1 findings. Both functional fixes are sound within the stated scope.** One documentation qualification and two minor findings remain.

## Review scope

- Branch `w20-fixes`, HEAD `7847c50`, merge base with `main` `1c05799`.
- `git show HEAD` contains only the round 2 brief. I reviewed the actual remediation commit `a3851d9` separately.
- Reviewed the complete `git diff main...w20-fixes -- src test`, both round 1 reports, their brief, the relevant Git and baseline helpers, CLI output, documentation and research records.
- No tracked working-tree differences from HEAD.

## Findings

### P2 — The guide still omits the baseline requirement

**`src/onboarding.md:12`, `src/onboard.mjs:383–384,394–399`**

The revised rule says:

> Once the move is staged, `onboard` fails on each such file that keeps its name and text.

This correctly addresses staging, renaming and editing. It still promises detection for any formerly tracked file, whereas the implementation specifically requires a file present in the comparison base.

For example, a file added in an earlier commit on the onboarding branch, after its merge base with `origin/main`, can subsequently be moved into an ignored location with unchanged name and content. Staging the move does not make it detectable because the base tree never contained it.

This limitation applies even with a valid, available baseline. The implementation follows the intended design. The remaining issue is the guide's description.

**Fix:** Qualify the rule explicitly.

> Once you stage the move, `onboard` reports each ignored, untracked file with the same name and text as a file the base tracked at a path now absent from the index. Check renamed or edited copies yourself, and files the base did not track.

### P3 — The W20 record's opening status contradicts its resolution

**`research/design/dex-w20-record.md:3,52`, `research/迭代方案.md:91`**

The dated addendum correctly records that both findings were fixed. The opening status still reads:

> Status: open (W20 发现的两项待修；试跑本身已做完)

A reader consulting the status alone will conclude that both fixes remain outstanding.

**Fix:** Update the current status or place the dated resolution immediately below it, preserving the original observations as historical evidence.

### P3 — Negative regression assertions can pass when the new step fails to run

**`test/onboard.test.mjs:1219–1240`, `src/onboard.mjs:605–610`**

The root-project test's `lost()` helper filters exclusively for `untracked`. Consequently, an exception converted into `check-not-run` also produces an empty array.

This weakens the negative assertions, particularly the new same-name/different-content case. A regression that prevents hashing that candidate could satisfy the assertion without successfully comparing its content.

The subfolder test already handles this correctly by including both failure codes.

**Fix:** Include `check-not-run` in the root test's filtered results as well, or assert separately that the relevant step completed.

## Round 1 remediation assessment

| Round 1 finding | Round 2 assessment |
|---|---|
| P1 — Incorrect subfolder hashing | Resolved |
| P2 — Guide overstates detection | Staging and content limitations resolved. Baseline qualification remains |
| P3 — Incorrect function comment | Resolved |
| P3 — Repeated tab lookup | Resolved |
| P3 — Missing subfolder and committed-state coverage | Addressed |
| P3 — Missing different-content negative case | Added, with the assertion weakness above |
| P3 — Garden name and first-commit fallback | Resolved |
| P3 — W20 research record | Resolution appended, opening status remains stale |
| P3 — Alternative remedy for deliberate untracking | Accepted exclusion under the stated onboarding policy |

## Independent verification

### Subfolder path handling

Read-only Git commands in the current repository established the following.

| Operation from `src/` | Observed result |
|---|---|
| `rev-parse --show-prefix` | `src/` |
| `ls-files --stage check.mjs` | `d9415049f3576c2f72f3879b73628e4b48a35c04` |
| `ls-tree HEAD -- check.mjs` | Same blob, project-relative path |
| `hash-object --stdin-paths` with `check.mjs` | Fatal, file not found |
| `hash-object --stdin-paths` with `src/check.mjs` | Same blob as the index and tree |

The change at `src/onboard.mjs:405–410` applies the prefix exclusively to hashing. Matching and reported paths remain project-relative. The new subfolder regression fixture also places different content at the conflicting repository-root path, so the old implementation would miss the expected finding.

### Dex W20 copies

I independently compared the merge-base trees, current indexes, ignored untracked paths and candidate blob hashes using read-only Git commands.

| Copy | Merge base | Same-name candidates | Same-name, same-blob matches |
|---|---|---:|---:|
| Balanced | `ed29f699` | 146 | **123** |
| Direct | `406ce18a` | 23 | **0** |
| Delegated | `7e5095c8` | 23 | **0** |

These independently calculated counts agree with the reported W20 results.

### Remaining sweep

| Area | Assessment |
|---|---|
| Git output parsing | Correct field selection, first-tab separation and NUL-delimited paths. Regular and executable base files are selected correctly. |
| Staged and committed moves | Consistent while the comparison base remains unchanged. |
| `git mv`, deletion, duplicate content | Consistent with the specified matching predicate. |
| Missing baseline | Returns no findings, consistent with the stated known limit. |
| Exception handling | `run()` and `step()` convert failures into blocking `check-not-run` findings while allowing other steps to continue. |
| CLI | Prints failure messages and exits 1 when failures exist. |
| Garden rule | New name matches `core/GARDEN.md:9` and the thresholds in `src/garden.mjs`. Both test references are synchronized. |
| README and core | No additional conflicting current behavior descriptions found. |

## Evidence limits

This was a read-only review. I did not execute `onboard`, run tests, build the project, create fixtures or modify files. The Dex counts are independent Git-level verification. End-to-end CLI behavior, automated test success and large-repository performance remain dynamically unverified.

The exclusions listed in the round 1 brief retain their original severity treatment.

P1 or worse: 0