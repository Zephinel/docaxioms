# W17 review — round 4

**Verdict: 1 P1, 2 P2, 2 P3. No P0 found.**

The five P1 findings from round 3 have been addressed. The remaining P1 concerns the new definition of the comparison base. The other findings concern wording introduced or revised in this round.

## P1 — Incorrect rule

### 1. The base is not necessarily where the work originally branched off

**`core/GUIDE.md:48`**

> The base is where the current work left the branch that `history.base` names

That describes a branch point. The implementation uses the current common ancestor, which can move after the work starts.

For example:

1. Work starts from revision A of the base branch.
2. The base branch advances to B, removing a previously pending relaxation.
3. The working branch incorporates B.
4. The agent restores the relaxation that existed at A.

Using the guide's original departure point, the agent could conclude that the relaxation is an existing difference requiring no new confirmation. Against B, it is new and fails under balanced or delegated without confirmation.

`src/baseline.mjs:61–85` resolves the merge base of the current revision and configured reference. `src/check.mjs:1215–1219` uses that base's profile to identify new differences.

This distinction also affects which decision rows are new and what constitutes one change.

**Fix**

> The base is the latest common ancestor of the current revision and the reference named by `history.base`. A change includes everything that differs from that base, across any number of commits.

This also accommodates a configured reference that names a fixed revision.

## P2 — A reader could act incorrectly

### 2. Gardening can be read as due whenever three mappings were checked, even with no findings

**`core/GARDEN.md:9`**

> when a check counts 3 or more `codeToDocs` mappings

The revised wording points naturally to the check's `checked` count. That count and the number of mappings producing review findings are different.

`src/check.mjs:1312–1335` increments `checked` when a mapping matches a file and the comparison is available. It does so before checking whether mapped code changed or whether a mapped document needs review.

A project with three applicable mappings, no changed code and no findings can consequently have `checked: 3`.

`principle-agreed.md` §2 item 4 and `mode-agreed.md` §4 specify mappings reported by the current check. The next sentence in GARDEN also treats one or two such mappings as an earlier reason to consider an audit.

The distinction matters because the current wording can make gardening permanently due in a project with enough configured mappings.

**Fix**

> It is due after 10 commits that touch code since the log's latest `Garden:` line (since the first commit if there is none), or when `codeToDocs` reports findings for 3 or more mappings in one check.

Count mappings producing findings, with multiple documents under one mapping counting once. This is a wording recommendation for W17. Implementation of the threshold remains W15.

### 3. The leaving-change instruction can be read as requiring historical agent attribution to change

**`core/GUIDE.md:50`, `templates/docs/decisions.md:3`**

The GUIDE now says:

> so a change that leaves a mode writes `owner`.

The following sentence preserves By for a base row whose status or landing alone changes. The template says that a new or changed row writes By explicitly, including in the leaving change, without stating that exception.

Consider an agent decision under the old delegation that the owner supersedes while returning to direct. The new superseding row writes `owner`. The old row retains `agent (<id>)`, even though its status changes in the same change.

Changing that old By to `owner` would trigger `decision-by-changed` at `src/check.mjs:929`. `src/decisions.mjs:260–275` and `src/authority.mjs:95–101` explain why a permitted status or landing change alone does not require fresh attribution. `balanced-agreed.md` §2 explicitly preserves the former attribution.

The GUIDE's following sentence prevents this from being an outright incorrect rule when read together. The template leaves more room for the wrong action.

**Fix**

In the GUIDE:

> On returning to direct, new decisions write `owner`. An existing row keeps its By when only its status or landing changes.

In the template:

> While the current or base mode is balanced or delegated, write By explicitly for new decisions. Keep the original By when changing only a decision's status or landing.

Retain the rule for substantive changes to existing rows.

## P3 — Wording

### 4. The comparison groups are correct but unnecessarily difficult to read

**`core/GUIDE.md:125`**

