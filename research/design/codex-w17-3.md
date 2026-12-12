# W17 review — round 3

**Verdict: 4 P1, 4 P2, 3 P3. No P0 found.**

The round-2 revisions address most of the earlier findings. The remaining P1s concern the interaction between separate checks, the handling of partially superseded decisions, and the onboarding instructions.

## P1 — Specification or rule incorrect

### 1. An exemption that counts as absent for floor 3 still requires confirmation under N

**`core/GUIDE.md:121,127`**

Floor 3 says that `^$` is the same as no exemption. The preceding paragraph says that tightening a setting to no looser than the template needs no confirmation.

Together these give a reader an incorrect instruction.

Consider a balanced project with a usable base profile containing `pathExempt: "^legacy/"`. The owner wants to eliminate the exemption. The agent replaces the pattern with `^$`, following floor 3, and records no confirmation.

- `src/floors.mjs:95–100` treats `^$` as absent. Floor 3 passes.
- `src/relaxations.mjs:92–99` compares the written pattern with the template without that normalization. The template has no `pathExempt`.
- `src/check.mjs:1215–1219` finds a new difference and fails it without confirmation.

The same applies to `codeDocExempt` and `decisions.citeExempt`.

The problem is the interaction between the two rules. The revised description of floor 3 itself accurately reflects its predicate.

**Fix:** Make the equivalence explicitly local to floor 3 and tell readers how to remove an exemption without creating a new difference.

> A pattern may be removed. For this floor, `^$` also exempts nothing, but writing it can still introduce a difference from the template that needs confirmation.

### 2. The overturn instruction permits removing a required landing

**`core/GUIDE.md:55–56`**

The overturn row covers both `superseded by <id>` and `partly superseded (<what> by <id>)`. It directs the reader to handle a vanished landing as for a withdrawal. The withdrawal row says to write `-`.

That procedure fails for a partially superseded decision.

`src/check.mjs:860–872` requires both active and partly superseded decisions to retain a landing that mentions the decision's id. A `-` produces `landing-none`.

For example, a decision originally settles two requirements. One is overturned and the document containing the original passage is retired. Following the table, the agent marks the decision partly superseded and replaces its landing with `-`. The check fails because the remaining requirement still needs a landing.

**Fix:** Distinguish partial from complete supersession.

> A partly superseded row keeps a landing that names its id and states what still holds. A wholly superseded row whose passage is gone may use `-`.

### 3. Onboarding tells projects to change settings that the non-direct floors lock

**`src/onboarding.md:27,35–39,97`**

Step 2 tells the reader to set the history folder and research locations to match the project. It also instructs the reader to list an existing change list as a log. Step 6 recommends adding material that was never project documentation to `ignore`.

These are ordinary onboarding instructions, with no mode qualification. Some lead directly to a failing gate.

A concrete first-onboarding case:

1. A project selects balanced mode and uses the default documents folder.
2. It already keeps retired documents in `archive/`.
3. Following step 2, the agent sets `history.dir` to `archive/`.
4. The owner confirms the resulting difference.

`src/floors.mjs:53–60,109–122` substitutes the template for the missing base profile and locks `history.dir` to `docs/history`. The owner confirmation does not lift the floor. The same problem applies to `research.dir` and `research.items`.

With an existing base profile, making an existing protected change list into a log can also fail `protected-logged` (`src/floors.mjs:452,459`). The later explanation in step 7 comes after the instructions to make these changes.

This is distinct from the round-2 correction to the order of the mode paragraph **within** step 7.

**Fix:** Put a short qualification before the settings table.

> Under balanced or delegated, first read the floors in “The profile” in `GUIDE.md`. Keep the role settings they protect. Check the floors before adding to `ignore` or `log`. If the project needs a change past a floor, the owner must return to direct in the same change.

For the history and research rows, direct the reader to move material into the protected locations when those settings are locked.

### 4. The onboarding completion instruction permits an insufficient enforcement setup

**`src/onboarding.md:136`, `core/GUIDE.md:80`**

The final onboarding instruction offers two alternatives for automating the check, CI **or** the project's verify command. It does not mention `--require-base`.

