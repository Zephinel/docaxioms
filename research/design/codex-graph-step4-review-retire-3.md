I found **six P1 issues** and no demonstrated P0 within the agreed concurrency boundary.

## Findings

### 1. P1 — A linked entry can lose an import

`src/retire.mjs:102–106, 163, 187–192, 470–477`

**Input** — A tracked `CLAUDE.md` symlink points to `instructions.txt`, containing `@docs/sub/a.md`. Retire `docs/sub/a.md` with `--note "See b"`.

**Actual** — The snapshot resolves the symlink but excludes it from `all`. Its target is neither Markdown nor an entry by name. Consequently, `writtenPaths` never reads the import. Retirement can succeed and leave the entry importing a missing file.

**Expected** — Inspect imports in linked entries that resolve inside the project, or refuse when their contents cannot be inspected. The earlier linked-folder repair handles links *in the imported path*, but misses this case where the importing file itself is linked.

### 2. P1 — A log glob overrides an active decision

`src/retire.mjs:398–409, 436–444`

**Input** — Configure `log: "records/*.md"` and `decisions: { file: "records/decisions.md", id: "D-" }`. Include this row in that file.

```markdown
| D-1 | Why | Answer | active | [a](../docs/sub/a.md) |
```

**Actual** — The table reader sees the link, so the preliminary comparison succeeds. Because `isLog(file)` is true, the subsequent classification skips the active-row check and rewrites the landing into history.

**Expected** — Refuse retirement under AD-34 and contract §2.4. An active decision must retain its protection even when a log glob also matches its file.

### 3. P1 — Encoding a successor can select a different passage

`src/retire.mjs:380–386, 513–520`  
`src/markdown.mjs:215–224`

**Input** — `b.md` contains two distinct declarations.

```markdown
<a id="中文"></a>

First passage.

<a id="%E4%B8%AD%E6%96%87"></a>

Second passage.
```

Run `retire docs/sub/a.md --successor 'b.md#中文'`.

**Actual** — The initial lookup selects the first passage. The generated link uses `#%E4%B8%AD%E6%96%87`. The Markdown resolver tries the literal fragment first, selecting the second passage. Acceptance verifies validity and the successor file, but never compares the generated link's passage with the one requested.

**Expected** — Preserve the originally selected passage or refuse if the serialization cannot represent it unambiguously. The encoded-fragment repair remains incomplete for this collision.

### 4. P1 — Rewriting a destination can silently truncate its query

`src/retire.mjs:445–456, 503–509`

**Input** — `docs/sub/a.md` contains this valid Markdown link to an existing root-level `b.md`.

```markdown
[x](../../b.md?q=x\))
```

**Actual** — Remark supplies the decoded URL ending in `?q=x)`. The rewrite copies that suffix literally, producing:

```markdown
[x](../b.md?q=x))
```

The first closing parenthesis now terminates the destination. The query becomes `q=x`, and the remaining `)` becomes visible prose. Acceptance compares paths and anchors but ignores the query for valid links.

**Expected** — Preserve the query with valid Markdown escaping and verify that the parsed query survives the rewrite.

### 5. P1 — Profile filtering can conceal a reserved destination

`src/retire.mjs:84–86, 330–337`

**Input** — `HEAD` contains `old/A.md`. The profile contains `ignore: ["old/A.md"]`. Delete that file and stage the deletion. Retire `docs/sub/a.md` into `old/a.md`.

**Actual** — The profile filter removes `old/A.md` from the captured HEAD inventory. The worktree and index no longer contain it, and the case-sensitive profile ignore rule does not match `old/a.md`. The destination consequently passes the occupancy check.

**Expected** — Refuse because HEAD still reserves a case-equivalent destination. The destination check needs the relevant unfiltered Git names independently of the document inventory.

### 6. P1 — An open status can survive retirement

`src/retire.mjs:351–375, 388–390, 597–603`  
`src/check.mjs:198`  
`research/退役与写入协议.md:35, 81`

**Input** — The source contains `# Title` and `Status: open (task)`. Use `--status done` and configure the following valid history banner.

```json
"banner": "Past.\nStatus: open (another task)"
```

**Actual** — The original status is closed, but the inserted banner introduces another matching open status within the first ten lines. Acceptance checks the banner location and references without checking the resulting open-status predicate.

**Expected** — Reject the resulting document if its first twelve lines still match the open-status rule. The contract promises that the retired record will no longer carry an open status.

## Review coverage

I read the agreed plan, contract, locked axioms, README, complete retirement implementation and tests, both supplied diffs, and the relevant Markdown, document-view, Git, baseline, profile, decision, import and pin helpers.

I traced publication, backup, restoration and deletion with competing writes, including the repaired replacement-during-unlink case. I also examined shared definitions, multiple offset adjustments, BOM and CRLF handling, unknown reference validity, worktrees, nested project roots, untracked inputs, case folding and non-Latin names.

I found no concrete P0 outside the expressly excluded backup-directory and checked-directory replacement races. This was static inspection only. I did not execute the command, build, run tests, create directories or modify files. Filesystem-specific behavior and the proposed reproductions remain unverified at runtime.

P0: 0 | P1: 6