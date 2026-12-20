# pi：缺陷 13、30 方案第 2 轮

- **(a) 可以。** `missing` 的现有读者都按“缺失”处理：gate 报告它，`pin --write` 不刷新它，`impact` 将其列入 manual，`self.test.mjs` 已筛选它。实现时需在设置 `path` 和进入 `inspectAnchor` 之前返回 `missing`，这样锚点 pin 不会被误标为 `not-current`，`pinGraph` 也不会沿其连边；新说明只用于 unlisted，真不在磁盘上的仍保留原文。`retire` 视图无此查询，保持原样。
- **(b) 可以。** 当前 `update` 不会新增 core 文件；真发生时，core gate 和入口链上的 13 会报。`codeToDocs` 那条检查是 aid；文档若仍被链接，由 13 的 gate 报。作为 owner 可见的已知边界即可，不必加。
- **(c) 可以。** 该句只讲链接规则，不点名 Git/工具；GUIDE 已有的 pin 缺失规则覆盖 pin。未跟踪未忽略的新文件按本次变更处理，提交后即在干净检出中，不与句子冲突。

AGREE
