## 审查发现

### 1. P2 — 只缺映射基线时，`mappings.reason` 被丢掉，第 5 栏没有被列为未比较

- 位置：`src/impact.mjs:148`、`src/check.mjs:575`、`src/start.mjs:109`
- 普通例子：本地仓库没有 `origin/main`，`docaxioms.json` 配了 `codeToDocs`。`mappingOutcome` 已算出 `reason = base "origin/main" was not found...`，但 `baseOnly` 为真时 `impactWithChanges` 不写入 `mappings.reason`，只留下 notes。`impact --json` 中 `mappings.compared` 是 `false`，却没有 `mappings.reason`；`impact` 文字第 5 栏只打印那条 note，不打印 `not compared`；`start` 打印的是 `codeToDocs[0] not compared: ...`，从不列出 `Mapped code changed` 这一栏，若 findings 为零也看不到该栏的条数。读者无法按第六节“没有比较的栏一律列出名称和原因”把第 5 栏读成未完成比较。
- 已知/怀疑：已知（读代码即可确定）。这不是随机条件，缺 `origin/main` 的本地仓库就能触发。
- 修法：在原因处统一，不要在 `impactWithChanges` 再按 `baseOnly` 删掉 `reason`。让 `mappingOutcome` 返回的 `reason` 总是进入 `impact` 的 `mappings`，由 `formatImpact` 与 `start` 把 notes 和原因去重，并在 `start` 的 skipped 集合里保留栏名 `Mapped code changed`；缺失基线的逐映射说明由同一原因的合并逻辑带出。

### 2. P2 — `p.asRead()` 在检查时立刻读取当时的 `missed`，较晚发现的未读目录不会限定早先结论

- 位置：`src/check.mjs:328`、`src/check.mjs:545`/`:779`/`:1148`/`:1307`；遗漏是在 `src/floors.mjs:412-420` 的 `hidden()`/`walkAll()` 里才加入 `p.places`
- 普通例子：项目当前 `.gitignore` 忽略了 `private/`（不是 `docaxioms.json` 的 `ignore`），`private/` 不可读，配置了 `budgets: [{files:"private/*.md"}]`。`documents with a size budget` 在第 1136 行先运行，此时 `p.missed` 还是空的，note 打印 `budget files "private/*.md" match no ... so nothing was measured`，没有 `as far as could be read (...)`；第 1400 行的隐藏文件检查随后才在 `walkAll` 中踩到 `private/`，最终 `check` 结果带上 `missed` 和顶部 `Not everything was read`，但这条结论文字仍像“确实没有匹配”。`cited sections`、`wiring` 的 `no source code` 以及第 1229 行 `current-doc-deleted` 的 `no file of its name was added` 也有同样的顺序问题。
- 已知/怀疑：已知（由检查顺序决定，不是猜测）。
- 修法：在所有 check 生成否定结论之前先把未读位置收齐（例如在 `project()` 构造时完成会补 `places` 的目录遍历，或把 `hidden` 的无路径副作用发现前置）；或者让 `asRead`/`missed` 的限定在最终渲染阶段按最终 `missed` 生成，而不是在检查中途把字符串定稿。

### 3. P2 — 列表不完整时，`unsearched()` 会把已知被 `.gitignore` 排除的 Markdown 误报成 `unreadable`

- 位置：`src/check.mjs:304-311`、`src/pins.mjs:356-369`
- 普通例子：项目里有一个不可读的 `data/` 目录（使 `missed()` 非空），同时有一个存在但被 `.gitignore` 忽略的 `generated.md`。`docaxioms pin --file generated.md` 中没有 pin，`unsearched("generated.md")` 先看到 `!currentDocs.includes`、`currentName` 为真、`ignoredPath` 为假，随后因为全局 `missed()` 非空且 `isFile("generated.md")` 为真，返回 `generated.md was not searched: ...data...`，状态为 `unreadable`。但 `generated.md` 被 git 忽略，属于已知不在检查读取范围内（不是“可能没看到”），按计划第二节应保留 `no-match` 及原话；这里只是列表别处不完整，被错归到这份文档上。
- 已知/怀疑：怀疑（组合条件较少见，但代码路径确定）。
- 修法：在 `unsearched()` 里区分“因为被 git 排除而不在列表”与“因为未读目录而可能漏掉”。对前者先做一次已知的排除判断（例如用 git 的忽略查询或项目已有的忽略判断），只有文档本身无法 `stat`、或其路径位于未读位置之下时才报 `unreadable`；列表整体的不完整只限定整个列表的全局结论（`missed`），不要把它无条件套到每个不在 `currentDocs` 的现存文件上。

P1 or worse: 0
