I found **two P1 issues and one P2 issue**. I found no P0 in the write sequence under the agreed concurrency boundaries.

### P1 — A case variant can hide a pin invalidated by the move

`src/retire.mjs:146, 245–247, 305–306, 525–526`

On a case-insensitive volume, use the existing fixture with `log.md` containing `[a](docs/sub/a.md#title)`. Add `guide.md` containing a valid whole-file pin to `LOG.md`, calculated from the current bytes of `log.md`.

- `resolve()` skips the alternate spelling because its folded name is already known.
- Both views classify the pin's validity as unknown.
- Retirement rewrites `log.md`. Acceptance sees the same pin text, path and unknown validity, so it permits the move.
- The actual pin now fails because `LOG.md` resolves to the rewritten file.

**Expected:** Resolve the alternate spelling to its actual project file, or refuse when an unknown reference could depend on a file in the write set.

### P1 — A linked entry can retain a broken Markdown link

`src/retire.mjs:172–180, 204–208, 280–282, 490–496`

Track these files alongside the ordinary fixture:

```text
AGENTS.md -> instructions.txt
instructions.txt
```

Put this in `instructions.txt`:

```markdown
[Design](docs/sub/a.md)
```

The snapshot loads `instructions.txt` as a linked entry. `writtenPaths()` checks its `@` imports, but `references()` excludes it because its real filename is neither Markdown nor an entry name. The symlink itself is absent from `p.all`.

Retirement can therefore remove `docs/sub/a.md` and leave the entry's link broken.

**Expected:** Inspect Markdown links and pins in linked entry content as well as imports. This is a remaining gap in the linked-entry repair.

### P2 — A historical import can unnecessarily block retirement

`src/retire.mjs:479–496`

Use the ordinary fixture with this additional line in `log.md`:

```text
Previously imported @docs/sub/a.md
```

`writtenPaths()` scans every current Markdown filename, including logs. It passes the import to the unconditional incoming-path refusal. The command rejects retirement even though the log is a record.

The existing import reader's caller in `src/onboard.mjs:263–272` explicitly excludes logs and old decision rows.

**Expected:** Apply the same record distinction when collecting imports for retirement. Keep the historical text unchanged.

### Verification scope

I read the agreed plan, contract, locked axioms, README, complete retirement implementation and tests, both supplied diffs, and the relevant supporting readers.

I traced publication, backup, restoration and deletion against competing writers, including replacement during publication. I also checked shared definitions, cumulative offsets, BOM and CRLF handling, status removal, successor anchors, Git-relative paths, worktrees, untracked inputs and unknown reference validity.

This was static review only. I did not build, run tests, create fixtures or exercise an actual case-insensitive filesystem. The findings are code-derived reproductions.

**P0: 0 · P1: 2**