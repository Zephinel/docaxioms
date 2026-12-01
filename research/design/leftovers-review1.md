复审第 1 轮（只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 /Users/rexxin/Development/docaxioms-leftovers，分支 leftovers，最新提交 a9b4fac；对比 main：`git diff main HEAD`。

这一批收几项遗留问题：

1. **合并了一直没开 PR 的 defect-fixes 分支**（提交 2edfd56…0bd7a91，从 #22 合并后分出；它在自己的分支上复审了 4 轮，最后两边都没有 P1）。内容：缺陷 33（BOM：照原文解析，语法树和 micromark 记号的偏移在一处加回 1 位；首行的行文本去掉 BOM；文件中间的 U+FEFF 是正文）、缺陷 34（地址判断只有一处，协议至少两个字母；导入先认文件再认地址；盘符和反斜杠网络共享报出了仓库；`//` 仍是地址）、缺陷 28（agent 文件按代表的名字量预算，含大小写不同的和留在项目里的符号链接；链到另一个现行 agent 文件的链接就是那个文件，只量一次）、缺陷 6（决策号两边的边界）。合并提交 3479c3a 解决了两处冲突：test/docaxioms.test.mjs 两边各加的测试都保留；research/迭代方案.md 的第 1、2 项用 main 的写法并改成 PR 号，缺陷 33、34 用 defect-fixes 的“已修”行。这次要把 defect-fixes 当作和 main（含 #23 的 read-on-demand：templates/AGENTS.md 按需读、onboard 的 entry-guide-parts、markdown/project 的 `place`）一起审：合并后两边的改动有没有互相影响。
2. **缺陷 35**：onboard 读到读不到的现行文档（如没有读权限）时抛异常退出。根因是 `onboard()` 直接调用自己的各步（coreFailures、entryFailures、coverageFailures……），不像 check 那样每项经过 runCheck。现在每一步都经过同一个 `step`，抛错的一步报 `check-not-run`（“<步骤名>: could not run: <原因>”），其余照常；`transitions` 和 `relaxations` 也一样（后者失败时 pending 为空）。check.mjs 导出了 `why`。
3. **GUIDE 两个二级标题重名**：入口按标题的锚点链到各节，重名时第二个只能写 `#xxx-1`。不在 onboard 里补丁，而是在模板测试里锁住 core/GUIDE.md 的二级标题互不相同（不区分大小写）。
4. **本仓库 AGENTS.md** 原来要求通读 GUIDE、GARDEN、README；改成先读公理和 README，改到 GUIDE 或 GARDEN 某一节描述的东西时读那一节，改这两份文件本身时整份读（AGENTS.md 预算 50 行 / 2000 字符，现在 1781 字符）。
5. **walkthrough/** 是提交 d840742 的导读快照（HTML，不在检查范围内）：每页 h1 下加了快照横幅，写明之后的改动不在其中、现行说明见 README 和 core/GUIDE.md；新测试要求每一页都有。
6. **计划**：已完成列表补 #22、#23；缺陷 35 改为已修；defect-fixes 留下的分支名改为 leftovers（开 PR 后换成 PR 号）。

自测：缺陷 35 的新测试在旧代码上抛 EACCES；GUIDE 加一个重名的二级节、删掉一页的横幅，相应测试失败。`npm run check`（414 个测试 + 本仓 check）通过。

请一次扫完，列出全部问题（不要只报第一个），按 P0–P3 分级，每条给位置、复现（输入→实际→期望）、改法。要查：
- defect-fixes 与 main 合并后：#23 的 entry-guide-parts、`place`、模板测试和 defect-fixes 的 BOM 偏移、地址判断、agent 文件清单有没有冲突或遗漏（例如入口以 BOM 开头、入口链接写成盘符、入口是符号链接时 entry-guide-parts 的行为）；defect-fixes 第 4 轮复审遗留的 P2（Windows 上 dev:ino 缺兜底）是否还在；
- 缺陷 35 的修法是否完整：还有哪些路径会让 onboard 或 check 因读文件、stat、realpath 抛出而整体崩溃；`step` 的名字和顺序、输出是否清楚；`--json` 和 CLI 的退出码；
- 第 3–6 项是否合理、措辞是否清楚、与 core/GUIDE.md、README、src/onboarding.md、本仓库规则（AGENTS.md、docs/decisions.md 的 AD-1 到 AD-17）一致；
- 测试是否锁住了该锁的、有没有过度锁死。
中文。最后一行“结论：……”，写明有没有 P1 及以上。
