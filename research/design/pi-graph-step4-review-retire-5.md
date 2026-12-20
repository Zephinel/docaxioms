P1 — `src/retire.mjs:249,261` (also `:526`, `:637-640`)

- Concrete input: fixture `history: {dir: "old"}`, `log: "log.md"`, `log.md` = `[a](docs/sub/a.md#title)`, plus unrelated `b.md` = `[log](LOG.md)`. Move `docs/sub/a.md` with `--note x`.
- What happens: `log.md` is rewritten (its link is updated), so `writes` contains folded `log.md`. `pathIssue` now treats `LOG.md` as `use the exact spelling of LOG.md`; `accept` refuses at `b.md:1` (and `plan`'s new `p.written` loop does the same for `@LOG.md` or inline `` `LOG.md` ``). The move is stopped although it neither renames `log.md` nor edits `b.md`; the link is merely a case variant of a file whose contents changed.
- What should: Exact-case refusal for an alternate spelling should apply only when validity can change — pins depending on rewritten bytes, or paths the move creates/deletes — or resolve the alternate spelling to its actual file; an unrelated link/import/inline mention to an already-existing rewritten file should stay untouched (kept as broken/alternate spelling) and not block the move.

Checked:

- `documents`: snapshot, `references`, `writtenPaths`, and `view` after operations vs old conditions — old set is contained in new except core/history record files intentionally skipped; no live current document lost. `recordLines`: log/old-row/history line sets compared; onboard changes only where a decisions file also matches `log` (matches existing retire precedence).
- `recordLines`/`oldRows` onboard and retire paths; no new record refusal found in ordinary configs.
- Printed command: dash and non-dash source, option values starting `# ~ = -`, empty `--status`, quotes, root quoting, `--` placement, `--apply` digest order — replay matches preview; no P1 found.

P0: 0 · P1: 1
