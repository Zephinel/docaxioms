复审第 2 轮（只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 /Users/rexxin/Development/docaxioms-leftovers，分支 leftovers，最新提交 0d2f98b；对比 main：`git diff main HEAD`；本轮改动：`git diff a9b4fac HEAD`。

这一批的内容见同目录 leftovers-review1.md（第 1 轮简报，请先读）。第 1 轮 Pi 的报告在同目录 pi-lo1.md（无 P1，1 条 P2，9 条 P3，5 条 NIT）。agy 第 1 轮没有收到任务，所以 agy 这一轮请按第 1 轮简报的全部要查项审整个 `git diff main HEAD`，再看本轮改动。

本轮按 Pi 的发现改了：
1. P2：onboard 某一步没跑成时，它的结果是“未知”（null），不再写成“没有”：`replaced`、`pending`、`recorded` 三态（数组或对象 = 已知；undefined = 确实没有 init 记录；null = 读不到）；依赖 `replaced` 的步骤（files still to retire、the entry、imports、archives、coverage）在它为 null 时不跑，`relaxations` 依赖 `moving` 也不跑；profile 读不到时同样返回 null。CLI 打印 `replaced at init: unknown (a step could not run)` 和 `owner to confirm: unknown (a step could not run)`。两个同名步骤分开命名（files still to retire）。
2. P3-1：缺陷 35 的测试改为精确断言：notes.md、GUIDE.md、AGENTS.md 各自读不到时，哪些 onboard 步骤报 could not run（只这些）；其余步骤的结果仍是已知；profile 读不到时三项为 null，CLI 退出 1 并打印 unknown。
3. P3-2：GUIDE 二级节的测试改为每节的锚点必须等于它标题单独生成的锚点（github-slugger 的 slug），`## The profile.` 这种会被抓到。
4. P3-3：walkthrough 横幅测试不再绑 HTML 细节（class 含 snapshot、紧跟 h1、含两个链接，顺序不限）。
5. P3-4：check() 里 projectChecks 的 fileFault 包进 try。
6. P3-5、P3-6：接入指南第 5 节写明磁盘不报文件号时按链接自己的名字量；第 1 步写明 `could not run` 不是文档问题。计划缺陷 28 行同步。
7. P3-8：计划里重复的 #22 删掉，文首快照改为 40dca46，缺陷汇总加 35，缺陷 35 改为“在读它的那一步”。
8. NIT：遮蔽的 `why` 改名；resolveTarget 的 `//` 分支加注释（反斜杠网络共享读作 `//server` 时会走到）；横幅样式；横幅措辞统一。
未改：P3-7（缺陷 33、34 对使用者的说明）要改 core 的 GUIDE，需 owner 决定；README 已用到 7993/8000 字符。P3-9（#23 的契约补决策 AD-18）是 owner 的决定。

请一次扫完，列出全部问题（不要只报第一个），按 P0–P3 分级，每条给位置、复现（输入→实际→期望）、改法。中文。最后一行“结论：……”，写明有没有 P1 及以上。
