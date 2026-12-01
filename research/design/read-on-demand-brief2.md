复审第 2 轮（只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 ../docaxioms-review（docaxioms 的同级目录），已在分支 read-on-demand 的最新提交，对比 main：`git diff main HEAD`。从 main 开出，与其他分支无关。

做的事：迭代方案“接入链收尾”第 2 项，缩短必读链。templates/AGENTS.md 原来要求按顺序读公理、整份 GUIDE、阶段卡、索引；现在开头只要求读公理、阶段卡和索引里与任务相关的页（并链到 GUIDE 的 Before work），GUIDE 按任务列出各节的链接（带锚点），“开始任务前”打开相应的节。onboard 的 entry-specification 照常通过。

第 1 轮（Pi）的发现与本轮改动（最新提交）：
- P1：入口漏了改代码，以及记录完成的一步、新事项、研究、阶段卡或 owner 决策。现在加了两条，都链到 GUIDE 的 Which document owns what：一条管改代码、改文档内容和这些记录；一条单独管 owner 的决定或撤回，并写出“只记录 owner 本人的决定”。
- P2：测试曾把三级标题也当成必须链到的节，现在只看二级标题；测试现在还要求每条带锚点链接的文字等于那一节的标题，开头一段只能链公理、阶段卡、索引和 Before work，GUIDE 不带锚点的链接只能有一处。
- 措辞：“why” 改为节名 Before work，“a note” 改为 “a check that prints a note”。

请一次扫完，列出全部问题（不要只报第一个），按 P0–P3 分级，每条给位置、复现（输入→实际→期望）、改法。要查：
- 新入口对第一次进项目的 agent 是否够用：每条“任务 → GUIDE 节”是否对得上那一节的内容；有没有任务找不到该读的节；措辞是否会让 agent 跳过必须读的规则（提交前的 check、owner 决策的记录方式、退役文档等）；
- 上一轮的修复是否完整、是否带来新问题；
- 和 core/GUIDE.md 的 Before work、src/onboarding.md、README、本仓库 AGENTS.md 规则是否一致；core 不能改（AD-1 到 AD-4）；
- `init --docs`、`--core` 改到别的目录时，带锚点的链接是否改对、check 是否通过；GUIDE 标题改动或新增二级节时测试能否抓到；
- 预算（100 行/6000 字符）、onboard 的其他检查、测试本身是否锁住了该锁的东西、有没有过度锁死。
中文。最后一行“结论：……”，写明有没有 P1 及以上。
