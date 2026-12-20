Verified both repaired P1s by reading code and tests (could not run tests/build: read-only review):

1. **skip-worktree fixed.** `src/check.mjs:313-318` parses `git ls-files --stage -v` tags `S`/`s` into `p.skipped`; `src/check.mjs:1325-1329` treats a missing base document whose path is skip-worktree as a note, decrements `checked`, does not fail; ordinary deletions still fail. Test at `test/invariant.test.mjs:342-351`.
2. **Per-name retirement fixed.** `src/check.mjs:1299-1305` groups newly added history Markdown by basename alias (including `README.project.md -> README.md` and current `init.replaced` targets -> originals); `src/check.mjs:1335-1339` reports shortfall with candidate paths and missing count. Tests at `test/invariant.test.mjs:353-394`.

Checked for new P0/P1: current-document gate proof conditions (no history, degraded/missing base, first adoption, unusable/older base profile, unknown settings, `p.missed`); monorepo relative paths; worktree/shallow baseline handling; renamed/init-renamed retirement aliases; `retire` destination naming; profile changes and first-time history; open-item-history link scope (images, outside, folder, closed items excluded); decision landing-history scope (withdrawn/superseded excluded, reference links included); ordinary history links remain free; AD-7 self-test blocking set unchanged; no old check names/levels remain in `src/`, `README.md`, `core/GUIDE.md`, `src/onboarding.md`, `templates/`, `docaxioms.json` (only `walkthrough/` snapshot and research logs retain old names).

Non-P1 findings:

- **P2** `research/design/modes-impl.md:56` — still says first onboarding or an unusable base profile uses the current profile to decide the base's current documents. `src/check.mjs:1286-1290` now notes and returns `checked: 0` without comparing. Concrete case: base has no `docaxioms.json` (or an unusable one), current profile is usable — behavior is a note, not current-profile comparison. Update sentence to match.
- **P2** `src/onboarding.md:123` — says `check` names documents newly left out by `ignore`/`.gitignore` as review aids, and only under balanced/delegated do they fail. Concrete case: base has `docs/a.md`, current `ignore: ["docs/a.md"]` in direct mode — `current-doc-unread` now also fails the gate (`src/check.mjs:1270,1320`) while the paragraph implies direct mode only reports. Add that hiding a base current document fails in every mode.
- **P3** `src/check.mjs:1286` — note says “a first onboarding” whenever `baseline.state === "first"`; `src/baseline.mjs:95` says that state also covers a base that deleted `docaxioms.json`. Should say base has no profile there rather than asserting first onboarding.

0 P0, 0 P1
