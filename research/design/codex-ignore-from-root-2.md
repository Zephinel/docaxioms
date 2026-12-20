# codex：缺陷 32 第 2 轮（带兼容处理的第 2 稿，后来精简）

第 3 点成立，保留按配置自身版本判定。只需修正三处。

1. **旧规则不只用于基线。** `check.mjs:737` 把版本不符报为 finding，并不阻止读取。`retire`、`impact`、`garden` 也能直接读取尚未升级的当前配置。删掉“旧规则实际只用来读旧基线”。未发现调用者把基线版本换成当前版本。
2. **delegated 不一定要 owner 记决定。** `relaxations.mjs:287` 允许有效授权下的 agent 记录，仍受 `sameBatchKept` 限制。收窄待定事项 1。
3. **两条现有测试要同步改。** `test/retire.test.mjs:375,384` 都依赖 `cache` 排除 `docs/cache`。建议显式写 `["cache","docs/cache"]`，保留不可访问目录的测试意图。

升 `alpha.3` 未发现版本断言、自检或发布流程冲突。release 由手动触发，核对输入与包版本一致。GUIDE 和接入指南拟文可用。

仅静态核对，未运行测试。

**AGREE — 保留版本分界，修正两处表述及两条 retire 测试。**