The revised GUIDE requires CI to run `docaxioms check --require-base` under balanced and delegated. `mode-agreed.md` §2 and §4 make that distinction material.

A reader following the onboarding guide can select balanced, add ordinary `check` to a local verify command, and finish the move without arranging the required base comparison in CI.

`src/authority.mjs:199–205` illustrates the consequence. When the base cannot be read, the mode-exit check returns notes without establishing whether the owner authorized the exit. The ordinary verify command cannot enforce that comparison.

**Fix:** Qualify the final instruction by mode.

> Put `docaxioms check` in the project's verify command. Under balanced or delegated, also run `docaxioms check --require-base` in continuous integration.

Retain the GUIDE's qualification about projects without a remote.

## P2 — A reader could act incorrectly

### 5. The agent and owner can both record the same relaxation, defeating the suggested remedy

**`core/GUIDE.md:134`, `src/onboarding.md:109–117`**

The GUIDE offers having the owner confirm a setting as a remedy for a same-change violation.

That works only if an effective agent row does not also record the line.

`src/relaxations.mjs:285–296` collects **all** qualifying holders of a line. `src/floors.mjs:535–543` then asks whether **any** holder is an agent row. Adding an owner row does not cancel an agent holder.

A delegated agent can therefore follow the suggested remedy by adding an owner decision that lands in the same section, retain the agent decision there, and still fail `same-batch-relaxed`.

This is particularly easy when several decisions share one heading and one allowance block.

**Fix:** Make the remedy unambiguous.

> Make the two separate changes, or have the owner confirm the setting in a passage that no effective agent row also claims.

### 6. The meaning of “base” and “change” is missing where the rules first depend on it

**`core/GUIDE.md:48,54–56,113,121–134`**

The GUIDE uses the base to define which By rules apply, which decisions are new, which differences require confirmation and which changes may be combined. The profile table describes `history.base` as the branch to compare with, but the GUIDE never defines the comparison point or what constitutes one change for these rules.

`src/baseline.mjs:61–85` uses the common ancestor of the current revision and the configured reference. The working tree is compared with that base.

This matters for the instruction to “Make the two separate changes.” Two commits on the same branch, both still ahead of the same comparison base, can remain one change for the same-batch check.

**Fix:** Define the term once before the By paragraph, using language suitable for the core.

> The base is the common ancestor of the current revision and the reference named by `history.base`. A change here includes everything since that base, even across several commits.

This also makes the scope of the new-row and new-difference rules easier to understand.

### 7. The mandatory owner topics omit user experience beyond the interface

**`core/GUIDE.md:42`, `templates/AGENTS.md:5`**

`mode-agreed.md` §1 expressly reserves UI/UX to the owner. Both new English lists say “the user interface.”

User experience includes choices that do not change the visible interface. For example, changing whether a lengthy operation completes automatically or requires the user to return and resume it can materially change the experience without changing the controls.

The product-intent and owner-promise clauses help, but neither explicitly covers all such choices. The cold-start template is especially important because the design expects the mandatory list to work from the entry alone.

**Fix:** Use “the user interface and experience” in both places.

### 8. The onboarding guide still presents the governance report as exhaustive

**`src/onboarding.md:125`**

The round-2 correction reached `core/GUIDE.md:134`, which now says that the report lists the settings it compares. The onboarding guide still opens with “every setting this batch changed against the base's profile.”

`src/governance.mjs:13–18,72–99` deliberately compares interpreted values, ignores added code extensions in that report and normalizes several representations. For example, writing an explicit `direct` where `autonomy` was absent produces no governance change.

The later sentence about added code extensions helps, but the opening claim still invites the owner to treat the report as a complete profile diff.

**Fix:** Use the same qualification as the GUIDE.

> `onboard` also prints a governance report: changes to the settings it compares with the base's profile …

Retain the explanation of added code extensions and the instruction to inspect the underlying change.

## P3 — Wording and test precision

### 9. The explanation of N starts with an apparent contradiction

**`core/GUIDE.md:121`**

