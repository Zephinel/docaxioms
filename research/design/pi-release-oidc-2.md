# Review — npm trusted publishing, round 2 (narrow)

**Scope read:** `.github/workflows/release.yml` (whole), `.github/workflows/check.yml` (whole), `docs/decisions.md:34` (AD-29 row), round-1 records `research/design/codex-release-oidc-1.md` and `research/design/pi-release-oidc-1.md`, `package.json`, and a repo-wide search for `_authToken|NPM_TOKEN|NODE_AUTH_TOKEN|registry-url|npmrc` plus a search for `.npmrc` files.

**Verdict: both round-1 P1s closed. No new P1.** Four P2/P3/NIT notes below, all hardening or wording, none a staging hazard.

## Round-1 P1s, re-checked against round 2

### Codex P1 (case: `refs/heads/Main` passes) — closed

`release.yml:33-36`. The `if:` expression is gone; the guard is now

```sh
if [ "$GITHUB_REF" != refs/heads/main ]; then echo "::error::Run it from main, not $GITHUB_REF"; exit 1; fi
```

`[` compares byte-wise, so the comparison is case-sensitive and every string other than `refs/heads/main` fails. It fails closed on an empty `$GITHUB_REF` too (empty ≠ the literal). The step precedes `actions/checkout`, so it costs nothing and cannot be skipped by a checkout ref. Agreeing with Pi's round-1 doubt that the old hole was reachable (GitHub refuses two branches differing only in case); the change is a pure narrowing either way, and it costs nothing. Closed.

### Codex + Pi P1 (a run other than the newest push-to-main run satisfies the guard) — closed

`release.yml:48-54`. The query now filters `--workflow check.yml --event push --branch main --commit "$GITHUB_SHA"`, reads `--limit 1` and takes `.[0].conclusion` with `// "none"`, then requires the exact string `success`.

- Pi's hole 1 (a PR run satisfying it): excluded by `--event push --branch main`; for `pull_request` the run's `head_sha` is the PR head while the workflow tests the synthetic merge commit, so the old query did accept it. Now it cannot.
- Pi's hole 2 (older success over newer failure): closed by reading the *newest* run's `conclusion` instead of `--status success`, which matched any run.
- Fail-closed edges hold: no matching run → `.[0]` is `null`, `null.conclusion` is `null`, `// "none"` prints `none` → error; a run still `queued`/`in_progress` has `conclusion: null` → same error; `gh` failing aborts through the assignment's exit status under the default `bash -e`. An empty comparison string with `[ "$conclusion" != success ]` errors, not skips.

Flags are real: `gh run list` supports `-c/--commit` (head SHA), `--event`, `--branch`, `--workflow` (file name accepted), `--limit`, `--json`, `--jq`. `conclusion` is a valid `--json` field, and gh's `--jq` prints strings unquoted, so `"success"` compares equal. `actions: read` (release.yml:29) is the permission `gh run list` needs. Closed.

### Pi P2-4 (token claim) — closed in both places

`release.yml:2` now reads "no npm token in the repository or here", and `docs/decisions.md:34` reads "no npm token is kept in the repository or the workflow". Supported by the tree: no `.npmrc` file anywhere, no `_authToken`/`NPM_TOKEN`/`NODE_AUTH_TOKEN`/`registry-url` in any tracked file, no `publishConfig` in `package.json:1-44`, and `setup-node` is called without `registry-url` (release.yml:39-41) so no `.npmrc` is written on the runner. The narrowed sentence is true of everything I can see. Closed.

## New findings

### P2 — `release.yml:53`: the guard's whole meaning rests on the API's run ordering, which is not stated in the command

"Newest" comes only from `--limit 1` plus the assumption that `gh run list` returns the most recent run first. That endpoint exposes no `--sort`, and I know of no documented ordering guarantee; gh itself does not sort, so it inherits the API's order. I believe the returned order is newest first (and every example I know of, including round 1's own fix, leans on that), but I cannot verify it from this read-only seat, and the cost of being wrong is exactly the hole round 1 found: an older `success` read as the newest conclusion while the newest run failed. That is a staging-what-it-should-not if the assumption ever breaks.

