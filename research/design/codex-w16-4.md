# W16 `onboard` suggestions — Round 4 review

**Verdict: Request changes.** One P1 finding, three P2 findings and one P3 documentation inconsistency. No P0 finding.

The round 3 fixes hold by inspection. I found no path by which the new advisory results themselves enter `failing` or change mechanical acceptance.

## P1 — Incorrect result

### 1. `entries` can suggest a value that the profile rejects

**`src/onboard.mjs:446–454`**, with `src/profile.mjs:20–21,29`

The entry suggestion checks the basename, its spelling on disk and membership in `entries`. It does not check whether the resulting path is a valid profile value.

Consider a project containing these files on macOS or Linux. The first folder's name begins with a space.

```text
" tools/AGENTS.md"
"pkg/AGENTS.md"
```

Both are regular current documents, both have the exact required basename, and neither is listed in `entries`.

The suggestion recommends adding both. However, `isPath()` requires `value.trim() === value`. Adding the first path makes the entire `entries` setting invalid because its validator requires every member to be a valid path.

The same problem occurs with a literal backslash in a Unix folder name.

This is within the stated inference scope. The entry exists, has the correct spelling and is current, yet the recommended profile value cannot be used. Accepting it introduces a profile failure beyond the intended owner-confirmation difference.

**Fix:** Reuse the profile's path validator when constructing entry suggestions. Keep valid candidates, and give a note for paths that cannot be represented in `entries`. Do not trim or otherwise change the candidate into a different path.

## P2 — Minor issues and round 3 test gaps

### 2. The remote branch suggestion can change a valid Git reference

**`src/onboard.mjs:435–436`**

`head.out.trim()` removes more than Git's terminating newline. It also removes trailing Unicode whitespace that can be part of a Git reference.

For example, a remote branch whose name ends in U+00A0, a non-breaking space, is distinct from the otherwise identical branch without that character. JavaScript's `trim()` removes it. The suggestion can consequently recommend another branch or incorrectly conclude that the current base matches.

This is rare, but contradicts the rule that the suggested value comes from the recorded `origin/HEAD`.

**Fix:** Remove only the command's terminating line ending and preserve the reference itself.

### 3. The disk-spelling regression test can pass without exercising the round 3 fix

**`test/suggestions.test.mjs:549–561`**, with `src/check.mjs:249–252`

The test uses `process.platform === "linux"` as its filesystem capability check.

On a case-sensitive macOS volume, the rename removes the original uppercase path and creates a lowercase one. The old uppercase index entry is excluded by the file-existence filter. The lowercase document already fails the basename comparison, even if the new `namesOnDisk()` condition is removed.

Both assertions can therefore pass without testing the regression.

Conversely, Linux on a case-insensitive filesystem unnecessarily skips the test.

**Fix:** Detect the fixture filesystem's actual behavior after the rename. Verify that the uppercase path still resolves, the directory lists the lowercase spelling, and Git retains the uppercase spelling. Skip only when those preconditions cannot be established.

### 4. The round 3 budget test does not establish set equality for nonempty exemptions

**`test/suggestions.test.mjs:436–446,461–468`**, with `src/relaxations.mjs:157–164`

The new fixture exercises reordered and duplicate `files`, and an empty `exempt`. The template has no nonempty budget exemption list.

Consequently, removing exemption normalization from `plain()` while retaining file normalization could leave these tests green. The round 3 rule explicitly covers both sets.

**Fix:** Use a synthetic template budget with two exemptions. Compare it with an otherwise identical rule whose exemptions are reversed and repeated. Assert that `stricter()` returns no enabled row. Include a genuinely removed exemption as a positive control.

## P3 — Documentation

### 5. The W16 result-shape description omits the garden exemption exception

**`research/design/modes-impl.md:163`**, with `src/relaxations.mjs:166–169` and `test/suggestions.test.mjs:461–465`

The implementation note describes enabled rows as `{ set, now }`, with `{ set, template, now }` for lower caps.

Removing the template's garden exemption produces another three-field row.

```json
{"set":"garden.exempt","template":"CLAUDE.md","now":null}
```

The implementation and its assertion agree. The summary of the result contract is incomplete.

**Fix:** Document removed template garden exemptions alongside lower caps as three-field rows. Keep the existing representation.

## Round 3 fixes checked

| Fix | Static assessment |
|---|---|
| Replacement pairs compared by recorded path | Correct. `pairOf()` uses exact path equality. |
| Template exclusions compared by written path | Correct. The template set no longer resolves filesystem identities. |
| Nested entry spelling on disk | Correct for the stated spelling rule. The regression fixture has the limitation in finding 3. |
| Budget `files` and `exempt` compared as sets | Correct implementation. The remaining test gap is finding 4. |
| Missing `core.dir` | All four dependent steps return without suggestions and give notes. |
| CLI zero counts and output order | The added assertions cover both zero counts, ordering and the failing exit status. |
| Guide wording | The revised template-link description and illustrative enabled list match the implementation. |

## Other checks

### Mechanical acceptance and invalid inputs

- `src/onboard.mjs:502–518,574–618` keeps advisory failures in `unsure`. The `failing` result contains the existing mechanical checks, errors and stopped mechanical steps.
- The project-construction failure returns `suggestions: []`, `enabled: null` and a note.
- The advisory wrapper catches errors from each inference independently. A malformed `package.json` leaves make inference available.
- The dependency lists cover the settings used for document membership, replacement records, decision rows, logs, command rules and template selection. Template selection follows the validated profile, including the `init.docs: null` fallback.
- I found no additional uncaught exception attributable to the new advisory steps.

### Repository inference

I traced project enumeration, source-extension matching, command source selection, prefix coverage, default-base selection and nested entries.

The implementation uses the existing project-file enumeration, including its Git-ignore, regular-file, symbolic-link and submodule boundaries. Extension counts retain the original spelling and deduplicate conflicted-index paths. Prefix inference excludes dot folders and the root folder containing the core. The npm rule checks specifically for `scripts`, and each make filename is considered independently.

I did not count the deliberately narrow inference rules as defects.

### Replacement links

I checked `src/onboard.mjs:463–489` against the Markdown queries, HTML parser, target resolver, replacement states and decision-row reader.

The implementation handles Markdown links, HTML `href` and `src`, folder README targets, anchors, queries, relative and root-relative paths, Markdown images, code exclusion, multiline HTML tag-start locations, quote/list prefixes, template sources, logs, historical decision rows and per-line deduplication.

A retired pair is suppressed independently. Gone and unread transitions remain eligible. The deliberate exclusion of alternate filesystem spellings is preserved.

### Enabled settings and CLI

I checked the template and `stricter()` against `differences()`, including lower caps, omitted caps, shared and new budget patterns, exemptions, reordered keys, empty evolutionary phrases, research settings and removed garden exemptions.

The CLI prints suggestions and enabled settings after notes and before pending owner confirmations. Enabled rows carry the `enabled: ` prefix, and suggestion messages escape CR/LF. The exit decision at `bin/docaxioms.mjs:221–224` remains based on `failing.length`.

README and `src/onboarding.md` correctly distinguish advisory output from mechanical acceptance.

## Evidence and limits

This was a static review of the supplied working-tree files, the specified design sections, the locked axioms, the relevant supporting implementations, all six earlier review reports and `test/suggestions.test.mjs`.

I did not edit files, run Git, build, execute tests or create temporary directories. I did not independently verify the branch, commit, diff boundaries, platform-specific filesystem behavior, Git reference behavior or actual CLI output. The findings are derived from source inspection, with the supplied revision identity taken as given.

P1 or worse: 1