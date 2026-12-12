# W16 `onboard` suggestions — Round 3 review

**Verdict: Request changes.** One P1 finding, two P2 implementation findings and three P2 test gaps. No P0 or misleading P3 wording findings.

The principal round 2 fixes are present. One remaining link omission comes from applying filesystem identity to the documents being inspected.

## P1 — Incorrect result

### 1. A template path turned into a symlink can suppress reminders in an unrelated current document

**`src/onboard.mjs:471–472`**

The template exclusion resolves every replaceable path to its current filesystem identity.

```js
const templates = new Set(replaceable(p.profile.init?.docs ?? baseline(p).inferred).map((file) => identity(p, file)));
```

It then excludes every current document whose identity belongs to that set.

Consider this sequence:

1. The project owns `AGENTS.md` before `init`.
2. `init` renames it to `AGENTS.project.md`, which remains unretired.
3. An ordinary current document, `docs/guide.md`, contains `[rules](../AGENTS.md)`.
4. The project replaces the generated `docs/plan.md` with a symlink to `guide.md`.

`docs/guide.md` remains a regular current document. However, `identity(p, "docs/plan.md")` now resolves to `docs/guide.md`. The filter excludes the guide entirely, so its link produces no reminder.

The same problem can hide an HTML link in a transition file if a template path becomes a symlink to that file.

W16 excludes the templates themselves. Following a subsequently created symlink incorrectly transfers that exclusion to its destination. The round 2 repair to `pairOf()` correctly distinguishes recorded destination paths, but the source-document filter still conflates them.

**Fix:** Exclude the template paths themselves when enumerating `p.currentDocs`. Avoid following template symlinks when constructing the exclusion set. Add a regression with a generated template symlink pointing to a regular current document containing a link to another open replacement.

## P2 — Implementation findings

### 2. An entry with the wrong spelling on disk can still be suggested

**`src/onboard.mjs:443–446`, `src/check.mjs:242–252,279`**

`entrySuggestions()` checks `basename(file) === AGENTS` against the path supplied by `p.currentDocs`. Inside Git, that spelling comes from the index.

On a case-insensitive filesystem:

1. Git records `pkg/AGENTS.md`.
2. The working-tree file is renamed to `pkg/agents.md` without updating the index.
3. `entries` contains neither path.

The indexed spelling still resolves to a regular file, so `p.currentDocs` contains `pkg/AGENTS.md`. The suggestion recommends adding it.

Meanwhile, `budgetFailures()` explicitly consults the directory listing at `src/onboard.mjs:342–364` and reports `agent-file-name` for the incorrect disk spelling.

The result simultaneously recommends an entry and requires its spelling to be corrected, contrary to the W16 decision that incorrectly spelled files are left to `agent-file-name`.

This filesystem state is already recognized by the repository's existing test at `test/onboard.test.mjs:1107–1152`.

**Fix:** Require the candidate's actual directory entry to have the exact `AGENTS.md` spelling before suggesting it. Reuse the existing disk-name inspection and preserve the current handling of ignored files.

### 3. Reordering a budget's file patterns produces a false `enabled` line

**`src/relaxations.mjs:14–17,156–163`**

Consider the template budget with only the order of its `files` changed:

```json
{
  "files": ["**/CLAUDE.md", "**/AGENTS.md"],
  "maxLines": 100,
  "maxChars": 6000
}
```

The template writes `AGENTS.md` first.

- `canonical()` sorts object keys but preserves array order.
- `same()` consequently returns false.
- Both patterns are shared, neither cap is higher, and there is no exemption.
- The rule reaches `out.push(allowed("budgets", rule))`.

The resulting `enabled` line describes an unchanged budget. The budget check measures the same documents under the same caps.

The repository already treats rule pattern lists as sets in `src/governance.mjs:45–62`. The round 2 normalization of empty exemptions addresses another instance of this same equality problem.

**Fix:** Normalize the budget's `files` as a sorted, deduplicated list for template equality. Preserve the original rule for display. Add an assertion with the template patterns reversed.

## P2 — Remaining test gaps

### 4. The replacement-pair regression does not exercise either filesystem fallback outcome

**`test/suggestions.test.mjs:308–323`, `src/onboard.mjs:463–468`**

The new regression correctly checks both recorded paths on one line and retirement of the bridge. All its destinations, however, match an exact `one.from`.

Consequently, the test would still pass if the fallback were removed entirely:

```js
const pairOf = (path) => replaced.find((one) => one.from === path);
```

It would also pass if ambiguous filesystem matches incorrectly selected the first pair.

**Fix:** Add a third path that is a symlink to `AGENTS.md` and link to that alias from a current document. Assert the following outcomes independently:

| Recorded replacements sharing the identity | Expected alias reminders |
|---|---:|
| One open pair | 1 |
| Two open pairs | 0 |
| One open and one retired pair | 0 |

Also retire the entry first in a separate case and verify that an explicit link to the bridge retains its own reminder.

### 5. The CLI test claims both zero counts without ever asserting `enabled: 0`

**`test/suggestions.test.mjs:442–464`**

