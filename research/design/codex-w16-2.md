# W16 `onboard` suggestions — Round 2 review

**Verdict: Request changes.** I found two P1 issues, five P2 issues and one P3 wording issue. No P0 finding.

The round 1 fixes address their principal causes. Two remaining correctness problems concern template selection and the identity of replaced paths.

## P1 — Incorrect results or unmet contracts

### 1. `init.docs: null` bypasses validation of the settings used to select the template

**`src/onboard.mjs:566,587–588` · `src/relaxations.mjs:22–30`**

The dependency declaration uses:

```js
given?.init?.docs === undefined
```

However, `src/profile.mjs:94–97,113–119` treats an optional JSON `null` as an absent setting and removes it from the usable profile. `baseline(p)` consequently takes the fallback through `decisions.file` and `core.dir`.

Consider a profile initialized normally, then changed to:

```json
{
  "init": { "docs": null, "replaced": {} },
  "decisions": { "file": 5, "id": "D-" },
  "codeExtensions": [".py"]
}
```

The invalid decisions object is dropped. The dependency declaration nevertheless says that only `init.docs` is needed. `baseline()` infers `docs` and `enabled` reports `.py` against that inferred template, without the required `not worked out` note.

The same defect applies to an invalid `core.dir` with `init.docs: null`.

This contradicts the W16 dependency rule and makes two equivalent representations of an absent setting produce different results.

**Fix:** Select the dependency list using `given?.init?.docs == null`. Continue declaring `init.docs` itself in both cases, so an invalid non-null value still prevents comparison. Extend the test at `test/suggestions.test.mjs:167–176` with explicit `null` and invalid fallback settings.

### 2. Resolving replaced paths to their current filesystem identities can conflate two different replacements

**`src/onboard.mjs:455,459–460,469–474`**

`open` is keyed by `identity(p, one.from)`. That follows symbolic links through `actualPath()` at `src/check.mjs:120–126`.

A supported sequence exposes the problem:

1. Before `init`, the project owns both `AGENTS.md` and `CLAUDE.md`.
2. `init` renames both files aside.
3. The project replaces the new root `CLAUDE.md` with a symlink to `AGENTS.md`, explicitly accepted at `src/onboard.mjs:219–220`.
4. Both renamed files remain unretired.
5. Another current document links to `AGENTS.md` and `CLAUDE.md`.

The two `from` paths now resolve to the same identity. Constructing the `Map` discards one replacement. Both links are attributed to the surviving pair. If they occur on the same line, `said` also collapses them into one reminder.

There is a second consequence when one pair is retired. A link written to the retired pair's original path can still produce a reminder for the other pair.

W16 specifies reminders for each **original replaced path** and retirement state. Those are historical identities recorded by `init`. A later filesystem alias cannot establish which original document a link meant.

**Fix:** Preserve the normalized original path as the primary replacement key. Match the normalized written destination before using filesystem identity as a fallback. Keep retired paths identifiable so an explicit match to a retired original cannot fall through to an open alias. Use an identity fallback only where it identifies an unambiguous replacement.

Add a regression covering both root replacements, the supported bridge symlink, links to each original path on one line, and retirement of each pair independently.

## P2 — Boundary cases and test gaps

### 3. A malformed `package.json` can produce no npm note when a scripts rule already exists

**`src/onboard.mjs:398–404`**

The existing-rule check returns before parsing `package.json`:

```js
if (!p.all.includes("package.json") ||
    readsCommands(p, "jsonFile", "package.json",
      (rule) => rule.key === "scripts")) return [];
```

With a malformed root `package.json` and an existing rule reading `scripts`, the suggestion step returns `[]` without a note.

The commands gate can separately report the parse error at `src/check.mjs:386–395`. That does not satisfy the W16 statement that an unparseable `package.json` produces an npm-step note.

**Fix:** Check for file membership first, parse the file, then suppress an already-covered suggestion. Alternatively, explicitly narrow the W16 note if the intended contract is to parse only uncovered sources.

Add an existing-scripts-rule variant to `test/suggestions.test.mjs:89–116`.

### 4. A valid JSON `null` is reported as a parsing failure

