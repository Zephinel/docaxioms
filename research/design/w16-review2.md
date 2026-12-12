# Review brief: W16, `onboard` suggestions (docaxioms, branch w16-onboard-suggestions, round 2)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w16-onboard-suggestions on top of main 1dca5ab; the working tree is commit 797b834 and will not change while you read. The change is `git diff main`; round 1's fixes are `git diff 0108657`: src/onboard.mjs (the suggestion steps and their wiring into `onboard()`), src/relaxations.mjs (`stricter`), src/markdown.mjs (`htmlLinkSites`), src/check.mjs (`isSourceFile` exported), src/manage.mjs (`replaceable`), bin/docaxioms.mjs (two printed sections), test/suggestions.test.mjs (new), src/onboarding.md, README.md, and the W16 note.

Spec: item 4 of "接入链收尾" in research/迭代方案.md (section 二) and its §七.3, and the W16 paragraph of research/design/modes-impl.md with its "实现（2026-12-12）" note, which states every rule implemented. The three parts: profile values worked out from the repository (extensions, commands, path prefixes, base, entries); links in other current documents to replaced paths and HTML links init did not rewrite (A2); "enabled project settings", the settings stricter than the template. None changes the exit code. The "inline code that looks like a command" hint is out on purpose (A7, M2).

## Decided (not findings)
- The design scale: these are suggestions, read only. Each inference is the narrow rule the W16 note writes, and its limits are stated there: commands only from npm scripts and make files at the root; the base only from git's `refs/remotes/origin/HEAD`; extensions only from the common-source table the wiring aid already uses; links to a replaced path only while that file is not retired. Do not propose wider inference (other package managers, guessing a base from branch names, languages outside the table, guessing whether a link means the template): the owner's rule is to state a false positive or a miss of a suggestion as a known limit, not to add inference the spec does not ask for. A rule that gives a wrong value inside its own stated scope is a finding.
- Suggesting an entry that, once taken, shows under "owner to confirm" is intended; the message says so.
- `enabled` is the other side of `differences`: what only makes a check stricter. What loosens stays in "owner to confirm".
- GUIDE, templates and the core are W17; do not report them missing.

## Round 1 and what changed
Round 1's reports are research/design/pi-w16-1.md and research/design/codex-w16-1.md. Every finding was fixed except two, declined with reasons (not findings unless the reason is wrong):
- Pi 4 (lower-case the suggested ending): the checks match `codeExtensions` by the end of the name as written (`p.code`, `endsWith`), so `.py` does not read `A.PY`; the ending is offered as the files spell it, and a test holds it.
- Pi 11, first half (suggest `pkg/agents.md` as an entry): an AGENTS.md in other letters fails as `agent-file-name` until renamed; only the name a tool looks for is suggested.
Fixed by cause: the npm and make inferences are separate steps, and the npm one needs a rule that reads the `scripts` key; `stricter` needs non-empty `evolutionary.phrases`, a value other than the template's (also `research.openUntil`) and a budget rule with a cap; the CLI labels each enabled line `enabled: `, prints both counts at 0 and `unknown` when enabled is null; `onboard()` keeps `suggestions: []` and `enabled: null` with a note when the project cannot be read; the template's settings are read only as needed (`init.docs`, else `decisions.file` and `core.dir`); link reminders say the rename in the past tense (any state but retired), trim HTML URL spaces, are sorted by file and line, and carry `line`; paths are de-duplicated against a conflicted index; the folder holding a nested core is not a prefix; the guide's wording. Tests were added for each, and each new test fails on 0108657 where it tests a fix.

Look first at the fixes themselves and at what they could have broken, then sweep again as below.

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
