# Review — npm trusted publishing, round 1

**Verdict: 2 P1 findings.** Both concern the release guards. The OIDC staging design itself is sound.

## Findings

### P1 — The main-only guard accepts differently capitalized branches

**`.github/workflows/release.yml:34`**

GitHub Actions [ignores case when comparing strings](https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#operators). Consequently, `refs/heads/Main` passes the guard even though Git treats `Main` and `main` as distinct branches.

A dispatch from `Main` pointing to a commit with a successful check could stage a release from that branch.

**Fix:** Remove the step-level `if` and perform a case-sensitive comparison in the shell.

```yaml
- name: From main only
  run: |
    if [ "$GITHUB_REF" != refs/heads/main ]; then
      echo "::error::Run it from main, not $GITHUB_REF"
      exit 1
    fi
```

### P1 — A successful pull-request check can satisfy the release guard

**`.github/workflows/release.yml:53`**, **`docs/decisions.md:34`**

The query accepts any successful `check.yml` run associated with the SHA. It does not restrict the event or branch.

`check.yml:3–6` runs on both pull requests and pushes to main. A pull-request run can be associated with the PR head SHA while its default checkout tests the synthetic merge commit, as described in [GitHub's pull-request event documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request).

If that head SHA subsequently becomes main through a fast-forward, its successful PR run can satisfy the guard while the main push check is pending or failed. This undermines AD-29's assurance that the released commit passed its check.

**Fix:** Require a successful push run on main for the exact SHA. The [GitHub CLI supports both filters](https://cli.github.com/manual/gh_run_list).

```sh
passed=$(gh run list --repo "$GITHUB_REPOSITORY" \
  --workflow check.yml --event push --branch main \
  --commit "$GITHUB_SHA" --status success \
  --json databaseId --jq length)
```

No separate documentation change is needed once the guard enforces the recorded decision.

## Other checks

| Area | Assessment |
|---|---|
| Dispatch inputs | Both required strings. Shell use is quoted through environment variables. |
| Permissions | `contents: read`, `actions: read` and `id-token: write` cover checkout, workflow-run lookup and OIDC respectively. |
| Version guard | Exact, case-sensitive comparison against `package.json`. |
| Checkout and packaging | Default checkout uses the dispatch revision. The package declares its files and needs no build or publishing lifecycle script. |
| npm compatibility | [Staged publishing requires npm 11.15.0 or later](https://docs.npmjs.com/staged-publishing/). [Node 24.19.0 ships npm 11.17.0](https://nodejs.org/en/download/archive/v24.19.0), so the current Node 24 line supports it. |
| Stage command | `npm stage publish . --tag "$TAG"` is valid, including explicit prerelease tags. [npm stage documentation](https://docs.npmjs.com/cli/v11/commands/npm-stage/) confirms OIDC support and deferred approval. |
| Credentials | No persistent npm credential is configured or required by the workflow. |
| Step summary | Written after successful staging. The **Staged Packages** destination and approval instructions are correct. |
| README:87 and AD-29 | The trusted-publishing and maintainer-approval descriptions agree with the intended process, subject to the guard findings above. |

No additional P0, P2 or P3 findings.

## Review limits

I read the locked axioms, README, both workflows, package manifest, decision row and reference workflow. I checked the relevant official GitHub, npm and Node documentation.

This was a static review. I made no file changes, ran no Git commands, builds or tests, and created no temporary directories. I did not independently verify branch identity, the README character count, the runner's resolved npm version, npm-side registration, credential revocation or an actual staging and approval cycle.

P1 or worse: 2