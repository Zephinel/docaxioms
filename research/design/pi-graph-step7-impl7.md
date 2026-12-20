我检查了 `AGENTS.md`、`core/AXIOMS.lock.md`、`README.md`、`research/design/graph-step7-plan7.md`、`round7.diff`、`final.diff`、相关源码和测试。只做了静态阅读，没有运行测试、构建，也没有创建或写入临时目录。

A：完成。
- 位置：`src/check.mjs:294-295,304,319-360,570-573`；`src/pins.mjs:142-148,187-195`。
- `leftOut` 按计划依次检查名称、历史记录、核心目录和 profile 的 ignore、索引中的 `160000` 子模块、各前缀中的符号链接、`git check-ignore`；遇到拒绝时不生成结论；`documentStatus` 先判断 `currentDocs`、`leftOut`，再判断文件是否存在，并通过 `gapOver` 报 unreadable；`inspectPin` 对锚点 pin 在被拒绝且 `leftOut` 时返回 `not-current`，普通缺失目标和行号 pin 保持原语义。
- 测试：`test/reads.test.mjs:664-682` 覆盖被忽略且不可进入文档的锚点 pin、`--file` 与无关缺口；`:683-698` 覆盖子模块、符号链接和已删除子模块目录；都针对原问题设置，能发现旧行为（会错误地报 unreadable 或扩大范围）。`inspectPin` 的新分支由 `:664` 的锚点 pin 断言直接发现。

B：完成。
- 位置：`src/check.mjs:570-573,605-619`。
- `gapOver` 使用当前 mapping 对应比较的 `places`；被缺口覆盖、未列入变更集合的文档不产生 finding，也不计入 `reported`，并在输出中写明文档和原因，同一映射的其他 finding 保留。
- 测试：`test/reads.test.mjs:699-712` 覆盖单文档和混合文档，能发现旧代码错误报 unchanged 和 `reported` 计数错误。

C：完成。
- 位置：`src/impact.mjs:144,167-168`。
- `header.dirtyReason` 在 `uncommitted()` 未检查出完整结果时保留其 reason，否则为 null；首行只在 `unchecked` 的 unknown/yes 后附原因，不污染 `header.missed`。
- 测试：`test/reads.test.mjs:713-731` 覆盖 dirty 为 null 和 true、`missed` 为 null 以及恢复后 reason 为 null；能发现漏传 `dirtyReason` 或误入 `missed`。

D：完成。
- 位置：`src/manage.mjs:470-477`；`src/onboard.mjs:112-140`。
- `update` 先调用 `inside`，越界路径走“could not be read”；`onboard` 中原始文件仍存在时保持 `here` 以保留 `moving` 导入许可，archive 越界返回 `outside` 并给纠正 `history.dir`/链接的失败，不再给恢复或迁入外部路径的指引；无原始文件时状态为 `unread`。
- 测试：`test/reads.test.mjs:733-754`，以及 `:373-384` 的重命名后行为断言；能发现旧 `update` 的 “No entry names...” 指引和 `onboard` 的 `gone`/恢复指引，也覆盖原始文件仍在且 `CLAUDE.md` 导入时的 `moving`。

E：完成。
- 位置：`src/git.mjs:18-19`；`research/design/graph-step7.md:91`。
- 两处说明已扩展到项目配置的过滤器可能产生的任何写入（LFS 缓存仅作例子），并保留 README 不变；无代码变更，按计划无需测试。

五个补回测试：均为 done，且各自能发现所述故意破坏。
1. 临时 index 清理：`test/reads.test.mjs:756-768`；清理失效会留下 `docaxioms-index-*` 目录，断言发现。
2. `source` 状态不完整仍停止：`:770-778`；移除 `!checked` 停止会返回 commit 而非抛错，断言发现。
3. `ENAMETOOLONG`：`:780-786`；移出 `notThere` 会报 “could not be looked at” 而非链接缺失，断言发现。
4. 根 `.git/info/exclude` 拒绝全局覆盖：`:788-797`；把警告窄化为 `.git/...` 路径键或丢弃非路径缺口时 `new.md` 不再是 unreadable，断言发现。
5. `changedSince` 的 `inScope`：`:799-808`；去掉忽略过滤会使 `missed` 含 `far` 而失败，断言发现。

新 P0/P1：未发现。
- 新的排除逻辑只在有明确证据时返回 out；被拒绝且非 out 的路径仍由 `documentStatus` 的文件检查或缺口转为 unreadable；不会把未知写成 none/not-current。
- `mappingOutcome`、`impact`、`update`、`onboard` 的否定或肯定措辞均受对应缺口/越界条件保护。
- 新增调用只有 lstat/realpath/读取 Map/只读 git 查询；未引入写路径，也没有在普通项目路径上发现新的崩溃点。未运行测试与构建，动态行为未实测。

P1 or worse: 0
