# W17 review — round 1

**Verdict: changes required before owner approval.** I found 8 P1, 9 P2 and 4 P3 issues. No P0 findings.

The main problems are conflicting instructions about delegation, the decision-table rules when changing modes, and the distinction between a reported difference and a failing check.

## P1 — Specification or rule incorrect

### 1. The GUIDE reserves every relaxation to the owner

**`core/GUIDE.md:37,110`**

Line 37 says that loosening a check is the owner's decision in every mode. Line 110 opens with the same unconditional requirement, then permits the delegated agent to confirm some settings.

This contradicts `principle-agreed.md` §3 and `src/relaxations.mjs:286–287`. An agent under a valid delegated authorization can confirm non-floor relaxations, subject to the same-batch rule.

**Fix:** State the authority by mode once. Direct and balanced require the owner. Delegated also permits the agent within its current delegation, subject to the floors and same-batch rule. Keep promotion of implicit constraints from old documents with the owner.

### 2. The withdrawal instruction produces an invalid status

**`core/GUIDE.md:45`**

The prescribed `withdrawn (<when, why>)` omits `by owner`. When the By rules apply, withdrawing an existing owner decision requires those words. An agent decision whose delegation has ended cannot simply be withdrawn either.

Evidence: `balanced-agreed.md` §2 and `src/authority.mjs:152–159`.

**Fix:** Give `withdrawn (<when>, by owner: <why>)` for owner withdrawals. Explain that an agent decision may be withdrawn only while its original delegation remains valid. Otherwise supersede it with a new decision.

### 3. The By rules are scoped incorrectly when leaving delegation

**`core/GUIDE.md:26,41–44`**

The owner-decision row says to write `owner` in By “outside direct”. A change returning to direct is already direct, yet the By rules still apply to that change. Every new decision in it needs an explicit author, including decisions unrelated to the mode change.

The GUIDE also omits the requirement that a newly named successor of a baseline decision be a new row in the same change, and that an owner decision can only be superseded by an explicit owner row.

Evidence: `src/authority.mjs:72–79,95–110,137–150` and `balanced-agreed.md` §2.

**Fix:** Define the two scopes together. Floors follow the current mode. By rules apply when either the base or current mode is balanced or delegated. Include the successor rules and the exception for existing rows whose only changes are legitimate status or landing changes.

### 4. Leaving delegation appears to require another mode allowance

**`core/GUIDE.md:43`**

“To change or leave it: a new such row” refers back to a row containing an `autonomy` allowance. Returning to direct requires a new owner decision and supersession of the old delegation. It does not require an allowance for direct.

`src/relaxations.mjs:101–104` emits only modes above the template. `src/authority.mjs:199–228` checks the new owner row and the old delegation's status.

**Fix:** Separate the cases. Entering or switching to balanced or delegated requires the exact allowance for the new mode. Returning to direct requires the owner row and supersession, with no new mode allowance.

### 5. Dropping an item records a false acceptance

**`core/GUIDE.md:52`**

The row combines acceptance and dropping, then instructs both paths to write “accepted by the owner” in the log. A dropped item need never have been accepted.

That conflicts with the owner's delivery decision and A5.

**Fix:** Share the cleanup instructions, then distinguish the log entries. Record acceptance only after acceptance. For a dropped item, record that it was dropped and why.

### 6. Onboarding gives the wrong authority and failure model for relaxations

**`src/onboarding.md:7,101–115`**

Step 7 says the lines do not fail, requires owner approval for every line, and instructs the reader to record only owner decisions. Its later qualification leaves the delegated agent's authority implicit.

Moreover, `onboard` incorporates failing gates from `check` (`src/onboard.mjs:509–513,623`). Under balanced or delegated, a new unrecorded difference against a usable base profile therefore fails mechanical onboarding too.

The example raises the card budget from 45 to 60. Recording that allowance cannot lift floor 2 under either non-direct mode.

**Fix:** Explain that listing a pending line alone does not fail. A new unrecorded difference fails both commands outside direct with a usable base profile. Give the confirmation authority by mode, qualify the existing example as direct-only, and explain that confirmation never overrides a floor. Preserve the example's position and single line.

### 7. The first-onboarding description incorrectly suppresses non-direct floors

**`src/onboarding.md:117`, `core/GUIDE.md:112`**

The onboarding guide says that on first onboarding “only the hidden documents are compared, with the template, and `history.base` is read.” That describes direct mode's reduced comparison.

Under balanced and delegated, the template also stands in for the absent base profile for budgets, exemptions, role settings and coverage. Protected-document findings remain advisory on first onboarding.

Evidence: `src/floors.mjs:1–9,28–30,53–60,67–68,93,118,165`.

**Fix:** Distinguish first onboarding from an unavailable base and distinguish direct from the other modes. State that mode authorization is required even on first onboarding.

### 8. The floors paragraph omits or overstates enforceable restrictions

