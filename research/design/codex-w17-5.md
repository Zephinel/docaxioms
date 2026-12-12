# W17 review — round 5

**Verdict: 0 P0, 0 P1, 2 P2, 1 P3.**

The round-4 P1 is fixed. The revised rules agree with the implementation at the requested design scale. Two ambiguities remain in the wording about mode changes and check automation.

## P2 — A reader could act incorrectly

### 1. “Leaves a mode” can include switching between balanced and delegated

**`core/GUIDE.md:50`**

> so a change that leaves a mode writes `owner` in the rows it adds.

The intended case is returning to direct. However, switching from balanced to delegated also leaves a mode. Indeed, `modeLeft` uses that meaning in `src/authority.mjs:194–225`.

Consider a change that switches from balanced to delegated, records the owner's new delegation, then records a technical decision the agent makes under that delegation. The delegation row takes `owner`. The technical decision takes `agent (<new id>)`.

A reader applying the quoted sentence to both rows could attribute the agent's decision to the owner. That contradicts the attribution rule at `GUIDE.md:26` and `balanced-agreed.md` §2. `src/authority.mjs:95–105` checks the agent against the **current** delegation.

The new exception preserving historical attribution is correct. The remaining ambiguity concerns newly added rows.

**Fix**

> On returning to direct, every new row writes `owner`. A row of the base whose status or landing alone changes keeps its original By, including `agent (<id>)`.

### 2. The revised onboarding instruction implies that direct can omit either CI or the verify command

**`src/onboarding.md:136`**

> in CI, or in the project's verify command; under balanced or delegated, in both

The new qualification resolves the round-4 concern for balanced and delegated. It also makes the distinction between direct and the other modes more pronounced. A reader choosing direct can reasonably conclude that configuring either location completes the requirement.

`core/GUIDE.md:82` requires the project's verify command and continuous integration without a mode restriction. `principle-agreed.md` §2 item 12 puts both in the common procedure. The additional requirement under balanced and delegated is `--require-base`.

**Fix**

> Run the check automatically in the project's verify command and in CI. Under balanced or delegated, CI runs `docaxioms check --require-base`, as “Accept a change” in `GUIDE.md` says.

## P3 — Wording

### 3. The same-change remedy still has a difficult final sentence

**`core/GUIDE.md:136`**

> Make the two separate changes, the base holding the first before the second begins, or have the owner confirm it where no row of the agent also confirms it.

The rule is now correct. The absolute construction “the base holding the first” and the two occurrences of “it” make the alternatives harder to follow than necessary.

`src/floors.mjs:534–548` supports both remedies, including the qualification that an effective agent confirmation must not remain alongside the owner's confirmation.

**Fix**

> Make two separate changes. Wait until the base includes the first before starting the second. Alternatively, have the owner alone confirm the difference.

## Round-4 reconciliation

| Round-4 concern | Round-5 assessment |
|---|---|
| Comparison base defined as the original branch point | **Fixed.** `GUIDE:48` gives the latest common ancestor, consistent with `baseline.mjs:61–85`. |
| Gardening counting applicable mappings instead of mappings with findings | **Fixed.** `GARDEN:9` requires findings for at least three mappings in one check. |
| Historical agent attribution on leaving a mode | **Fixed.** `GUIDE:50` and `templates/docs/decisions.md:3` preserve By for status-only or landing-only changes. See P2 1 for the separate issue about new rows. |
| Floor 7's version requirement versus comparison | **Fixed.** `GUIDE:125` distinguishes setting a version from comparing versions. |
| Same-change condition and `gonePaths` | **Fixed.** `GUIDE:136` makes the condition and exemption explicit. |
| Partly superseded row offered `-` | **Fixed.** `GUIDE:57` reserves that option for a wholly superseded row whose passage is gone. |
| Meaning of separate changes | **Fixed.** The base must include the first change before the second begins. See P3 3 for readability. |
| First onboarding and core comparisons | **Fixed.** `onboarding.md:123` explicitly excludes core settings and the base's code from those comparisons. |
| CI under balanced and delegated | **Fixed for those modes.** Both locations and `--require-base` are explicit. See P2 2 for direct. |
| Length of the N sentence | **Fixed.** `GUIDE:123` separates new differences, tightening that remains looser than the template, and existing pending differences. |

## W17 coverage

I checked the surrounding requirements to establish whether the round-4 changes introduced regressions. I kept previously accepted issues closed.

