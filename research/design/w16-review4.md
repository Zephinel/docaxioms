# Review brief: W16, `onboard` suggestions (docaxioms, branch w16-onboard-suggestions, round 4)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w16-onboard-suggestions on top of main 1dca5ab; the working tree is commit 5b5c3dd plus this brief and will not change while you read. The change is `git diff main`; round 1's fixes are `git diff 0108657 797b834`, round 2's `git diff 797b834 8a426b2`, round 3's `git diff 8a426b2 5b5c3dd`: src/onboard.mjs (the suggestion steps and their wiring into `onboard()`), src/relaxations.mjs (`stricter`), src/markdown.mjs (`htmlLinkSites`), src/check.mjs (`isSourceFile` exported), src/manage.mjs (`replaceable`), bin/docaxioms.mjs (two printed sections), test/suggestions.test.mjs (new), src/onboarding.md, README.md, and the W16 note.

Spec: item 4 of "接入链收尾" in research/迭代方案.md (section 二) and its §七.3, and the W16 paragraph of research/design/modes-impl.md with its "实现（2026-12-12）" note, which states every rule implemented. The three parts: profile values worked out from the repository (extensions, commands, path prefixes, base, entries); links in other current documents to replaced paths and HTML links init did not rewrite (A2); "enabled project settings", the settings stricter than the template. None changes the exit code. The "inline code that looks like a command" hint is out on purpose (A7, M2).

## Decided (not findings)
- The design scale: these are suggestions, read only. Each inference is the narrow rule the W16 note writes, and its limits are stated there: commands only from npm scripts and make files at the root; the base only from git's `refs/remotes/origin/HEAD`; extensions only from the common-source table the wiring aid already uses; links to a replaced path only while that file is not retired. Do not propose wider inference (other package managers, guessing a base from branch names, languages outside the table, guessing whether a link means the template): the owner's rule is to state a false positive or a miss of a suggestion as a known limit, not to add inference the spec does not ask for. A rule that gives a wrong value inside its own stated scope is a finding.
- Suggesting an entry that, once taken, shows under "owner to confirm" is intended; the message says so.
- `enabled` is the other side of `differences`: what only makes a check stricter. What loosens stays in "owner to confirm".
- GUIDE, templates and the core are W17; do not report them missing.

## Rounds 1 to 3
Reports: research/design/{pi,codex}-w16-{1,2,3}.md. The W16 note records each round's changes and what was declined with reasons (not findings unless a reason is wrong).

Decided in round 3 (the owner's design scale, not a finding): the suggestion steps compare paths as written, never as the files they are on disk. Round 2 and round 3 each found a wrong result from matching by disk identity (two recorded paths made one file; a template path made a link to a document), so that inference is dropped, not patched again. A link that reaches a replaced file through another path (a symbolic link, other letters) is not listed: a stated limit, in the W16 note and the guide. Do not propose matching by disk identity, inode or case folding again.

Round 3 also fixed: an entry is suggested only when the folder on disk spells it `AGENTS.md` too; budget `files` and `exempt` compare as sets; without `core.dir`, the four steps that leave out the core give a note; guide wording (the template a replaced path now leads to; the enabled list is "such as").

This is the last round unless a wrong result remains: report a P1 only for a wrong result or a stated rule not met; list P2 and P3 briefly, and test gaps only for round 3's fixes.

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
