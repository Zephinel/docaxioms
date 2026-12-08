🥷 Review of w12-floors (docaxioms, W12 round 1): 3 P1 findings, 4 P2 findings, 1 P3 finding (status: blocked on 3 P1 findings; read-only inspection, no files edited).

Scope & What Was Checked

⚬ Read in full: research/design/w12-review1.md, research/design/modes-impl.md, research/design/mode-agreed.md, research/design/balanced-agreed.md, research/design/principle-agreed.md, src/floors.mjs, src/authority.mjs, src/check.mjs, src/relaxations.mjs, src/governance.mjs, src/baseline.mjs, src/profile.mjs, src/decisions.mjs, src/manage.mjs, src/onboard.mjs, src/index.mjs, bin/docaxioms.mjs, templates/docaxioms.json, test/modes.test.mjs, test/floors.test.mjs.
⚬ Verified clean:
  ⚬ levelOf and all .level readers (src/check.mjs, bin/docaxioms.mjs CLI exit code / --report / --strict-aids / --json, src/onboard.mjs failing) always receive a string ("gate" or "aid") including when no check can run or level(p) throws.
  ⚬ Floor 6 split (protectedRead vs unreadMarkdown): findings are cleanly partitioned on code !== "md-unread" vs code === "md-unread" and checked counts (protected / unread) are neither lost nor doubled.
  ⚬ Floor 1 (modeAuthorized) handles missing/empty By, mismatched mode (mode-other), withdrawn/superseded delegations, first onboarding, no base, invalid autonomy, and invalid decisions; fromHead matches balanced-agreed.md §4 syntax.
⚬ Could not check: No git, build, or test commands were run per the review brief (working tree diff against main e52ee2d and runtime test execution were not run; the three updated tests for renamed checks other than test/floors.test.mjs were not inspected).

Findings

P1

1. P1 — src/floors.mjs:191-196 (coverageKept): false-positive init-docs-changed gate on a first onboarding under balanced/delegated
  ⚬ What is wrong and evidence: In a first onboarding (baseline.state === "first") under balanced or delegated, against() sets was = templateOf(p).template (templateProfile(folder) in src/manage.mjs, which omits both init and core). coverageKept then computes docs(was) via templateOf({ profile: was }).inferred (src/relaxations.mjs), which defaults core to "docaxioms" and validates beside with docsFolder(beside, "docaxioms"). If the project ran docaxioms init . --docs docaxioms --core spec (or --docs docaxioms/guides --core spec, which docsFolder("docaxioms", "spec") allows, or any isPath containing characters outside [\w.-] such as "my docs"), docsFolder(beside, "docaxioms") throws, docs(was) falls back to "docs", and docs(was) !== docs(now) fires a gate failure init-docs-changed on a fresh first onboarding. This violates balanced-agreed.md §3 item 4 ("有可用基线 profile 时，init.docs 须与基线 profile 一致……首次接入时 init 写下的 init.docs 不算新增").
  ⚬ Fix: Only compare docs(was) !== docs(now) when baseline.state !== "first" (i.e. when a base profile exists), and adjust checked to unread.length || baseline.state === "first" ? 4 : 5.
2. P1 — src/floors.mjs:267-270 (coreVersionKept) & src/check.mjs:510: core.version: "" bypasses floor 7's required-version gate under balanced/delegated
  ⚬ What is wrong and evidence: In src/profile.mjs, core.version has kind "string" (not "text"), so "" is accepted and kept by usableProfile. In src/floors.mjs:267, coreVersionKept checks p.profile.core.version === undefined, which is false for "". In a first onboarding, without a base, or when the base had no core.version, versionKept returns early with 0 findings, and core-version in src/check.mjs:510 (version && version !== PACKAGE_VERSION) also skips "" because "" is falsy. Thus "core": { "dir": "docaxioms", "version": "" } passes both core-version and floor 7's coreVersionKept gate under balanced and delegated modes, violating mode-agreed.md §3 item 7 ("core.version 存在且按 SemVer 不减").
  ⚬ Fix: Check !p.profile.core.version (or !semver(p.profile.core.version)) in coreVersionKept (and in src/profile.mjs consider tightening core.version to "text", or check version !== undefined && version !== PACKAGE_VERSION in src/check.mjs:510).
3. P1 — src/floors.mjs:108-111 (rolesKept) & src/floors.mjs:403-405 (hidden): invalid init.docs (or core.dir when init.docs is absent) is not treated as unknown during a first onboarding
  ⚬ What is wrong and evidence: In a first onboarding (baseline.state === "first"), rolesKept (under balanced/delegated) and hidden (in every mode) call templateOf(p).template, which reads p.profile.init?.docs — and when init.docs is omitted, p.profile.decisions?.file and p.profile.core?.dir — to select the template's documents folder. Neither rolesKept (ROLES) nor hidden (settings) includes ["init", "docs"] (or ["core", "dir"] when init.docs is absent). When init.docs is invalid (e.g. "../bad"), usableProfile drops it and templateOf(p) silently infers a folder from decisions.file or defaults to "docs" instead of treating the template folder as unknown per A6 (unlike governance.mjs and coverageKept). In rolesKept (a gate), a changed decisions.file (custom/decisions.md) can even infer its own folder as the template and pass, or produce spurious role-changed findings against "docs"; in hidden, P is built from the wrong template.
  ⚬ Fix: In against(), when baseline.state === "first" and first uses the template, check p.unknown(["init", "docs"]) — and when p.profile.init?.docs === undefined, p.unknown(["decisions", "file"]) and p.unknown(["core", "dir"]) — returning done: none([...notes, ...]) if any are invalid.

