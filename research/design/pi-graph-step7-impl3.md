## 问题

**P1 — split index 未处理（src/git.mjs `indexCopy`）**
`indexCopy` 只复制 `index` 文件，`sharedindex.*` 仍在仓库 gitdir 中。`GIT_INDEX_FILE` 指向临时副本后，git 仍从仓库 gitdir 读取和写入共享索引。`core.splitIndex`/`git update-index --split-index` 的仓库里，`git diff` 刷新索引超过 `splitIndex.maxPercentChange`（默认 20%，小仓库一次刷新就可能超过）时会生成新的 `sharedindex.<hash>`，直接留在 `.git/` 中；这违反“仓库目录不变、普通运行不留文件”。若共享索引不可读，则成为新失败。临时副本没覆盖这条路径。

**测试缺口（test/start.test.mjs）**
测试只断言 `.git/index` 字节不变，且只测单一索引文件，没有 split index 用例，也没有比较运行前后 `.git/` 下文件集合；因此上面的残留文件测不出来。建议补 split index 用例并检查仓库目录无新增文件。

**其余**
单索引下 `indexCopy` 的路径解析、mtime 不晚于原索引、失败回退和清理逻辑合理；测试场景（同大小同时间、仅时间变）验证到位。

P1 or worse: 1
