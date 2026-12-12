# W15 review · Round 2

**Verdict — changes required.** I found 2 P1 issues, 5 P2 issues and 1 P3 issue. No P0 findings.

I reviewed the supplied working tree against `research/design/modes-impl.md:156–168`, the cited agreed designs, `core/GARDEN.md`, `core/GUIDE.md`, the entry template and both round-one reports. I also inspected the supporting baseline, profile, authorization, relaxation and Git helpers, and the relevant tests.

This was a static, read-only review. I did not edit files, run Git, build, execute tests or create temporary directories. I took the branch, commit identities and change boundary from the brief. Git-dependent findings below are reasoned from the commands and their semantics, without execution.

## P1

### 1. A failed baseline lookup can still terminate `onboard` before it prints its results

**`src/onboard.mjs:516–517, 600–601, 644–651`**  
**`src/relaxations.mjs:247–255`**

The early-return fix handles a project that `project()` cannot construct. There is another path to an uncaught exception after construction succeeds.

`changedChecks()` calls `p.baseline()` outside both `step()` and `advise()`.

A concrete execution path is:

1. The project has no `decisions` setting, or its decisions file is absent.
2. The profile otherwise permits the relaxation calculation.
3. Reading the comparison base throws, for example because a Git object needed to read the baseline is unavailable.

`recorded()` returns before calling `p.baseline()` when there is no decisions file. Consequently `relaxations()` can succeed and `allowances` can be non-null.

The checks have their own error handling, and `governanceReport()` catches baseline failures. The new return expression nevertheless calls `changedChecks(p, allowances)` directly. Its baseline lookup throws, rejecting the entire `onboard()` call.

The CLI then loses the ordinary findings, the unknown line-5 result and the mechanical-acceptance summary. This is the same observable failure as round one's CLI crash through a different cause.

**Fix:** Calculate line 5 inside the existing advisory error boundary. On an unexpected failure, return `changedChecks: null` and an explanatory note, preserving the other results and their existing exit behaviour. Exercise a readable project with no decisions file and a throwing baseline lookup.

### 2. The new-decision aid reads an invalid `ignore` setting as absent

**`src/authority.mjs:243–249, 256–261`**  
**`src/check.mjs:226, 249–254`**

`decisionsLogged()` guards `log` and `decisions`, but its selection of logs also depends on `ignore`.

`usableProfile()` drops an invalid `ignore` value. `project()` builds `p.all` from that sanitized profile, and the new aid selects the logs from `p.all`.

For example, consider:

```json
{
  "log": "docs/logs/*.md",
  "ignore": "docs/logs/old"
}
```

The `ignore` value should be a list. After it is dropped, the aid proceeds with a file set constructed without the requested exclusion. A matching log that would otherwise be excluded can supply a decision ID, or the expanded set can produce a different result from the one intended.

The aid can therefore report a completed comparison even though a setting that determines its input is invalid. W15 explicitly says related invalid settings leave this comparison at a note. The gardening counter already protects this dependency at `src/garden.mjs:103–104`.

**Fix:** Include `p.unknown(["ignore"])` in the invalid-input guard for `decisionsLogged()`. Add a fixture with an invalid `ignore`, a matching log and a new decision. Require a note naming `ignore`, zero comparisons and no decision finding.

## P2

### 3. Blame line numbers can refer to converted content instead of the log read by JavaScript

**`src/garden.mjs:68–85`**

The JavaScript side identifies audit lines in the actual work-tree text. The blame invocation does not explicitly disable text conversion.

Git blame supports diff-driver text conversion. A project can associate a log with a driver that changes the displayed line structure, for example by removing an introductory metadata section.

In that situation, the two sides have different line-number spaces:

- `wanted` contains positions from the original log.
- `blamed` contains positions from the converted representation.

A requested number can be missing, leading to a note, or it can identify another line's commit, giving an incorrect audit boundary.

The porcelain header regex itself is not the problem. The problem is the assumption that the two inputs have identical line numbering.

**Fix:** Pass `--no-textconv` to blame. Add a fixture with a configured text-conversion driver that changes the number of lines and confirm that the audit boundary still comes from the actual log.

This finding depends on Git behaviour and was not dynamically reproduced.

### 4. The candidate pathspec can exclude a historical code file that `p.code` would accept

**`src/garden.mjs:115–123`**  
**`src/check.mjs:279, 297`**

The exclusion pathspec is:

```js
`:(exclude,literal)${p.profile.core.dir}`
```

The authoritative predicate excludes paths beginning with `${dir}/`. It does not exclude a file whose whole name equals `dir`.

Those predicates disagree when a historical file has the same name as today's core folder.

For example:

- `core.dir` is `spec.js`, a valid folder name.
- `codeExtensions` includes `.js`.
- Earlier in history, `spec.js` was a regular source file.
- It was subsequently replaced by the core directory.

