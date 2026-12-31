# Repository design and decision landings

Unshipped design record for `docaxioms`, holding the landed design specifications referenced from [decisions](decisions.md). Pre-release multi-round review transcripts, trial records, and historical comparison drafts are preserved on the [`archive/pre-release-research`](https://github.com/Zephinel/docaxioms/tree/archive/pre-release-research/research) branch.

## Governance, modes and profile rules

### Modes

`docaxioms` supports three governance modes (`direct`, `balanced`, `delegated`) configured only in `docaxioms.json` (`autonomy`), while document freshness and structural integrity apply across all three (AD-20):

- `direct` (default): the owner makes decisions; a code pin whose code changed fails the check as in every mode, and the checks that hold the floors run as review aids.
- `balanced`: three decision tiers: the owner chooses architectural options after the agent explains trade-offs, the agent handles implementation and documentation upkeep within agreed direction, and only the owner may confirm a profile setting looser than the template; every safeguard of `delegated` stays active.
- `delegated`: the owner states intent and accepts outcomes; the agent acts as technical and documentation owner under an active owner delegation decision, bounded by the eight floors and owner-only topics.

Outside `direct`, a new unconfirmed difference from the template fails `check` once the base has a usable profile (AD-20). Interactive `init` asks for mode first and documents folder second, and under `balanced` and `delegated` the agent may install hooks without overwriting existing project hooks (AD-20).

<a id="core-wording"></a>

### Core, template and onboarding wording for modes

`core/GUIDE.md`, `core/GARDEN.md`, templates, and `docs/onboarding.md` define the mode contract: who decides in each mode, which topics always return to the owner, when the `By` column must be written, how to enter, switch, or leave a mode, who confirms looser settings, when a new unconfirmed difference fails, and the eight floors (AD-24). A delivered work item ends its plan item with `(delivered <date>)` until accepted; a completed gardening pass records a `Garden:` line in the log (its form is now [AD-51's](#garden-batches)); both the template and repository decision tables include a `By` column, and AD-16 is partly superseded by AD-20 (AD-24).

<a id="ask-first"></a>

### Printing owner-first questions once

`core/GUIDE.md` specifies that `docaxioms onboard` prints the owner-first questions once in the change where `balanced` or `delegated` mode takes effect, and when no base commit is available it emits a note pointing to where those questions live (AD-25).

<a id="confirmed"></a>

### Confirming looser profile settings

Each difference looser than the template profile is expressed as a single canonical JSON line (AD-16). Confirming one or more differences requires an `active` decision row linking by anchor to a section that cites the decision id and contains those exact lines in a `docaxioms-allow` fenced block; changing the project value requires fresh confirmation, while neither the whole profile digest nor the template version is hashed into the confirmation (AD-16). Outside `direct`, a new unconfirmed difference fails `check` once the base has a usable profile (AD-20).

<a id="template-upgrade"></a>

### Confirmed relaxations across template upgrades

Confirmed relaxation lines are compared without the `template` field's value (checking only whether the field is present), so upgrading templates alone does not invalidate existing owner confirmations under AD-16, while changing the project's own value still requires new confirmation (AD-41). Lines for `entries` and `pathPrefixes` retain `template` comparison because it identifies which default member was removed; the serialized line format stays unchanged (AD-41).

<a id="status-moves"></a>

### Allowed decision status transitions

The decision-table rewrite guard allows status changes to move forward only from the base commit to the current tree (AD-21):

- `active` may transition to any other valid status.
- `partly superseded` may append additional superseded clauses after its existing parenthetical text, or transition to `superseded` or `withdrawn`.
- `superseded` and `withdrawn` are terminal, except that a bare `withdrawn` may gain its `(<when, why>)` note once.
- No status may return to `active` (re-introducing a decision requires a new row). A base row whose status was invalid may move to any valid status (AD-21).

<a id="log-records"></a>

### Log head and dated record boundaries

For the log rewrite guard, records begin at the first heading at any level whose text contains a `YYYY-MM-DD` date (covering both `## 2026-12-03` and changelog headings like `## [1.2.0] - 2026-01-01`); text before that heading is the log head and stays unchanged (AD-22). A log with no dated heading is treated entirely as records. Base records must remain intact either as a leading prefix (new entries appended) or as a trailing suffix (new entries prepended); an `## [Unreleased]` section sits in the head so editing it is reported (AD-22).

## Checks, paths and link rules

### Link targets

`core/GUIDE.md` states the link-target rule in one sentence: a target starting with `//` or with a scheme of two or more characters is an external address and is not checked as a repository link, and a relative path containing `:` in its first segment starts with `./` (AD-19). Byte-order-mark offset handling, single-letter drive prefixes, and backslash network shares are enforced by implementation, diagnostic messages, and tests rather than adding extra prose to the guide (AD-19).

<a id="ignored-targets"></a>

### Clean-checkout targets and ignored init paths

Links, images, decision landings, and both code and anchor pins require their targets to exist in a clean git checkout as hard gates, while backticked paths in current documents and documents named in code report missing clean-checkout targets as a review aid (AD-37). If git ignores any file `init` would create or either side of a file `init` would rename, `init` refuses before writing anything. `core/GUIDE.md` states both that targets must resolve in a clean checkout too and that new files not ignored by version control are accepted (AD-37).

<a id="ignore-from-root"></a>

### Root-anchored ignore matching

Profile `ignore` paths and globs match from the repository root rather than at arbitrary nesting depth; matching a directory excludes everything inside it, a leading `!` is disallowed, and only `.git` and `node_modules` are always skipped at every depth (AD-38). Both base and current profiles use this single rule (AD-38).

<a id="onboarding-trap"></a>

### Onboarding safeguards and branch workflow

Base current documents covered by an `ignore` entry recorded in an active decision made by the owner (not an agent row) may go unread or be deleted without retirement (AD-42, superseding the corresponding parts of AD-34 and AD-36). Under `balanced` or `delegated`, documents matching `reachable` remain protected and floor 6 stays unchanged. Files in root dot-directories belong to external tools rather than project documentation unless `reachable` matches them, though links, paths, and commands inside them are still checked. Moving a project to `docaxioms`, including the commit holding `init`'s output, stays on a branch until onboarding is complete as defined in `docs/onboarding.md` (AD-42).

<a id="daily-aids"></a>

### Daily check review aids and landedSection

`docaxioms check` runs three daily review aids that share exact predicates with `onboard` (where they remain failures): current documents unreachable from any entry; disallowed `@` imports or a root `CLAUDE.md` that does more than import the entry; and an entry missing links to the axioms or guide, or linking only a subset of the guide's sections (AD-43). The latter two run only when `core.dir` is configured and the check reads root `AGENTS.md`. A `decisions.landedSection` whose heading is absent from the decisions file fails, matching `research.openUntil` (AD-43).

<a id="old-records"></a>

### Legacy decisions, logs and entry links

When onboarding an existing project, legacy decisions whose ids do not start with `decisions.id` remain untouched in their own files listed under `log`, while an existing decision table sharing the prefix stays above the heading named by `decisions.landedSection`; new decisions append to the template table continuing the numbering, keeping AD-12 intact (under `direct`, the owner may alternatively set `decisions.id` to the legacy prefix) (AD-44). In the log, each finished step gets its own dated heading entry. Entries link documents rather than importing them; bridge files import only the entry (plus unretired transition files during onboarding). The guard on earlier log records remains a review aid (AD-44).

<a id="three-sentences"></a>

### Wording alignment for research, logs and CLAUDE.md

Three sentences in `core/GUIDE.md` and `docs/onboarding.md` match the implemented contract and AD-35: closing an item retires its research only when no other open item still links to it; `log` also covers user-facing changelogs; and root `CLAUDE.md` imports `AGENTS.md` (plus files awaiting retirement), with `init` adding an import of `CLAUDE.project.md` only when it renames an existing `CLAUDE.md` (AD-40).

## Dependency graph, pins, retirement and gardening

<a id="anchor-digest"></a>

### Anchor pin digests

An anchor pin's digest hashes only the passage prose so routine upkeep does not churn hashes: it excludes the passage's own heading, bare anchor tags, pin comments, and link destinations, collapses runs of blank lines into one, and preserves code blocks verbatim (AD-30). The digest version (`@v1:`) lives inside the pin itself rather than in `docaxioms.json`. A mismatched anchor digest is a review aid, while an unreadable pin or one that fails to identify a single passage is a gate (AD-30).

<a id="pin-waits"></a>

### Upstream waiting and scoped pin writes

Used alone, `pin --write --all` fills in only pins that have no hash yet, printing changed or shifted pins without rewriting them and exiting 0 when only such leftovers remain (AD-31). An anchor pin waiting on an unsettled upstream is skipped by both targeted and `--all` writes: all other eligible pins are written and the command exits 1. If the same command settles that upstream, it writes the waiting pin too, and exits 0 when nothing else is left. Diagnostic messages recommend refreshing individual pins (`--pin`) rather than whole documents (AD-31).

<a id="session-start"></a>

### Session start and paused work

`docaxioms start` is a read-only command outside `check` that never exits non-zero for findings: it prints uncommitted git changes first, followed by the stage card, paused and delivered plan items, and `impact` results (AD-32), and one line about gardening when it is due ([AD-51](#garden-batches)). Unfinished work stopped mid-stream ends its plan item with `(paused <date>)` and notes remaining work and uncommitted files. Uncommitted changes are adopted only on the owner's request or when resuming a paused item that accounts for all of them; otherwise they stay untouched and the owner is asked, and discarding remains the owner's decision in every mode. `update` warns when no entry mentions `docaxioms start` without editing project entries (AD-32).

<a id="draft-along-graph"></a>

### Reviewing passages along the graph

Post-change review follows `docaxioms impact` from upstream to downstream, settling moved and broken pins first and reviewing strongly connected cycles together (AD-33). Outside those fixes and ownership-table obligations, edit only passages under "Review now" that the change made untrue, verify code ranges, and refresh reviewed pins even when prose stays unchanged (using each comment's current line after reviewing every pin on that line). Repeat until no moved/broken pin or review item remains, then accept code, passages, and pins together without adding a separate gate. Pause and delivery markers must end a paragraph or heading because `start` does not match them inside table cells (AD-33).

<a id="decided"></a>

### Retirement and write protocol

`docaxioms retire` follows a preview-first write protocol and migration contract (AD-13, AD-34):

- Nothing is written while any current document still links to the source, including a link in any cell of an `active` or `partly superseded` decision row outside its landing column (AD-13, AD-34).
- Writing requires confirming the exact digest printed by preview (`--apply <digest>`), for agents and people alike, while `pin --write` keeps its direct interface (AD-13).
- The retired file receives the profile's `history.banner` text with either a link to `--successor` or the caller's `--note` sentence; research retires through the same command, and valid references inside a replaced or deleted research status line may be removed with it when listed in the preview with file and line (AD-13, AD-34).
- History stores only the base file name and refuses collisions; in superseded, withdrawn, or unlanded legacy decision rows, links to the source outside the landing column have only their targets rewritten (AD-13, AD-34).
- Losing a base current document (subject to AD-42) and pointing an open plan item or active/partly-superseded landing into history are enforced as gates (AD-34).

<a id="graph-end"></a>

### Scope limits: closing items, generated files and full layout

The dependency graph closes without adding a dedicated closing, `deliver`, or `accept` command: finishing an item means removing it from the open part of the plan and retiring research used only by it via `docaxioms retire` with no new marker (AD-35). Generated-file equality checks are postponed until a real generated document exists, and the one-file-per-task full layout waits for a real project that needs it (AD-35).

<a id="garden-review"></a>

### Gardening before final check

`core/GARDEN.md` instructs running the "After a change" workflow until nothing remains under "Review now" before the final `check`, since `check` does not fail when only an anchor-pin digest has drifted (AD-36). `docs/onboarding.md` notes that across all modes, a base current document no longer read by checks fails until it is read again or retired into history (subject to AD-42) (AD-36).

<a id="garden-batches"></a>

### Audits in batches, counted per document

A `Garden:` line lists the audited paths as a JSON array and counts for these documents only: `Garden: ["docs/import.md"]; 2 findings; by the owner` (AD-51). JSON, because a path can hold a comma or a semicolon. A line that starts such a list and cannot be read is a finding. An older line names no paths, so it counts for no document. A document is due after 10 commits that touch code since its latest line, and all due documents make one finding. `garden`, `check`, `start` and `onboard` share one computation, and the next batch holds at most three documents. No state is kept outside the log (AD-51).

`start` prints one line when an audit is due. It runs again at each resume, compaction and fork and does not know what was asked before, so it states this and asks nothing. `onboard` prints how many descriptions are not tied to code and how many documents no line names, and does not fail for it (AD-51).

Known limits: a renamed document starts without a record. A docaxioms before this change reads the new line as an audit of everything. In a large project the finding can stay for many batches, so measure how many documents were reached, not whether it is gone.

<a id="article-rules"></a>

### Rules taken from outside experience

Five sentences in `core/GUIDE.md` and `core/GARDEN.md` come from [two](https://onevcat.com/2026/12/surviving-large-codebases-1/) [articles](https://onevcat.com/2026/12/surviving-large-codebases-2/) on large projects built with agents (AD-52). No check looks for them, because a program cannot tell whether a sentence says enough, and a check for its presence would only bring empty ones (A6, A7).

<a id="impact-path"></a>

### From a code file to its documents

`impact --path` answers, before a change, what `core/GUIDE.md` asks under "Before work": which passages pin a file and which documents are mapped to it. It also lists the decision numbers and document paths that the file mentions, apart from the registered ties (AD-53).

<a id="not-reported"></a>

### Two reports that are not built

A changed landing passage, and an open item that cites a changed decision, are not reported (AD-54). A program sees that text changed, not that its meaning did, so nearly every report would be for routine upkeep (A7). What stays open: a constraint of the owner that is edited out of its passage while the row stays is found only by reading.

## Hooks, CLI ergonomics and onboarding

<a id="hooks"></a>

### Git hooks installation

Under `direct` mode, onboarding asks the owner once (defaulting to yes) whether to install hooks and installs them only on agreement, falling back to manual examples on no; `balanced` and `delegated` install them once the mode takes effect (AD-26). Installation is performed by `docaxioms hooks` rather than by hand, keeping conflict detection in tested code (AD-27, partly superseded on hook location by AD-28). `docaxioms hooks` installs untracked `pre-commit` and `pre-push` scripts directly into git's own hooks directory without changing `core.hooksPath`: it never overwrites existing non-docaxioms hooks, leaves other hooks untouched, refuses when `core.hooksPath` is set or the hooks directory is symlinked, or contains a dangling link, recognises its own installed scripts, and skips checks with a note in worktrees that do not contain the project (AD-28).

<a id="session-settings"></a>

### Bundled agent session settings

`docaxioms` bundles session-start hook configurations for Claude Code, Codex, agy, Pi, and dsh and documents them in `docs/onboarding.md`, replacing earlier limits against naming products or shipping session settings from AD-32 (AD-45). The onboarding agent adds project-level configs non-destructively when AD-20 and AD-26 permit hook installation, while dsh stays in per-user configuration; the entry-file instruction to run `docaxioms start` remains. AD-45 is partly superseded by AD-46 on dsh packaging/scope and by AD-49 on CLI installation of project agent hooks (AD-45).

<a id="agent-hooks"></a>

### Two-hook coding-agent integration

Coding-agent integration ships a pair of hooks for Claude Code, Codex, agy, Pi, dsh, and OpenCode (AD-46):

- **Session start**: injects `docaxioms start` on new, resumed, cleared, post-compaction, and forked sessions (new sessions only in agy; re-attaching to a live server session is not a resume).
- **Turn end**: runs `docaxioms check --hook` and hands the turn back once when new gate failures appear that have not yet been reported in that session, staying silent when git shows no file edits or new commits since session start; nothing runs around individual file edits.
- **dsh plugin**: `docaxioms` itself acts as a per-user dsh plugin, reporting `start` in any folder with `docaxioms.json` using its own binary and running `check` only in folders explicitly listed by the user because `check` can run project code.

AD-46 is partly superseded by AD-49 on installing project agent hooks through `docaxioms hooks` (AD-46).

<a id="cli-completion-tui"></a>

### CLI command table, shell completion and interactive prompts

A single declarative command table (`src/commands.mjs`) drives `bin/docaxioms.mjs` subcommand help, strict flag and positional argument validation, and `docaxioms completion <zsh|bash|fish>` static shell completion scripts without executing project code on Tab (AD-48). Interactive terminal prompts (`src/tui.mjs`, `src/ask.mjs`) use a rail layout with live directory Tab completion and in-place re-prompting, while `init` preserves its two questions (mode, documents folder) and minimal template set (AD-48).

<a id="batch-agent-hooks"></a>

### Batch and interactive coding-agent hooks

`docaxioms hooks` preserves git-only installation when invoked bare, and adds `--print <agent>` for read-only inspection, `--agent <list|all>` (combinable with `--git`) for non-destructive file creation or additive JSON hook merging, and `-i` for interactive multi-select setup across `claude-code`, `codex`, `agy`, `pi`, and `opencode` (AD-49). Existing conflicting files or non-standard JSON structures are skipped without overwriting, and `dsh` remains a per-user profile plugin rather than a project-level install target (AD-49).

<a id="onboarding-and-branches"></a>

### Onboarding prompt and repository branches

`docs/onboarding.md` and `README.md` share a single fixed coding-agent onboarding prompt (`onboardingPrompt()`) that handles both uninitialised and already-initialised projects without shipping a separate onboarding skill (AD-50). Pre-release research transcripts and the historical HTML walkthrough live on `archive/pre-release-research` and are removed from active branches; day-to-day integration happens on `dev`, and releases merge to `main` (AD-50).

## Compatibility policy

<a id="first-project"></a>

### Compatibility policy and first real project

When the owner first adopts `docaxioms` in a real project, that project and version are recorded in `docs/decisions.md` and upgrade tests from versions in use are added to `npm run check` (AD-39). Until then, behaviour changes directly without ever reusing a published version number for different content; after first real adoption, any change to setting semantics or check results is tested first as an upgrade on a temporary copy of that project (AD-39). That project is WebReader, first with 0.1.0-alpha.7 (AD-55).
