# W15 review · Round 1

**Verdict — changes required.** I found 6 P1 issues, 7 P2 issues and 1 P3 issue. No P0 findings.

I reviewed the supplied working tree against `research/design/modes-impl.md:156–168`, the cited sections of the three agreed designs, the approved GUIDE and GARDEN wording, and the relevant implementation, supporting helpers and tests.

This was a static, read-only review. I did not edit files, run Git, build, run tests or create temporary directories. The branch, base commit and change boundary are as supplied. Git behaviour below is reasoned from the commands, without execution.

## P1

### 1. A deleted audit line resets the gardening counter

**`src/garden.mjs:80`**

`git log -1 -E -G` finds the latest commit whose diff contains a matching addition **or deletion**. It does not establish that this commit wrote the latest audit line still in the log.

For example:

1. Commit an audit line.
2. Make ten code commits.
3. Delete that audit line and commit the deletion.

The deletion becomes `since`. The subsequent range contains zero commits, so gardening is reported as not due. The current log contains no audit line, meaning the count should start at the first commit.

The separate log-integrity aid does not correct this result.

**Fix:** Find the commit responsible for a matching line that survives in the current log. At minimum, exclude deletion-only matches and handle the case where no matching line remains. Test removal of the only audit line and removal of the newest of two audit lines.

### 2. Repeating an identical audit entry in the working tree does not reset the count

**`src/garden.mjs:75–79`**

`committed` is a `Set` of complete audit-line strings across all logs. It loses both multiplicity and file identity.

A perfectly ordinary audit can produce the same text twice:

```text
## 2026-12-01
Garden: descriptions; 0 findings; by the owner

## 2026-12-12
Garden: descriptions; 0 findings; by the owner
```

If the second entry is uncommitted, its text already occurs in `committed`. The implementation continues counting from the earlier audit and can report gardening due immediately after the new audit.

The same failure occurs when a second log receives an audit line already present in another log.

**Fix:** Compare audit-line occurrences between HEAD and the working tree, preserving multiplicity and log identity. Add repeated-text cases within one log and across two logs.

### 3. Projects inside a larger repository can count ignored and core files as code

**`src/garden.mjs:83–92`**

The history command omits `--relative`. Its output paths are repository-relative, while `p.inCore()` and `p.ignoredPath()` expect project-relative paths.

For a project in `packages/app/`, with `core.dir: "law"` and `ignore: ["src/generated"]`, history can return:

```text
packages/app/law/example.mjs
packages/app/src/generated/example.mjs
```

Neither path begins with the project-relative prefix expected by the corresponding exclusion. Ten such commits can produce a false gardening reminder.

The existing changed-file implementation explicitly handles this boundary in `src/check.mjs:169–171`.

**Fix:** Request project-relative paths in the history command and test a nested project with both a core directory and a multi-component ignored path.

### 4. Rename detection can hide a commit that removed code from the counted scope

**`src/garden.mjs:84–85`**

The counter uses `--name-only` without disabling rename detection. When Git represents a change as a rename, the displayed name can be the destination alone.

For example, moving `src/a.mjs` to `gen/a.mjs` with `ignore: ["gen"]` removes an in-scope code path. Both names match the extension filter, but the destination fails `p.ignoredPath()`. The commit can consequently disappear from the count.

The result can also depend on the user's rename-detection configuration.

**Fix:** Use `--no-renames` for the history query so both removed and added paths participate in the predicate. Test movement into and out of ignored and core directories, as well as ordinary deletion.

### 5. The new-decision aid disagrees with the By rules when the base profile has no decisions setting

**`src/authority.mjs:249`**

The two callers of `newness()` choose different base settings.

The By rules use `src/authority.mjs:93`:

```js
const was = (baseline.profile ?? p.profile).decisions;
```

The new aid uses:

```js
baseline.profile?.decisions ?? p.profile.decisions
```

These differ when a usable base profile exists but omits `decisions`.

Suppose the base already contains an ordinary Markdown file mentioning `D-2`, without a configured decisions table. This change configures that file as the decisions file and adds a `D-2` row. The log does not mention it.

The By rules consider the row new. The aid reads the old file using the newly configured path, sees the literal `D-2` and suppresses the finding.

