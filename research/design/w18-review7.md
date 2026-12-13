# W18 · Design D · Round 7 (last)

Repo: /Users/rexxin/Development/docaxioms, branch w18-hooks. Review the whole W18 package as it stands: `git diff main...HEAD` (code: src/hooks.mjs, bin/docaxioms.mjs `hooks`, src/git.mjs; tests: test/hooks.test.mjs; text: src/onboarding.md step 8, README.md, docs/decisions.md AD-27/AD-28, research/design/modes-impl.md W18). The working tree is the commit and will not change while you read. Your tools cannot write; do not try to build, test or create temporary folders; read the code and compute in memory.

This is the last round: the owner stops after it whatever it finds. Rounds 4–6 (research/design/codex-w18-4.md to codex-w18-6.md, pi-w18-4.md, pi-w18-5.md) kept finding P1s in edge cases built by hand; the owner then removed what those rounds had added beyond the ask (advice about hooks this command made, handling of folder names ending in a line break and of a linked docaxioms.json) and made the install compare git's whole configuration before and after writing.

## Owner's decisions (not findings)
- AD-28, after codex, Pi and agy all recommended it (research/design/w18-design1.md and the three answers): `docaxioms hooks` writes `pre-commit` and `pre-push` into git's own hooks folder (the common git dir's `hooks`), untracked, and changes no git setting. It replaces the tracked `.githooks` + `core.hooksPath` of mode-agreed §4. AD-26 (direct: ask the owner once, yes by default) and AD-27 (a command installs) stand.
- It changes nothing, exit 0, with the line `hooks not installed: this repository has its own hooks or hooks setting` and reasons, when: this work tree's effective `core.hooksPath` is set (any value); the folder is a link or not a folder; a link in it leads to nothing; a file whose name equals `pre-commit` or `pre-push` ignoring case is there and is not this command's (regular, not a link, executable for this user, our exact bytes). Other hooks in the folder are installed beside, untouched.
- A hook in a work tree without the project's `docaxioms.json` skips the check with a note on stderr and exits 0.
- The guarantee is codex's first reading: the command does not change how git finds hooks and does not touch hooks already in the destination folder. Out of scope: hooks or scripts elsewhere that change behaviour when a file appears; configuration from the environment or `-c`; another process changing files between inspection and write; another work tree whose own `core.hooksPath` points elsewhere simply does not run these hooks.
- A sentence stricter than the code is not P1.

- Round 5 and 6 (owner): known limits, recorded in modes-impl W18, not to be reported: includes that become live later or through links; a project folder name ending in a line break; a docaxioms.json that is a link to elsewhere; anything that needs files, links or settings placed by hand inside `.git`.

## Severity scale (owner, binding for this round)
- P1: wrong in ordinary use: a normal repository, normal names, normal git setup, normal steps an owner or agent takes; or a sentence in the guide or README that an agent following it ends in a failure or a wrong record; or data loss.
- Not P1: inputs built by hand (crafted .git contents, odd file names, contrived links or configs), races, wording stricter or looser than the code without a wrong action following. Report them as P2/P3 if at all, briefly.

## What to report
All findings at all levels in one pass, P1 first, each with file:line, a concrete ordinary-use scenario for any P1, and a fix that removes or narrows rather than adds. Say what you checked and what you could not. End with one line: `P1 or worse: <n>`. Your final reply must be the whole report.
