复审第 5 轮（agy 的确认轮；只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 /Users/rexxin/Development/docaxioms-leftovers，分支 leftovers，最新提交 c735c99；对比 main：`git diff main HEAD`；你上次审到 c541cd6，之后的改动：`git diff c541cd6 HEAD`。

你第 4 轮（agy-lo4.md）无 P0–P2、3 条 P3；Pi 第 4 轮无 P0–P2；Pi 第 5 轮（pi-lo5.md）无 P1、1 条 P2（就是你的 P3-2：被忽略的同名文件也算双胞胎）、5 条 P3。两次提交的改动：
1. 你的 P3-1：每一步声明自己读的设置（`run(name, reads, work, { needsInit, unless })`），读的设置无效就报 `<步骤>: not run: …`，不再给错的改法；读取清单已按 Pi 第 5 轮收窄到具体子键（替换记录 = init.replaced、ignore、history.dir；the specification = core.dir、core.version、core.files；imports/archives 读 decisions 的 file、id、landedSection）；roles 一步声明为空并写明理由。“和模板比较时不读的设置”清单移到 src/relaxations.mjs 导出为 `notCompared`（加了 research.openUntil；注意 openUntil 无效时校验会丢掉整个 research，所以比较仍是未知，这是对的）。
2. 你的 P3-2 / Pi 的 P2：磁盘上有多个只差大小写的名字时，只算项目的文件（`p.all` 与 agent 文件），被 git 或 ignore 忽略的不算；测试在区分大小写的临时 APFS 卷上跑过（旧代码失败、新代码通过）。
3. 你的 P3-3：步骤名单的问题改为显式白名单；目录有 x 无 r 的分支补了测试（git 仓库下可达）。
4. 其余：profile 里没有 init 记录（含 `init: null`）时替换记录就是“没有”；`namesOnDisk` 只算文件和链接，什么也没找到时按未知处理；Pi 第 4 轮 P3-1 的四个复现都有测试；接入指南第 1、5、7 节与计划第七节同步。
npm run check：419 个测试，418 通过、0 失败、1 跳过（区分大小写磁盘才跑的那条）。

请一次扫完，列出全部问题，按 P0–P3 分级，每条给位置、复现、改法。中文。最后一行“结论：……”，写明有没有 P1 及以上。
