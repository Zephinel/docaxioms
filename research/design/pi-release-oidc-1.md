# Review — npm trusted publishing by OIDC, round 1 (docaxioms, branch `release-oidc`)

## What I read and what I checked

`.github/workflows/release.yml` (60 lines, whole file), `.github/workflows/check.yml` (whole), `README.md` (whole), `docs/decisions.md` (header + rows AD-1…AD-29), `package.json`, `package-lock.json` (root version), `docaxioms.json`, the repo 自己的 `src/check.mjs` path/command gates, and the already-present round-1 record `research/design/codex-release-oidc-1.md`.

Verified and clean:
- Permissions are the minimum: `contents: read` (checkout), `actions: read` (`gh run list`), `id-token: write` (OIDC), with `permissions: {}` at the top — release.yml:18,28-31.
- No npm credential is configured or needed; `setup-node` is called without `registry-url`, so no `.npmrc` with a fake `_authToken` is written (release.yml:40-42, 59).
- Dispatch inputs are required strings and reach the shell only through `env:` (release.yml:8-16,45,57), so no expression injection.
- Version guard is exact and fails closed (release.yml:43-48); `package-lock.json:3,9` matches `package.json:3`, so `npm ci` in check.yml stays consistent.
- `if: github.ref != 'refs/heads/main'` is valid YAML (plain scalar, quotes mid-scalar) and, when false, skips the step — no trap there (release.yml:34).
- `check.yml:2-6` does run on `pull_request` and on push to `main`; `--workflow check.yml` names an existing file; `--jq length` over `--json databaseId` yields a count; a `gh` failure aborts the step through `bash -e` on the assignment (release.yml:53).
- The new text trips none of this repo's blocking checks: `pathPrefixes` (docaxioms.json:19-25) has no `.github/`, and `commands` is `npm run ` only (docaxioms.json:27-33), so neither `release` nor `package.json` in backticks is read as a path or a command. AD-29's anchor `#work-on-docaxioms` exists exactly once (README.md:78), the row has all six cells, `active`, `owner`, date 2026-12-13, and README cites an id that exists.
- No build, no lifecycle script: `files` covers the tarball (package.json:26-33), and there is no `prepare`/`prepack`, so publishing without `npm ci` is sound.

What I could not check, and you should not read the findings as covering it:
- **The model workflow** at `/Users/rexxin/Development/pi-lot-pack/public/.github/workflows/release.yml`: the harness refused the read (outside the permitted folders). AD-29's "as in the owner's other project" is therefore **unverified**.
- **Nothing ran**: no `git diff`, no `wc`, no `gh`, no `npm`, no tests. So the README character count, the runner's npm version, and the actual `gh`/`npm` flag and subcommand support below are reasoned from knowledge of those CLIs, not observed.
- The npm side (trusted-publisher registration, the exact UI label for staged versions, whether approval needs an OTP, whether provenance is automatic) is outside the repository and unverified.
- I cannot diff, so I cannot say *which* two sentences README lost.

## P1

### P1-1 — `release.yml:53`: the guard proves "some check.yml run on this SHA succeeded", not "the check passed on this commit"

`passed=$(gh run list … --workflow check.yml --commit "$GITHUB_SHA" --status success …)` filters by `head_sha` and status only. There is no `--event` and no `--branch`, and `--status success` matches *any* run for that SHA, oldest included.

Two ways that let an unpassed commit through:
1. **Pull-request run.** For `pull_request` events the run's `head_sha` is the PR head commit (`check.yml:2-6` triggers on PRs too). With "Rebase and merge" on an already-up-to-date branch, main fast-forwards to exactly that head commit — so a commit now on main already carries a successful `check.yml` run from the PR context. The merge is followed immediately by the release dispatch (the ordinary case): main's own push run for that SHA is still `queued`, the guard sees the PR success, and the version is staged before main's check has said anything.
2. **Any older success.** `--status success` never looks at the newest run's conclusion, so a success earlier in the SHA's history satisfies the guard even when the latest run concluded `failure` or `cancelled`.

This matters in *this* repo specifically, not just in theory: README.md:58 states that on the base branch the comparison base is HEAD, "so they compare nothing committed: they hold on pull requests" — the PR run and the main run are demonstrably different checks. So a passing PR run does not establish that the push run on main passes, and AD-29:34 ("it checks that the check passed on that commit") and the step's own name overstate what the query proves. By the brief's scale this is a commit whose check did not pass being publishable → P1, even though the window is narrow (typical "merge commit"/"squash" merges mint a new SHA and dodge it).

Fix — require the newest *push* run on `main` for the exact SHA, and read its conclusion:

```yaml
      - name: The check passed on this commit
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          conclusion=$(gh run list --repo "$GITHUB_REPOSITORY" --workflow check.yml \
            --event push --branch main --commit "$GITHUB_SHA" --limit 1 \
            --json conclusion --jq '.[0].conclusion // "none"')
          if [ "$conclusion" != success ]; then
            echo "::error::check has not passed on main for $GITHUB_SHA ($conclusion)"
            exit 1
          fi
```

(`gh` failing still aborts through `bash -e`; `// "none"` covers "no push run yet".)

## P2

### P2-1 — `release.yml:13-16,43-48,59`: the tag is never tied to the version, and the description invites the one dangerous pair

