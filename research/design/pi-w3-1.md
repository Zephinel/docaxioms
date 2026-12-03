Read-only review. Read: the patch (`src/check.mjs`, `src/decisions.mjs`, `test/rewrite.test.mjs`, the two updated tests), the full current `src/decisions.mjs`, `src/check.mjs` (project, logFiles, both guards, the status check, the history guard, runner), `src/baseline.mjs`, `src/markdown.mjs` (`withoutLinkTargets`, `parseMarkdown`, sections), `src/eol.mjs`, `src/profile.mjs` schema, `bin/docaxioms.mjs`, `docs/decisions.md` AD-21/AD-22, `research/迭代方案.md` §3/§6, `research/design/modes-impl.md` W2/W3/W11, `research/design/principle-agreed.md` §1/§4, `core/GUIDE.md`, `templates/*`, and `test/findings.test.mjs`, `test/check.test.mjs`, `test/docaxioms.test.mjs` for interactions. Ran nothing (no builds, tests, temp dirs); computed by hand.

**What holds** (checked against spec/AD-21/AD-22, no finding): pairing by id in order; landed rows compare cells 1–2 only, pre-landed rows all cells; landing and the 6th cell free; missing vs empty cell same (`trimmed` + `comparable(undefined)==comparable("")`); deleted row/whole file → one `decision-deleted` per base row; id-prefix change → all rows "gone"; every status pair incl. `partly→partly` add, `partly→superseded/withdrawn`, `superseded`/`withdrawn(when,why)` final, bare `withdrawn` gains its reason, invalid base status free; status check keeps its old acceptance set (checked regex for regex); CRLF read as no change both sides (cells carry no `\r`; logs `toLf`); BOM stripped in both guards; headerless rows, several tables, escaped pipes, duplicate ids come from the W1 parser unchanged; log head/records rule (both keep-forms), empty log, new log, several logs, `[Unreleased]` in head, dated heading in a code fence ignored, dated heading in a link *text* or inline code counted, date only in a link *target* not counted; gate=aids levels and A5/M2 match principle-agreed §1 (gate outside the §2 batch, so direct fails too); `docs/decisions.md` AD-21/AD-22 land on existing `<a id>`s and mention themselves; the W3 note in modes-impl matches the code on every claim I could test by reading.

---

### P2 — false `log-rewritten` on an ordinary append (whitespace at the boundary)

`src/check.mjs:294` (`bare(part) = …trim()`) with `src/check.mjs:299-300` (`startsAt`/`endsAt` demand `=== "\n"`).

Input: base `docs/log.md` = `# Log\n\n## 2026-12-01\n\n- built the cache \n` (last line ends in one space — a hard-break space, a pasted line). Branch only appends `\n## 2026-12-02\n\n- ran the tests\n`.
`before.whole` is trimmed to `…- built the cache`; in `now.whole` the char at that index is `" "`, so `startsAt` is false. `before.head === now.head` holds, but `before.records` is trimmed (`…cache`) and `now.records` no longer *ends* with it, so `endsAt` is false. Result: `log-rewritten` on a pure append.
Same cause, second form: a whitespace-only line (`"  \n"`) just before the first dated heading plus an insert-before → `endsAt` fails on the char before `before.records`.
Fix: normalise per-line trailing whitespace in `bare` (`.replace(/[ \t]+$/gm, "")`, documented as a deliberate tolerance for a log) or accept any whitespace at the boundary (`/^\s$/.test(...)` instead of `=== "\n"`). Also state the line-boundary rule in the W3 note, which currently says only “都按行切”.

### P2 — the log aid cannot see a deleted or renamed log

`src/check.mjs:846` — `p.all.filter((file) => isLog(file) && baseline.has(file))`.

