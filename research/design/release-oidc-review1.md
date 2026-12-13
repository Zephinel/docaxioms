# Review brief: npm publishing by OIDC trusted publishing (docaxioms, branch release-oidc, round 1)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch release-oidc on top of main; the working tree is the commit. The change: .github/workflows/release.yml (new), README.md ("Work on docaxioms": one sentence, two trimmed to stay within its 8000-character budget), docs/decisions.md (row AD-29).

The owner asked to publish to npm by OIDC (npm trusted publishing), as the owner's other project does. Its workflow, the model followed here, is at /Users/rexxin/Development/pi-lot-pack/public/.github/workflows/release.yml (several packages, a build script; docaxioms is one package with no build). Until now docaxioms was published from the maintainer's machine. The npm side (registering this repository and workflow as the package's trusted publisher, and approving each staged version with two-factor authentication) is done by the owner at npmjs.com and is not in the repository.

## Scale
- P1: the workflow would publish something it should not (another version, from a branch other than main, a commit whose check did not pass), keep or need a token, fail to stage in ordinary use, or the README or decision row says something untrue.
- Not P1: hardening the owner did not ask for (pinning actions by hash beyond what check.yml does, provenance options), wording.

## What to look for
- Does each step do what its name says? Inputs, permissions (only what OIDC and `gh run list` need), the main-only guard, the version guard, the check-passed guard (check.yml runs on pull requests and on push to main), `npm stage publish . --tag` (Node 24's npm), the step summary.
- README and AD-29 against the workflow.

List all findings in one pass. P0 data loss or security; P1 as above; P2 unclear in a way a reader could act wrongly on; P3 wording. For each: severity, file:line, what is wrong and the evidence, a fix. End with one line: "P1 or worse: N".
