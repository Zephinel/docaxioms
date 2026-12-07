Review of W8 (check --require-base) on w8-require-base (18a1822 + 08cdb58): no P0 or P1 findings, 2 P2 findings, 1 P3 finding.

Findings

1. P2 — test/require-base.test.mjs:147-169 (untested p.baseline() branch in BASES)
  - Input: A shallow clone (--depth 1) where origin/main equals HEAD (so findBase returns { base, ref: "origin/main", degraded: null }), and docaxioms.json at origin/main is unusable (so readBaseline returns state: "unusable" with degraded: "...does not have all of the base's history...").
  - Wrong result: None of the tests in test/require-base.test.mjs exercises BASES taking history.base from p.baseline() instead of p.baseCommit(ref) (the shallow test at :147 fails inside findBase itself). Changing src/check.mjs:1353 from ref === p.baseRef() ? p.baseline() : p.baseCommit(ref) to p.baseCommit(ref) would still pass the entire test suite.
  - Fix: Add a test in test/require-base.test.mjs cloning --depth 1 over a commit with a valid profile followed by a commit with an invalid docaxioms.json, and assert that check(shallow, profile, { requireBase: true }) fails on the --require-base row with /does not have all of the base's history/.
2. P2 — src/check.mjs:1359-1362 (checked count omits invalid codeToDocs)
  - Input: check(root, { entries: ["README.md"], history: { dir: "old", banner: "OLD", erratum: "## E ", base: 7 }, codeToDocs: [{ code: "src/**", docs: "README.md", base: "" }] }, { requireBase: true }) (or any profile with invalid codeToDocs).
  - Wrong result: BASES evaluates both history.base (in named) and codeToDocs validity (pushing a second base-degraded finding), but returns checked: named.size (1), leaving checked smaller than the number of items inspected (and smaller than findings.length when history.base also fails).
  - Fix: Compute const badCodeToDocs = p.unknown(["codeToDocs"]).length > 0 once and return checked: named.size + (badCodeToDocs ? 1 : 0).
3. P3 — README.md:26 (command table omits --require-base)
  - Input: A reader scanning the CLI command summary table in README.md.
  - Wrong result: The check row lists --strict-aids and --report (and the paragraph below lists --root and --json), while --require-base appears only in prose under "Run the check" (README.md:51).
  - Fix: Add --require-base briefly to the check row in README.md:26 (the file is well under its 150-line / 8000-char budget in docaxioms.json).

Checked

- Specs and plan: research/design/mode-agreed.md (§3, §4), research/design/balanced-agreed.md (§4), research/design/modes-impl.md (W5 and W8 notes).
- Baseline resolution: src/baseline.mjs (findBase, readBaseline, edgesBelow). Verified findBase matches the previous readBaseline states, messages, and shallow merge-base rule; verified edgesBelow(root, [base]) is equivalent to filtering edgesBelow(root, ["HEAD", ref]) by isAncestor(root, edge, base) because base is an ancestor of both HEAD and ref.
- Check engine and callers: src/check.mjs, src/floors.mjs, src/relaxations.mjs, src/governance.mjs, src/profile.mjs, src/git.mjs, bin/docaxioms.mjs. Verified no remaining resolveBase callers, all base-comparing checks route through findBase, BASES deduplicates by ref in stable order with accurate codeToDocs[i] indices, and errors surface in errors rather than passing.
- Docs and tests: README.md, src/onboarding.md, test/require-base.test.mjs, test/check.test.mjs, test/findings.test.mjs, test/baseline.test.mjs.

Could not check

- Per the read-only brief, no build, tests, or docaxioms check runs were executed (only an initial git status, branch and log). Runtime test outcomes are inferred by reading the code.

P1 or worse: 0