**Fix:** Select `was` exactly as the By rules do. Prefer sharing that selection with the caller of `newness()` so the definitions cannot drift. Retain the current-profile fallback for an unusable base profile.

### 6. The CLI crashes while reporting a project it could not load

**`src/onboard.mjs:548–552`, `bin/docaxioms.mjs:206–209`**

The early return from `onboard()` omits both new properties. Consequently `changedChecks` is `undefined`.

The CLI tests only `changedChecks === null`, enters the other branch and evaluates `changedChecks.base`, causing a `TypeError`.

This is reachable with a syntactically valid `docaxioms.json` containing `[]`, for example. The existing project-loading failure should produce the mechanical failure report, including unknown results for steps that did not run.

**Fix:** Return `askFirst: null` and `changedChecks: null` on the early failure path. Add an API and CLI regression test that verifies the intended failure report and absence of a secondary exception.

## P2

### 7. The Git and JavaScript definitions of an audit line differ

**`src/garden.mjs:55–56`**

The JavaScript expression accepts one to nine digits in an ordered-list marker. The Git expression accepts any positive number of digits. Git's `[[:space:]]` also accepts whitespace beyond the spaces and tabs used by JavaScript.

For example:

```text
1234567890. Garden: example
```

This does not qualify in the working tree but can reset the counter after commit.

**Fix:** Make the expressions equivalent, including the ordered-list digit bound and whitespace class. Exercise matching and nonmatching examples on both sides of a commit.

### 8. The history parser reserves characters that are legal in file names

**`src/garden.mjs:81–95`**

NUL termination protects file boundaries, but the parser introduces two additional ambiguities.

- A filename token beginning with `\x01` is interpreted as a commit header.
- `token.replace(/^\n/, "")` strips a real leading newline from a filename even when that token does not contain Git's formatting newline.

The first can lose a code path or split one commit into two counts. The second can change the result of core and ignore matching.

**Fix:** Use an unambiguous framing scheme for commits and paths, or obtain commit identities separately and read their NUL-delimited path lists. Test multiple changed files in one commit with these leading characters.

### 9. Shallow-boundary commits can be counted as code changes without evidence

**`src/garden.mjs:84,97–98,119`**

Git treats a shallow boundary as a root during history traversal. Its complete visible tree can therefore appear as newly added files.

A boundary commit that actually changed documentation only, but inherited an existing `.mjs` file, can be counted as touching code. With nine subsequent code commits this can produce a false ten-commit reminder.

The note says older commits were not counted. It does not disclose that a visible boundary commit may itself have been misclassified.

**Fix:** Exclude shallow-boundary commits whose parents are unavailable from the proven count, while including genuine repository roots. Report the resulting uncertainty. Test nine known code changes above a documentation-only shallow boundary.

### 10. A failure to read a committed log is treated as an absent log

**`src/garden.mjs:75–79`**

The command accepts every exit status 128 from `git show HEAD:./…` as meaning that the log has no committed content.

That status also covers other Git failures. If the working-tree log contains an existing audit line, the empty fallback can cause `codeCommits()` to return zero instead of reporting that counting failed.

This bypasses the error-to-note handling at lines 111–115.

**Fix:** Establish whether the path exists in HEAD separately. Treat an absent path as an uncommitted log, and propagate failures reading an existing blob into the counting note.

### 11. Failed mapping calculations are not memoized

**`src/check.mjs:463–505`, `src/garden.mjs:125–130`**

`mappedOnce` is populated only after the entire calculation succeeds.

When the original codeToDocs aid throws, `runCheck()` records its error. Gardening then invokes `mappedChanges()` again with the same project, repeating the failed work. A transient failure could even leave the original aid in error while gardening reports a mapping count from the second attempt.

The W15 note explicitly states that the calculation runs once per project.

**Fix:** Cache the outcome of the attempt, including exceptions. Preserve the original aid's error and let gardening turn the same failure into its note. Test both consumers against one failing calculation.

### 12. Several named test cases do not exercise what they claim

**`test/upkeep.test.mjs:74–79,137–151,222–228,230–238`**

