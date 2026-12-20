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
- 成品复审（owner 要求，[任务书](graph-step7-final-brief.md)）：[Pi](pi-graph-step7-final.md) 无 P1；[codex](codex-graph-step7-final.md) 两条 P1，实跑都成立：子模块设了 `ignore = dirty` 时里面的改动被说成没有；`docaxioms.json` 有合并冲突时整份简报出不来。

## 从根因重修

owner 要求三方给出一个完整方案，从根因做结构性修复，不再打补丁，并反复审到没有重大问题。四个根因：

| 根因 | 由它来的问题 |
|---|---|
| 哪里都能用任何参数运行 git，只读、看全、不受设置影响全靠每个调用方自己知道 | 写索引、拆分索引、子模块的索引、fsmonitor；隐藏的未跟踪文件和子模块改动；`init`、`update` 漏看 docaxioms 检出里的未跟踪文件 |
| “不知道”会显示成“没有” | 读不了的目录；无效设置被删掉后显示成比较过，或改用默认值 |
| 一个部分失败，别的部分也没有了 | 配置有冲突时没有简报 |
| 测试跟着个案走 | 换一个命令、一种仓库又漏；什么都没读到也算通过 |

规矩写在[方案](graph-step7.md)第 7 节，测试在 `test/reads.test.mjs`。讨论的经过：

- 第 1 轮（[任务书](graph-step7-structure-brief1.md)，带可以运行的原型）：两家都认可根因。[codex](codex-graph-step7-structure1.md) 同意并附修改，[Pi](pi-graph-step7-structure1.md) 不同意第 1 到 4 点。他们的主张先实跑：成立的是按命令名放行不够（`config a b` 会写）、项目文件清单丢掉了没有读到的部分、没有基线时五个命令都不提读不了的目录、`history.base` 和 `card.maxLines` 无效时改用了默认值；不成立的是 `openUntil` 无效会让完成的条目重新出现。
- 第 2 轮（[任务书](graph-step7-structure-brief2.md)）：[codex](codex-graph-step7-structure2.md) 和 [Pi](pi-graph-step7-structure2.md) 都答复 AGREE，没有新的 P1。他们附的小改都做了：公共设置盖不掉，只读写法按选项放行，`show --output` 不放行；没有读全时限定“没有文件匹配”的范围；`onboard` 无权查看归档时不再说丢了。
- 按这个方案改好以后复审（[任务书](graph-step7-final2-brief.md)）：[codex](codex-graph-step7-final2.md) 三条 P1，[Pi](pi-graph-step7-final2.md) 一条，与其中一条相同。实跑都成立：只有子模块里有新文件、而设置隐藏未跟踪文件时说没有改动；没有基线时把读不了的目录说成没有文件匹配；过期的 pin 在读不了的目录里时说没有要复核的。Claude 另查出一条：`onboard` 让人删掉一个其实无权查看的 `@import`。
- 第 3、4 轮（[任务书 3](graph-step7-structure-brief3.md)、[任务书 4](graph-step7-structure-brief4.md)）：规矩有了，但仍要每一处自己记得说“没有读全”，所以改在边界上给唯一的答案。第 3 轮两家都不同意（[codex](codex-graph-step7-structure3.md)、[Pi](pi-graph-step7-structure3.md)）；第 4 轮没有 P1，[Pi](pi-graph-step7-structure4.md) 同意，[codex](codex-graph-step7-structure4.md) 还要求改几处 P2，都写进了[实施计划](graph-step7-plan.md)。对计划，[Pi](pi-graph-step7-plan5.md) 同意，[codex](codex-graph-step7-plan5.md) 只要求一处：已确认不在范围内的目标保留 `no-match`，已照改。
- owner 改了分工：从这里起由 codex 实现，Claude 负责审查和串起流程，评审用另起的 codex 会话。
- codex 实现后复审（[任务书](graph-step7-review5.md)）：[Pi](pi-graph-step7-impl5.md) 无 P1，[codex](codex-graph-step7-impl5.md) 一条 P1。Claude 逐行审没有审出这一条，只查出一条 P2。P1 用系统的拒绝实跑成立：macOS 以 `Operation not permitted` 拒绝读取时，改过的文件被漏掉而没有说明。原因是按已知的坏消息判断，改为只放过已知无害的。连同已复现的 P2 按四个原因写成[复审计划](graph-step7-plan6.md)，两轮讨论：[codex 1](codex-graph-step7-plan6.md)、[Pi 1](pi-graph-step7-plan6.md)、[codex 2](codex-graph-step7-plan6b.md)、[Pi 2](pi-graph-step7-plan6b.md)。第 2 轮 Pi 同意，codex 还要求的两处照它说的写入，没有再问一次。
- 修好后复审（[任务书](graph-step7-review6.md)）：[Pi](pi-graph-step7-impl6.md) 无 P1。[codex](codex-graph-step7-impl6.md) 一条 P1：判断文件有没有改动时，git 会运行项目配置的过滤器，Git LFS 的过滤器会往 `.git/lfs` 写对象。用写法相同的过滤器实跑成立，但 main 的 `impact` 和普通的 `git status` 也会这样写，三方同意它是限制，不是 P1，写进方案第 7 节。两家另有五条 P2，实跑都成立。
- 第三次修复（[计划](graph-step7-plan7.md)，两轮讨论：[codex 1](codex-graph-step7-plan7.md)、[Pi 1](pi-graph-step7-plan7.md)、[codex 2](codex-graph-step7-plan7b.md)、[Pi 2](pi-graph-step7-plan7b.md)）：第 2 轮 Pi 同意，codex 还要求的一处照它说的写入。文档在不在范围内按固定顺序问，第一个确定的答案算数；路径是否落在没有读到的范围里只由一个函数回答，映射比较也用它；`impact` 说出未提交改动为什么不知道；`update` 和 `onboard` 不再让人到项目外去写。Claude 逐行审，实跑出一条 P2：归档进不去时，`onboard` 丢掉了“原文件还在”这个已确定的事实，已由 codex 修好。
- 最后的复审（[任务书](graph-step7-review7.md)）：[codex](codex-graph-step7-impl7.md) 和 [Pi](pi-graph-step7-impl7.md) 都没有 P0、P1。codex 留下一条 P2，见“留给后面”。
- 三方同意留下的：对同一个问题问两次 git 而答案相同的几处；名字里有换行的文件。

