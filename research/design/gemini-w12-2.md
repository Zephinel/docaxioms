🥷 Review of w12-floors (docaxioms, W12 round 2): no issues found (status: ready to merge from code inspection; read-only review, no files edited).

Scope & What Was Checked

⚬ Read in full: research/design/w12-review2.md, src/floors.mjs, src/authority.mjs, src/relaxations.mjs, test/modes.test.mjs, test/floors.test.mjs, plus src/check.mjs, src/governance.mjs, src/baseline.mjs, src/profile.mjs, src/decisions.mjs, src/onboard.mjs, bin/docaxioms.mjs, and the design specs from round 1.
⚬ Verified round-1 fixes:
  ⚬ First onboarding & template resolution (src/floors.mjs: against, coverageKept): against() now checks init.docs (and decisions.file and core.dir when init.docs is unset) before using the template on baseline.state === "first", returning a note if any is invalid. coverageKept skips init-docs-changed on baseline.state === "first" (with checked: 4 and a note).
  ⚬ Floor 7 version (src/floors.mjs: coreVersionKept): requires semver(p.profile.core.version) under balanced/delegated, so "" and non-SemVer strings report core-version-missing without doubling core-version-removed or core-version-lowered.
  ⚬ Gate vs aid messages (src/floors.mjs: meant, coreKept, baseRefSound, sameBatchKept; src/authority.mjs: modeAuthorized): gate findings give OUT(mode) (and protectedRead uses protectedLevel(p) so first onboarding stays MEANT); not-in-git, mode-unauthorized, and same-batch-relaxed messages are accurate.
  ⚬ Same-batch reach (src/floors.mjs: reached): ignore matches only line.now (no .git/node_modules spillover); budgets, budgets.maxLines, budgets.maxChars, and budgets.exempt match via measures, folding agent-file casing accurately.
  ⚬ Leaving a mode (src/authority.mjs: modeLeft; src/relaxations.mjs: baseDelegations): modeLeft guards on unreadable(p), includes baseline.decisionNotes, and uses paired.get(old) directly; baseDelegations filters base landings to baseDocuments(baseline.files(), was) excluding was.init?.replaced.
  ⚬ Floor 6 split (src/floors.mjs: protectedRead, unreadMarkdown, hidden): notes are emitted once on protectedRead when compared and on both rows with neutral wording when nothing was compared; findings and checked counts stay cleanly partitioned.
  ⚬ Tests (test/modes.test.mjs, test/floors.test.mjs): new tests cover all fixed paths, including first onboarding from templateProfile across floors 2–4, uninferable and invalid init.docs, empty/non-SemVer core.version, gate vs aid messages, ignore vs node_modules, budget case folding, invalid decisions, partly superseded, non-current base landings, removed role settings, invalid autonomy, unusable base profiles, and floor 6's split counts and notes.
⚬ Could not check: No git, build, or test commands were run per the review brief (working tree diff against main e52ee2d and runtime test execution were not run).

Findings

No issues found against the stated review surface.

P1 or worse: 0