> Floors 7 and 8 compare with the base alone. Floors 1 and 5, and floor 7's requiring a version, hold with or without a base.

The distinction introduced this round is correct. The possessive construction “floor 7's requiring a version” makes the reader work to identify the exception to the preceding sentence.

`src/floors.mjs:273–297` separates requiring a version from comparing versions.

**Fix**

> Floors 7 and 8 compare only with the base. Floors 1 and 5 always hold, as does floor 7's requirement to set a version.

### 5. The same-change rule still has an ambiguous modifier and an awkward exception

**`core/GUIDE.md:136`**

> A looser setting that a row of the agent confirms, new since the base, does not come in the change that edits or deletes a file of the base it lets through. Paths listed as gone are aside.

“New since the base” could modify the agent's row or the setting. “Are aside” is also an unnatural way to express an exemption.

`src/floors.mjs:535–543` applies newness to the canonical difference and excludes differences whose setting is `gonePaths`.

**Fix**

> If an agent confirms a difference new since the base, the same change must not edit or delete a file of the base that the difference lets through. This rule does not apply to `gonePaths`.

Keep the following sentences about unknown reach, separate changes and confirmation by the owner alone.

## Round-3 reconciliation

| Round-3 concern | Current assessment |
|---|---|
| Floor 3 treating `^$` as absent for N | Fixed. The GUIDE permits removal without claiming equivalence for a written pattern. |
| Partial supersession losing its landing | Fixed. The remaining landing must name the decision. |
| Onboarding instructions preceding the floor qualification | Fixed. Step 2 directs the reader to the floors before the settings table. |
| CI and `--require-base` missing from onboarding completion | Fixed. The non-direct requirement is explicit. |
| Version comparison claimed without a base | Fixed. Only requiring a version is independent of the base. See finding 4 for wording. |
| Floor 8 grouped with first-onboarding template comparisons | Fixed in both the GUIDE and onboarding. |
| Owner confirmation alongside an effective agent confirmation | Fixed. The remedy excludes a simultaneous agent confirmation. |
| Missing definition of base and change | Definition added. Its comparison point needs correction, finding 1. |
| Missing UX from mandatory owner topics | Fixed in the GUIDE and template. |
| Governance report presented as exhaustive | Fixed. Both passages qualify the settings being compared. |
| N initially described as universally advisory | Fixed. The cases are separated by mode. |
| Dense mode-transition cell | Improved. Entering, leaving and subsequent effects are separated. |
| Leaving decision's landing missing its id | Fixed. |
| Plain `check` described too broadly without a base | Fixed. The revised sentence says a change can pass. |
| Agent attribution offered for the mode allowance | Fixed. Step 7 explicitly restricts the mode line to `owner`. |
| Gardening fallback outside version control | Fixed. The mapping-count wording still needs clarification, finding 2. |
| Decisions template omitting the leaving change and case-insensitive owner form | Both added. See finding 3 concerning historical attribution. |
| Implied constraints treated identically across modes | Fixed. Upkeep cannot discard them, and the authority distinction is explicit. |
| Leaving change offering new agent decisions | Fixed for new decisions. See finding 3. |
| Same-change sentence length | Improved. See finding 5. |
| Floors reference in the mandatory list | Fixed with a link to The profile. |
| Template test assuming node positions without checking types | Fixed. The first three node types are asserted. |

## W17 coverage checked