**`core/GUIDE.md:112`**

Several statements in the combined list differ from the implementation.

| GUIDE wording | Actual rule |
|---|---|
| Caps of the card and agent files | All existing budget rules are protected, including rules for other files (`floors.mjs:67–77`). |
| No exemption pattern is set or rewritten | The protected patterns are specifically `pathExempt`, `codeDocExempt` and `decisions.citeExempt`. Removal and `^$` are permitted (`:83–104`). |
| Card, decisions, research and history settings are kept | A specific set of role keys is locked. Previously absent role keys may be added (`:109–121`). |
| `history.base` resolves | The default `origin/main` has special missing-base handling. Explicit non-default unresolved bases fail under delegation (`:217–234`). |
| Core folder, source and axioms are kept, version does not go down | Also, other pinned hashes cannot change at the same version. An absent source may become the package's own source (`:238–265`). |
| Agent relaxation cannot accompany an edit to what it lets through | Applies to new differences affecting changed **or deleted** baseline files, excludes `gonePaths`, and treats unknown reach conservatively (`:495–543`). |

The final claim that direct reports “the same weakenings” also obscures the distinction between individual aids and changes visible only in the governance report.

**Fix:** Present the eight floors separately within the existing section. Name the protected settings, include the same-version pin restriction, and put the same-batch rule in its own sentence. Retain the same-change return to direct as the escape for floors 2 and 3.

## P2 — A reader could act incorrectly

### 9. The template still tells agents to record only owner decisions

**`templates/AGENTS.md:9`**

“Record only what the owner decided” conflicts with the new authority model and the template decision-table introduction. A cold-start agent could omit a binding technical decision.

**Fix:** Route both owner decisions and decisions made under delegation to the GUIDE. Say to attribute each to whoever decided it.

### 10. The mode paragraph can cause a redundant approval request

**`src/onboarding.md:113`**

The paragraph correctly recognizes an owner's choice in the current session, but then says “A `--mode` that you passed is not the owner's choice: ask.”

An agent can legitimately have passed that flag because the owner explicitly chose the mode earlier in the same session. `balanced-agreed.md` §5 excludes **only** an agent-supplied flag without an owner choice.

**Fix:** “If you supplied `--mode` without an explicit choice from the owner in this session, ask.”

### 11. The GUIDE does not explain how to enforce the base requirement

**`core/GUIDE.md:64,69,110–112`**

The GUIDE says notes do not fail and advises running ordinary `check`. It mentions needing a base and the limitation of local enforcement, but never names `check --require-base`.

A reader could treat ordinary `check` as sufficient to enforce leaving delegation when no comparison was possible. See `mode-agreed.md` §2 and `src/check.mjs:1438–1451`.

**Fix:** Prescribe `docaxioms check --require-base` at the enforced comparison point. Explain that ordinary `check` reports an unavailable comparison and cannot establish that the change was authorized.

### 12. Balanced agents can accidentally claim owner allowances

**`core/GUIDE.md:42–43,110`**

Saying that only the owner confirms relaxations under balanced does not explain that an active agent row under the current balanced delegation **fails** if its landing section contains an allowance, even if an owner row also links there.

Evidence: `src/authority.mjs:121–126`.

**Fix:** Tell balanced agents to keep their decision landings separate from sections containing allowance blocks.

### 13. The read-only garden session is instructed to write files

**`core/GARDEN.md:12,31–32`**

The new session is explicitly read-only. Steps 6 and 7 then instruct that same reader to update descriptions, rewrite pins and write the log.

**Fix:** End the read-only session with the dated report and disclosure. Assign corrections and the day's `Garden:` entry to the working session. Preserve the requirement that an actual audit occurred.

### 14. The garden threshold is ambiguous below three mappings

**`core/GARDEN.md:8–10`**

Line 8 independently calls for gardening whenever `codeToDocs` surfaces a review aid. A single mapping therefore appears to require the audit that line 10 schedules at three.

The no-log case is also unclear. The agreed procedure distinguishes a log with no previous `Garden:` entry from an unavailable log or commit history.

**Fix:** Label smaller signals as reasons to consider an audit. Reserve “due” for the agreed thresholds. Explain that the commit-count trigger cannot be evaluated without a log or usable commit history.

### 15. Delivery evidence is required in the log only

**`core/GUIDE.md:48,51,54,70`**

The log records what ran and what did not. The stage card records what the owner should try, but the GUIDE never requires it to show the verified and unverified scope.

`principle-agreed.md` §2 item 6 requires both the log and stage card to carry that distinction.

**Fix:** Require a short statement of verified scope and outstanding checks on the card, with detailed evidence in the log.

### 16. Routine maintenance has no explicit acceptance exception

**`core/GUIDE.md:37,51–52`**

The text exempts routine maintenance from needing a decision, but does not exempt it from a new acceptance round. An agent could accumulate delivered markers and owner verification requests for ordinary document upkeep.