P2

4. P2 — src/floors.mjs (budgetsKept, coverageKept, coreKept, codeKept, protectedRead): gate failure messages under balanced/delegated still print the direct-mode MEANT hint instead of OUT(mode)
  ⚬ What is wrong and evidence: Under balanced or delegated mode, budgetsKept, coverageKept, coreKept, codeKept, and protectedRead (non-first) fail as gates, yet their messages still end with MEANT ("if it is meant (a folder moved, source retired), show it to the owner with the reason"), and axioms-changed ends with "check that a new decision row records the owner's words for this change". Unlike exemptionsKept and rolesKept (which use OUT(mode)), these messages tell the reader to do something that will not unblock the failing gate under balanced/delegated.
  ⚬ Fix: Use delegating(p) ? OUT(delegating(p)) : MEANT in those checks (keeping MEANT for protectedRead during a first onboarding where it is an aid), and include OUT(mode) on axioms-changed under balanced/delegated.
5. P2 — test/modes.test.mjs:243: first-onboarding test claims to verify floors 2 to 4, but never asserts floor 4 (coverage or roles), plus untested input forms
  ⚬ What is wrong and evidence: Test "a first onboarding under delegated mode compares floors 2 to 4 with the template as gates; floor 6 only reports" asserts only budgets (floor 2), exemptions (floor 3), and hidden (floor 6); it never asserts coverage or roles (floor 4). Because written reuses PROFILE's entries, reachable, and history (which differ from templateProfile("docs")), floor 4 would not even pass cleanly on written.
  ⚬ Uncovered input forms: modeLeft with partly superseded (... by D-7) on the base delegation and with baseline.state === "unusable"; sameBatchKept on a deleted base file, card.maxLines, budgets.maxLines, budgets.exempt, garden.exempt, and a relaxation held by both an owner row and an agent row; baseRefSound on a zero-commit repo with default origin/main under delegated; rolesKept when a role setting is removed.
  ⚬ Fix: Build written in the first-onboarding test from templateProfile("docs") (plus core, init, autonomy, history.base) and assert out.coverage and out.roles both when unchanged and when weakened; add tests for the uncovered input forms above.
6. P2 — src/floors.mjs:487-490 (reached in sameBatchKept): ignore matches node_modules, and budget lines skip asNamed case folding for agent files
  ⚬ What is wrong and evidence:
    1. line.set === "ignore" calls ignoredBy({ ignore: [line.now] }), which unconditionally adds ".git" and "node_modules" (src/check.mjs). If a repo tracks files under node_modules/ and edits one in the same batch as an unrelated agent-recorded ignore entry, reached falsely matches node_modules/... and fails same-batch-relaxed.
    2. For budgets, budgets.maxLines, budgets.maxChars, and budgets.exempt, reached uses makeMatcher(...) on file alone, whereas measures (src/check.mjs) matches [file, asNamed(file)]; a base agent file in wrong case (e.g. agents.md) edited alongside a **/AGENTS.md relaxation is missed.
  ⚬ Fix: Match ignore against only new Set([line.now]) (without .git/node_modules), and for budget lines match [file, asNamed(file)].some(matcher).
7. P2 — src/authority.mjs:199-217 (modeLeft) & src/relaxations.mjs (baseDelegations/heldAtBase): missing decisions invalid-setting guard, dropped baseline.decisionNotes, and non-current base landings
  ⚬ What is wrong and evidence:
    1. If decisions is invalid (e.g. invalid decisions.landedSection, causing usableProfile to drop decisions), modeLeft does not check p.unknown(["decisions"]) (unlike byRules and modeAuthorized) and emits mode-left-unowned instead of treating decisions as unknown (A6).
    2. modeLeft (src/authority.mjs:202) omits ...baseline.decisionNotes from notes (unlike byRules).
    3. baseDelegations calls heldAtBase, which does not verify that the landing target was a current, non-moving document (outside history, core, ignore, and init.replaced) at the base, so a base row that recorded() would not have treated as a delegation is still required to be superseded.
    4. Minor cleanup: src/authority.mjs:217 (const now = new Map([...paired].map(([row, old]) => [old, row]))) is redundant because pairs() already inserts both directions (paired.get(old) works directly).
  ⚬ Fix: Return a note in modeLeft when p.unknown(["decisions"]) is non-empty, include ...baseline.decisionNotes in notes, filter baseDelegations/heldAtBase to current non-moving documents of the base, and use paired.get(old).

P3

8. P3 — src/floors.mjs:403-405 (hidden / unreadMarkdown): unreadMarkdown inherits protectedRead's note wording
  ⚬ What is wrong and evidence: hidden() passes "whether a protected document is hidden from the checks" to against(), and both protectedRead and unreadMarkdown return result.notes. When a setting is invalid or the base profile is unusable, the unreadMarkdown row prints "so whether a protected document is hidden from the checks was not compared".
  ⚬ Fix: Use neutral wording in hidden() (e.g. "whether Markdown files are hidden from the checks") or tailor the note per row.

P1 or worse: 3
