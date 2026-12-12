# W17 review — round 2

**Verdict: changes required before owner approval.**

I found **0 P0, 7 P1, 6 P2 and 4 P3** findings. Most round-one findings are resolved. The remaining problems concern attribution, delivery evidence, the precise scope of the floors, and what onboarding requires under delegation.

## P1 — Specification or rule incorrect

### 1. Direct self-verification produces a false owner-acceptance record

**`core/GUIDE.md:53–54`**

The delivery row now correctly allows an agent that verified its own work under direct mode to proceed immediately to the next row. That row offers only two log outcomes, “accepted by the owner” or “dropped and why.”

Neither describes an item the agent verified and closed itself without owner acceptance. Following the instructions creates a false historical record.

`principle-agreed.md` §3 explicitly permits direct self-verification. A5 requires the record to describe what actually happened.

**Fix:** Give the log three outcomes. Record owner acceptance, direct self-verification, or dropping with its reason. Keep the shared cleanup steps.

### 2. Onboarding still requires the owner to decide every relaxation

**`src/onboarding.md:7,103,111`**

Line 7 makes owner approval or refusal of **every** step-7 line a condition of completing onboarding. Line 111 requires the decision to contain “what the owner decided in the owner's words,” even when the prescribed By value is `agent (<id>)`.

Line 103 correctly permits the delegated agent to confirm eligible settings itself. The other two instructions contradict that permission.

`principle-agreed.md` §3 and `src/relaxations.mjs:283–287` recognize confirmations made by an agent under a valid delegated authorization.

**Fix:** Require every applicable difference to be resolved by someone authorized under the current mode. Keep owner sampling of the migration. In the row-writing instruction, distinguish the owner's words from an agent's technical choice, rejected alternative and reason.

### 3. The stage card still lacks the verified scope

**`core/GUIDE.md:50,53,56,72`**

The revised delivery row requires the stage card to show what the owner should try and what was not run. Only the log is required to show what actually ran.

`principle-agreed.md` §2 item 6 requires the verified and unverified scope in **both** the log and the stage card. This round fixes half of the earlier finding.

**Fix:** Require the card to summarize what was verified, what remains unverified and what the owner should try. Keep detailed run evidence in the log.

### 4. Floors 3 and 4 prohibit changes the implementation permits

**`core/GUIDE.md:118–119`**

Two restrictions are broader than their implemented predicates.

| Floor | GUIDE | Implementation |
|---|---|---|
| 3 | The three exemption patterns are never set or rewritten. | `src/floors.mjs:95–100` treats `^$` as absent and permits removal. |
| 4 | The base's settings of the stage card, decisions, research and history are kept. | `src/floors.mjs:109–121` locks nine specific role settings. Other fields have separate rules. |

For example, changing `history.base` to a valid fixed comparison reference is permitted by floor 5, subject to the applicable confirmation rules. Reading floor 4 literally forbids it. Lowering `card.maxLines` is similarly permitted by floor 2 but appears forbidden by floor 4.

**Fix:** Name the protected role keys, or describe exactly what they identify. State that an absent pattern or `^$` exempts nothing and may replace an existing exemption.

### 5. The first-onboarding comparison is still overstated

**`core/GUIDE.md:114–123`, `src/onboarding.md:123`**

The GUIDE introduces all eight floors with “Each compares with the base's profile, or in a first onboarding ... with the template.” The onboarding guide repeats that generalization.

The implementation distinguishes several cases.

| Floor | First onboarding |
|---|---|
| 1 | Checks current mode authorization independently of the base. |
| 2–4 | Compares applicable settings with the template. The initial `init.docs` is not a change. |
| 5 | Checks the repository and comparison reference independently. |
| 6 | Compares with the template as an aid. |
| 7 | Requires a valid version for a configured core. There is no earlier core to compare. |
| 8 | Does not compare earlier code coverage without a base profile. |

Evidence in `src/floors.mjs:47–63,165,197–205,217–234,242–245,273–289,302–304` and `src/authority.mjs:172–190`.

