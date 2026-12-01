复审第 4 轮（只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 /Users/rexxin/Development/docaxioms-review，在分支 read-on-demand 的最新提交 6190ec5，对比 main：`git diff main HEAD`；本轮改动：`git diff 147ff92 HEAD`。

做的事：迭代方案“接入链收尾”第 2 项，缩短必读链。templates/AGENTS.md 开头只要求读公理、阶段卡和索引里与任务相关的页，GUIDE 按任务列出各节的链接（带锚点），开工时和任务中途碰到时再读；onboard 新增 entry-guide-parts：入口链了 GUIDE 的某一节，就要链到每个顶层二级节，只链整份 GUIDE 也行。

第 3 轮（Pi + agy）发现按根因合并后，本轮的修法：
1. entry-guide-parts 自己另写了一套“链接 → 节”的匹配（agy P1、Pi P2-1 + P3-3/P3-4）：GUIDE 是目录、坏链接、仓外链接或管道时，`there()` 为真，随后读文件抛异常或挂起；也没排除图片和仓外链接，锚点没做大小写回退和百分号解码。现在只在 `p.isFile(guide)`（仓内、普通文件）时读；链接先滤掉 `outside` 和 `image`；锚点用 `p.passage(guide, anchor)` 解析，和 check 的 links and anchors resolve 同一套规则，按“解析到的段落是否等于该二级节的段落”判断。GUIDE 读不到时不报这一条，由 check 的已有发现报。
2. 报错和文档只给一条出路（agy P2-3、Pi P2-2）：报错补上 “or link only the whole guide”；注释改对；src/onboarding.md 第 5 节写明“链了整份又链了一两节的入口会失败，直到链全或去掉那几节”；迭代方案第 42 行补这条代价和“这条只由 onboard 守，check 不守”（Pi P2-3：本轮不把它升为 check 的 gate，按 GUIDE 的 A new rule or check，先不加门禁）；第七节第 3 条的未通过清单同步（agy P3-4）。
3. 入口措辞（agy P2-1、P2-2、P3-2；Pi P3-1）：check 那行恢复 “before a documentation commit”（GUIDE 允许代码和文档分两次提交），并把“结束任务”改为“结束一次改动”，只读任务不触发；Accept a change 一条加上锚点、改标题；pins 一条覆盖“写依赖具体代码的段落、改被钉住的代码、check 打印 aid 或 note”；Which document owns what 一条按事件写（finishing a step、finding a limit、closing or dropping an item）；“A new rule or check” 改为 “Adding a rule or a check”；profile 一条加上“读某个键对文档的要求”。
4. 测试（agy P3-3、Pi P3-6/P3-7）：模板测试要求标题后第一个块就是第一段；引用式链接用 parseMarkdown 的 definitions（首个生效、小写键）。onboard 测试不再绑模板句子，改用最小入口：只链整份通过；整份 + 一节报 entry-guide-parts，且报错列出其余 6 节并给两条出路；大写、百分号编码、`./` 前缀、引用式链接都算链到，图片不算；GUIDE 为目录或悬空链接时 onboard 不抛异常、不报这一条、其他检查报错。init --core 的测试断言首段的 `docaxioms/` 文字被改写成新目录。

自测：用上一提交的 onboard.mjs 跑新测试会失败（报错措辞；改了措辞后，百分号与图片那条失败；再修掉这两处后，目录那条抛 EISDIR）；在模板标题和首段之间插一个链整份 GUIDE 的列表，模板测试失败。npm run check（394 个测试 + 本仓 check）通过。

请一次扫完，列出全部问题（不要只报第一个），按 P0–P3 分级，每条给位置、复现（输入→实际→期望）、改法。要查：
- 上面每条修法是否完整、有没有带来新问题；尤其 `p.passage` 的比较（两个节段落文本相同时、锚点解析到 `<a id>` 或三级标题时、GUIDE 有重名标题时）；
- 新入口对第一次进项目的 agent 是否够用：每条“任务 → GUIDE 节”是否对得上那一节的内容，措辞是否清楚、会不会让 agent 跳过必须读的规则；
- 和 core/GUIDE.md、src/onboarding.md、README、本仓库 AGENTS.md 规则是否一致；core 不能改（AD-1 到 AD-4）；
- 测试是否锁住了该锁的、有没有过度锁死。
中文。最后一行“结论：……”，写明有没有 P1 及以上。
