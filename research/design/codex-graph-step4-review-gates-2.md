## Findings

**P1 — `src/check.mjs:1308,1322–1336` — A sparse checkout can still reject a valid retirement.**

- **Case:** The base contains `api/design.md`. A branch retires it into `docs/history/design.md` with the required banner. A clean sparse checkout includes `api/` but excludes `docs/history/`.
- **Actual:** The original path is gone from the index, so it has no `skip-worktree` flag. The retirement is marked `skip-worktree` and absent from `p.all`. The gate reports `current-doc-deleted`, claiming no matching file was added.
- **Expected:** Account for newly added, skipped history candidates before declaring a shortfall. Where their contents cannot be checked, report a note. Continue failing unrelated, provable deletions.

**P1 — `src/check.mjs:977–982`, `src/markdown.mjs:91–114` — An open item can link into history through HTML without a finding.**

- **Case:** An open plan item contains `<a href="history/design.md">Previous design</a>`. The history file exists and has its banner.
- **Actual:** `p.links()` enumerates Markdown links and references only. The HTML link never reaches the new gate, which can print `ok`. The retirement implementation already recognizes HTML references separately.
- **Expected:** Include HTML hyperlink destinations in the open-item check, preserving the open-section boundary and excluding images. Otherwise explicitly narrow the agreed predicate to Markdown links.

## Earlier repairs

| Repair | Static review |
|---|---|
| Sparse checkout | **Partial.** An absent original or `init`-renamed path marked `skip-worktree` now produces a note. The skipped retirement destination remains uncovered. |
| Multiple deletions sharing a name | **Verified.** Retirement counts are grouped by normalized name, aliases share the count, and a shortfall reports the candidate paths without assigning blame arbitrarily. |

## Coverage and limits

I read the requested specification, decision, design section, full diff, baseline implementation, surrounding checks and relevant tests. I traced monorepo-relative paths, worktrees, shallow and degraded baselines, first adoption, profile changes, retirement, history links, decision statuses, hooks, garden, onboarding, floors and JSON reporting.

I found no stale check-name dependency or expansion of this repository’s AD-7 merge blockers. The existing self-test allowlist and `--report` invocation remain intact.

One documentation inconsistency remains at `research/design/modes-impl.md:56`. It still describes falling back to the current profile during first adoption or an unusable baseline. The implementation now skips comparison. This is below P1.

This was a read-only source review. I did not build, run tests, create fixtures or reproduce either finding at runtime.

P0: 0 · P1: 2