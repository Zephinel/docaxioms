# W16 review — round 1

**Verdict: changes requested.** I found five P1 issues, five P2 issues and two P3 issues. No P0 finding.

## P1 — Incorrect results or unmet contracts

### 1. A rule reading another key of `package.json` suppresses the scripts suggestion

**`src/onboard.mjs:394–402`**

`read("jsonFile", "package.json")` compares only file identity. It never checks which JSON key the rule reads.

For example, given a nonempty `scripts` object and this existing rule:

```json
{"prefix":"dependency","jsonFile":"package.json","key":"dependencies"}
```

`commandSuggestions()` suppresses the npm suggestion. But `allowedCommands()` at `src/check.mjs:390–392` reads only `dependencies`. No rule reads `scripts`.

The same problem occurs with a rule that reads the top-level keys without specifying `key`.

**Fix:** Require both matching file identity and `rule.key === "scripts"` when determining whether scripts are already covered. Test another key, an absent key and the matching key.

### 2. An invalid `package.json` discards independent Makefile suggestions

**`src/onboard.mjs:397–407, 553–561`**

The JSON parse error throws out of `commandSuggestions()` before the Makefile loop. `advise()` catches it and discards the entire step.

A repository containing malformed `package.json` and a valid, uncovered `Makefile` consequently gets the npm note but no make suggestion. The Makefile inference needs no information from `package.json`.

**Fix:** Isolate the npm and make inferences. Preserve the npm error note and continue collecting make suggestions. Keep invalid `commands` or `ignore` settings as dependencies of both.

### 3. `enabled` can describe a disabled evolutionary aid as enabled

**`src/relaxations.mjs:144–146`**

The implementation tests only `value !== undefined`. All three of these are valid under `src/profile.mjs:67`:

```json
{}
{"phrases":[]}
{"exempt":["generated/**"]}
```

As values of `evolutionary`, each produces an enabled row. However, `src/check.mjs:1344–1345` immediately returns zero checked documents when `phrases` is absent or empty.

This contradicts the requirement that `enabled` describe settings that actually make a check stricter.

**Fix:** Require a nonempty `evolutionary.phrases` before reporting the aid. Keep the separate presence check for `research.openUntil`.

### 4. The project-construction failure path omits both new result fields

**`src/onboard.mjs:489–495`**

When `project()` throws, the early return contains neither `suggestions` nor `enabled`.

An existing example is `onboard(root, [])` in `test/onboard.test.mjs:301–307`. It returns `undefined` for both fields. W16 specifies the new result fields and explicitly requires `enabled` to be `null` when unknown.

The CLI's optional chaining conceals this discrepancy, while an API consumer calling `out.suggestions.filter(...)` throws.

**Fix:** Return `suggestions: []` and `enabled: null` on this path, with a note explaining why suggestions could not be worked out. Extend the existing unreadable-profile test to assert the complete result contract.

### 5. Enabled rows are printed in precisely the format used for owner approvals

**`bin/docaxioms.mjs:192–200`; `test/suggestions.test.mjs:207`**

The CLI prints each enabled row as standalone JSON, with the same indentation and object shape as pending approval rows.

For example:

```text
enabled beyond the template: 1
  {"set":"pathPrefixes","now":"src/"}
```

`allowLines()` at `src/relaxations.mjs:180–184` accepts a parsed object with a string `set` field as an allowance line. This output therefore looks directly copyable and is syntactically accepted by the allowance reader. It does not thereby approve a different pending value, but it violates the requested separation of the two outputs.

The new CLI test explicitly requires this problematic rendering.

**Fix:** Preserve structured `enabled` values in the API. Give each printed row a non-JSON prefix such as `enabled: `, as the governance report already does for its rows. Update the CLI test to reject standalone allowance-shaped JSON outside the pending section.

## P2 — Boundary cases and test gaps

### 6. Link suggestions give the wrong location for unread and gone transitions

**`src/onboard.mjs:449, 467`**

The selection correctly includes every state except `retired`. The message nevertheless always says:

> what was there is now `${one.to}`

For `unread`, `transitions()` located the archive, and the original transition path is absent. For `gone`, neither location exists.

The suggestion contradicts the replacement record and can direct an agent to a nonexistent file.

**Fix:** Keep these pairs eligible for suggestions, but use state-aware wording. Name the transition path for `here`, the unread archive for `unread`, and the missing transition for `gone`. Alternatively, describe the original rename in the past tense for every state.

### 7. An invalid decision setting unnecessarily disables `enabled` when `init.docs` is present

**`src/onboard.mjs:572–573`; `src/relaxations.mjs:22–30`**

`enabled` unconditionally declares `decisions.file` and `core.dir` as dependencies.

With a valid `init.docs`, `baseline()` returns immediately without reading either. For example, an initialized project with `decisions.file: 5` and `codeExtensions: [".py"]` loses its entire enabled report despite having an unambiguous template and a valid extension addition.

This violates the isolation requirement for steps independent of an invalid setting.

**Fix:** Include the fallback dependencies only when `baseline()` needs to infer the documents folder. Retain `init.docs` itself as a dependency.

### 8. A conflicted Git index can inflate counts and duplicate suggestions

**`src/check.mjs:249–258`; `src/onboard.mjs:381–384, 437, 454–468`**

