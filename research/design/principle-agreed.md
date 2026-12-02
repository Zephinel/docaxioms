# 三种模式的分界原则：三方定稿（Claude、codex、agy）

owner 的原则（2026-12-02，原话）：“在三个模式中，都应该保证文档不过时、不腐化，并且会在合适的时候被更新，主要区别是 Agent 在各自模式中决策参与的比重会有相应的调整。”

来源：[principle-brief1.md](principle-brief1.md)、[principle-brief2.md](principle-brief2.md)，两方答复 codex-pr1、codex-pr2、agy-pr1、agy-pr2。本文按这条原则，把 [mode-agreed.md](mode-agreed.md) 与 [balanced-agreed.md](balanced-agreed.md) 里的机制分成两类；与两文冲突处以本文为准。

## 1. 分法
- A＝保证文档不过时、不腐化、按时更新：三种模式都有，级别可以不同，不能只在某个模式才有。
- B＝决定权分配：随模式变。B 不表示三种答案必须不同（产品意图始终归人）。
- 一个机制兼有两者时拆开判：例如文档家务“必须及时做”是 A，“谁做、能自己定到哪里”是 B；底线“让削弱看得见”是 A，“禁止 agent 削弱”是 B。
- 第 2 节的机制在 direct 下以 aid、note 与规程出现，不因它们改变普通 `check` 与 `onboard` 的退出行为；开了 `--strict-aids` 的项目会因新增 aid 失败，照它既有的定义。早先已定为 gate、不依赖模式的保护层（如决策表防改写，迭代方案总次序第 2 阶段与依赖图 3b）不在此列，照旧失败；它只比本批差异，不回溯历史。除这些既有的 gate 外，存量 direct 项目升级后只多报告，不要求补 By、重做旧决定或追认存量 pending。

## 2. A：三种模式都有
1. 文档家务：随改动更新描述、阶段卡、日志，核对 pin，按规则退役旧文档（GUIDE 规程）。发现旧文档里的隐含约束，不当家务删掉。
2. 开工核对与交付清单：GUIDE 规程；impact 落地前用 codeToDocs 与 pin 降级；检查范围随任务缩小，不要求每次全量 garden。
3. 代码与文档连线 aid：有源码而 `codeExtensions` 为空；描述文档既没有代码 pin 也不在任何 `codeToDocs` 里。仓库里没有候选源码时后半句跳过、出 note。排除集写死：任何目录的 `AGENTS.md`、`CLAUDE.md`，`init.replaced` 里的过渡文件，角色文件，`entries`，`garden.exempt`。只说“没有登记机械依赖”，不断言过时。
4. garden 阈值 aid 与日志 `Garden:` 行格式：最新一条 `Garden:` 行之后触及代码的提交 ≥ 10，或当次 codeToDocs 报出的映射 ≥ 3。没有 log、不在 git 或零提交时，“提交数”一支降为 note。`garden` 命令跑完不等于审计完成，`Garden:` 行对应一次实际审计。
5. 两段式交付验收的文档状态：Not verified、待验收标记、未验收不删计划条目不退研究、人说“不对”按根因分三路。
6. 实跑与未实跑的范围记进日志与阶段卡；工具输出 pending ∪ N。
7. 新决定（不只 agent 行）在日志里可追溯：aid。没有 log 时跳过；首次接入时迁入的存量决定不算新决定；随第 3 阶段与 GUIDE 的说明同批上线（现行 GUIDE 只改落点时不要求写日志）。
8. 未改动的基线旧行（含只改状态或落点的行）不认领本批新塞进它落点的允许行：出 note，指明哪一行、怎样改。
9. N（有可用基线 profile 时新增、未登记的模板差异，见 balanced-agreed 第 3 节）进日常 `check`：三种模式都检出。
10. 底线 2–8 的“削弱看得见”：
    - 底线 2：卡与 agent 文件预算相对基线提高或删除、`budgets.exempt` 新增条目，出 aid（N 只看相对模板的差异，基线 20、当前 30、模板 45 时 N 为空，所以要单独比基线）。
    - 底线 3：由 N 覆盖（这些键模板为空，新设即是新差异）。
    - 底线 4：`reachable`、`entries`、`pathPrefixes` 在基线树上的覆盖集缩小，基线原有的 log 文件移出，有基线 profile 时 `init.docs` 变动，出 aid。
    - 底线 5：`history.base` 是以 HEAD 或 @ 起点的表达式（判据同 balanced-agreed 第 4 节，不依赖 git），出 aid；在 git 仓库且有提交时，显式值解析不了，出 aid；不在 git 维持现有 note。
    - 底线 6：已定（受保护集合 P 与“没有检查读取的 .md”的 aid）。
    - 底线 7：相对基线，同版本下 `core.files` 哈希变、`core.dir` 或 `core.source` 改（`core.source` 从缺失或 null 补成包常量不报）、公理哈希变，出 aid；公理哈希变一律提示人核对有没有引了 owner 原话的新决定行，不去机械判引号。当前树失配的既有 gate 不变。
    - 底线 8：`codeExtensions` 缩小、`ignore` 吞掉基线时被覆盖的源码，出 aid。
    - 合法调整（迁移目录、源码确实退役）照报，由人看依据。首次接入没有基线 profile 时，这些比较不把 `init` 写下的初值算作变动。
