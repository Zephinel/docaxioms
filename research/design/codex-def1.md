🥷 针对简报指定的 `0b87886`，有 **2 项 P2**，未另列 P3。全程未改文件。

1. **P2：根目录 CHANGELOG 不会自动免于现行描述检查。**  
   位置：[src/onboarding.md:37](/Users/rexxin/Development/docaxioms/src/onboarding.md:37)。

   “outside the documents folder it needs no setting”与代码不符。默认可达性正则虽不包含根目录，但 [descriptionDocs](/Users/rexxin/Development/docaxioms/src/check.mjs:373) 仍把未配置为 `log` 的 `CHANGELOG.md` 当作描述。

   内存夹具中，CHANGELOG 记载已删除的路径和命令，分别触发 `path-missing`、`command-unknown`；未从入口链接时，`onboard` 还报 `uncovered`。显式 `codeToDocs` 映射也不按目录豁免它。

   **改法**：删去按目录免配置的断言。根目录的变更记录也应与原日志并列配置，并按第 7 步取得 owner 确认。保留原日志是必要约束，但**当前新增日志文件仍产生待确认的 `log` 差异**。这里沿用了 [brief4 H 的错误前提](/Users/rexxin/Development/docaxioms/research/design/mode-brief4.md:41)，源稿也应注明。

2. **P2：无远端时“只打印 note”说得过满。**  
   位置：[src/onboarding.md:34](/Users/rexxin/Development/docaxioms/src/onboarding.md:34)。

   [resolveBase](/Users/rexxin/Development/docaxioms/src/check.mjs:88) 在基线引用不可解析时回退到 HEAD，**仍比较未提交改动**。现有测试已有“缺失基线，同时报 note 和 history 改写问题”的断言；本次用模拟 Git 响应的内存夹具也复现了该结果，以及 `mapped-doc-unchanged`。这与 README 所说的“compare with HEAD only”有区别。

   **改法**：保留无远端时不擅改模板值的要求，后半句改为：  
   “If the base cannot be resolved, the checks use HEAD and print a note. They do not compare committed changes.”

其余核对结果：

1. **已完成**：普通旧文档移入 history 的路径、同批加横幅和改链，与现有检查相容。防改写检查使用 `--no-renames --diff-filter=MD`，不把新增归档当作旧 history 改写。接入前已在 history 中且缺横幅的文件，仍保留问 owner 的兜底。
2. **已完成**：H 条及 pi-mode1 的其余定义已覆盖；与 GUIDE、模板未见其他冲突或越界规则。英文整体平实，主要问题是上述两处语义。
3. **验证边界**：只读自检测试 **1/1 通过**；`check --report` 退出 0，另有 GUIDE、README 两条映射 aid。未跑全量 `npm run check`，因为测试需写临时夹具，当前沙箱只读。复审期间 HEAD 推进至 `62ce89e`，新增改动仅在 research；本报告范围仍为 `0b87886`。

结论：没有 P1。