**Fix:** Limit the template-substitution statement to the comparisons that actually use it. State the independent requirements and the comparisons that have no earlier state on first onboarding.

### 6. The same-batch prohibition still has the wrong scope

**`core/GUIDE.md:125`**

The sentence now covers deleted files, resolving one round-one omission. It still describes every agent-confirmed relaxation as subject to the prohibition.

`src/floors.mjs:515–543` applies it to differences **new since the usable base profile**, excludes `gonePaths`, excludes the profile itself from the touched files, and treats an unknown reach as covering every remaining touched baseline file.

For example, a delegated agent can confirm an existing pending difference while editing a file it affects without triggering this particular gate. Conversely, a newly recorded setting whose reach cannot be determined can fail even when the reader believes it affects none of the edited files.

**Fix:** Describe the new-difference condition, the `gonePaths` exception and conservative treatment of unknown reach. Explain that the agent can separate the changes or have the owner confirm the setting.

### 7. Plain `check` is incorrectly said to pass without a base

**`core/GUIDE.md:71`**

The new CI instruction says that without a base, plain `check` prints a note and passes.

That is true of the unavailable comparison itself, but false as a general rule under balanced or delegated mode. `src/floors.mjs:217–234` fails ordinary `check` when the project is outside version control or an explicitly selected non-default base cannot resolve. Floor 1 also remains enforceable without a base.

`balanced-agreed.md` §4 explicitly distinguishes the missing default reference from an unavailable non-default reference.

**Fix:** Say that plain `check` can pass when the default comparison base is unavailable because the affected comparisons are skipped. Keep the independent failures and the `check --require-base` CI requirement explicit.

## P2 — A reader could act incorrectly

### 8. The mode authorization instructions come after instructions to use that authority

**`src/onboarding.md:101–119`**

Step 7 tells the agent to record eligible relaxations and gives the row-writing procedure before it tells the agent that no such confirmation may be made until the mode authorization exists.

A cold-start agent following the numbered steps in order can act before it reaches the prerequisite.

The three authorization cases themselves now match `balanced-agreed.md` §5.

**Fix:** Put the authorization prerequisite before the instruction to record eligible settings. Keep the existing first fenced example first and preserve its single JSON line. The mode allowance can remain inline.

### 9. The migration instructions retain an apparently universal owner-only decision rule

**`src/onboarding.md:64`**

“Decisions go into the decisions table only if the owner made them” is reasonable for importing unverified claims from pre-existing documents. It reads as a general instruction for the onboarding session, which can now include valid decisions made by the delegated agent.

The surrounding section supplies the intended migration context, but step 7 gives contrary-looking instructions.

**Fix:** Explicitly scope the sentence to decisions being recovered from the renamed documents. Refer new decisions made during onboarding to the GUIDE's authority rules.

### 10. Floor 6 does not explain which documents count as newly hidden

**`core/GUIDE.md:121`**

The protected document categories are now present. The remaining ambiguity is when those categories apply.

`src/floors.mjs:410–415,432–457` considers the base and current protected sets, excludes what the base already ignored, and treats a document being made a log as a violation only when that document existed at the base and was not already a log.

The GUIDE's wording can make an agent conclude that creating a new log matched by `reachable` violates floor 6.

**Fix:** Say that the check protects documents identified by the base or current settings, excluding those already left out at the base. Qualify the log restriction as making an existing protected document into a log.

### 11. The governance report is described as exhaustive

**`core/GUIDE.md:125`, `src/onboarding.md:125`**

The GUIDE says that the governance report lists “every changed setting.”

`src/governance.mjs:13–15,88–99` deliberately excludes newly added code extensions from that comparison. It also compares settings according to their interpreted values. The onboarding guide acknowledges the code-extension exception later in the same paragraph.

This matters when an owner relies on the report to establish the complete contents of a change.

