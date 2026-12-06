# Review: W6 (wiring aid, N, rows of the base) — round 2

Branch `w6-wiring-n-old-rows`. Read-only: no git, no build, no test run, no temp folders. Everything below is traced from source and fixtures.

## What I checked

- Spec: `principle-agreed.md` §1, §2 items 3/8/9; `balanced-agreed.md` §2 (old rows, attribution), §3 (N); `mode-agreed.md` §2 lines 24–28 and §8 (`recorded()` bullet); `modes-impl.md` W6 paragraph plus implementation bullets.
- `src/check.mjs`: `SOURCE` (68–73), `extensionOf` (76), `actualPath` (111–120), `project()` (168–382: `all`, `submodules`, `linked`, `currentDocs`, `code`, `unknown`, `baseline`), `descriptionDocs` (427–441), the wiring aid (1100–1138), the N aid (1141–1168), the W3 gate (852–930), `runCheck`/`result`/`check` (1252–1320).
- `src/relaxations.mjs` (whole): `allowLines`, `heldAtBase` (153–170), `recorded` (176–213), `relaxations`, `differences`, `notCompared`, `canonical`.
- `src/decisions.mjs`: `pairs` (211–222), `rewrittenRows`, `parseDecisionRows`, `statusForm`/`statusMoves`, `citing`.
- `src/onboard.mjs`: `actual` (30), `identity` (36), `transitions`, `onboard()` (380–458), note dedupe (456).
- `src/baseline.mjs` (`readBaseline` states, `profile`, `has`, `read`, `files`, `decisionRows`), `src/profile.mjs` (`SCHEMA`, `invalidSettings`, `usableProfile`), `src/git.mjs`, `src/markdown.mjs` (`under`, `hasBlock`, `linksIn`, `htmlComments`), `src/pins.mjs` (`parsePinComment`), `src/garden.mjs`, `bin/docaxioms.mjs` (check/onboard output, exit codes), `src/onboarding.md` §7, `test/wiring.test.mjs`, `test/findings.test.mjs`, `test/self.test.mjs`, `test/onboard.test.mjs` (relevant parts), `test/docaxioms.test.mjs` R3 fixture, `docaxioms.json`, `templates/docaxioms.json`.
- Round-1 records: `pi-w6-1.md`, `gemini-w6-1.md`.

Traced and found right (not re-reported below): all six round-1 causes are fixed as described — the 13-setting gate before both halves (1108–1111, test 109/123), `codeToDocs[].docs` read as paths (1133, test 63), the old-row note collected before the moving/current skip and judged after all rows against `lines` (198–213, test 222), `recorded()` before the first/unusable/uncomparable early returns with `""` for an empty key (1146–1163, test 264), `decisionNotes` dropped here (1153, test 285). The exclusion set equals principle-agreed §2 item 3 plus `sections[].document`; any well-formed pin wires; a malformed pin does not; the aid reports exactly `core/GARDEN.md`, `research/迭代方案.md`, `research/退役与写入协议.md`, `src/onboarding.md` in this repo (claim in `modes-impl.md` accurate); both checks are `level: "aid"`, so no exit code of plain `check`/`onboard` changes; N ⊆ onboard's `pending` (same T, same `differences(T, ·)`, same `recorded()` lines, same `moving`/`identity` as `transitions`); `check.mjs ↔ relaxations.mjs ↔ manage.mjs` cycles only bind functions used after evaluation (verified for entry modules `check`, `onboard`, `garden`, `index`, `manage`, `governance`); `actualPath` normalises case, links and `sep` and is behaviour-preserving for the pinned `onboard` tests; A6 is respected for `history.base` (never falls back to `origin/main`), for invalid compared settings (`notCompared` filter matches `onboard`'s `unless`), and for git errors (throw → `errors` → exit 1).

## Findings

### 1. P2 — with no base at all, `check` drops the notes `recorded()` makes, which `onboard` prints
`src/check.mjs:1146` (N aid early return) against `src/relaxations.mjs:199–201` (the notes) and the W6 bullet in `modes-impl.md`: “拿不到基线、首次接入、基线 profile 不可用时只出 note，不算 N，但 `recorded()` 的 note（旧行的那条在内）照出，与 `onboard` 相同”.

Input: a folder that is not in git (or a repo with no commits, or `history.base` unresolvable), profile `{"entries":["README.md"],"decisions":{"file":"docs/decisions.md","id":"D-"}}`, `docs/decisions.md` with `| D-1 | q | d | active | [allow](allow.md#d-1) |`, and `docs/allow.md` holding `## D-1` whose `docaxioms-allow` block exists but whose section does not mention `D-1`.

Wrong result: `onboard` prints `note settings looser than the template: D-1: the docaxioms-allow block under allow.md#d-1 is not read: mention D-1 under that heading, before the next one`; plain `check` prints only `note: there is no commit to compare with …` for that check and, under `--json`, has no such note. The round-1 fix (“check gives the same notes as onboard”) covers `state: "first"` and `state: "unusable"` but stops one line earlier at `state: "none"`, so the states the fix was made for are only two of the three the bullet names. `pending` is still right, so this is a missing diagnostic, not a wrong attribution.

Fix: compute `moving`, `identity` and `record = recorded(p, moving, identity)` before the `state === "none"` return (all three work with `state: "none"`: `paired` is empty and `heldAtBase` is never reached), and make that return `{ findings: [], notes: [baseline.degraded, ...record.notes], checked: 0 }`.

### 2. P3 — the old-row note can be said twice for one row and one line
`src/relaxations.mjs:198` (`unheld.push` per landing target) and `src/relaxations.mjs:207–211` (`left` filters `lines`, never `unheld`).