| Requirement | Static assessment |
|---|---|
| Five wording locations | Present in the specified GUIDE, template and repository locations. |
| Both decisions tables | Six header and delimiter cells, with By after Landing. |
| Existing second-level sections | The GUIDE retains seven sections, all routed from the template entry. |
| Core naming restrictions | No prohibited literal apparent against `test/check.test.mjs:892–897`. |
| Three modes and default | Consistent with `src/profile.mjs`. |
| Balanced authority tiers | Owner architecture, agent conventions within an approved direction, and local implementation choices are distinguished. |
| Mandatory owner topics | Both updated lists include interface and experience. |
| Owner background | The template and GUIDE direct the reader to the mode decision's passage. |
| Mode allowance examples | Both literal examples match `differences()` for their respective modes. |
| Entering, switching and leaving | Owner authorization, supersession, return to direct without an allowance line and pending former confirmations are represented. |
| By rules | Base-or-current scope, read-time references, supersession and withdrawal are represented. See findings 1 and 3. |
| Eight floors | The revised grouping agrees with the comparison paths in `src/floors.mjs`. |
| N and pending differences | Correct mode distinction, usable-base qualification, changed values and non-retroactivity. |
| Same-change prohibition | New agent-confirmed differences, edits and deletions, unknown reach and the owner-only remedy are covered. |
| Delivery and acceptance | The delivered marker, retained research, card instructions, acceptance cleanup, direct exceptions and rejection paths are present. |
| Gardening | Commit threshold, fallback, session separation, disclosure and exact log format are present. See finding 2. |
| Onboarding authorization | Explicit owner choice in the current session, agent-supplied `--mode`, and restrictions before authorization agree with balanced-agreed §5. |
| First allowance example | `src/onboarding.md:113–115` remains the first fenced `docaxioms-allow` example and contains one JSON line. |
| AD-16 | `docs/decisions.md:21` names AD-20 in the requested partial-supersession status. |
| `#confirmed` | `research/迭代方案.md:136` contains the requested tightening clause and both additional sentences. |
| Package metadata | `package.json:3` and `package-lock.json:3,9` agree on `0.1.0-alpha.1`. |
| Repository mode | `docaxioms.json` has no `autonomy` key. The effective mode remains direct. |

## The four tests

| Test | What it holds | Expected against main |
|---|---|---|
| `test/docaxioms.test.mjs:662` | Every top-level `SCHEMA` key appears in the first column of the contiguous profile table. | **Fail.** Main lacks the `autonomy` row. |
| `:673` | Both literal mode lines match the canonical differences produced for balanced and delegated. | **Fail.** Main lacks those examples. |
| `:683` | Both decision tables parse with six delimiter columns and the exact six header names. Repository decision rows also sit under a six-column header. | **Fail.** Main has five-column tables. |
| `:697` | The entry starts with a heading and two paragraphs. The second paragraph contains the conditional owner instruction, representative mandatory topics and both balanced restrictions. | **Fail.** Main lacks the conditional paragraph. |

All four hold their stated purpose at the requested scale. The new node-type assertion closes the round-3 positional weakness. The fourth test checks representative mandatory topics and does not independently guarantee that every topic, including UX, remains present.

The expected failures against main are static predictions assuming the four tests and their necessary imports are applied to the described main documents.

## Evidence and limits

I inspected the locked axioms, README, current GUIDE and GARDEN, templates, onboarding guide, relevant decisions and iteration-plan passages, version fields, profiles, four tests, previous review records and specified design sections.

I traced the revised rules through `src/check.mjs`, `authority.mjs`, `floors.mjs`, `relaxations.mjs`, `profile.mjs`, `baseline.mjs` and `decisions.mjs`, together with onboarding's gate aggregation.

I made no file edits, ran no Git commands, builds or tests, and created no temporary folders.

I could not independently establish:

- The branch identity, ancestry or exact diff between `69c94ed` and `67018a8`.
- Whether the supplied change list is exhaustive against `b443beb`.
- Whether the previous package version was lower or unrelated lockfile content is unchanged.
- Whether only the specified clauses of `#confirmed` and the specified parts of `docs/decisions.md` changed.
- Actual test results on the branch or main, rendered Markdown behaviour, CLI output or `npm run check` results.

The round boundary and historical comparisons therefore rely on the supplied brief and review records. I treated the owner's decisions, AD-24's absence and the stated W15/W18/W19 exclusions as settled.

P1 or worse: 1