**Fix:** Say that the report lists changes to the settings it compares. Mention that added code extensions appear under enabled checks, and retain the advice to inspect the underlying change.

### 12. The GUIDE does not explicitly require a current delegation before exercising agent authority

**`core/GUIDE.md:35–45,92`**

The GUIDE correctly says the profile value takes effect immediately and the check fails until the owner records it. It also requires a valid delegation for an agent row.

It never directly tells a reader who starts from the GUIDE what the agent may do during the intervening period. The onboarding guide does so at `src/onboarding.md:119`.

The distinction matters because the stricter safeguards take effect immediately, while the authority to make delegated decisions depends on the owner's valid authorization.

**Fix:** Add one sentence to the mode transition row. Until the owner's authorization is recorded, the agent cannot make decisions under it, confirm relaxations or install hooks.

### 13. The existing floor-2 example is described too broadly

**`src/onboarding.md:113`**

“The example raises a size cap: under balanced or delegated that is a floor, and no decision lets it through.”

The example establishes a difference from the **template** of 45 → 60. Floor 2 compares against the **base**, using the template on first onboarding. An existing project with a base cap of 65 can lower it to 60 without violating floor 2, although the new value still requires confirmation because it exceeds the template.

This is precisely the distinction between N and a floor in `balanced-agreed.md` §3 and `src/floors.mjs:67–77`.

**Fix:** Qualify the example as a first onboarding or a change from a base cap of 45. Explain that confirmation cannot raise a cap above the applicable baseline.

## P3 — Wording and test precision

### 14. The balanced architecture sentence remains difficult to scan

**`core/GUIDE.md:34`**

The architecture criteria are accurate, including production runtime dependencies, minimum supported systems and cumulative changes. The long middle sentence still contains seven tests that readers must distinguish.

**Fix:** Lead with “Judge an architectural choice by what it would take to reverse it.” Put the criteria in a nested list and retain the cumulative-change sentence. No additional second-level heading is needed.

### 15. The authority paragraph combines too many independent instructions

**`core/GUIDE.md:37`**

One paragraph combines the mandatory owner questions, the user-promise criterion, how to ask, consent, routine upkeep, implied constraints and authority over relaxations.

These instructions are individually important and difficult to locate within the paragraph. The expression “Turning a constraint implied by an old document into a decision is the owner's” also leaves the final noun implicit.

**Fix:** Split the paragraph into mandatory questions, how to ask, and documentation maintenance and confirmations. Use “Only the owner can turn an implied constraint into a decision.”

### 16. The garden threshold's advisory sentence is awkward

**`core/GARDEN.md:10`**

“Fewer review aids” has no clear grammatical comparison and groups evolutionary phrasing with a numerical threshold that applies only to `codeToDocs`.

The preceding due rule is otherwise clear.

**Fix:** “Consider an earlier audit when `docaxioms check --report` flags one or two mappings or calls attention to outdated wording.”

### 17. The profile-table test searches beyond the table

**`test/docaxioms.test.mjs:662–667`**

The test searches every matching first-column code span from `## The profile` to the end of the file. It currently establishes coverage of the schema, but a future second table containing a removed key could satisfy the assertion.

The other new table test already demonstrates the available Markdown parser.

**Fix:** Locate the profile table under its heading and collect keys only from its first-column cells.

## Round-one reconciliation

| Area | Round-two result |
|---|---|
| Authority to confirm settings by mode | Correct in the GUIDE. Onboarding still conflicts in finding 2. |
| By scope, status-only changes and landing-only changes | Resolved. |
| Supersession by a new row and explicit owner successor | Resolved for the documented normal case. |
| Withdrawal syntax and expired agent delegation | Resolved. |
| Balanced agent landing containing an allowance | Resolved. |
| Entering, switching and leaving modes | Correct allowance lines and direct exit. Authorization timing needs finding 12. |
| Pending differences after delegation ends | Resolved. |
| First onboarding and eight floors | Substantially improved. Findings 4–7, 10 and 13 remain. |
| Delivery, dropping and direct exceptions | Dropping and upkeep resolved. Findings 1 and 3 remain. |
| Garden thresholds, fallback and session boundaries | Resolved, apart from finding 16's wording. |
| Template decision recording | Resolved. |
| Onboarding consent already given in this session | Resolved. |
| Document ownership terminology | Resolved in the changed GUIDE passages. |
| Four wording tests | The significant round-one assertion gaps are resolved. Finding 17 is a smaller remaining limitation. |

