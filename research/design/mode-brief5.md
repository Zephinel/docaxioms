调研第 5 轮：docaxioms 的“直管 / 委托”模式，合并稿第 5 版（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief4.md（第 4 版）、pi-mode4.md、agy-mode4.md（两方都是“有条件一致”）。请先读这三份。

## 本版唯一的实质改动：去掉“结构适配”这一类

两方第 4 轮的条件都落在 C 条“结构适配白名单怎么判”上，而且方向相反地暴露了同一个问题：
- Pi：受检范围应是“任一检查实际读到的文件”（未应用 ignore 的现行文档 ∪ 代码 ∪ history ∪ 角色文件 ∪ 过渡文件 ∪ agent 文件 ∪ log）。按这个定义，根目录 CHANGELOG 加进 `log`、`ignore` 覆盖代码目录、新增 `entries`，都会缩小检查范围，都不是结构适配。
- agy：按路径范围判，任何目录级 `ignore`（如 `vendor`）都会因为假设的 `vendor/docs/…`、`vendor/AGENTS.md` 判成放宽，白名单变成空集；要绕开就得写“路径自身 + 直接子项 + 原始文件集”的两步判据。
结论：在 docaxioms 里，profile 的每一项相对模板的差异都会改变被检查的东西；能安全委托的差异几乎为空，而为了保住那一点点，要维护一个复杂、容易判错的分类器。所以第 5 版改为：

**C（新）**：profile 相对模板的差异一律不可委托，direct 和 delegated 下都要 owner 的决定（AD-16 现有机制不变，`differences()` 的输出不变，不新增分类器，不扫未应用 ignore 的原始文件集，不需要“同一块里两种行”的语义）。唯一的例外是 `autonomy` 这一行本身：它被 owner 的决定收下后，模式才生效。
委托模式下变的是怎么问，不是问不问：差异一次批量列给 owner，每项一句白话（这项设置会让检查少看什么）加 agent 的推荐答案；owner 用一句话整体回答（例如“按你的推荐”），agent 照原话写一条决定、用 `docaxioms-allow` 收下这些行。
委托模式下 agent 自己定、不问 owner 的，是文档本身的工作：旧文档退进 history（3a 的过渡规则）、计划和阶段卡怎么写、日志条目、AGENTS.md 抄哪些已验证的规则、哪些旧文档里像决定的话列为待问。这些不改 profile，也不放宽任何检查。
3a 的补定义（旧文档进 history 而不是 ignore，CHANGELOG 与 docs/log.md 并列等）本身会减少需要 owner 决定的差异；Dex 对照里会数“委托模式下还剩几项差异要 owner 回答”。

由此，第 4 版里随之删掉或简化的：
- C 的结构适配三类、受检范围定义、原始文件集扫描、`landedSection`/`history.base`/`card.file` 等的逐项判法（全部随“差异一律需 owner”自动成立）；
- D 的“记在那条决定下的结构适配重新待确认”（不再有结构适配）；委托失效只影响有效模式；
- G 的“报告逐个点名结构适配的文件”改为：白话报告点名 agent 退进 history 的文件和改了的文档；
- J 里与结构适配相关的测试删去，改为：委托模式下 `docaxioms-allow` 收下放宽行仍需要的那条决定、收下 autonomy 的决定块里出现其他差异行时这些行照常按 AD-16 记录（同一条 owner 决定可以同时收下 autonomy 和 owner 批准的放宽行，因为它们都是 owner 的决定）。

## 两方第 4 轮的其余条件，在本版的写法
- Pi (b) 模块边界：`src/decisions.mjs` 一并收进 `transitions`（哪些 `init.replaced` 还在这里）和 `identity/actual`，check、relaxations、onboard 都从这里取，不复制状态机、不成环。
- Pi (e)：日志里的 `Delegated (D-x):` 中 `D-x` 指收下 autonomy 的那条 owner 决定（存在且 active），不是 agent 自己的编号；写错会被现有的“引用的决定必须存在”检查报出。
- Pi 第 3 条补充：委托未生效时，agent 按直管问 owner，这次询问写进日志或报告（例如 `asked owner: delegation not recorded`），owner 沉默时看得到接入停在哪。
- Pi 第 4 节第 8、10 条：init 写的 `## Autonomy` 一节要提示“在这一节里写出那条决定的编号”（`recorded()` 要求落地节提到它）；提示文字里不出现以 `docs/` 开头而文件不存在的行内代码。
- agy ②（codeExtensions、commands、sections、codeToDocs、evolutionary、research.openUntil、projectChecks）：在 schema 键审计测试里归为“不与模板比较：模板为空或未设，配置它们只会更严；配置后又删除，由对比 git 基线的‘治理文件变更的报告’发现”。审计测试保留，要求每个 profile 键都被归为“与模板比较”或“不与模板比较（附理由）”。
- agy 实现提示：`init` 允许 `-d` 与 `--autonomy=delegated` 同传；`update` 不接受 `--autonomy`；日志计数用 `withoutAnyCode`。
- 其余照第 4 版（A、B、D 的失效情形与 note、E、F、G、H、I）。

## 请回答
1. 是否接受“profile 差异一律需要 owner 的决定、委托只改怎么问”这一简化；如果不接受，给出一个你认为必须由 agent 自己定、且不缩小任何检查的 profile 差异的具体例子，并说明本版在这个例子上会怎样失败。
2. 你第 4 轮的条件在本版里是否都已解决（随简化消失的也算）。
3. 本版还会出问题的具体输入（如有）。
中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