> A line no decision confirms is reported and does not fail, nor does one the base already had, but under balanced or delegated …

The exception eventually supplies the correct rule. The reader first has to discard the general statement that an unconfirmed line does not fail.

**Fix:** Lead with the two cases.

> Under direct, unconfirmed differences are reported. Under balanced or delegated, a difference new since a usable base profile fails until confirmed. Existing differences remain reports, including those that return to pending when a delegation ends.

Keep the sentence about a tightened value that still exceeds the template.

### 10. The mode-transition table cell carries too many operations

**`core/GUIDE.md:54`**

One cell explains entering, switching, leaving, superseding, immediate enforcement, the limits on agent authority and the fate of previous confirmations.

The rules are individually understandable. Finding the procedure for one transition requires reading through the others.

**Fix:** Keep the existing table and second-level title. Use line breaks within the cell to separate:

- Enter balanced or delegated, or move between them.
- Return to direct.
- Until the owner records the mode.
- When the delegation ends.

No additional section or extended explanation is needed.

### 11. The template-entry test relies on a positional assumption about the Markdown tree

**`test/docaxioms.test.mjs:697–703`**

The test reads `entry.tree.children[2]`. That selects the intended paragraph in the current template, but does not establish that the preceding node is the first paragraph or that the selected node is itself a paragraph.

For example, replacing the first paragraph with a list while retaining the conditional as the third top-level node would leave the assertion green.

**Fix:** Assert the node types of the first paragraph and its immediate successor before checking the successor's text.

The existing exact opening and balanced-mode assertions are worth retaining.

## Round-2 reconciliation

| Round-2 concern | Current assessment |
|---|---|
| Direct self-verification falsely recorded as owner acceptance | Resolved. The log distinguishes the three outcomes. |
| Owner-only completion condition for onboarding | Resolved. The opening now recognizes the decision-maker permitted by the mode. |
| Verified scope missing from the stage card | Resolved. |
| Floor 2 card caps and floor 4 protected role keys | Resolved. |
| Floor 3 removal and `^$` | The floor description is corrected. Finding 1 concerns its interaction with N. |
| First onboarding and independent floors | The GUIDE now distinguishes the relevant comparison cases. |
| Same-batch scope, deleted files, `gonePaths`, unknown reach | The main rule is corrected. Finding 5 concerns the proposed owner-confirmation remedy. |
| Plain `check` without a readable base | Resolved in the GUIDE. Finding 4 concerns the separate onboarding completion instruction. |
| Mode authorization before agent confirmations | Resolved within step 7. |
| Historical decisions imported during onboarding | Resolved. The instruction is scoped to decisions found in old documents. |
| Newly hidden documents | Resolved at the requested design scale. |
| Governance report completeness | Resolved in the GUIDE. Still present in onboarding, finding 8. |
| Agent authority before authorization exists | Resolved. |
| Size-cap example against the base or template | Resolved. |
| Explicit By, old empty cells and the read-time rule | Resolved. |
| Earlier mode row, direct exit and landing | Resolved when read with the general owner-decision row. |
| Balanced architecture criteria | Resolved. The list is easier to scan. |
| Garden thresholds, fallback note and session boundaries | Resolved. |
| Template routing and repository decision lead | Resolved. |
| Profile-table test accidentally reading later prose | Resolved. |

## W17 coverage

