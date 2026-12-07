What was checked and what could not be checked

Checked (by reading the code and specs):

- Specs: research/design/principle-agreed.md (§1, §2 item 10), research/design/mode-agreed.md (§3, §8), research/design/balanced-agreed.md (§3, §4), and the W7 section of research/design/modes-impl.md.
- Implementation, docs, and tests: src/floors.mjs (in full), src/check.mjs (the six floor entries in CHECKS, project(), baseDocuments, ignoredBy, logFiles, reachableFrom, resolveTarget, semver/semverOrder), src/relaxations.mjs (looserCaps, looserBudgets, differences, baseline), src/baseline.mjs (readBaseline, resolveBase), src/git.mjs (git, LOCAL, inGitRepo, commitOf), src/manage.mjs (AXIOMS, CORE_SOURCE, coreRecord, templateProfile), src/profile.mjs, src/index.mjs, src/onboard.mjs, templates/docaxioms.json, src/onboarding.md (§7), and test/floors.test.mjs.
- Import cycle src/check.mjs ↔ src/floors.mjs (plus src/relaxations.mjs and src/manage.mjs): all six floor exports in src/floors.mjs are hoisted export function declarations, and none of the cyclic modules evaluate imported const bindings at top level, so module initialization succeeds regardless of entry module.
- Scratch repository isolation in baseGitignore: creates an outside temp directory cleaned up in both catch and finally, uses --template=<empty> and -c core.excludesFile=<empty> so machine excludes are not read, uses --object-format and objects/info/alternates pointing at --path-format=absolute --git-path objects (compatible with worktrees, submodules, alternates, and SHA-256), and does not touch the project's index, worktrees, or config.

Could not check:

- No commands, git invocations, builds, or tests were run (read-only review). Runtime behavior of test/floors.test.mjs, actual git behavior across git versions, linked worktrees, submodules, SHA-256 repositories, and Windows paths were checked by reading the code only.

Findings

1. P1 — src/floors.mjs:305, src/floors.mjs:317 (and research/design/modes-impl.md:84)

Concrete input and wrong result: A repository whose base tree contains a root CHANGELOG.md (not matched by reachable: "(^|/)docs/", not an entry, not a role file, and not an agent file) sets log: ["docs/log.md", "CHANGELOG.md"] during a first onboarding (as src/onboarding.md §2 instructs) or in a later batch. Because line 305 adds walked.filter(... || isLog(file) ...) to candidates before byLog is computed, CHANGELOG.md enters protectedNow solely because isLog("CHANGELOG.md") is true. Line 317 (protectedNow.filter((file) => there.has(file) && isLog(file) && !wasLog(file))) then fires protected-logged on CHANGELOG.md — and in fact tautologically flags every base file newly added to log, whether or not it belongs to P. Per mode-agreed.md §3 item 6, a base file newly added to log should only be flagged when it hits P.

Fix: Compute byLog against the protected set without newly added log files (i.e., build candidatesWithoutNewLog using wasLog(file) instead of isLog(file), keep isLog(file) in candidates only so newly added logs are still checked against byIgnore and byGit, and filter byLog over candidatesWithoutNewLog). Update the W7 Floor 6 bullet in research/design/modes-impl.md:84 to match.

2. P2 — src/floors.mjs:93 and src/floors.mjs:183

Concrete input and wrong result:

- In coverageKept (src/floors.mjs:93), against() is passed ["ignore"], ["history"], and ["core"], none of which coverageKept reads from p.profile (baseDocuments, reacher, and wasIgnored all read was, and p.baseline() already checks history.base). If a current docaxioms.json narrows reachable while also having an invalid core.version (e.g., core: { version: 123 }), invalid ignore, or invalid history.banner, coverageKept skips the entire check with a "not valid" note and reports no findings.
- Similarly, codeKept (src/floors.mjs:183) passes ["core", "dir"] to against() even though it only reads was.core?.dir and never p.profile.core?.dir; an invalid core.dir causes codeKept to skip reporting removed codeExtensions or newly ignored base code.

