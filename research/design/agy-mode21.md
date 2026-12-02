已读 `mode-brief21.md`、`pi-mode20.md`、`agy-mode20.md` 及更新后的 `/Users/rexxin/Development/docaxioms-guide-links/research/design/mode-agreed.md` 全文，逐项核对第 20 轮收尾并入的 5 处改动：

1. **§2 读时 gate 补回主语（`其 D-x 存在、不自指、D-x 的 By 为 owner`）与直管项目判据、“新增或改动”统一措辞**：同意。准确消除了撤回委托后历史 `By: agent` 行被误判 FAIL 的问题。
2. **§3 底线 6 的 `P` 两侧枚举写死（基线 `git ls-tree -r -z <base>`、当前不跳 ignore 的 walk）**：同意。堵上了“新建匹配 `reachable` 的文档并同批写进 `.gitignore`”的盲区，同时消除了本机 `info/exclude` 造成的跨机器差异。
3. **§3 拿不到基线时底线 2、3、4、6、8、同批规则、不变量 A 只作报告并计 `degraded`，底线 1、5、7 照判**：同意。避免缺基线时级联刷出与基线缺失同源的假失败。
4. **§4 `.githooks/pre-commit`、`pre-push` 已存在时也不覆盖**：同意，与 §0 owner 决定一致。
5. **验收单 `≤10 行` 不计第 5 行内条目、§8 `#24 (AD-18)` 合入先后顺序、以及 §8 基线 `profile.ignore` 在 JS 里用 `ignoredPath()` 过滤**：同意，全部准确无误，未引入任何新问题。

结论：一致（可以定稿）