| Requirement | Static assessment |
|---|---|
| Five wording locations | Present. The relevant passages distinguish the owner from an agent acting under delegation. |
| Both decision-table headers and delimiters | Six cells, By after Landing. Existing five-cell repository rows can remain as written. |
| AD-18 | Seven existing GUIDE second-level sections, all linked from the template entry. No additional mode-specific second-level section. |
| Core naming restrictions | No prohibited literal apparent against `test/check.test.mjs:892–897`. The version-control wording avoids the earlier `.gitignore` concern. |
| Three modes and default | Match `src/profile.mjs:5–6,41,70`. |
| Balanced authority tiers | Architecture, binding conventions and local implementation choices are distinguished. Cumulative impact and reversal cost are covered. |
| Owner background | The GUIDE and template direct readers to the mode decision's passage. |
| Mandatory owner questions | Conditional is in the correct position. Both balanced additions are present. See finding 7. |
| Authorization lines | Both literal examples match the shape emitted by `src/relaxations.mjs:101–104`. |
| Entering, switching and leaving | The GUIDE distinguishes a mode allowance from the new owner decision needed to return to direct. |
| By authority | The base-or-current scope, existing attribution, supersession, withdrawal and read-time checks are represented. See finding 2 for the separate landing requirement. |
| Eight floors | All eight are present. Current-mode scope, initial comparisons, protected roles and the route through direct are covered. See findings 1 and 3. |
| N and pending differences | Usable base, mode-dependent failure, changed values, old pending differences and loss of agent authority are covered. |
| Limits of enforcement | Version control, missing comparison base, absent remote and the limits of `By: owner` are addressed. |
| Before-work and delivery procedures | Task-scoped inspection, mapped descriptions, pins, card, plan and log are present. |
| Two-stage acceptance | Exact `(delivered <date>)` marker, retained research, acceptance cleanup, direct exceptions, silence and the three rejection paths are present. |
| Garden | Both thresholds, fallback, earlier advisory reasons, fresh read-only session, disclosure and subsequent working-session steps are present. |
| Garden log | Exact requested format at `core/GARDEN.md:32`, with an actual-audit requirement. |
| Onboarding authorization | The explicit current-session choice, agent-supplied flag and restrictions before authorization agree with `balanced-agreed.md` §5. |
| First allowance block | `src/onboarding.md:113–115` is the first fenced `docaxioms-allow` example and contains exactly one JSON line. |
| AD-16 | `docs/decisions.md:21` uses the requested partial supersession naming AD-20. |
| `#confirmed` | `research/迭代方案.md:136` contains the tightened exception and both requested additional sentences. |
| Package metadata | `package.json:3` and `package-lock.json:3,9` agree on `0.1.0-alpha.1`. |
| Repository mode | No `autonomy` key in `docaxioms.json`. Effective mode remains direct. |

## The four tests

| Test | What it holds | Expected against main |
|---|---|---|
| `test/docaxioms.test.mjs:662` | Every top-level `SCHEMA` key occurs in the first column of the contiguous profile table. The revised extraction stops at the end of that table. | **Fail.** Main lacks the `autonomy` row while the schema already includes it. |
| `:673` | Both literal mode lines independently match the canonical differences produced for balanced and delegated. | **Fail.** Main lacks the mode examples. |
| `:683` | Both decision tables parse with six columns and the expected header names. Repository decision rows are also checked against the six-column header. | **Fail.** Main has five-column tables. |
| `:697` | The expected top-level node contains the conditional owner instruction, representative mandatory topics and both balanced restrictions. See finding 11 for the positional limitation. | **Fail.** Main lacks that conditional paragraph. |

All four tests have a meaningful expected failure against the described main documents, assuming the new tests and their imports are applied. The first three adequately hold their stated purpose at the requested scale. The fourth has the small structural weakness described above.

## Evidence and limits

I inspected the working-tree core, templates, onboarding guide, relevant decision rows and iteration-plan passages, package version fields, repository and template profiles, the four new tests, the earlier review records, the specified agreed-design sections and W17 implementation paragraph.

I traced the relevant checks through `src/check.mjs`, `authority.mjs`, `floors.mjs`, `relaxations.mjs` and `profile.mjs`. I also consulted the decision status transitions, baseline resolution, governance reporting, onboarding gate aggregation and CLI output where they affected the wording.

I made no repository edits, ran no Git commands, builds or tests, and created no temporary folders.

Consequently, I could not independently verify:

- The branch identity, commit ancestry, exact diff against `b443beb`, or whether the supplied change list is exhaustive.
- That the previous version was lower or that unrelated lockfile content is unchanged.
- That only the specified clauses of `#confirmed` changed relative to main.
- Byte-for-byte preservation, line endings, actual test results or observed failures against main.

The examples supporting the findings are static traces through the implementation. They are not executed reproductions.

P1 or worse: 4