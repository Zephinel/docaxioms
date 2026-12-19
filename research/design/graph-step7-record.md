# 依赖图第 7 步：开工核对的实现记录

Status: done（2026-12-19；实现 codex，审查 Claude、codex 新会话、Pi）

规则见 [graph-step7.md](graph-step7.md)（AD-32），任务书见 [graph-step7-brief.md](graph-step7-brief.md)。

## 做了什么

- 新命令 `docaxioms start`，只读：`src/start.mjs`，也从 `src/index.mjs` 导出。
- 未提交改动的读取只有一处（`src/git.mjs` 的 `uncommitted`），`impact` 报告头也用它：用户隐藏未跟踪文件时不再漏报；有目录读不了时说没法核对，不说没有。
- 计划里哪些条目未完成，只有一处判断（`src/check.mjs` 的 `openItems`），原有检查的结果不变。
- `update` 在入口没有提到这条命令时打印可以照抄的一行，不改入口。
- GUIDE 两处、模板入口、接入指南、README 随代码改。

## 评审

- Claude 先逐行审：一处措辞（设了但无效的 `card.file` 说成“没有设置”），已改并补测试。下面两条 P1 没有审出来。
- 第 1 轮（[任务书](graph-step7-review1.md)）：[codex](codex-graph-step7-impl1.md) 两条 P1，[Pi](pi-graph-step7-impl1.md) 无 P1。都先实跑：
  - 有目录读不了时 Git 只给警告，`start` 和 `impact` 都报没有改动：成立，已修。
  - 映射写错键名时显示成比较过、没有发现，而单独的 `impact` 拒绝运行：成立，已修。
  - P2：被外层仓库忽略的项目显示外层的分支，已修；同一栏既有条数又写没有比较，改为点名是哪一条映射。
- 第 2 轮（[任务书](graph-step7-review2.md)）：[codex](codex-graph-step7-impl2.md)、[Pi](pi-graph-step7-impl2.md) 都无 P1。codex 指出新测试在 root 和 Windows 下整组跳过，已拆开，只跳过读不了目录的那一段。
- 第 3 轮（[任务书](graph-step7-review3.md)），只看索引副本：[codex](codex-graph-step7-impl3.md) 无 P1，[Pi](pi-graph-step7-impl3.md) 一条 P1：拆分索引时会在 `.git/` 留下文件。实跑成立，条件比它说的窄：设了 `core.splitIndex` 而索引还没有拆分（每次多留一个，是这个副本引入的），或阈值为 0（直接运行 `git diff` 也会）。已修：副本不拆分。
- 第 4 轮（[任务书](graph-step7-review4.md)），owner 要求把这个问题同步给两家一起考虑：拆分索引修对了，又各报两条。[codex](codex-graph-step7-impl4.md)：子模块的索引会被改写；[两家](pi-graph-step7-impl4.md)：会启动 fsmonitor 的后台进程。实跑都成立，这一步之前就有。Pi 另报部分克隆会取回缺失的对象，没有实跑，列为承诺之外。
- owner 要求三方定一个方案再修（[任务书](graph-step7-index-brief.md)，[codex](codex-graph-step7-index.md) 和 [Pi](pi-graph-step7-index.md) 都答复 AGREE）：只在 `src/git.mjs` 的 `options` 一处，给每条 git 命令关掉可选的索引写入、fsmonitor 和索引拆分，`git diff` 仍读副本；承诺的范围写进方案第 7 节；codex 补的例外（临时目录写不了）已写入。不再找更少见的写入。

## 验证

- 一份在看实现之前照方案写的验收脚本，62 项断言全部成立。
- 故意改坏代码 33 处，没有改动的对照组通过。第一次有效的运行漏了 3 处，都补了测试。其中“只读命令写索引”补好测试后查出一个真问题：`git diff` 遇到时间变了、内容没变的文件会写索引，`start`、`impact` 和 `check` 都会（后两个在这一步之前就会）。现在 `git diff` 读索引的临时副本（`src/git.mjs`）。
- `npm run check`：通过。
- Dex 的临时副本（W20 的 direct 副本，没有动原副本）：

| 场景（都是造出来的改动） | 结果 |
|---|---|
| 改一半代码就停，什么都没写 | 第一项报出 2 个文件，计划里没有暂停的条目；`impact` 指出架构页要复核 |
| 给计划的一条加上暂停标记 | 改动仍是第一项，并说明暂停的条目不一定解释了它们 |
| 提交以后 | 没有未提交的改动，暂停的条目照列 |
| 旧入口运行 `update` | 打印要补的一行，入口不变；补上以后不再提示 |

## 留给后面

- 标记写错格式（大写、日期不是 YYYY-MM-DD）不会被认出，也不提示。
- 会话开始时自动运行，由各项目按自己的 agent 配置；有没有人真的运行它，在试点上看。
- full 档读任务页，随第 8 步。
