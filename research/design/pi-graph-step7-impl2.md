指定改动已复核完毕（仅静态阅读）。

第 1 轮问题均已修复：
- Git 无法打开某个目录时，`uncommitted` 会标记为未完整核对，并保留已发现的改动；当没有发现任何改动时，`dirty` 为 `null`。
- `start` 的 impact 部分使用与独立 `impact` 命令相同的 `profileProblems` 校验，因此无效映射不再被当作已比较。
- `background` 先检查 `inGitRepo`，被忽略的项目不再显示外层仓库的分支。
- 已有 finding 的计数会保留，未比较的映射会以 `codeToDocs[n]` 单独列出原因。

未发现新 P1；这些修复都没有扩大行为范围。

P1 or worse: 0