Input: `| D-1 | q | d | active | [a](allow.md#d-1) [b](allow.md#d-1) |` with `D-1` also in the base and `{"set":"ignore","now":"tmp"}` newly added under that heading. Same shape when `D-1` and `D-2` both land on that one heading and neither held the line at the base.

Wrong result: two identical `D-1: a row of the base records only the lines its landing held at the base, and under allow.md#d-1 this line is not one it held there: …` strings in the N aid’s notes (and two `note` lines from the CLI); in the two-row case the same line is named twice under two ids, each telling the user to add a new row.

Fix: dedupe `unheld` by `name` + `target` + canonical line before the second loop (`left` already dedupes the lines of one entry), and, if one section is shared, note it once per line with the ids listed.

### 3. P3 — `heldAtBase` still spawns one `git ls-tree` per landing; round-1 fix 5 covers only `read`/parse
`src/relaxations.mjs:162` (`!baseline.has(where.path)`) with `src/baseline.mjs:146` (`has` = `inTree` = `modeAt` = one `git ls-tree` per call, nothing cached).

Input: a decisions table of 50 rows of the base whose landings all point into `docs/allowed.md`.

Wrong result: 50 `git ls-tree` processes per `recorded()` call; `check` runs it once and `onboard` runs it again through its own `relaxations()` step, so ~100 processes per `onboard` for one file. The `git show` + `parseMarkdown` half is now cached (`atBase`, 191–192); the existence half is not. No wrong result, cost only.

Fix: memoise `has` per path inside `recorded()` alongside `parsed` (`const known = new Map(); const present = (p) => known.get(p) ?? known.set(p, baseline.has(p)).get(p)`), or cache `has`/`read` by path inside `readBaseline`.

### 4. P3 — the note says there is no source code when there is, only not the code the checks read
`src/check.mjs:1118`.

Input: profile `{"entries":["README.md"],"codeExtensions":[".mjs"],"ignore":["src"]}` with `src/a.mjs`, `docs/design.md`. Same with only-`git`-ignored source, or source only inside a submodule (`p.all` leaves both out).

Wrong result: `note: there is no source code in the repository, so whether descriptions are wired to code was not looked at` — untrue, and it also hides that `docs/design.md` was not examined. The safe direction (no `doc-unwired`) is right by design; only the sentence is false.

Fix: `there is no source code the checks read (none at all, or all of it left out by ignore or git), so …`.

### 5. P3 — `checked` is 0 while the check reports `code-extensions-empty`
`src/check.mjs:1136` (`checked: docs.length`), with the finding pushed at 1115.

Input: profile `{"entries":["README.md"]}` and files `README.md`, `src/a.mjs` (no other `.md`).

Wrong result: `code-extensions-empty docaxioms.json` is reported while the result says `"checked": 0` — the same inconsistency round-1 finding 5 raised for the N aid (“a check that reports something says it looked at something”, `test/findings.test.mjs`). The setting and `looksLikeSource` were in fact looked at.

Fix: `checked: docs.length || findings.length` (or count the setting as one object, as `the stage card` does).

### 6. P3 — the note says a line is not one the row “held there” when its base landing named no heading
`src/relaxations.mjs:211`, reached because `heldAtBase` skips a landing without an anchor (162) and returns an empty set.

Input: base row `| D-1 | q | d | active | [allow](allow.md) |` (whole file, no anchor) whose `## D-1` section holds `{"set":"ignore","now":"vendor"}`; this batch changes only the cell to `[allow](allow.md#d-1)`.

Wrong result: `held` is empty, so the note reads `under allow.md#d-1 this line is not one it held there: {"set":"ignore","now":"vendor"}` — but `D-1` did hold that line at the base, in that very file; the sentence is false, and `pending` is unchanged either way. (The attribution rule itself is the decided one: a whole-file landing holds nothing.)

Fix: word it as “not one its landing held at the base”, and when the base row’s landing named no heading, say that instead (“its landing at the base named no heading, so it holds nothing there”).

## Limits (not findings, per the brief)

- A base landing read through a folder that is a symbolic link in the base tree is not in the tree (`inTree` accepts only 100644/100755 at that exact path), so the paired row holds nothing and the next batch’s pending cannot clear. Rare, safe direction; the note is the same untruthful wording as finding 6.
- A current row duplicated in the same batch (same id written twice, second copy unpaired) records freely, so duplicating an old row records a new line without a new decision. This is the decided pairing (`pairs`, the same one W3 uses); W3’s `rewrittenRows` does not report the extra row either.
- `SOURCE` is a fixed table: a language missing from it is not code to this aid (`.astro`, `.sol`, `.elm`, `.f90`, `.tex`, …). Decided.
- `codeToDocs[].docs` written as a glob, or in another spelling/case than `git` lists, wires nothing — the same reading as the code-changed aid and `garden` (decided).
- `recorded()` ignores the `By` column entirely (W11/W12’s to add), and a `superseded`/`withdrawn` row records nothing.
- With an invalid `init.replaced`, the N aid still runs `recorded()` with an empty `moving` before it gives its note (1146–1155), so check can print an old-row note that `onboard` (whose step is skipped) does not. Notes only; nothing is recorded.

## What I could not check

No command was run: no `npm run check`, no `node --test`, no `git`, so I cannot claim the suite passes or that the fixtures behave as I traced them. I could not diff against `main` (no git), so I could not verify that the `actual` removed from `onboard.mjs` was textually identical to today’s `actualPath`; I only verified that today’s version satisfies what the current tests pin and how each `onboard` caller uses it. Nothing was measured (finding 3’s process count is computed from the number of call sites, not observed). No Windows or case-insensitive-volume behaviour was tested; the `identity` reasoning assumes `realpathSync.native` reports the on-disk spelling, as the repo’s own case tests do.

P1 or worse: 0
