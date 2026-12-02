复审第 4 轮（只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 /Users/rexxin/Development/docaxioms-leftovers，分支 leftovers，最新提交 c541cd6；对比 main：`git diff main HEAD`；本轮改动：`git diff 536a6d3 HEAD`。

这一批的内容见同目录 leftovers-review1.md；第 3 轮报告：pi-lo3.md（1 条 P2、9 条 P3、7 条 NIT）、agy-lo3.md（2 条 P2、4 条 P3）。

本轮按根因改了：
1. `roleFailures` 的跳过条件方向写反（两方 P2）：现在只有当磁盘上的名字本身不是规范名（`basename(real) !== agentName(real)`）、且该文件在 `p.agentFiles` 里（`agent-file-name` 会报它）时才跳过 `profile-path`；profile 写错大小写而磁盘正确、或文件被忽略时，照常报 `profile-path`。计划第七节对应一条加了例外说明。
2. 无效设置影响哪些步骤（agy P2-2、两方 P3-1）：`invalidKeys` 换成 `invalidSettings`（返回被丢掉的设置路径，列表项按它所在的列表算）。每一步只看自己读的设置：替换记录读 `init.replaced`、`history.dir`、`ignore`（`init.docs`、`history.base` 等不影响它）；和模板比较读除 `commands`、`codeExtensions`、`sections`、`codeToDocs`、`evolutionary`、`projectChecks`、`core` 中 `dir` 以外子键之外的全部设置。消息列出具体路径，空键名显示为 `""`。
3. agent 文件名不再猜（Pi P3-2/3/4/9、agy P3-3）：`namesOnDisk` 返回目录里与之只差大小写的全部名字，列不出时返回 undefined；列不出 → `budgets: could not run: …`；多于一个 → 新码 `agent-file-ambiguous`，一对只报一次；磁盘名不对 → `agent-file-name`，`file` 用磁盘上的路径；磁盘对、git 记录不对 → 建议 `git rm --cached <旧>`，再 `git add <新>`（不再建议 `git mv`）；`agent-file-unbudgeted` 也用磁盘上的路径；同一文件的同一类发现去重。
4. 文档：接入指南第 1 步写明 unknown 的两种来源（读不到的文件、无效的设置）、no record 的含义（profile 里没有 init 的记录：不是 init 建的项目无事可做，是的话从 git 找回）、`could not run` 与 `not run` 的区别；第 7 节写明比较本身跑不了时会报 `not run` 并失败。
5. 测试：缺陷 35 的测试改用显式步骤白名单（Pi NIT 3）；无效设置的测试先让 init 真的改名出一个过渡文件，再覆盖 `init.replaced`、`init`、`history`、`ignore` 无效时替换记录未知、`decisions` 无效时只有比较未知、`commands` 无效时一切照常、`init.docs` 无效时比较未知、CLI 打印 unknown 和具体设置名（agy P3-4、Pi NIT 5）；大小写不敏感磁盘的测试补“profile 写错、磁盘正确 → profile-path”和 `file` 字段为磁盘名；新增双胞胎测试（区分大小写的磁盘才能造出，macOS 上跳过；已在临时挂载的区分大小写 APFS 卷上跑通，第一次跑出两条重复发现，已改为一对只报一次）。两条改动的测试在 536a6d3 的代码上失败。
未改：Pi NIT 1（多个 BOM：只有文件开头一个是标记，其后的 U+FEFF 按缺陷 33 是正文）；Pi NIT 2（entry、imports 里各自重算 moving，结果一致，留作以后）；Pi NIT 6（README 只剩 1 个字符的预算）。“目录列不出来”这一支在真实运行中走不到（项目文件清单建不起来时整个 onboard 先报 could not run），只作兜底，没有测试。

请一次扫完，列出全部问题（不要只报第一个），按 P0–P3 分级，每条给位置、复现（输入→实际→期望）、改法。中文。最后一行“结论：……”，写明有没有 P1 及以上。