The historical file satisfies the stated extension and `inCore()` predicates. The candidate exclusion can remove commits touching that file before the per-file predicate gets to inspect them.

A candidate filter must retain every commit that could pass the final predicate. A later exact check cannot recover an omitted candidate.

**Fix:** Exclude descendants of the core folder specifically, or remove the core exclusion from the candidate pathspec and leave that decision to the existing per-file predicate. Test a historical file-to-directory transition at the configured core path.

### 5. The multiple-log test does not establish that the latest of several audits wins

**`test/upkeep.test.mjs:300–310`**

The test is named “the latest Garden: line of several logs counts”.

Its first log is the default `FILES["docs/log.md"]`, which contains no audit line. Only the second log receives one. The fixture establishes that an audit in a second configured log can be found.

It does not establish any of the following:

- An earlier surviving audit in the first log is excluded from the count.
- Several committed blame hashes are passed correctly to `rev-list`.
- The answer is independent of configured log order.
- A later audit in one log wins over an earlier audit in another.

An implementation that used only one discovered audit commit could satisfy the present assertions.

**Fix:** Keep an earlier committed audit in the first log, commit enough code changes to distinguish the two boundaries, then commit an audit in the second log. Assert both sides of the threshold and repeat with the log order reversed. Include a case where two audit commits are on different merged branches to exercise the multiple-exclusion range.

### 6. Several negative gardening tests also pass when counting silently fails

**`test/upkeep.test.mjs:89–94, 267–274, 300–315, 322–326, 340–348`**  
**`src/garden.mjs:145–152, 174`**

The fixture helper checks that the check has no `errors`. However, `gardenDue()` catches counting errors and converts them to `notes`.

Consequently:

```js
assert.deepEqual(out.garden.codes, []);
```

cannot distinguish a successful comparison below the threshold from a failed comparison that produced no findings.

This weakens several round-one regression tests, particularly the repeated uncommitted audit, multiple logs, nested project, ignored files and unusual file names. The nested-project test would also pass if the candidate pathspec selected no commits at all for projects below the repository root.

The positive threshold cases elsewhere do not establish that these particular fixtures reached a valid count.

**Fix:** In successful counting fixtures, assert the expected `checked` value and absence of counting-failure notes. For nested projects and other path-filter fixtures, add the corresponding positive case at exactly ten qualifying commits.

### 7. Important W15 branches remain without direct regression coverage

**`test/upkeep.test.mjs:112–197, 205–239, 246–398, 404–447`**  
**`test/findings.test.mjs:139–140`**

Round one substantially improved coverage. The following cases still have no direct W15 assertion in the supplied tests.

| Area | Missing coverage |
|---|---|
| Questions | A degraded baseline that still has a base commit, and an explicit owner row whose base landing is ineligible because it was ignored, retired or outside current documents. |
| Gardening | Two surviving committed audits, a newly created uncommitted log, globbed logs, a renamed log, CRLF, no final newline, a symbolic-link log, ordinary code deletion, and a committed audit followed by a Git read failure. |
| Gardening settings | Missing `codeExtensions` as distinct from `[]`, invalid `log`, `ignore`, `core.dir` and `codeToDocs`, and the distinction between a configured log matching nothing and an unset log. |
| Decisions | An unusable baseline profile, a baseline profile naming an absent decisions file, a landing-only change, globbed logs and invalid input settings. |
| Line 5 | A degraded baseline, a relaxation step that cannot run although the project loads, tightening that remains above the template, and equality under canonical key ordering. |
| Shared mapping calculation | A failure observed through both actual checks, confirming the original aid retains its error and gardening receives the corresponding note. The current error-cache test calls `mappedChanges()` directly. |
| CLI and results | The positive findings' file and line attribution, and ordinary exit behaviour on an otherwise clean project whose only findings come from W15 aids. |

The no-base tests using `git: false` do cover the ordinary `state: "none"` fallback. They do not cover `readBaseline()`'s separate shallow-cut `state: "unusable"` with `degraded` set.

Likewise, `test/findings.test.mjs` establishes checked counts on an existing fixture. It does not establish the new positive findings' attribution.

**Fix:** Add focused fixtures for these branches, prioritizing the baseline failure, invalid-input dependencies, multiple audit commits and the two consumers of a failed mapping comparison. Assert the resulting notes and checked counts as well as the finding codes.

## P3

### 8. The gardening message attributes the latest audit to every surviving audit commit

**`src/garden.mjs:132, 155–158`**

`counted.since` contains every distinct commit blamed for a surviving audit line.

For a linear history with three surviving audits, the message can say:

```text
since the log's latest Garden: line (written in aaa…, bbb…, ccc…)
```

Those are three different audits. The latest line was not written in all three commits.

Using all the hashes as exclusions is consistent with the approved counting rule. The wording gives them a different meaning.

