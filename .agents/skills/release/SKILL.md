---
name: release
description: Release a version of docaxioms - stage it for npm, wait for the maintainer's approval, check what npm serves, then tag the commit, create the GitHub release and record it in docs/log.md. Use when the owner asks to release or publish docaxioms, to finish a release that was started, or to check whether GitHub and npm agree. - 发布, 发版, 发一版, 发到 npm, 打 tag, 补 release
---

# Release docaxioms

Release only when the owner asks for it. That request covers every step here except the approval at npm and moving `latest`. If the question is only whether GitHub and npm agree, do steps 1 and 5 for the newest version on npm, change nothing, and report.

A version is public once the maintainer approves it at npm. Only then does it get a tag and a GitHub release, so a release tag always names a published version (AD-47).

Shell variables do not outlive one command call in most agents: set `V` (such as `0.1.0-alpha.6`), `TAG` and the others again in each call. Run `npm run check` before each commit. Name no agent as author or co-author, in commits, tags, pull requests or notes.

## 1. Find where the release stands

```bash
git fetch origin --tags && git status -sb
git show origin/main:package.json | grep '"version"'
git log --oneline origin/main..dev
npm view docaxioms versions dist-tags --json
git ls-remote --tags origin
gh release list
gh pr list
gh run list --workflow release.yml --limit 10 --json databaseId,headSha,status,conclusion,createdAt
```

Continue what is already there: a local change, a branch or an open pull request that raises the version or records the release, or a run that has not ended. The job of a run names its version and npm tag: `gh run view <databaseId> --json jobs --jq '.jobs[].name'`.

First finish a version that is on npm without a tag or a GitHub release: steps 5 to 7. Leave out `0.0.0-stage`, a placeholder that names no commit, and the older versions that have only a tag (AD-47). Then look at the version on main:

| The version on main | Go to |
|---|---|
| is not on npm, and no run staged it | step 3 |
| is not on npm, and a run staged it | step 4 |
| is on npm, and `docs/log.md` does not say so | step 5, then step 7 |
| is released, and the package changed since its tag (or `origin/main..dev` has changes to release) | step 2 |
| is released, and neither `main` nor `dev` changed the package | nothing to release: say so |

This shows whether the package changed. It reads from `package.json` which files the package holds:

```bash
git diff --stat "v$V" origin/main -- package.json $(git show origin/main:package.json | node -p 'JSON.parse(require("fs").readFileSync(0)).files.join(" ")')
```

## 2. Raise the version

A published version number is never used again (AD-39). Day-to-day work integrates on `dev`. Do not open a pull request directly from `dev` into `main` (CI blocks `dev` -> `main` PRs): cut a release branch from `dev` (for example, `git checkout -b release/v"$V" dev`) and bump the version there:

```bash
npm version "$V" --no-git-tag-version   # changes package.json and package-lock.json
```

Merge that release branch into `main` by a pull request, alone or with the change that needs it, then fast-forward or merge `main` back into `dev` so `dev` stays current with the version. If the owner has not named a version, raise the last number of the prerelease (`alpha.5` to `alpha.6`). Leaving `alpha` or `0.x` is the owner's decision.

## 3. Stage it

If a real project uses docaxioms, first do what AD-39 asks for it. If `docs/decisions.md` does not say whether one does, ask the owner.

The workflow refuses a branch other than main, a version other than the one in `package.json`, and a commit whose newest `check` run on a push to main did not pass. Wait for that run first.

`TAG` is `alpha` for an alpha version. For any other version, the owner names it. Do not pass `latest` unless the owner says so.

```bash
gh workflow run release.yml --ref main -f version="$V" -f tag="$TAG"
```

The new run can take a few seconds to appear. List the newest run, check by `createdAt` that it is yours, and then watch it:

```bash
gh run list --workflow release.yml --limit 1 --json databaseId,headSha,status,createdAt
gh run watch <databaseId> --exit-status
```

If the run fails, read `gh run view <databaseId> --log-failed` and fix the cause. Do not publish from a machine instead (AD-29).

## 4. Wait for the maintainer

Ask the maintainer to approve the version under **Staged Packages** on npmjs.com. It takes their two-factor authentication: do not do it for them or ask for a code. Until `npm view "docaxioms@$V" version` prints the version, stop here. Do not tag.

A run that succeeded shows only that the version was staged once. If the maintainer rejected it or does not find it, there is no tag and no release. Fix the cause on main, and stage it again from step 3 if the owner still wants it.

## 5. Check what npm serves

The commands below pack the commit that npm names, and compare the result with the package on npm, file by file.

For 0.1.0-alpha.2 to alpha.8, npm names commits that are no longer on main, because the history was rewritten on 2026-12-24 and 2027-01-01. Their tags name the rewritten commits, which are on main and hold the same files. For these, set `SHA=$(git rev-parse "v$V^{commit}")` instead of asking npm.

```bash
set -e
git fetch origin main
SHA=$(npm view "docaxioms@$V" gitHead); DIR=$(mktemp -d); mkdir "$DIR/tree" "$DIR/git" "$DIR/npm"
git merge-base --is-ancestor "$SHA" origin/main
git show "$SHA:package.json" | grep -F "\"version\": \"$V\""
git archive "$SHA" | tar x -C "$DIR/tree"
(cd "$DIR/git" && npm pack "$DIR/tree" --silent && tar xzf ./*.tgz)
(cd "$DIR/npm" && npm pack "docaxioms@$V" --silent && tar xzf ./*.tgz)
diff -r "$DIR/npm/package" "$DIR/git/package"
echo "same: $V is $SHA"
npm view docaxioms dist-tags --json
```

It is right only when it prints `same:`. For a version that was just published, the npm tag of step 3 must also name `$V`; an older version has passed that tag on. If anything else happens, do not tag: tell the owner what differs. If the tag is already there, `git rev-parse "v$V^{commit}"` must print `$SHA`.

## 6. Tag it and create the GitHub release

Do only what is missing. Write the notes to a file, in English, for someone who uses docaxioms. `<previous>` is the version that was published before this one. List the changes with `git log --first-parent --oneline v<previous>.."$SHA"` and read their pull requests. Say:

- what changed for the user, with the numbers of the pull requests; leave out work that only concerns this repository;
- what a project must change when it updates, if anything (AD-39);
- how to install this version: `npm install --save-dev docaxioms@<version>`;
- the link `https://github.com/Zephinel/docaxioms/compare/v<previous>...v<version>`.

```bash
git tag -a "v$V" "$SHA" -m "docaxioms $V"
git push origin "v$V"   # this tag only, never --tags
gh release create "v$V" --verify-tag --prerelease --title "$V" --notes-file <file>
```

Leave out `--prerelease` only for a version without a hyphen. Do not move or delete a pushed tag: a mistake in a release is mended by a new version.

## 7. Record it

If `latest` is to move, do that first (see below). In `docs/log.md`, add a dated entry (`## YYYY-MM-DD`): the version, the date it went public (`npm view docaxioms time --json`), its npm tag, the pull requests it brings, and whether `latest` moved. Merge that update into `main` by a pull request, then sync `main` back into `dev` so `dev` stays current with both the published version and `docs/log.md`.

## `latest`

`latest` is what `npm install docaxioms` gives without a tag. It can stay on an older version: that is no mismatch. It moves only when the owner says so, and it needs the maintainer's npm login. Give them the command: `npm dist-tag add docaxioms@<version> latest`.

## Report

Say which version is public, the links to npm and the GitHub release, what step 5 showed, where `alpha` and `latest` point, and what is still open.