The Git-backed `all` list retains repeated paths. An unmerged index can list a path once per stage. The neighboring submodule implementation already accounts for this explicitly with `new Set(...)`.

Consequences for W16 include:

- One conflicted source file can contribute multiple times to its extension count.
- One nested `AGENTS.md` can appear repeatedly in the suggested entries.
- One current Markdown file can produce duplicate link reminders because `said` is recreated for each occurrence of the file.

**Fix:** Deduplicate the input paths for these suggestions, or deduplicate the shared regular-file inventory after checking the effect on existing consumers. Add a conflicted-index fixture.

### 9. HTML URL whitespace can hide a link to a replaced path

**`src/markdown.mjs:105–108`; `src/check.mjs:304–308`**

HTML attribute values are passed directly to `targetOf()`. For example:

```html
<a href=" AGENTS.md ">Rules</a>
```

The extracted value retains its surrounding spaces. The resolver looks for a file whose name includes those spaces and misses the link to `AGENTS.md`. The same applies to `src`.

This is within the HTML-link rule, not an additional source of inference.

**Fix:** Normalize HTML URL whitespace before passing attribute values into the shared path resolver. Keep this normalization specific to HTML so Markdown destinations retain their existing semantics.

### 10. The new tests leave several stated W16 boundaries unprotected

**`test/suggestions.test.mjs:38–208`**

The tests establish the main cases, but the following rules have no direct regression assertion in the new suite:

| Area | Missing cases |
|---|---|
| File selection | Core and history containing recognizable source files, profile ignore, Git ignore, symlinks, submodules, source extension case and nested entry case |
| Commands | `GNUmakefile`, lowercase `makefile`, empty or array-valued scripts, another JSON key, malformed JSON alongside make |
| Prefixes | Existing descendant prefix, existing ancestor prefix, custom or nested core folder |
| Links | HTML `src`, anchors and queries, `./` and root-relative paths, inline and indented code, multiline HTML in quotes and lists, unread and gone transitions, root bridge |
| Records | Withdrawn, statusless and partly superseded decision rows |
| Invalid settings | Each suggestion's dependency list, unknown replacement record, fallback template dependencies |
| Enabled settings | `codeToDocs`, `projectChecks`, lower `maxChars`, missing shared caps, mixed shared/new budget patterns, equality under reordered object keys |
| CLI | Both new sections together with pending allowances, explicit ordering, failure-path output and prevention of copyable enabled lines |

The existing tests for other checks do not establish these W16 results.

**Fix:** Add focused table-driven cases asserting exact suggestion codes, values, line numbers, notes, enabled rows and unchanged mechanical acceptance. Include cases where one inference cannot run and another remains available.

## P3 — Wording and test fidelity

### 11. The stricter-setting test uses invalid profile shapes

**`test/suggestions.test.mjs:180–182, 190–192`**

The fixture sets:

```js
now.evolutionary = ["was"];
now.sections = [{ document: "docs/a.md", required: ["## A"] }];
```

Neither value satisfies the actual schema at `src/profile.mjs:56, 67`. `evolutionary` is an object, and a section rule requires `cite`, `files` and `document`.

The test proves that `stricter()` forwards arbitrary supplied values. It does not demonstrate that these settings survive profile validation and appear in `onboard().enabled`.

The date-shaped `research.openUntil` is also an unrepresentative example of the heading that setting names.

**Fix:** Use valid profile values, including `{ phrases: ["was"] }`, a real section rule and an actual heading. Add an integration assertion through `onboard()`.

### 12. The onboarding guide overstates link enumeration and underspecifies enabled output

**`src/onboarding.md:41, 69`**

Line 69 promises that `onboard` lists *each* Markdown or HTML link. The implementation deduplicates by source line and replaced target at `src/onboard.mjs:463–465`. Multiple occurrences on one line can therefore yield a single reminder.

Line 41 also describes `enabled` as settings the template does not have, which omits the important case of a lower existing cap. It does not tell the reader that these lines require no allowance.

**Fix:** Describe link reminders as once per source line and replaced path. Describe enabled settings as additions and stricter limits, and explicitly reserve `docaxioms-allow` for the owner-confirmation section.

## What I checked

- Read the locked axioms, README, iteration-plan item 4 and §七.3, and the W16 implementation note.
- Traced the six suggestion calls, `stricter()`, profile validation and dropped settings, template selection, project file inventory, Markdown and HTML extraction, target resolution, transition states, record filtering and CLI rendering.
- Compared the new tests with the implemented predicates and related existing tests.
- Traced normal acceptance through `src/onboard.mjs:550–587` and `bin/docaxioms.mjs:223–226`. I found no direct path from a suggestion, an `enabled` row or a caught advisory error into `failing`. The normal printed section order matches the requested order.
- Verified statically that the HTML line calculation uses the tag's starting line, that container prefixes are blanked without removing line breaks, and that Markdown code nodes are excluded from HTML traversal.
- Checked that ordinary shared-budget cap increases, missing shared caps, exemptions, unchanged template rules and reordered object keys are handled by the comparison logic. I found no additional defect in those cases.

## Verification limits

This was a read-only source review. I did not edit files, run Git, build, execute tests or create temporary directories. The branch and base revision are taken from the brief. The counterexamples above are derived from source, without runtime reproduction. Filesystem case behavior, Git index behavior, parser edge cases and actual CLI output were not dynamically verified.

P1 or worse: 5