**Fix:** Describe the hashes as the commits containing the surviving audit lines, or omit the hash list from the user-facing message. Keep the exclusion calculation unchanged.

## Round-one fixes checked

The following fixes appear sound on static inspection, subject to the findings and verification limits above.

| Round-one issue | Round-two assessment |
|---|---|
| Deleted audit line moving the boundary | The surviving-line approach removes the deletion-only witness. |
| Repeated identical uncommitted audit | Blame preserves line occurrences and file identity. The old set-of-texts failure is removed. |
| Divergent audit-line patterns | There is now one JavaScript predicate, including the ordered-list digit bound. |
| Nested repository paths | `diff-tree --relative` supplies the intended project-relative paths. The negative fixture needs a stronger assertion. |
| Rename and deletion handling | `--no-renames` and the per-file predicate allow both sides of a move to participate. |
| Filename framing | NUL-separated names are read without an invented commit-header delimiter or leading-newline removal. |
| Merge pruning | `--full-history` addresses the ordinary side-commit pruning problem. Merges themselves are excluded. |
| Shallow edge counted as a root | The shallow file is resolved relative to the Git invocation's working directory, and listed edge commits are skipped. |
| Failure reading a committed log | The separate HEAD lookup no longer treats an arbitrary failed blob read as evidence of absence. |
| Mapping failure memoization | The `WeakMap` retains the thrown `Error` object. Both callers use the shared calculation. |
| Mapping branch counted without comparison | `mapped?.checked` controls the branch count, and configured mappings with no comparisons receive a note. |
| Base profile without `decisions` | `baseDecisions()` and `readBaseline()` now agree on which settings select the base rows. |
| Project-construction failure | Both new onboard fields are explicitly null, and the CLI handles that return shape. Finding 1 concerns a later failure. |
| Invalid question-step inputs | Invalid `autonomy` and invalid settings covered by `unreadable()` now produce notes. |
| Custom core folder in questions | `askFirstText()` and `init()` use the same `inFolders()` substitution. No separate rewriting rule was introduced. |
| Heading and first-commit wording | The first-commit branch states there is no audit line. The line-5 headings describe the union more accurately. |
| Onboard documentation | The result documentation is attached to `onboard()` and includes both new fields. |

## Whole-change checks without further findings

- **Questions.** The normal transition logic covers a newly added owner authorization, an existing authorization followed by a newly selected value, an omitted base `autonomy`, first onboarding, an unusable nondegraded profile and an already-effective mode. Direct mode and absence of current authorization suppress the paragraph. The package template supplies the balanced-specific question.
- **Base authorization.** `baseDelegations()` checks active status, explicit owner, the canonical mode line, a current base document, and exclusion of files renamed at initialization. Its base document selection uses the base profile.
- **Blame parsing.** The porcelain header expression selects the final line number, handles ordinary SHA-1 and SHA-256 headers and recognizes all-zero hashes. Content lines are tab-prefixed. CRLF normalization preserves line numbers, and an absent final newline does not remove the last wanted line. These observations assume matching content representations, as discussed in finding 3.
- **Log selection.** Both readers use `logFiles()` over `p.all`. The existing regular-file selection excludes symbolic links. A link that is the only configured log therefore leads to the no-matching-log path. I found no requirement to follow it.
- **Commit range.** Excluding every surviving audit commit expresses the specified reachability difference. The first commit is included when there is no audit, subject to the explicit shallow-edge exception.
- **Mapping counts.** `reported` is keyed by mapping index. Several findings from one mapping count once. The ordinary code-to-docs aid continues returning its findings, notes and checked count.
- **Decision matching.** `newness()`, row pairing, escaped IDs and `citing()` are shared or applied consistently. Status-only and landing-only changes do not independently create new rows. First onboarding and unavailable bases receive the intended ordinary fallback.
- **Line 5.** The normal profile branch compares both sets of differences with the same template object. The fallback includes pending lines and the agent's recorded lines. Canonical keys deduplicate the union and preserve pending-first ordering.
- **Printed output.** The new sections appear after the existing confirmation output, with line 5 before the questions and governance afterward. The line-5 entries retain the intended copyable shape. The existing pending section remains copyable by design.
- **Exit behaviour.** Both new checks are registered as aids. Ordinary findings do not enter onboard's gate failures. I did not treat the existing explicit `--strict-aids` option or the repository-wide treatment of check execution errors as new defects.

## Verification limits

I could not independently establish the exact diff against `main`, the contents of the two named historical commits, the cleanliness of the checkout, the tests' execution results or the installed Git version's actual output. In particular, I did not execute the blame, pathspec, merge or shallow-clone witnesses.

I also did not evaluate the deferred GUIDE change, hook installation, acceptance-sheet implementation, audit authenticity, renamed decision identity or semantic relevance of log mentions. Those remain outside this review's agreed scope.

P1 or worse: 2