按[实施计划](graph-step7-plan.md)，路径查询只在能确认不存在时返回空。清单按路径记录遗漏，搜索仍报告读到的结果。两份日志中有一份无法查看时，判断日志名是文件还是匹配式也可能失败，所以在识别日志时保留其余日志。映射比较自己给出未能比较的原因，供影响报告和开工简报共用。

第二次修复按[复审计划](graph-step7-plan6.md)执行。Git 的工作树读取只放过已知无害的诊断。冲突索引按路径去重，锚点与指定范围的 pin 共用文档范围判断。检查先收集遗漏，再给出搜索结论，保护基线的遍历失败留给依赖它的检查。更新时区分入口缺失和无法读取。仅缺基线时，映射的 JSON 也给出原因。

## 验证

- 一份在看实现之前照方案写的验收脚本，62 项断言全部成立。
- 故意改坏代码：第二次修复后改坏 102 处，抓到 97 处；漏掉的 5 处都是测试没有覆盖，已在第三次修复时补上。第三次修复后加上新代码，共 118 处。与新代码有关或上次漏掉的 28 处都重跑了：先漏了 5 处，其中 4 处补了测试后抓到；剩下 1 处（忽略规则查询途中遇到的遗漏不记录）在普通场景下输出没有区别，因为列文件清单时已经报过。其余 90 处的代码没有变，第二次修复后都抓到过。
- `npm run check`：通过，1059 项测试，0 失败，1 项跳过（磁盘不区分大小写）。
- 与 main 比较旧命令的输出：在本仓库和 Dex 的临时副本上各跑 7 次（`check`、`impact`、`garden`、`onboard`、`pin`），10 次逐字节相同，4 次 JSON 只多了 `missed`、`dirtyReason` 字段；`hooks` 相同。
- Dex 的临时副本（W20 的 direct 副本，没有动原副本）：

| 场景（都是造出来的改动） | 结果 |
|---|---|
| 改一半代码就停，什么都没写 | 第一项报出 2 个文件，计划里没有暂停的条目；`impact` 指出架构页要复核 |
| 给计划的一条加上暂停标记 | 改动仍是第一项，并说明暂停的条目不一定解释了它们 |
| 提交以后 | 没有未提交的改动，暂停的条目照列 |
| 修复后在新的临时副本上：改代码、改文档、加新文件 | 三个都排在最前；连跑两次输出相同；没有写任何文件 |
| 同上，整个 `docs/` 读不了 | `start`、`impact`、`check`、`pin`、`garden` 都点名它，没有说没有改动 |
| 同上，系统拒绝读取一个改过的文件 | 说明清单可能不全，并点名这个文件 |
| 旧入口运行 `update` | 打印要补的一行，入口不变；补上以后不再提示 |

## 留给后面

- 归档目录链到项目外、又没有权限进入，而原文件还在时，`onboard` 仍提示迁到那里；main 也一样。
- 通向项目外的 `decisions.file`、`card.file`、映射的文档等一律算不在，这是原有的约定；要不要改，另行决定。
- 标记写错格式（大写、日期不是 YYYY-MM-DD）不会被认出，也不提示。
- 会话开始时自动运行，由各项目按自己的 agent 配置；有没有人真的运行它，在试点上看。
- full 档读任务页，随第 8 步。
