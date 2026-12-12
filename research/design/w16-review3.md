# Review brief: W16, `onboard` suggestions (docaxioms, branch w16-onboard-suggestions, round 3)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w16-onboard-suggestions on top of main 1dca5ab; the working tree is commit 8a426b2 plus this brief and will not change while you read. The change is `git diff main`; round 1's fixes are `git diff 0108657 797b834`, round 2's `git diff 797b834 8a426b2`: src/onboard.mjs (the suggestion steps and their wiring into `onboard()`), src/relaxations.mjs (`stricter`), src/markdown.mjs (`htmlLinkSites`), src/check.mjs (`isSourceFile` exported), src/manage.mjs (`replaceable`), bin/docaxioms.mjs (two printed sections), test/suggestions.test.mjs (new), src/onboarding.md, README.md, and the W16 note.

Spec: item 4 of "接入链收尾" in research/迭代方案.md (section 二) and its §七.3, and the W16 paragraph of research/design/modes-impl.md with its "实现（2026-12-12）" note, which states every rule implemented. The three parts: profile values worked out from the repository (extensions, commands, path prefixes, base, entries); links in other current documents to replaced paths and HTML links init did not rewrite (A2); "enabled project settings", the settings stricter than the template. None changes the exit code. The "inline code that looks like a command" hint is out on purpose (A7, M2).

## Decided (not findings)
- The design scale: these are suggestions, read only. Each inference is the narrow rule the W16 note writes, and its limits are stated there: commands only from npm scripts and make files at the root; the base only from git's `refs/remotes/origin/HEAD`; extensions only from the common-source table the wiring aid already uses; links to a replaced path only while that file is not retired. Do not propose wider inference (other package managers, guessing a base from branch names, languages outside the table, guessing whether a link means the template): the owner's rule is to state a false positive or a miss of a suggestion as a known limit, not to add inference the spec does not ask for. A rule that gives a wrong value inside its own stated scope is a finding.
- Suggesting an entry that, once taken, shows under "owner to confirm" is intended; the message says so.
- `enabled` is the other side of `differences`: what only makes a check stricter. What loosens stays in "owner to confirm".
- GUIDE, templates and the core are W17; do not report them missing.

## Rounds 1 and 2
Reports: research/design/pi-w16-1.md, codex-w16-1.md, pi-w16-2.md, codex-w16-2.md. The W16 note records what each round changed and what was declined with reasons (not findings unless a reason is wrong): the ending offered as the files spell it (Pi 1-4), only `AGENTS.md` in that spelling as an entry (Pi 1-11), and command rules with two sources (Pi 2-4: the profile check allows one source per rule, so such a rule never reaches the step).

Round 2 fixed: the pair a link names is found by its recorded path first, then by the file on disk only when exactly one pair is that file (two recorded paths made one file, such as a `CLAUDE.md` turned into a link to `AGENTS.md`, keep their own reminders; a link to a retired pair's path names no other pair); Markdown images are not links; `package.json` is parsed before a rule is looked for, and valid JSON with no scripts object gives no note; the make message no longer claims targets; the base message says what a missing `history` role needs; `enabled` decides its template settings from the valid profile (a null `init.docs` is absent), treats an empty `exempt` as none, and lists a template garden exemption taken away; the CLI prints each suggestion on one line (`\n` shown). Notes and lines of other, older checks that print a raw value are out of scope.

Look first at round 2's fixes and what they could have broken, then sweep again as below. This is meant to be the last round: report only what is a wrong result or a stated rule not met, plus test gaps for round 2's fixes; P3 wording only if it misleads.

## What to look for
- Any path by which a suggestion or `enabled` changes the exit code, or lands in `failing`; any step that throws out of `onboard()`.
- Each rule against its own text in the W16 note: wrong value, a missed case inside its scope, a case listed that should not be (core, history, ignored files, a dot folder, a file git ignores, a submodule, a link, a file name in other letters).
- An invalid setting: does every step that reads it say "not worked out" and suggest nothing, and do the others still run? A setting a step reads but does not name.
- Links to replaced paths: Markdown and HTML (`href`, `src`), anchors, queries, folders, `./`, absolute `/` paths, links in code (must not count), records (log, old decision rows), the templates themselves, a pair retired, unread or gone, the root `CLAUDE.md`. Line numbers of HTML that spans lines or sits in a quote or a list.
- `stricter`: caps, budgets with shared and new patterns, exemptions, rules equal to the template's, values written in another key order.
- The printed output: order of the parts as §七.3 lists them, wording, and that nothing prints as a line to copy into a docaxioms-allow block.
- A test that does not hold what its name says, or a rule in the W16 note with no test.
- Docs: onboarding.md and README say what the code does.

List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, or a wrong result.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