11. 同批交集（放宽影响的路径与本批改、删的基线文件相交）：三种模式都在治理报告里看得见。
12. 检查何时运行：verify 命令、CI、AGENTS.md 指令、可选的钩子。

## 3. B：随模式变
- 技术决定权：direct 人定、agent 辅助；balanced 人定架构、agent 定已定方向内的约定；delegated agent 在委托内定。产品意图、必问清单、治理三种模式都归人。
- By 列、委托授权与模式切换；底线禁令与同批禁令（只在非 direct 下 gate）。
- 放宽由谁确认，N 是否失败：direct 由人确认，N 只报告（不改 AD-16 的退出行为）；balanced 只认 `By: owner`，N 未登记即失败；delegated 认 owner 或有效委托下的 agent，N 未登记即失败。
- 谁验收、谁关单：agent 交付给人时停在交付；direct 下人当场实跑确认（或自写自验）可一步验收，不必拆两次提交；日常小维护不新增一轮人的验收；人接着提新需求不算验收。
- 6 行白话验收单的格式：只在 balanced、delegated 用；direct 照现有日志的技术记录（A 类的实跑证据与 pending ∪ N 照有）。
- 谁执行维护、谁装钩子：direct 只给示例；delegated 已授权，不覆盖已有；balanced 待拍板。
- garden 由谁跑：direct 由人或人指令 agent；非 direct 由 agent 新开只读会话做，并写明是自己跑的。
- 模式选择本身。

## 4. 决策表表头
保持 mode-agreed 第 0 节：模板表头统一补第 6 格 By（可选列，空＝owner；direct 用户不填；切换模式不必改表头）。格式化工具把 5 格行补成空的第 6 格时，解析结果与缺这一格相同；第 2 阶段 3b 比较旧行时，把缺格与空格归一为同一个空值。

## 5. 排期
- 第 2 阶段（不改 `core/` 的纯工具检查，三种模式同开）加入：连线 aid、底线 2、4–8 的“削弱看得见” aid、旧行不认领新允许行的 note、N 的日常检出（先统一作 aid）。
- 第 3 阶段改称“三种模式的共同维护规程与模式权限”：garden 阈值 aid 与 `Garden:` 格式、开工与交付规程、两段式状态与待验收标记、新决定见于日志的 aid、6 行单（非 direct）、By 与底线禁令、N 在非 direct 下升 gate、交互式 `init`，对三种模式同批发版。共同规程写进旧入口能到达的 GUIDE 现有二级节（`update` 不重写项目入口）。
- direct 对照要在同一版工具上重跑；第 1 阶段的旧数据不能完全替代。

## 6. owner 拍板（替换 balanced-agreed 第 0 节的 5 项；2026-12-02 六项都同意，AD-20）
1. 新增 balanced 与三层边界。
2. balanced 复用全部保护；agent 不得确认放宽。
3. 非 direct 且有基线时，新增未登记的模板差异让 `check` 失败，包括收紧后仍宽于模板的新值；direct 下只报告。
4. 交互式 `init`：先选模式再问目录；只写 profile；加 `@inquirer/select` 4.x 依赖。
5. 钩子安装授权扩到 balanced（委托生效后安装，不覆盖已有）。
6. 第 2 节的 A 类机制扩到三种模式：direct 下以 aid、note 与规程出现，不改普通 `check` 与 `onboard` 的退出行为。

实现方案见 [modes-impl.md](modes-impl.md)。
