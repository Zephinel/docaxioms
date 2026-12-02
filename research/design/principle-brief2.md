调研第 2 轮：三种模式的分界原则（只读，不改任何文件，不运行 git 或 shell 命令）。

owner 原则（2026-12-02）：三种模式都保证文档不过时、不腐化、在合适的时候更新；区别只在 agent 决策参与的比重。
第 1 轮两方答复：/private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/codex-pr1.md、/private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/agy-pr1.md（结论一致，细节有差异）。材料：/private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/mode-agreed-e6eaec6.md、/private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/balanced-agreed-e6eaec6.md、/private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/plan-order-e6eaec6.md。
另附：第 4 轮复审 agy 的发现（/private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/agy-mp4.md）已照改 balanced-agreed，改动见 /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/mp5.diff（“只改状态或落点的旧行”按未改动行归属、superseded/withdrawn 的配对门禁、init.docs 锁限有基线时、作用域兜底句）。owner/空 By 行的 withdrawn 没有要求新增行，改为括号里写明 owner 撤回（声明不是证明）。请顺带核对这处 diff。

## 合并稿（请核对：同意，或给出会失败的具体输入）
分两类：A＝保证文档不过时、不腐化、按时更新，三种模式都有，级别可不同；B＝决定权分配，随模式变。兼有两者的机制拆开判。

A，三种模式都有（direct 下级别）：
1. 文档家务：随改动更新描述、阶段卡、日志，核对 pin，按规则退役旧文档——必须及时做是 A（GUIDE 规程）；谁执行、能自行决定到哪里是 B。发现旧文档里的隐含约束不当家务删掉。
2. 开工核对与交付清单（impact 前用 codeToDocs 与 pin 降级）：GUIDE 规程，三模式同；检查范围随任务缩小，不要求每次都做全量 garden。
3. 代码与文档连线 aid（有源码而 codeExtensions 为空；描述文档既无代码 pin 也不在 codeToDocs）：aid。排除角色文件、纯路由入口与 garden.exempt；只说“未登记机械依赖”，不断言过时。
4. garden 阈值 aid 与  行格式：aid＋规程。没有 log 时“提交数”一支降为 note，只判 codeToDocs ≥3。谁来跑是 B（direct 由人或人指令 agent；非 direct 由 agent 新开只读会话并披露）。 命令执行成功不算审计完成， 行对应实际审计。
5. 两段式交付验收的文档状态（Not verified、待验收标记、未验收不删计划不退研究、反馈按根因分三路）：通用规程。B 部分：agent 交付给人时停在交付；direct 下人自己当场实跑确认（或自写自验）可以一步验收，不必拆两次提交；日常小维护不新增一轮人的验收；人接着提新需求不算验收。
6. 实跑证据与未实跑范围（日志与阶段卡），工具输出 pending ∪ N：A，三模式同。6 行白话验收单的格式是 B：只在 balanced、delegated 用；direct 照现有日志的技术记录。
7. 新决定（不只 agent 行）在日志里可追溯：aid，三模式同。
8. 未改动的基线旧行不认领本批新塞进它落点的允许行：三模式同，出 note。
9. N（有基线时新增、未登记的模板差异）进日常 check：三模式都检出。direct 下 aid（不改 AD-16 的退出行为），balanced、delegated 下 gate（原第 12 项第 3 条）。
10. 底线 2–8 的“效果可见”部分在 direct 下作 aid，禁令部分仍只在非 direct 下 gate：底线 2、3 由 N 的 aid 覆盖，不另设；底线 4 的覆盖集缩小、基线 log 文件移出、 变动 aid；底线 5 的  为 HEAD/@ 起点表达式或显式值解析不了时 aid（不在 git 维持现有 note）；底线 6 已定 aid；底线 7 的 core 相对基线异动（同版本 core.files 哈希变、core.dir/core.source 改、公理哈希变而没有引原话的决定）aid，当前树失配的既有 gate 不变；底线 8 的 codeExtensions 缩小、ignore 吞掉基线已覆盖的源码 aid。合法调整（迁移目录、源码确实退役）照报，由人看依据。
11. 同批交集（放宽影响的路径与本批改、删的基线文件相交）：三模式都在治理报告里可见；只对 agent 名下的放宽 gate（B）。
12. 检查何时运行：A（verify 命令、CI、AGENTS.md 指令、可选钩子）；谁装钩子是 B（direct 只给示例，delegated 已授权，balanced 待拍板）。

B，随模式变：技术决定权分层、必问清单、By 列与委托授权与模式切换、放宽由谁确认与 N 是否失败、底线禁令与同批禁令、谁验收与关单、谁执行维护与装钩子、6 行白话单、模式选择。B 不表示三种答案必须不同（如产品意图始终归人）。
- 模板的决策表表头：By 列是 B。agy 提议 direct 写 5 格、非 direct 写 6 格；我倾向保持 mode-agreed §0 的“模板表头统一补第 6 格”（可选列，空＝owner；direct 用户不填；切模式不必改表头），请核对 agy 说的“格式化工具把少一格的行补成空列”会不会造成真实问题。

排期：
- 第 2 阶段（不改 core/ 的纯 CLI，三模式同开）加入：连线 aid、底线 4–8 的效果 aid、旧行不认领新允许行的 note、N 的日常检出（先统一 aid）。
- 第 3 阶段改称“三模式共同维护规程与模式权限”：garden 阈值 aid 与  格式、开工与交付规程、两段式状态与待验收标记、6 行单（非 direct）、By 与底线禁令、N 在非 direct 升 gate、交互式 init，对三模式同批发版；共同规程写进旧入口可达的 GUIDE 现有二级节（update 不重写项目入口）。
- direct 对照要在同一版 CLI 上重跑，旧基线数据不能完全替代。
- 存量 direct 项目升级后：只多报告，不要求补 By、重做旧决定或追认存量 pending。

拍板项（替换 balanced-agreed 第 0 节的 5 项，拟 6 项）：1 新增 balanced 与三层边界；2 balanced 复用全部保护、agent 不得确认放宽；3 非 direct 有基线时未登记的新差异 N 让 check 失败（direct 只报告）；4 交互式 init、只写 profile、加选择器依赖；5 钩子授权扩到 balanced；6 A 类机制扩到三种模式（上面 1–12，direct 下以 aid、note 与规程出现，不改 direct 的退出行为）。

请回答：逐条同意或给出会失败的具体输入；对 diff 也给结论。中文、简短。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