## W17 coverage

The following checks are based on the working-tree text and implementation.

| Required area | Result |
|---|---|
| Five wording locations | Present. The decision descriptions distinguish owner and delegated agent decisions. |
| Both decision-table headers and separators | Six cells in each, with By after Landing. |
| Existing GUIDE second-level sections | Seven sections, all addressed by the template entry. No additional mode-specific second-level section. |
| Core naming restrictions | No prohibited literal apparent against `test/check.test.mjs:894`. The `.gitignore` spelling does not match the standalone `git` expression. |
| Three profile values and default | Match `src/profile.mjs:5–6,41,70`. |
| Balanced three tiers and owner background | Present. The local implementation exception is in the agent-decision row. |
| Mandatory owner topics and template conditional | Present immediately after the template's first paragraph, with the additional balanced instructions. |
| Before-work and delivery procedures | Present, with the evidence omission in finding 3. |
| Exact delivery marker and retained research | Present at `core/GUIDE.md:53`. |
| Rejection paths | Implementation defect, missing intent and overturned requirement are distinguished. |
| Garden log format | Exact requested format at `core/GARDEN.md:32`, with an example and the actual-audit requirement. |
| First onboarding allowance example | `src/onboarding.md:107–109` remains the first fenced `docaxioms-allow` block and contains exactly one JSON line. |
| AD-16 | `docs/decisions.md:21` uses the specified `partly superseded` status naming AD-20. |
| `#confirmed` | `research/迭代方案.md:136` contains the narrowed tightening clause and both requested additional sentences. |
| Package metadata | `package.json:3` and `package-lock.json:3,9` agree on `0.1.0-alpha.1`. |
| Repository profile | No `autonomy` key. Its effective mode remains direct. |

## The four tests

| Test | What the assertion establishes | Expected on main |
|---|---|---|
| `test/docaxioms.test.mjs:662` | Every top-level `SCHEMA` key is named in a matching first-column cell after the profile heading. See finding 17. | Fail on missing `autonomy`. |
| `:669` | Both literal mode examples are present and canonicalize to the lines produced by `differences`. The delegated case is now independently checked. | Fail on missing mode examples. |
| `:679` | Both Markdown tables parse with six columns and the exact six header names. It also checks the repository's parsed decision-row header widths. | Fail on the five-column tables. |
| `:693` | The conditional instruction occupies the expected paragraph, asks the owner first, names representative mandatory topics and includes both balanced restrictions. | Fail on the missing conditional instruction. |

All four are expected to fail against the described main documents when the new tests and necessary imports are applied. These are static predictions. I did not observe red-on-main or green-on-branch executions.

## Evidence limits

I read the supplied working-tree documents, locked axioms, README, both round-one reports, the requested design sections, iteration-plan passages, package metadata, repository and template profiles, the four new tests, and the relevant implementation paths in `check.mjs`, `authority.mjs`, `floors.mjs`, `relaxations.mjs`, `profile.mjs`, `decisions.mjs`, `onboard.mjs`, `governance.mjs`, `manage.mjs` and the CLI.

I did not edit files, run Git, build, run tests or create temporary folders. I consequently could not independently verify the branch or commit identity, exact diff against `b443beb`, preservation of every unchanged clause in `#confirmed`, advancement from the previous package version, or actual test outcomes.

I treated AD-24, the accepted AD-16 status reference, the review records, W15 tool output, W18 hooks, W19 acceptance-sheet formatting and README mode text as excluded or settled as instructed.

P1 or worse: 7