Findings:

**P0 — `src/retire.mjs:544-546` (`publish`) — new content lost when writer replaces final path between `linkSync` and `unlinkSync`**
- Input/order: `apply` on `create old/a.md` or `rewrite log.md`. Writer acts after `fs.linkSync(temp, path)` succeeds and before `fs.unlinkSync(temp)`: unlinks `path`, writes `"other"` to `path`.
- Happens: `fs.unlinkSync(temp)` removes last link to our `next` inode. Then `matches(path, next, permissions)` fails, `apply` throws. Our `next` bytes are neither at `path` nor in backup. For create, backup has nothing; for rewrite, backup only has old file. This is exactly the `unlinkSync` race in the test, but test only checks originals and `"other"`.
- Should: verify `matches(path, next, permissions)` before deleting temp, or keep temp on any failure. Contract §7: delete temporary name only after success. On failure our published content must remain reachable in backup.

**P1 — `src/retire.mjs:137, 225-227` — unrelated pin to gitignored/unread target refuses whole project**
- Input: `.gitignore` has `build/`; `build/x.png` exists but ignored; `other.md` current holds `<!-- pin: build/x.png@<hash> -->`; source `docs/sub/a.md`. `snapshot` probes `build/x.png` entry only, does not load bytes because not in `listed`; `references` sees `p.isFile(path) && !p.hasBytes(path)`, pushes `other.md:1: cannot check build/x.png`; no digest.
- This contradicts test “only requested facts about ignored files bind the preview” (expects digest and apply success even when ignored file content changes). Removing line 226 alone leaves `valid=false` line 227, so line 379 would then call it “already broken” without proof.
- Should: keep ignored/non-project pin targets out of content validation, record unknown/skip rather than refuse or claim broken. Also applies to source containing such a pin.

**P1 — `src/retire.mjs:124-144, 394-396` — `@` import through symlinked folder/case alias to source not refused; link breaks**
- Input: history `old`; source `docs/sub/a.md`; `alias` symlink to `docs`; `AGENTS.md` contains `@alias/sub/a.md`. Preview: snapshot `targets` scans only Markdown links, HTML links and pins, not `importSites`, so `alias/sub/a.md` never resolved through symlink. Later import check compares lexical `p.targetOf(AGENTS.md, "alias/sub/a.md").path` (`alias/sub/a.md`) with `source` (`docs/sub/a.md`); no match, no refusal. Retire moves source, `@alias/sub/a.md` now dead.
- Matches failing test case `["alias", "docs", {"AGENTS.md":"@alias/sub/a.md"}]`. Same lexical-only gap for case alias such as `@docs/sub/A.md`.
- Should: resolve import paths through aliases/symlinks like links (or check `p.alias`/`throughLink`/`inside` and snapshot-probe imports), refuse when import reaches source.

**P1 — `src/retire.mjs:41-42, 95-104, 111-119, 513` — cached `probe(..., false)` entry hides `dev`/`mode`; false filesystem refusal**
- Input: history dir `old` exists but is empty/not listed; tracked symlink `latest -> old`; source `docs/sub/a.md`, target `old/a.md`. `all` sees `latest` as link only. Line 111 `resolve("latest")` calls `realpathSync` -> `"old"`, then `probe("old")` with default `project=false`; entries gets `{type:"dir"}` without `dev`. Later `probe(target, true)` hits `entries.has("old")` and returns cached entry without `dev`. Plan line 513 sees `undefined !== s.dev`, refuses `old/a.md:1: keep the folder and Git directory on one filesystem` though same filesystem.
- Also occurs if source link/resolve cached a parent directory of target before target probe. Says unproved filesystem mismatch.
- Should: record `mode`/`dev` whenever probing, or upgrade cached entry when `project=true`; compute `dev` for the actual nearest existing ancestor.

**P2 — `src/retire.mjs:378, 384` — HTML link in history/log/old decision row refused instead of target rewritten**
- Input: `log.md` contains `<a href="docs/sub/a.md">a</a>`; source `docs/sub/a.md`. `referenceEdits` reaches line 384 (`html || start === undefined`) and refuses `log.md:1: update this target by hand`.
- Contract table says history/log/old-row links change target; only source HTML relative has no legal change. Should rewrite the attribute’s value range, or contract needs explicit HTML exception.

**P2 — `src/retire.mjs:41-43, 113-120` — target existence asked twice at different times; second answer swallowed by `missing` cache**
- Input: at snapshot `probe(target, true)` finds `old/a.md` absent -> adds to `missing`; another writer creates `old/a.md` before `readdirSync` at line 116. Readdir sees name folded equal to target and calls `probe("old/a.md")`, which returns immediately from `missing` cache at line 43. `entries` lacks target; plan thinks target free. At apply, `linkSync` then fails EEXIST (no overwrite), but preview/digest was wrong and “taken” check never ran.
- Should: do not use negative cache for second query, or list directory before probing target once; re-check current existence when readdir finds a match.

**P3 — `src/retire.mjs:303, 307` — `--status "Status: closed"` writes `Status: Status: closed`**
- Input: `--status "Status: closed"` passes line 303 regex (only rejects open), line 307 prepends another `Status: `. Preview shows doubled text, but command should reject or strip leading `Status:`.

Checked: `apply` step-by-step writer races (mkdir, rename, mismatch restore, publish, delete) — only P0 above found; `accept` for shared definitions, status-line links, history pins, multi-edit offsets, BOM and CRLF — traced no additional reproducible bug; `snapshot` dual probes/target readdir — P2 above. Could not run tests or filesystem experiments per instruction; findings are from code tracing and the supplied tests.