Input: base has `docs/log.md`; branch does `git rm docs/log.md` (or `git mv docs/log.md docs/archive/log.md`). `p.all` no longer contains the old path, the new path is not in the base tree, so `compared` is empty: no finding, `checked` drops silently, `--strict-aids` does not fire. Every earlier record is lost unguarded, while the same act on the decisions table is a gate. (principle-agreed §2.10 底线 4 / W7 covers “the base log moved *out of the setting*”, not deletion.)
Fix: take the compared set as the union of the base-side log paths (base profile's `log` matched over `git ls-tree -r <base>`) and the current ones, and emit `log-deleted` for a base log that is gone; a rename then shows as delete. At minimum, note it.

### P2 — reference links: a pure link-target change can fail the gate

`src/decisions.mjs:170` (`comparable` → `withoutLinkTargets`) and `src/check.mjs:294`.

`withoutLinkTargets` strips `resourceDestination`/`definitionDestination`/autolinks only; a reference link's resolved target is in a `definition` line, so the *cell text* carries the label. Input: base cell `on disk, see [note][old]` with `[old]: a.md` at the file's end; branch writes `[note][new]` with `[new]: a.md` (same resolved target). The cell source changed, so the gate reports `decision-rewritten: … what was asked or what was decided changed …` although only the link target side moved. Same in a log record (`log-rewritten`). Related, smaller: a bare URL in a frozen cell is *not* a link target and is compared — correct per spec, surprising in practice.
Fix: for each cell, compare the text with reference links replaced by their resolved destination (or compare `toString` text plus the resolved target list), so label renames with the same target are no change.

### P2 — a `landedSection` that no current heading matches floods the gate with misleading messages

`src/check.mjs:739-747` with `src/decisions.mjs:185` (`row.landed` from the *base* parse).

Input A: profile `"landedSection": "## Now"`; branch renames the heading to `## Decided` and forgets the profile. Current rows are all `landed=false` → `now.status` undefined → `statusMoves("active", undefined)` is false → one `decision-status-moved` per landed base row saying `status went from "active" to ""`, which names neither the heading nor the profile key.
Input B: base profile has no `landedSection` (flat table, statuses read from cell 4); branch adds `"landedSection": "## Now"` and a `## Now` heading *below* the existing rows, leaving those rows byte-identical. Base rows are `landed`, current rows are not → same per-row `status went from "active" to ""` findings, although the rows themselves were not touched.
Fix: before comparing, if the current `landedSection` matches no heading in the current file, emit one finding on `docaxioms.json` (`decisions.landedSection "## Now" names no heading`) and skip the per-row status comparison; and do not report a status move when a base landed row is now non-landed and cells 1–2 are unchanged (the status cell was not rewritten, the *reading* changed).

### P2 — the “missing cell vs empty cell” test tests nothing

`test/rewrite.test.mjs:131-136`. The base is written as `| D-4 | Port default | | withdrawn | - |` and the branch as `| D-4 | Port default || withdrawn | - |`. Both split to the same five cells (`["D-4","Port default","","withdrawn","-"]`), so the assertion passes without exercising the rule at all.
Fix: base `| D-4 | Port default | withdrawn | - |` (4 cells, third missing) vs current `| D-4 | Port default | | withdrawn | - |` (empty third), and a second pair dropping the *trailing* cell (`| … | - | |` vs `| … | - |`), which is what `trimmed` handles.

### P2 — the passing tests can pass vacuously

`test/rewrite.test.mjs:56-63` (`guard` → `pick`). Only two tests assert `checked` (5 and 1). Nothing asserts `notes` empty. If `readBaseline` ever degrades to `state: "none"` (a ref-name change, a fixture no longer a git repo, a shallow clone), every “passes” case still passes because both guards only note then; only the “fails” cases would catch it.
Fix: in `guard()`, `assert.deepEqual(decisions.notes, [])` and `assert.deepEqual(log.notes, [])`, or assert `checked` in every case.

### P2 — first onboarding with the decisions file at another path passes silently

`src/check.mjs:734-736` with `src/baseline.mjs` (`state: "first"` → `decisionRows()` reads the base tree at the *current* `settings.file`).

Input: base tree has `docs/decisions.md` and no `docaxioms.json`; the onboarding commit sets `"decisions": { "file": "docs/adr.md", … }` and moves the rows there, rewriting two of them. `readAt(base, "docs/adr.md")` is undefined → `before = []` → `checked: 0`, no findings, prints `ok`. The note in modes-impl admits “同批改了文件名就读不到基线行”, but the user sees nothing at all.
Fix: when `before.length === 0` while `after.length > 0`, emit a note naming the path that was looked for (and, better, fall back to the base tree's own `docs/decisions.md` when the current path is absent there and the base has no profile to name it).

### P3 — `checked: 0` with a usable baseline prints plain `ok`

`bin/docaxioms.mjs:63-66`: a check with no findings and no notes prints `ok`; `checked` is only in `--json`. For a guard whose whole purpose is “nothing was rewritten”, a baseline that yielded zero rows should say so (A6: a check that looked at nothing must be visible). Emit `notes.push("the base tree has no decision rows at …")` / `"the current log … was not in the base"`.

### P3 — messages do not say what to do

- `src/check.mjs:742` `decision-status-moved` with `now.status ?? ""`: `status went from "active" to ""` when the row lost its status cell or moved above the landed section; the message then lists AD-21’s moves, which is not the situation. Say “the row no longer has a status cell” and point at `landedSection` when that is the cause.
- `src/check.mjs:740` `decision-deleted`: “rows are never deleted (withdraw or supersede it instead)” is the wrong advice for an id-prefix change or for a decisions file moved without updating `docaxioms.json` (the file in the message may still exist at the old path). Branch the message on `settings.file`/`id` differing from the baseline profile’s.
- `src/check.mjs:852` `log-rewritten`: “add new entries, and a dated erratum for a mistake, instead” reads oddly and never says the erratum needs its own dated heading appended at the end — the history message does say “at its end”. Reuse that wording.
- A `withdrawn (<when, why>)` typo cannot be corrected (AD-21 makes it final) and the message offers no recourse (a new row is the only way; there is no superseding a withdrawal). One added clause would help.

### P3 — `partly superseded` “adds parts” is a raw string prefix

`src/decisions.mjs:165`: `to.parts.startsWith(from.parts)`. `partly superseded (the default by D-4)` → `partly superseded (the default by D-44)` passes as “added a part”, though it changed which decision supersedes it. Rare (the text also has to stay a valid status). Fix: split the bracket text and require the old list to be a prefix of the new one at a separator, not at any character.

### P3 — comparison edge cases worth a sentence in the note/message

- HTML comments inside cells 1–2 are compared (`comparable` keeps them): adding `<!-- moved -->` fails the gate as “what was asked or what was decided changed”. The history guard is equally strict, so this is a consistency call, but the message should say “anything but link targets and surrounding spaces”.
- A dated heading inside a blockquote or a list item in the head counts as the start of the records (`parseMarkdown().sections` visits every heading, “at any level”): a log whose head shows an example entry as `> ## 2026-01-01` has its head cut inside the quote, so editing the example is reported. A fenced-code example is correctly ignored (tested). Say “a heading in the document body, not one inside a quote/list example” in AD-22 or in the code comment, and decide which behaviour is wanted.
- Setext headings count (remark gives them a section); untested.

### P3 — cost

`src/check.mjs:846` calls `baseline.has(file)` per matching file, and `has` runs one `git ls-tree` per path. With a glob log (`docs/**/*.md`) that is one git process per document on every `check`. List the base tree once (`git ls-tree -r -z <base>`) and use a Set.

### Test gaps (no severity of their own; the bugs above are the ones they hide)

Trailing whitespace at the log’s last line; a whitespace-only line at the head/records boundary; reference links and definitions in a cell and in a record; a BOM in either file; several tables and a table whose header is narrower than the body; a decisions file deleted/renamed *with* the profile; a log deleted or renamed; a log matched by a glob with several files; `landedSection` unset→set and a renamed landed heading; an id-prefix change and a renumbered row (the W3 note claims these per-row failures but no test holds them); the base status invalid *and* the current one invalid (left to the status check); `docs/decisions.md` untouched-but-`landedSection`-changed. Also `test/rewrite.test.mjs:196-205`’s “kept” duplicate-id case swaps identical text, so it asserts nothing about order pairing.

### Could not check

Ran nothing: did not execute `npm run check` or the new suite, so I cannot confirm the whole suite is green (by reading, `test/findings.test.mjs` gets `checked: 0` for the new gate because that fixture has no `origin/main`, and `test/check.test.mjs`’s `FAULTS`/`ALLOWED` assert with `.some(startsWith(…))`/`deepEqual([])` so the new gate does not disturb them — the ALLOWED `partly superseded` case is a forward move and passes). Also did not verify behaviour on a real project against a real `origin/main`, nor measure the glob-log git cost.

P1 or worse: 0