| Test claim | What the fixture actually establishes |
|---|---|
| No base, twice | Each invocation creates a different temporary project. Persistent per-project suppression would escape detection. |
| Line 5 in every mode | Both CLI invocations use delegated mode. |
| Before the first commit | The helper always creates a base commit whenever Git is enabled. The test covers an invocation outside Git instead. |
| Three mappings | Every mapping has exactly one document. Counting findings instead of mappings would also pass. |

The CLI test also checks presence of the two headings independently. It does not establish their required ordering or that the questions appear exactly once.

**Fix:** Reuse one project for the repeated no-base calls, support an initialized repository with no commits, exercise all three CLI modes, compare output positions and occurrence counts, and add one mapping with three missing or unchanged documents.

### 13. The W15 tests leave important branches and predicates unprotected

**`test/upkeep.test.mjs:101–268`, `test/findings.test.mjs:139–140`**

The following cases have no direct W15 assertion in the supplied tests.

| Area | Missing coverage |
|---|---|
| Questions | Degraded and unusable bases, invalid `autonomy`, another invalid setting read by `recorded()`, and a base owner row whose landing fails the base authorization predicate. |
| Gardening | Multiple committed audit entries selecting the latest, globbed or multiple logs, a newly created uncommitted log, merges, deletions, renames, shallow history, missing `codeExtensions`, unusual filenames and Git errors. |
| Decisions | Agent-authored new rows, landing-only changes, unusable base profiles, missing base decisions files, globbed logs, invalid settings and citation boundaries such as `D-2` versus `D-20`. |
| Line 5 | Degraded base fallback, actual absence of a comparison base with agent-recorded lines, invalid allowances, tightening a value that remains above the template, and equality under canonical key ordering. |
| Shared calculation | Preservation of the codeToDocs result on failure, one calculation per project and multiple findings belonging to a single mapping. |
| Output | The no-base CLI wording, unknown line 5, and preservation of the ordinary exit behaviour when only the new aids have findings. |

The new `findings.test.mjs` assertions hold the checked counts for a fixture without a configured log. They do not exercise the locations or codes of the three new positive findings.

**Fix:** Add focused fixtures for these branches, prioritizing the P1 witnesses and the explicitly named W15 behaviours. Assert positive findings by code, file and line where applicable. Include a clean direct-mode project whose only findings are the new aids.

## P3

### 14. The first-commit message implies an audit line exists when none does

**`src/garden.mjs:118–122`**

When the history contains no audit line, the message reads:

> commits touched code since the log's latest Garden: line (since the first commit)

There is no latest line in this case. The reader may go looking for a missing record.

**Fix:** Use separate wording for the fallback, for example, “10 commits touched code since the first commit. The log has no Garden: line.”

## Checked without further findings

- **Questions.** The normal transition logic covers a newly added owner authorization, an existing authorization with a newly selected value, a missing base `autonomy` key, first onboarding, and an already-effective mode. The package template provides the paragraph, including the balanced-specific requirement. Direct mode and missing current authorization suppress it.
- **Base authorization.** `baseDelegations()` checks explicit owner authorship, active status, the matching canonical mode line, its base-tree landing, and exclusion of noncurrent and renamed transition documents.
- **Line 5.** The normal implementation uses the same template object for both comparisons, puts pending entries first, compares canonical representations, and includes agent-recorded entries when no comparable profile is available. The ordinary `allowances === null` path returns null correctly.
- **Decision matching.** Apart from finding 5, pairing by ID prevents status-only and landing-only changes from becoming new rows. The aid uses escaped IDs and `citing()` and searches the selected logs together.
- **Mapping count.** The successful calculation counts mapping indices, including mappings with missing documents, and preserves the original aid's returned fields.
- **Output order.** The normal CLI path prints line 5 before the questions and the governance report afterward. Governance lines retain their explanatory prefixes.
- **Scope.** Both checks are registered as aids. I did not treat the existing explicit `--strict-aids` behaviour, missing rename inference for logs, the absence of a state file, or the deferred GUIDE, hooks and acceptance-sheet work as defects.

The historical comparison with main, the claim that all twelve tests failed on the old implementation, actual Git output across configurations, runtime exit codes and test-suite results remain unverified under the requested read-only constraints.

P1 or worse: 6