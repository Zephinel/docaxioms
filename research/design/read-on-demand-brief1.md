复审第 1 轮（只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 ../docaxioms-review（docaxioms 的同级目录），已在 19569ef，分支 read-on-demand，对比 main：`git diff main HEAD`。这一步与 defect-fixes 分支无关，从 main 开出。

做的事：迭代方案“接入链收尾”第 2 项，缩短必读链。templates/AGENTS.md 原来要求按顺序读公理、整份 GUIDE、阶段卡、索引；现在开头只要求读公理、阶段卡和索引里与任务相关的页（并链到 GUIDE 的 Before work 说明理由），GUIDE 按任务列出各节的链接（带锚点），任务到了再读。仍链到公理和 GUIDE，onboard 的 entry-specification 照常通过。新测试（test/docaxioms.test.mjs 末尾）要求 GUIDE 的每个二级标题在模板入口里都有一条带锚点的链接，且不再出现 “in this order”；它在 main 上失败。test/onboard.test.mjs 里一条原来只替换一个 GUIDE 链接的测试，改成去掉全部 GUIDE 链接，意图不变。

请一次扫完，列出全部问题，按 P0–P3 分级，每条给位置、复现（输入→实际→期望）、改法。要查：
- 新入口对第一次进项目的 agent 是否够用：每条“任务 → GUIDE 节”是否对得上那一节的内容，有没有任务找不到该读的节，措辞是否会让 agent 跳过必须读的规则（例如提交前的 check、owner 决策的记录方式）；
- 和 GUIDE 的 Before work、接入指南（src/onboarding.md）、README、AGENTS.md 规则是否一致；core 不能改（AD-1 到 AD-4），本仓库 AGENTS.md 的约束照常；
- `init --docs`、`--core` 改到别的目录时，带锚点的链接是否改对、check 是否通过；GUIDE 标题改动时测试能否抓到；
- 预算（100 行/6000 字符）、onboard 的其他检查、测试本身是否锁住了该锁的东西。
中文。最后一行“结论：……”，写明有没有 P1 及以上。