The comment at line 453 says that both sections report zero when empty. The subsequent fixtures actually establish these results:

| Fixture | Asserted suggestions | Asserted enabled |
|---|---:|---:|
| Lines 454–456 | 1 | Unchecked |
| Lines 458–460 | 0 | 1 |
| Lines 461–463 | Unchecked | Unknown |

The second fixture deliberately retains the additional `src/` prefix. It cannot establish the zero-enabled case.

The test also discards the exit status of the failing invocation and does not establish section ordering relative to notes and pending approvals.

**Fix:** Run the CLI against an unchanged initialized project with no inferred additions and assert both adjacent zero-count headings. Retain the full result for the invalid-card case and assert exit 1. Add a populated pending case and compare the positions of the note, suggestions, enabled and owner-confirmation sections.

### 6. Several W16 exclusion and invalid-dependency rules remain unprotected

**`test/suggestions.test.mjs:147–172,185–230,344–350`**

The expanded tests close several earlier gaps, including core source files, partial supersession and ordinary incorrectly spelled agent files. The following cases still lack independent assertions in the W16 suite.

| Rule | Missing evidence |
|---|---|
| Project membership | Git-ignored source, symlink candidates and submodule directories excluded from the relevant suggestions |
| Replacement-link records | A statusless historical decision row containing a replaced-path link |
| Template sources | A regular root `CLAUDE.md` containing a link that would otherwise produce a reminder |
| Invalid dependencies | Invalid `ignore`, `core.dir`, `log`, `init.docs` and `garden.exempt`, with the affected and unaffected steps distinguished |
| Template fallback | Explicit `init.docs: null` combined with invalid `core.dir`, independently of the existing invalid `decisions.file` case |

The invalid-setting matrix at lines 199–222 checks the names of stopped steps, but generally verifies only that code-extension inference survives. A faulty step that emits both a note and an incorrect suggestion could escape those assertions.

**Fix:** Extend the existing fixtures and dependency matrix with expected suggestion codes, absent codes and the expected `enabled` state. For the record and template exclusions, include a positive control linking to the same replacement from an ordinary current document.

## Round 2 fixes verified by inspection

| Area | Assessment |
|---|---|
| Recorded replacement paths | Exact recorded paths take precedence, including retired pairs. The destination fallback requires exactly one matching pair. |
| Markdown images | Filtered before link suggestions. HTML `src` remains included. |
| npm parsing | Parsing precedes existing-rule suppression. Valid JSON `null`, missing scripts, arrays and empty objects produce no npm suggestion or parsing note. |
| Independent make inference | An npm parsing exception is contained within its own step. |
| Make wording | No longer claims that targets were discovered. |
| Missing history role | The base suggestion names the additional required fields. |
| Template selection | Uses the validated profile. Optional `null` takes the fallback dependency path. |
| Empty budget exemptions | Treated as absent for budget equality. |
| Garden exemptions | Removing a template exemption is reported. Invalid garden settings are declared dependencies. |
| CLI rendering | CRLF, CR and LF in suggestion messages are escaped. Enabled rows carry the `enabled: ` prefix. |
| Conflicted index | Both conflicted paths are now independently established before deduplication assertions. |

The three previously declined findings remain reasonably declined. Extension spelling agrees with the actual suffix check, exact `AGENTS.md` is the intended entry rule, and `src/profile.mjs:174–176` rejects command rules with multiple sources.

## Mechanical acceptance and output

I found **no path from an ordinary suggestion or enabled result into `failing`**, and no new uncaught exception path in the inference steps I traced.

- `src/onboard.mjs:511–519` returns the complete result shape when project construction fails.
- `src/onboard.mjs:581–591` isolates inference errors and records unavailable steps as notes.
- `src/onboard.mjs:592–602` collects suggestions and enabled settings separately.
- `src/onboard.mjs:612–616` constructs `failing` exclusively from mechanical results.
- `bin/docaxioms.mjs:181–224` prints the sections in the specified order and derives the exit status from `failing.length`.

I also checked the Markdown and HTML extraction paths, query and anchor removal, folder-to-README resolution, root-relative paths, code exclusions, multiline HTML positioning, retirement states, shared budget patterns, cap comparisons and profile validation dependencies.

`README.md:37` and `src/onboarding.md:41,69` accurately describe the intended advisory behavior, subject to the implementation findings above.

I found no reason to expand the inference rules, restore the inline-command heuristic or require W17 work in this round.

## Evidence and limits

I reviewed the locked axioms, README, specified iteration-plan sections, W16 implementation note, previous review findings, suggestion tests, onboarding guide, CLI and relevant implementation paths in `onboard.mjs`, `relaxations.mjs`, `markdown.mjs`, `check.mjs`, `manage.mjs`, `profile.mjs`, `decisions.mjs`, `governance.mjs`, `garden.mjs` and `git.mjs`.

This was a static, read-only review. I did not edit files, run Git, build, execute tests or create temporary folders. I accepted the supplied branch and revision identifiers without independently verifying them. I could not verify actual test outcomes, filesystem-specific behavior, runtime parser output or the historical diffs. The reproductions above are derived from the source.

P1 or worse: 1