`principle-agreed.md` §3 explicitly excludes that case.

**Fix:** State that routine maintenance needs no separate owner acceptance round. Preserve two-stage handling for actual delivered items.

### 17. Three wording tests accept material regressions

**`test/docaxioms.test.mjs:669–693`**

- **Mode allowance:** The test manufactures the delegated example by replacing `balanced`. Removing the delegated alternative from the GUIDE would still pass.
- **By column:** The template assertion checks the literal header only. A five-cell separator beneath that header would still pass. Parsing is performed only for this repository's table.
- **Conditional entry:** The assertion checks five substrings. Removing “stop and ask the owner”, reversing the condition or authorizing the agent to loosen settings could still pass.

**Fix:** Verify both documented alternatives, validate both tables' header and separator widths, and assert the conditional paragraph's structure and essential instructions, including owner consultation and balanced authority.

## P3 — Wording

### 18. “Owner” has two competing meanings

**`core/GUIDE.md:17,58,72`**

The mode rules reserve “owner” for a person. These passages also call a document an owner.

**Fix:** Use “the document that holds the fact” or “its authoritative document” where the subject is a document.

### 19. The balanced architecture sentence is difficult to scan

**`core/GUIDE.md:34`**

A single long sentence carries the classification rule, seven examples and the cumulative-change rule.

**Fix:** Lead with “Judge architecture by the cost of reversing the choice.” List the criteria beneath it and end with “Count small changes together.” No new second-level heading is needed.

### 20. The entry uses an undefined term

**`templates/AGENTS.md:5`, `core/GUIDE.md:37`**

“Floors” appears before the reader has a definition or a direct pointer to one.

**Fix:** Introduce it as “the minimum safeguards listed under The profile”. Keep the detailed definition in the GUIDE.

### 21. The onboarding mode explanation is buried in step 7

**`src/onboarding.md:113`**

The paragraph combines authorization, reuse of consent, the flag exception, prohibited actions and a cross-reference in one block. Its phrase “in `init`'s menu too” is awkward.

**Fix:** Split it into short instructions for an existing owner choice, an unconfirmed choice and the period before authorization. “Including a choice in `init`'s menu” is clearer.

## Coverage and verification

### W17 checklist

| Area | Static review result |
|---|---|
| Five wording locations and both decision tables | Present. Both visible headers and separators have six cells. |
| Existing GUIDE second-level titles | All seven current titles are linked from the template entry. No new mode-specific second-level section. |
| Core naming restrictions | No prohibited name apparent against the expression in `test/check.test.mjs:894`. |
| Three profile values and default | Match `src/profile.mjs`. |
| Balanced three tiers, architectural criteria and owner background | Present. Local choices are excluded from decision rows. |
| Mode allowance example | Balanced example is correct. The stated delegated substitution produces the correct line. |
| Before-work and delivery procedures | Present, with the evidence gap in finding 15. |
| Delivery, acceptance and rejection paths | Delivered marker, retained research, immediate direct acceptance and three rejection paths are present. See findings 5 and 16. |
| Garden format | Exact requested format appears in `core/GARDEN.md:32`. |
| First onboarding allowance block | Still the first fenced `docaxioms-allow` block, with exactly one JSON line at `src/onboarding.md:107–109`. |
| AD-16 | Status at `docs/decisions.md:21` names AD-20 in the required partly-superseded form. |
| `#confirmed` | Both requested sentences and the narrowed tightening clause are present at `research/迭代方案.md:136`. |
| Package versions | `package.json:3`, `package-lock.json:3,9` agree on `0.1.0-alpha.1`. |
| Repository profile | No `autonomy` key. Effective mode remains direct. |

### Four tests against the stated main baseline

| Test | What it actually holds | Would fail on main? |
|---|---|---|
| `docaxioms.test.mjs:662` | Every top-level schema key occurs in a first-column code span after the profile heading. Adequate for the current table structure. | Expected yes, missing `autonomy`. |
| `:669` | The first matching literal allowance and a synthesized delegated variant. | Expected yes, missing allowance. |
| `:679` | Both literal headers and the repository table's parsed width. | Expected yes, five-column headers. |
| `:689` | Five keywords in the third Markdown node. | Expected yes, missing conditional paragraph. |

### Evidence limits

I read the specified working-tree documents, the locked axioms, README, relevant design sections, package metadata, tests and implementation paths. I also checked the onboarding gate aggregation, decision parsing and CLI base requirement.

I did not run Git, builds or tests, edit repository files or create temporary folders. The branch identity, exact diff against `b443beb`, previous version, preservation of every unchanged `#confirmed` clause and actual red-on-main results remain unverified. The test predictions above are static conclusions based on the supplied baseline description.

AD-24, W15 tool output, W18 hooks, W19 acceptance-sheet formatting and README mode text are excluded as requested.

P1 or worse: 8