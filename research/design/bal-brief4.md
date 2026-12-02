调研第 4 轮（只读，确认两处）：同目录 bal-brief3.md 为第 3 轮稿；你（codex-bal3.md）有条件一致，条件是 owner 拍板项第 3 条写明“包括收紧后仍宽于模板的新值”，已照改。agy（agy-bal3.md）有条件一致，两处条件拟照改，请核对：

1. balanced 下的 FAIL 判据改为不依赖基线：存在 active、By 为 `agent (D-x)` 且 D-x 是当前 balanced 的有效委托行的行，其落点节收下了允许行，即 FAIL（不再写“本批新增或改动的 agent 行”）。理由：首次接入分不出新旧行，第 3 轮写法会放过“首个接入 PR 同时写 D-1 owner 委托与 D-2 agent 行收下 ignore”；也覆盖“基线已有的 agent 行，本批只往它的落点塞允许块”。旧 delegated 期的 agent 行因 D-x 已 superseded 不受影响。
2. 底线 5：`history.base` 写成以 `HEAD` 或 `@` 起头的引用表达式（`HEAD`、`HEAD~1`、`HEAD^2`、`HEAD@{1}`、`@`、`@~1`、`@{u}`、`refs/HEAD` 等）一律 FAIL，不只禁 `~0`、`^0` 自指。理由：`HEAD~1` 能解析、有 merge-base，一个 PR 两个提交时第一个提交的违规会被遮住，`--require-base` 也全绿。仍不按“解析后提交等于 HEAD”判。

请回答：两条各“同意”或给出会失败的具体输入（例如合法分支名被误伤）。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