Fix: Pass only the current-profile settings each function actually reads: [["entries"], ["reachable"], ["pathPrefixes"], ["log"], ["init", "docs"]] in coverageKept, and [["codeExtensions"], ["ignore"]] in codeKept.

3. P2 — src/floors.mjs:62, src/floors.mjs:222, and src/baseline.mjs:160

Concrete input and wrong result: On a large repository (for example, 200 reachable Markdown files in the base tree when entries changes, or a monorepo with 50 .gitignore files):

- reacher (src/floors.mjs:62) calls baseline.read(file) for every reachable base .md file, which runs inTree (git ls-tree) plus git show — 2 git subprocesses per file (400 spawns for 200 files) even though reacher already has there = new Set(files).
- baseGitignore (src/floors.mjs:222) spawns one git cat-file blob per .gitignore file on every check() run.
- baseline.files() (src/baseline.mjs:160) is uncached and runs git ls-tree -r -z five separate times during a single check() (log aid, invariant A, and floors 4, 6, and 8).

Fix: Cache the result of files() inside readBaseline (src/baseline.mjs:160). In baseGitignore, extract all .gitignore files in one git checkout-index --stdin -z call (their entries are already in the scratch index after read-tree). In reacher, batch-read each BFS frontier level in one git cat-file --batch call via git()'s input parameter (or at least read directly without the redundant inTree check).

4. P2 — src/floors.mjs:168

Concrete input and wrong result: Base profile has core: { dir: "spec", source: CORE_SOURCE, version: "1.0.0", files: { "GUIDE.md": HASH("a") } }. Current profile changes core.version to "1.0.0+1" (adding SemVer build metadata only) and modifies files["GUIDE.md"] to HASH("b"). W5's core-version-lowered treats 1.0.0+1 as equal precedence to 1.0.0 (semverOrder returns 0), while coreKept uses raw string equality ("1.0.0" === "1.0.0+1", false), so neither core-version-lowered nor core-pin-changed fires.

Fix: Import semver and semverOrder from ./check.mjs and treat two valid SemVer versions with semverOrder(a, b) === 0 as the same version (falling back to (before.version ?? null) === (after.version ?? null) when either does not parse).

5. P2 — src/floors.mjs:113 and src/floors.mjs:186

Concrete input and wrong result: Base profile contains duplicate entries in pathPrefixes (e.g., ["docs/", "docs/"]) or codeExtensions (e.g., [".mjs", ".mjs"]), and the current profile removes "docs/" or ".mjs". coverageKept and codeKept iterate list(...) without deduplicating and emit duplicate path-prefixes-narrowed / code-extensions-narrowed findings for the same value.

Fix: Deduplicate with [...new Set(list(was.pathPrefixes))] and [...new Set(list(was.codeExtensions))].

6. P2 — src/floors.mjs:208

Concrete input and wrong result: A project resides in a repository subfolder whose name starts with a space (e.g., " sub/"). git(root, ["rev-parse", "--show-prefix"]).out.trim() strips the leading space along with the trailing newline, producing "sub/" instead of " sub/", so check-ignore queries the wrong repo-relative path and misses base .gitignore exclusions for that project.

Fix: Strip only the trailing newline with .replace(/\r?\n$/, "").

7. P3 — src/onboarding.md:113

Concrete input and wrong result: The new Floor 7 and Floor 5 descriptions in src/onboarding.md §7 state:

1. "core settings, pinned copies or the axioms changed (except when update moves the version forward)" — placing the parenthetical after or the axioms changed implies that axiom hash changes (and core.dir/core.source changes) are excepted when update advances core.version, whereas axioms-changed, core-dir-changed, and core-source-changed are always named regardless of version (only core.source going from absent/null to CORE_SOURCE and non-axiom pinned copies at a new version are excepted).
2. "It names history.base written from HEAD or @, or set to a base that does not resolve." — omits that the default origin/main (written or not) and repositories without git/commits are not named by this aid.

Fix: Reword those clauses to "core.dir or core.source changed (except setting core.source to docaxioms's own), the axioms' hash changed, or another pinned copy changed at the same core.version" and "It names history.base written from HEAD or @, or set to a non-default base that does not resolve in a repository with commits."

P1 or worse: 1