**`src/onboard.mjs:400–403`**

The same `try` covers both JSON parsing and property access:

```js
scripts = JSON.parse(p.read("package.json")).scripts;
```

For a file containing `null`, parsing succeeds and property access throws. The npm suggestion step emits a `not worked out` note. Other valid JSON values without a scripts object correctly yield no suggestion.

The W16 predicate is a nonempty `scripts` object. A JSON `null` has no such object. The existing command reader already handles this distinction through `parsed?.[rule.key]` at `src/check.mjs:391`.

**Fix:** Use optional chaining on the parsed value. Test `null`, `{ "scripts": null }`, `{ "scripts": {} }`, and malformed JSON separately.

### 5. Raw repository text can introduce an apparently copyable approval line into suggestion output

**`src/onboard.mjs:434,474` · `bin/docaxioms.mjs:189–192`**

The `enabled: ` prefix fixes the ordinary JSON ambiguity from round 1. Several suggestion messages, however, interpolate raw repository-controlled strings into a physical output line.

For example, a current Markdown file on a filesystem permitting newlines could have a name containing:

```text
guide
{"set":"ignore","now":"vendor"}
notes.md
```

If it contains a link to an open replacement, the message at line 474 prints the embedded JSON on a separate line. The CLI adds indentation only to the beginning of the complete message. `allowLines()` at `src/relaxations.mjs:181–185` accepts such a JSON line after trimming.

The raw current `history.base` value at line 434 has the same output-boundary problem. The profile's `text` type permits embedded newlines.

This is a rare presentation defect. I found no automatic approval or write resulting from it.

**Fix:** Escape line-breaking characters in interpolated repository values, or enforce single-line rendering for each suggestion at the CLI boundary. Add a test asserting that embedded line breaks cannot introduce a standalone approval-shaped line.

### 6. The link-spelling test cannot distinguish successful handling of anchors, queries and root-relative paths

**`test/suggestions.test.mjs:224–245`**

The fixture puts all three destinations on line 3:

```md
[a](plan.md#x) [b](./plan.md?y=1) [c](/docs/plan.md)
```

The expected result is one reminder. Since W16 intentionally deduplicates by line and replaced path, any one of the three working is sufficient. Removing query handling, root-relative handling, or anchor handling individually can leave this assertion green.

The test also names HTML over multiple lines in a quote, which it does exercise, but there is no corresponding list-item case. Its code exclusions exercise Markdown destinations only.

**Fix:** Put each spelling on a separate line and assert every line number. Retain a separate same-line duplicate case. Add HTML inside inline, fenced and indented code, and a multiline HTML element inside a list item.

### 7. Several round 1 regression claims still lack independent assertions

**`test/suggestions.test.mjs:118–184,266–273,305–354,356–381`**

The following gaps remain after the added tests.

| Contract | What the current test establishes | Missing assertion |
|---|---|---|
| Prefix coverage | An existing descendant `src/lib/` suppresses `src/` | A distinct ancestor-prefix case. The test title claims above, at and below |
| Source exclusions | History, profile ignore and extension spelling | A recognizable source file inside core. The initialized core contains no such fixture |
| Project membership | Ordinary files and profile ignore | Git-ignored files, symbolic-link candidates and submodules for W16 suggestions |
| Record exclusions | Superseded, active and withdrawn rows | Statusless and partly superseded rows |
| Template exclusions | Entry, card and index | Root `CLAUDE.md`, including a replacement of the project's own bridge |
| Invalid dependencies | Invalid `codeExtensions`, `decisions.file` and replacement record | Invalid `commands`, `pathPrefixes`, `entries`, `history.base`, `ignore`, `core.dir`, `log` and `init.docs`, with unaffected steps still running |
| Equality with template | Reordered budget keys and `stricter(template, template)` | Equal **nonempty** evolutionary and `research.openUntil` values. The actual template has neither, so the final equality assertion cannot detect removal of those comparisons |
| CLI sections | One suggestion, one enabled row, exit 0 | Zero counts, unknown enabled, ordering relative to notes and pending approvals, and an unchanged failing exit |
| Conflicted index | Multiple stages explicitly verified for `src/a.py` | Multiple stages also verified for `pkg/AGENTS.md` before relying on its entry and link assertions |