`tag` is a free string described as "such as alpha or latest" (release.yml:14), and the version guard compares only `version`. `package.json:3` is `0.1.0-alpha.2`, a prerelease. npm moves whatever dist-tag is given when the staged version is approved, so a maintainer typing `latest` out of habit puts the alpha build where `npm install docaxioms` resolves — for every user, silently, with no step objecting. Nothing downstream catches this: the approval at npm approves the staged version, not its tag.

Fix (three lines, before the version check or after it):

```sh
case "$VERSION" in
  *-*) [ "$TAG" = latest ] && { echo "::error::$VERSION is a prerelease; use a tag such as alpha"; exit 1; } ;;
esac
```

or require `TAG` to equal the preid (the part after `-`, up to the dot) for prereleases.

### P2-2 — `release.yml:39-42`: nothing asserts that the npm bundled with the runner can `stage`

The comment claims "This Node's npm can stage", but no step prints or floors the npm version. Staged publishing is a recent npm capability (the round-1 record in the tree cites npm ≥ 11.15.0; I could not open the docs to confirm the number), and the job depends on whatever npm the newest Node 24 patch ships. Failure mode is a red last step, not a wrong publish, so this is not P1 — but it is "fails in ordinary use" the first time, and after the checkout and the two guards have already run, which reads like a workflow bug rather than a toolchain one.

Fix: `npm --version` in the Stage step's log and, if the owner wants it deterministic, `npm install -g npm@latest` (or a pinned `npm@^11`) just before staging. Also state the floor in release.yml:39's comment.

### P2-3 — `README.md:87`: the 8000-character budget is unmeasured, and may now be exceeded

`docaxioms.json:41-44` caps README at 8000 characters; this repo's own records put it at 7999/8000 immediately before this change (`research/design/w17-review1.md:14`, `w18-review3.md:18`), i.e. exactly one character of headroom. The change adds a sentence to README.md:87 and is said to trim two; I have no shell to count. If it is over, nothing blocks: AD-7 makes `budgets` a report, and `npm run check` ends in `check --report`, so CI stays green and the overage is one line in a report nobody must read.

Fix: run `node bin/docaxioms.mjs check --report` and paste the `budgets` line into the change record; trim README.md:87 by the amount shown (the P3-2 fix below adds characters back, so do the count after it).

### P2-4 — `docs/decisions.md:34` and `release.yml:2`: "no npm token is kept anywhere" claims more than this change establishes

The row's own aside says publishing was "until now from the maintainer's machine with an npm login", and the workflow comment repeats "no npm token is kept anywhere". This change removes nothing from the maintainer's machine: the old login — and any granular token written to `~/.npmrc`, or kept as a repository secret — survives it. If that credential still exists, the sentence is untrue, and by the brief's scale an untrue decision row is P1; I simply cannot see whether it was revoked, so I report it as P2 with that escalation condition.

Fix: scope the claim — "no npm token is kept in the repository or the workflow" — and, if the earlier login was revoked, add that to the row so the sentence stays true; if it was not, revoke it or drop the claim (release.yml:2 likewise).

## P3

### P3-1 — `release.yml:60`: the summary says less than it could, and points at a page's front door

`echo "Staged. Approve it under **Staged Packages** on [npmjs.com](https://www.npmjs.com)."`. Three small costs: the link goes to the site root rather than the package page; "**Staged Packages**" is a UI label I could not verify against npm's current site (the record in the tree asserts it is correct; I cannot confirm); and the text carries neither version nor tag, so two staged versions produce identical summaries.

Fix: `echo "Staged ${{ inputs.version }} as ${{ inputs.tag }}. Approve it at https://www.npmjs.com/package/docaxioms, with two-factor authentication."`

### P3-2 — `README.md:87`: the landing AD-29 points to does not show what AD-29 decided

AD-29 records four operative facts — from `main`, version in `package.json` plus a tag, it *only* stages, approval with 2FA — and its Landing is README.md:87. The sentence there says only "by npm's trusted publishing; the maintainer approves each at npm". A maintainer who follows the landing learns neither that the dispatch must come from `main` (release.yml:33-37) nor that a dispatch does not publish. Nothing is false; the landing just does not land on the decision.

Fix, at the budget's expense: "Releases: the `release` workflow, run from `main` with the version and an npm tag; it only stages, and the maintainer approves each at npm (AD-29)."

## Disagreement with the round-1 record already in the tree

`research/design/codex-release-oidc-1.md` reports **2 P1**. I confirm its second (my P1-1) but not its first, so this round should not spend a change on it:

- **"The main-only guard accepts differently capitalized branches" is not reachable.** GitHub compares expression strings case-insensitively (true), but GitHub also refuses to create a branch whose name differs from an existing one only in case, so `refs/heads/Main` cannot coexist with `refs/heads/main`. No other ref string can compare equal to `refs/heads/main` ignoring case (`refs/tags/…` differs before the name). If the repo's default branch were `Main`, then `Main` *is* main and passing is correct. I flag the premise as reasoned, not tested here; if the owner knows GitHub would accept both branches, codex's finding stands and the shell comparison in its fix is a safe one-liner anyway.
- **Its fix for the confirmed finding is incomplete.** `--event push --branch main` (codex, release.yml:53 fix) narrows the run set but keeps `--status success`, which still accepts an older success over a newer failure. Read the newest push run's `conclusion`, as in my P1-1 fix.

P1 or worse: 1