| Requirement | Assessment |
|---|---|
| Five wording locations and two decision-table headers | Present. Both tables have six header and delimiter cells. The repository's existing five-cell rows remain valid. |
| Three modes and authority | `GUIDE:31–46` describes the default, balanced's three tiers, cumulative architectural impact, mandatory owner matters and delegated authority. |
| Mode authorization and transitions | `GUIDE:56,103` contains both canonical allowance lines, the owner decision, supersession, returning to direct without an allowance, and the restrictions before authorization. |
| By and historical rows | The revised exception matches `decisions.mjs:260–275`, `authority.mjs:95–105` and the historical-row gate in `check.mjs:927–930`. |
| Eight floors | The grouping in `GUIDE:125–134` agrees with the checks. Floors 2, 3, 4 and 6 use the template on first onboarding, with 6 advisory. Floors 7 and 8 require the base for comparison. Floors 1 and 5 and the core-version requirement do not require that comparison. |
| N and confirmation | `GUIDE:123` agrees with `check.mjs:1195–1221`. Existing pending differences remain advisory. New unconfirmed differences fail outside direct with a usable base profile. |
| Same-change rule | The newness condition, agent attribution, `gonePaths` exemption, unknown reach and remedies agree with `floors.mjs:524–548`. |
| Gardening | `GARDEN:9–12,32` contains the threshold, fallback, read-only session, disclosure and required log format. |
| Before work, delivery and acceptance | `GUIDE:9–13,61–66,82–91` retains the agreed sequence, delivered marker, research retention, stage-card instructions and acceptance record. |
| Template entry | `templates/AGENTS.md:5` is the conditional paragraph immediately after the first paragraph. It contains the mandatory topics, balanced restrictions and owner-background pointer. |
| Onboarding step 7 | `onboarding.md:101–123` distinguishes owner selection from an agent-supplied mode, restricts actions before authorization and describes confirmation and failure by mode. |
| First allowance example | `onboarding.md:113–115` remains the first fenced `docaxioms-allow` block, containing exactly one line, `{"set":"card.maxLines","template":45,"now":60}`. |
| AD-16 and `#confirmed` | The status names AD-20. `research/迭代方案.md:136` contains the requested tightening clause and both additional sentences, and still names AD-16. |
| Core restrictions | No prohibited name identified against the expression in `test/check.test.mjs:892–897`. The existing second-level section structure is retained according to the supplied records. |
| Package and repository profile | `package.json:3` and `package-lock.json:3,9` agree on `0.1.0-alpha.1`. The repository profile omits `autonomy`, so its effective mode is direct. |

## The four tests

Static assessment of `test/docaxioms.test.mjs`, including its imports.

| Test | Holds what its name says? | Expected on main |
|---|---|---|
| `:662` — profile table | Yes. It restricts extraction to the contiguous table and its first cells. All 23 top-level `SCHEMA` keys are represented. | **Fail.** Main lacks the `autonomy` row. |
| `:673` — mode allowance lines | Yes. Each mode must produce exactly one expected allowance, and the GUIDE must contain its canonical equivalent. | **Fail.** Main lacks the two literals. |
| `:683` — By headers and delimiters | Yes. It checks both parsed tables, six delimiter columns, exact header names and the repository rows' header widths. | **Fail.** Main has five-column headers. |
| `:697` — conditional entry paragraph | Yes. It checks the initial node types, paragraph position, conditional instruction, representative mandatory topics and both balanced restrictions. | **Fail.** Main lacks that paragraph. |

All four are consistent with the current files by inspection. The expected failures assume the tests and necessary imports are applied to the main documents described in the brief and earlier records.

## Evidence and limits

I read the locked axioms, README, current core and templates, relevant onboarding and decision passages, iteration-plan requirements, package versions, profiles, four tests, round-4 reports and relevant earlier review records. I compared the revised wording with the specified agreed-design sections and traced the corresponding implementation in `baseline.mjs`, `authority.mjs`, `decisions.mjs`, `check.mjs`, `floors.mjs`, `relaxations.mjs`, `profile.mjs` and onboarding's gate aggregation.

I made no file edits, ran no Git commands, builds or tests, and created no temporary folders.

I could not independently establish the branch ancestry, exact `43a2675..5f43132` delta, completeness of the change list against `b443beb`, previous package version, or byte-for-byte preservation of unrelated decision and `#confirmed` text. The historical comparisons rely on the supplied brief and review records. Test outcomes, rendered Markdown and runtime CLI output remain unverified.

I treated AD-24's absence and the stated W15, W18 and W19 exclusions as settled.

P1 or worse: 0