The existing test for case-sensitive source endings is appropriate. The test for a capless budget is useful as a direct `stricter()` boundary test, although `profile.mjs:178–179` already rejects that shape during normal onboarding.

**Fix:** Add focused cases for the missing predicates. In particular, use a synthetic template containing nonempty evolutionary and research values, and independently assert the CLI's zero, unknown and pending cases. Verify both conflicted paths before checking their deduplication.

## P3 — Wording

### 8. The make suggestion asserts that targets exist without reading the file

**`src/onboard.mjs:395,408–410`**

`makeSuggestions()` checks file membership and existing rules. It does not inspect the make file's contents.

An empty `Makefile`, a comments-only `GNUmakefile`, or a file containing only variable assignments still produces:

> Makefile defines make targets, and no rule of commands reads them

The decision to suggest a rule based on the filename is consistent with W16. The factual assertion that the file defines targets goes beyond what the inference establishes.

**Fix:** Keep the filename-only inference. Change the message to say that the project has the make file and no command rule reads it for targets. No additional parser or inference is necessary.

## Round 1 fixes checked

| Area | Static assessment |
|---|---|
| Separate npm and make steps | Correct. An exception in npm does not discard make suggestions |
| npm `scripts` key | Correct for rule matching, subject to findings 3–4 |
| Extension spelling | Correct. `p.code` compares filename endings as written |
| Nested entry spelling | Correct for the specified exact-name rule |
| Nested core prefix exclusion | Correct for the stated root-folder rule |
| Conflicted-index deduplication | Present for extensions, entries, prefixes and link enumeration |
| Evolutionary phrases and template equality | Implemented correctly for usable profile values |
| Research equality | Implemented correctly |
| Budget caps, shared patterns and exemptions | Correct for the present template and stated W16 comparison |
| Project construction failure | Both result fields and the explanatory note are present |
| Conditional template dependencies | Correct for omitted and ordinary written values. Explicit `null` remains defective |
| Gone and unread replacement wording | Correctly describes the historical rename |
| HTML whitespace and line numbers | Trimming and tag-start line calculation are present |
| Link ordering | Stable file-then-line ordering is implemented |
| CLI enabled marker and counts | Normal populated, zero and unknown forms are implemented |

Both declined round 1 findings remain reasonably declined. Lowercasing source endings would disagree with `endsWith`, and suggesting differently spelled nested agent filenames would disagree with the existing rename requirement.

## Mechanical acceptance and documentation

I found **no ordinary path from the new inference steps into `failing`**.

- `src/onboard.mjs:567–576` captures inference exceptions in `unsure`.
- `src/onboard.mjs:578–588` collects suggestions separately and converts an unavailable enabled comparison to `null`.
- `src/onboard.mjs:598–602` returns the new fields independently of the mechanical failure list.
- `bin/docaxioms.mjs:187–197,220–223` prints notes, suggestions, enabled settings and pending confirmations in the requested order. Mechanical exit status still depends on `failing.length`.

I also found no new uncaught exception path in the ordinary JSON-profile and filesystem cases I traced.

`README.md` correctly describes the mechanical exit contract. `src/onboarding.md:41,69` describes the inference limits, stricter settings, historical-link reminder period and record exclusions consistently with the intended design, subject to the implementation findings above.

I did not treat broader inference, inline-code command guessing, additional languages, or W17 core and template work as omissions.

## Evidence and limits

I read the locked axioms, README, the relevant iteration-plan sections, W16 implementation note, round 1 reports, suggestion tests, onboarding guide, CLI and relevant implementation paths in `onboard.mjs`, `relaxations.mjs`, `markdown.mjs`, `check.mjs`, `manage.mjs`, `profile.mjs`, `decisions.mjs` and `git.mjs`.

This was a static review. I did not edit files, run Git, build, execute tests or create temporary folders. I used the supplied branch and revision identifiers without independently verifying them. I could not establish actual test results, round 1 red/green history, platform-specific filesystem behavior or runtime HTML parser output. The examples above are source-derived cases, not executed reproductions.

P1 or worse: 2