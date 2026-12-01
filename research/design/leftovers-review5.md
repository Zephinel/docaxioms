复审第 5 轮（确认轮；只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 /Users/rexxin/Development/docaxioms-leftovers，分支 leftovers，最新提交 5e2383f；对比 main：`git diff main HEAD`；本轮改动：`git diff c541cd6 HEAD`。

这一批的内容见同目录 leftovers-review1.md。第 4 轮两方都没有 P0–P2（pi-lo4.md：9 条 P3、9 条 NIT；agy-lo4.md：3 条 P3）。两方都指出“每一步只看自己读的设置”只用在了两步上，本轮把它贯彻到全部步骤，并处理其余 P3：

1. 每一步声明自己读的设置和是否需要替换记录，由同一个 `run(name, reads, work, { needsInit, unless })` 决定跑还是报 `<步骤>: not run: docaxioms.json has an invalid setting (…), so what this step reads is not known`（或 `it needs what init replaced, which is not known`）。读的设置：替换记录 = init.replaced + 文档集合（ignore、core.dir、history.dir）；和模板比较 = 除 `notCompared` 外全部（清单移到 src/relaxations.mjs 导出，和比较逻辑放在一起）；the specification = core；the roles of the profile = 无（被丢掉的角色本来就不比）；the entry = 文档集合；imports、archives = 文档集合 + log + decisions；coverage = 再加 entries、reachable、card.file、research；budgets = 文档集合 + budgets。
2. profile 里没有 init 记录时，替换记录就是“没有”，不受其它无效设置影响（Pi P3-2）。
3. `namesOnDisk` 只算文件和链接、不算目录（Pi NIT 2）；一个也没找到时当未知处理，不退回 git 的名字（Pi NIT 1）。
4. 测试：Pi 第 4 轮 P3-1 的四个复现（budgets、core.version、log、decisions 无效）各断言对应步骤 `not run` 且不出现错误的改法；空键名 `("")`；没有 init 记录时 replaced 为 undefined；无效设置时 recorded 也为 null；大小写不敏感磁盘上“磁盘对、git 记录小写”→ `git rm --cached agents.md, then git add AGENTS.md`、`file` 为磁盘名（用 git rm --cached + add 造出索引的小写；git add -A 在 ignorecase 下不改索引大小写）；git 仓库里目录有 x 无 r 时 → `budgets: could not run: the folder of sub/AGENTS.md …`（Pi P3-3、P3-4；这两条覆盖的是原有分支，在旧代码上也通过）；`profile-path` 断言消息含 `names agents.md as entries`。在区分大小写的 APFS 临时卷上 onboard 测试 58 通过、1 跳过。
5. 文档：接入指南第 1 步写明首行 unknown 只来自无效设置或 profile 不是 JSON 对象（Pi P3-6）；第 5 节写明两种大小写并存时留一份、把另一份的内容并进来再删（Pi P3-5）；第 7 节删掉自相矛盾的 “or that it cannot compare”（Pi P3-7）；计划第七节补 `agent-file-ambiguous` 和例外的第二个条件（Pi P3-8）。
未改：agy P3-2（区分大小写磁盘上被忽略的同名文件也算双胞胎）——本轮 `namesOnDisk` 只算文件和链接，被 git 或 ignore 忽略的文件仍会被算进去；请判断这是否还需要改。Pi NIT 3（`where` 取 git 的目录大小写）、NIT 7（单文件级的 check-not-run 措辞）、多个 BOM、moving 重算、README 只剩 1 个字符预算，仍不改。

请一次扫完，列出全部问题（不要只报第一个），按 P0–P3 分级，每条给位置、复现、改法；特别查第 1 条的各步读取清单是否写对（漏读或多读都算）。中文。最后一行“结论：……”，写明有没有 P1 及以上。
