# Review brief: W7, the floors made visible (docaxioms, branch w7-floors-visible, round 2)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w7-floors-visible at 965e636 (round-1 fixes in 965e636, on top of main dde76d7); the working tree is the commit and will not change while you read.

Read:
- The spec: research/design/principle-agreed.md section 1 (what direct may change) and section 2, item 10; research/design/mode-agreed.md section 3 (the base, floors 2 to 8, and which floors only report in a first onboarding or without a base) and section 8 (the floor 6 bullets: the git judgement in a scratch repository, and the walk); research/design/balanced-agreed.md section 3 (the `init.docs` lock) and section 4 (`history.base`).
- The W7 paragraph and its implementation bullets in research/design/modes-impl.md.
- src/floors.mjs, all of it (new).
- In src/check.mjs: the six new aid entries in `CHECKS` (after "a difference from the template …"); `project()` (how `all`, `unknown`, `baseline`, `at` are made); `baseDocuments`, `ignoredBy`, `logFiles`, `reachableFrom`, `resolveTarget`.
- src/relaxations.mjs: `looserCaps`, `looserBudgets`, `differences`, `baseline`.
- src/baseline.mjs: `readBaseline` (states, `files` now listed once, `read`, the new `readListed`), `resolveBase`.
- src/git.mjs: `git` (the new `input`), `LOCAL`.
- src/manage.mjs: `AXIOMS`, `CORE_SOURCE`, `coreRecord`, `templateProfile`.
- src/onboarding.md section 7 (the new paragraph); test/floors.test.mjs.

## Round 1 and what changed
Read research/design/pi-w7-1.md and research/design/gemini-w7-1.md, and `git diff 2fb1494 965e636`. Fixed: floor 6's P no longer holds logs as such (mode-agreed §3 item 6 does not list them), so a base file made a log is named only when it is in P; any failure of the scratch repository, building it or any `check-ignore`, reruns floor 6 with nothing excluded and a note, and any other error stays an error; the show-prefix keeps spaces; floors 4 and 8 stop only for an invalid setting they read; `init.docs` is compared as the folder the template is made for (written, or inferred as `relaxations.baseline()` does); a pin at the same SemVer precedence counts as the same version; duplicate base values are named once; an exempt member is written as `added`; the base tree is listed once per baseline, `readListed` skips the existence probe, and the `.gitignore` files are written by one `checkout-index`; onboarding §7 reworded.
Not changed: Pi's P1 (a folder rule in the base's `.gitignore` not hiding new files inside it) does not reproduce: `git check-ignore` matches a path under an ignored folder, existing or not, even when the folder holds tracked files (git 2.54); the tests now hold it ("a folder the base's .gitignore ignored …", and the subfolder fixture). The limits Pi listed are written in modes-impl as limits.

## Decided (not findings)
- Every floor here is an aid in every mode; nothing changes an exit code of plain `check` or `onboard`. Gates by mode come in W12, on top of these functions.
- Floor 3 is N's (W6); not repeated here.
- A legitimate change (a folder moved, source retired) is named too, for a person to read with its reason; that is the spec, not a false positive.
- A first onboarding or a base profile that is not usable: floors 2, 4, 7 and 8 only note. Floor 6 in a first onboarding uses the template as the base's profile (mode-agreed §3 "首次接入对照模板"); with an unusable base profile it only notes.
- Floor 5 reads `history.base` by git's syntax as balanced-agreed §4 writes it, with or without git; "does not resolve" is reported only for a value other than the default `origin/main` (written or not), in a repository with commits, when `readBaseline` gives no base.
- Floor 6 is machine-independent on purpose: the exclusion set never reads this machine's exclude files, so a folder only they ignore is walked and reported; the project is to write it into `.gitignore`.
- Floor 4 coverage is measured on the base tree only; files new in this batch do not count.
- Do not propose inferring more than the spec asks (whether two values cover the same files beyond what is measured on the base tree, whether a change is looser, where a file went): W4 and W5 showed each such inference brings the next counterexample. Report a false positive of an aid as a limit instead.

## What to look for
- A weakening floor 2, 4, 5, 6, 7 or 8 lists that no aid names; or an aid naming what is not a weakening and not a legitimate change either (for example an `update` moving the version forward, a setting written another way that the checks read the same, a first onboarding's initial values).
- Floor 6: P or the exclusion set computed wrong (base side, current side, union with both profiles, roles, logs, agent files in any case, init's new names); the scratch repository touching the project's repository (index, work trees, config), reading this machine's exclude files, leaving its temporary folder behind, or failing on a project in a subfolder, a worktree, a submodule, a repository with alternates or SHA-256 objects; the walk entering what it must not, or missing what it must enter.
- A6: an invalid setting, a base that cannot be read, or a git error taken as absent or as a pass; anything ordinary that makes a check throw (an error fails even `--report`).
- The import cycle check.mjs ↔ floors.mjs (and relaxations.mjs, manage.mjs) failing for some entry module.
- Cost: a git call or a file read per file where one call would do, on a large repository.
- Messages, the W7 note or the onboarding guide saying something untrue.

List all findings in one pass, including any a round-1 fix brought in.

## Severity and output
- P0: data loss or security.
- P1: wrong behaviour in ordinary use.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