Fix — remove the assumption, one flag:

```sh
conclusion=$(gh run list --repo "$GITHUB_REPOSITORY" --workflow check.yml \
  --event push --branch main --commit "$GITHUB_SHA" --limit 20 \
  --json conclusion,createdAt --jq 'map(select(.conclusion != null)) | sort_by(.createdAt) | last | .conclusion // "none"')
```

or keep `--limit 1` and add a comment naming the ordering the command depends on, so a future editor does not reorder the flags without thought.

### P3 — `release.yml:53-54`: a queued run is reported as `(none)`, which reads as "no check will ever run"

`conclusion` is `null` for `queued` and `in_progress`, and `// "none"` turns that into the same word used for "no run exists". The ordinary first use — merge or push the version bump, dispatch, the main run is still going — prints `check on main has not passed on <sha> (none)`. Nothing false is staged, but the message invites the wrong diagnosis (re-push an empty commit instead of waiting), and `status` is already in the same API payload.

Fix: `--json conclusion,status --jq '.[0] | "\(.status) \(.conclusion // "none")"'` and an error text such as "wait for the push-to-main check to finish, then dispatch again".

### P3 — `docs/decisions.md:34`: AD-29 does not say which check, nor that the guard waits for it to finish

The row says "it checks that the newest check on a push to main passed on that commit". True, and the round-1 P1 asked precisely for this sentence. Two gaps remain for a reader acting on it: the guard is about the `check` workflow (`check.yml`), and a dispatch made while that run is still going fails. Neither is untrue; both are the difference between a maintainer who waits one CI run and one who files a bug against the workflow.

Fix: "...it checks that the newest run of the `check` workflow on a push to main has passed on that commit, so a dispatch waits for that run; and only stages the version...". Mind the README character budget (`docaxioms.json:41-44`) only if README:87 changes in the same commit.

### NIT — `release.yml:2`, `docs/decisions.md:34`: "in the repository" vs a repository secret

The claim is true of the tracked tree, which is what the workflow and the tarball see, and no step in `release.yml` reads any secret, so an unused `NPM_TOKEN` left in the repository's GitHub settings could not be used by this workflow. It is still literally "in the repository" to a reader who thinks of secrets. "in the repository's files or the workflow" would be exact. Wording only; this does not reopen Pi's P2-4.

### NIT — drift surface: the same rule is written three times

`release.yml:48` (comment), `release.yml:49` (step name "The check passed on this commit"), `docs/decisions.md:34`, plus the message at `:54`. Every future change to the guard must change all of them or the tree starts lying in its comments. Expected for documentation, but the step name is the cheapest place to point at the other two rather than restate the rule.

## Round-1 P2s deliberately not taken — noted, not re-raised

`latest` on a prerelease (Pi P2-1) and a floor on the npm version (Pi P2-2, which is what keeps `npm stage publish` working on the Node 24 image) are both absent, as the round-2 brief says they were declined. Neither is a P1 by this brief's scale: the first is a maintainer-input hazard the version guard does not cover, the second is a red last step, not a wrong publish. Not counted below.

## Verification limits

- Nothing ran: no git, no `gh`, no `npm`, no tests, no temp dirs, no network. So the gh flag set, `--jq` raw-string behaviour, `conclusion` being `null` rather than absent, the API's newest-first order, and `gh` being preinstalled on `ubuntu-latest` are reasoned from knowledge of those tools, not observed. The ordering point is the one where my reasoning is load-bearing, hence P2 rather than a silent assumption.
- The npm side (trusted-publisher registration for this repository and workflow name, the staged-approval UI label, whether approval demands an OTP) is outside the tree and unverified; unchanged by round 2.
- I did not read `research/design/codex-release-oidc-2.md`, `pi-release-oidc-2.md` or `release-oidc-review2.md`, which sit beside round 1's records; to keep this review independent I worked only from the two round-1 files the brief names plus the tree. Without git I also cannot tell whether those three belong to this round's commit or are leftovers — if they are leftovers, they are root-level clutter worth a separate pass.
- AD-29's "as in the owner's other project" remains unverified, as in round 1; unchanged by round 2.

P1 or worse: 0
