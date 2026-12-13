# Review brief: npm publishing by OIDC (docaxioms, branch release-oidc, round 2, narrow)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch release-oidc; the working tree is the commit. Review only what round 2's commit (the last one) changed in .github/workflows/release.yml and docs/decisions.md (AD-29), and whether it closes round 1's P1s (research/design/codex-release-oidc-1.md, research/design/pi-release-oidc-1.md) without opening new ones.

Round 2 changed: the main-only guard compares `$GITHUB_REF` in the shell (codex P1; Pi doubted it is reachable, but the shell comparison only narrows); the check guard reads the newest `check.yml` run on a push to main for the commit and requires its conclusion to be `success` (both reviewers' P1, Pi's form); "no npm token is kept anywhere" narrowed to "in the repository or the workflow" (Pi P2-4), in the workflow comment and AD-29, and AD-29 says what the check guard now checks.

Not taken (P2 that would add checks the owner did not ask for): refusing `latest` for a prerelease, a floor on the npm version. P3s not taken.

Scale: P1 is the workflow staging what it should not (another version, a branch other than main, a commit whose check on main did not pass), needing a token, failing to stage in ordinary use, or an untrue sentence in AD-29. Not P1: further hardening, wording.

For each finding: severity, file:line, what is wrong and the evidence, a fix. End with one line: "P1 or worse: N".
