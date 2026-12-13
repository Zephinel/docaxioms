# Round 2 review — npm publishing by OIDC

**Verdict: No findings.** Both round-one P1s are closed. The changes introduce no new P1s.

| Round-one issue | Evidence | Verdict |
|---|---|---|
| Case-insensitive main guard | `.github/workflows/release.yml:33–36` compares the quoted `$GITHUB_REF` against the literal `refs/heads/main` using case-sensitive shell equality. | Closed |
| Successful PR check accepted | `.github/workflows/release.yml:53` restricts the query to `check.yml`, `push`, `main` and the dispatch SHA. | Closed |
| Older success masks a newer failure | `.github/workflows/release.yml:53–54` removes the success filter, selects the newest matching run and requires its conclusion to equal `success`. Missing, pending, failed and cancelled runs all block staging. | Closed |
| Overbroad npm-token claim | `.github/workflows/release.yml:2` and `docs/decisions.md:34` consistently narrow the claim to the repository and workflow. | Closed |

AD-29 accurately describes the revised check guard. The workflow retains `actions: read` for the lookup and uses GitHub's own token for that operation. The changes introduce no npm credential requirement.

The intentionally deferred P2 and P3 items remain outside this review.

**Review limits:** Static inspection only, using the supplied working tree and both round-one reports. No files edited, Git commands executed, builds or tests run, or temporary folders created. Runner behavior and npm-side configuration were not independently verified.

P1 or worse: 0