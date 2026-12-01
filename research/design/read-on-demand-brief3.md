复审第 3 轮（只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 ../docaxioms-review（docaxioms 的同级目录），在分支 read-on-demand 的最新提交 147ff92，对比 main：`git diff main HEAD`；本轮改动：`git diff 3c9bc48 HEAD`。

做的事：迭代方案“接入链收尾”第 2 项，缩短必读链。templates/AGENTS.md 开头只要求读公理、阶段卡和索引里与任务相关的页，GUIDE 按任务列出各节的链接（带锚点），到时再读。

第 2 轮（Pi + agy）发现按根因合并后，本轮的修法：
1. 路由只在“开工前”触发，漏了任务中途和收尾才碰到的事（agy P1：不提交的任务不读 Accept a change、不跑 check；关闭事项；Pi P2-3、P3-4；agy P2-1：研究归档、改 history 文件、推翻决策、已知限制）。导语改成“开工前，以及任务中途碰到另一节时”；各条按 GUIDE 各节的实际内容重写：Accept a change 一条覆盖“加文档或链接、关闭事项、结束任务前”；check 那行改为“结束任务前，以及提交或推送前”；Retire 一条覆盖过时文档、研究进 history、修 history 文件；pins 一条写“改了被描述钉住的代码”。
2. 按节跳读会漏掉 GUIDE 节外的规则（agy P2-2）：入口第一段直接写出“不读 history，除非追查决策来由”和“`docaxioms/` 里的文件是钉住的副本，不在这里改”（`init --core` 会把这段文字里的目录名一起改写，已实测）。原来的 “(locked: never edit it)” 并入这句。
3. 测试绑行号、绑写法（Pi P2-2、P3-6；agy P2-3、P3-1）：第一段按 AST 的第一个段落取，不看行号；链接按目标识别（去掉 `./`，引用式链接经 definition 解析）；链到二级节的链接文字须等于节名，链到别的锚点只要求 GUIDE 里有这个锚点（允许深链）；每个二级节都要有入口；整份 GUIDE 的链接只能有一处且不在第一段。纯文字的“先通读 GUIDE”测试锁不住，归审查。
4. onboard 只看有没有链到 GUIDE 文件（agy P2-4：删掉路由表只剩 #before-work 也通过）：新增 `entry-guide-parts`——入口链了 GUIDE 的某一节，就必须链到 GUIDE 的每个顶层二级节；只链整份 GUIDE 也通过（老项目）。src/onboarding.md 第 5 节同步。test/onboard.test.mjs 加了两种情形，并给自定义目录那条测试补了 `out.failing`。
5. 文档：research/迭代方案.md 第 42 行改了主语，并记下代价——GUIDE 的二级标题成了项目入口的锚点，改名时项目 check 报 link-anchor-missing，update 不改项目入口；新增二级节时项目再跑 onboard 会报缺节；改 GUIDE 二级标题按破坏性变更对待（Pi P2-1，不在本步做工具迁移）。“no longer” 改成 “out of date”（agy P3-2）。
未改：本仓库自己的 AGENTS.md 仍要求通读（本仓的工作都可能碰到 core 的任一节）；walkthrough/ 是旧提交的快照；src/onboarding.md 1.1 的“读公理和 GUIDE”针对接入，需要全读。

自测：换回 main 的模板、首段折行后插入整份 GUIDE 链接、链到 GUIDE 里没有的锚点、GUIDE 新增二级节，测试都失败；首段正常折行、深链到三级标题，测试通过；旧 onboard.mjs 下新 onboard 测试失败。`init --core spec/law --docs doc/dev` 后 check、onboard 通过。npm run check（394 个测试 + 本仓 check）通过。

请一次扫完，列出全部问题（不要只报第一个），按 P0–P3 分级，每条给位置、复现（输入→实际→期望）、改法。要查：
- 上面每条修法是否完整、有没有带来新问题（尤其 entry-guide-parts：大小写、`--core` 目录、GUIDE 不存在或未读、入口链到 GUIDE 里不存在的锚点、引用式链接、旧项目升级后的影响、错误信息是否说清改法）；
- 新入口对第一次进项目的 agent 是否够用：每条“任务 → GUIDE 节”是否对得上那一节的内容，措辞是否清楚、会不会让 agent 跳过必须读的规则；
- 和 core/GUIDE.md、src/onboarding.md、README、本仓库 AGENTS.md 规则是否一致；core 不能改（AD-1 到 AD-4）；
- 预算、onboard 的其他检查、测试是否锁住了该锁的、有没有过度锁死。
中文。最后一行“结论：……”，写明有没有 P1 及以上。
