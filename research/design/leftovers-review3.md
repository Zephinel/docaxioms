复审第 3 轮（只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 /Users/rexxin/Development/docaxioms-leftovers，分支 leftovers，最新提交 536a6d3；对比 main：`git diff main HEAD`；本轮改动：`git diff 0d2f98b HEAD`。

这一批的内容见同目录 leftovers-review1.md。第 2 轮的报告：pi-lo2.md（无 P0–P2，8 条 P3、8 条 NIT）、agy-lo2.md（无 P0、P1，2 条 P2、4 条 P3）。

本轮按根因改了：
1. “不知道”被说成“没有”（agy P2-1、P3-1、P3-2；Pi P3-1、NIT 1、3、4、5、7）：
   - profile 里的设置被判无效时，检查会把它删掉再读，所以依赖它的结果是未知的：新增 `invalidKeys(given)`（src/profile.mjs），`init` 无效时替换记录为 null，并报 `files replaced at init: not run: …`；任何设置无效时都不和模板比较，pending/recorded 为 null，报 `settings looser than the template: not run: …`。
   - 替换清单和 moving 合成一步 `files replaced at init`；需要它的步骤在它未知时不跑，并各报一条 `<步骤>: not run: it needs what init replaced, which is not known`。
   - `replaced: replaced === null ? null : …`，未知不会被三元降成 no record。
   - profile 整体读不到时，返回值保留 check 已有的 gate 发现；错误不再重复成 `could not run: not run:`；兜底分支用 `why(error)` 并带 `could not run`。
   - CLI：`replaced at init: unknown (see the FAIL lines)`；`owner to confirm: unknown, and so is what is recorded (see the FAIL lines)`。
2. 大小写不敏感的磁盘上 git 与磁盘名字不同（agy P2-2）：agent 文件的名字取自磁盘目录列表（不跟链接）；磁盘名不对时报 `agent-file-name` 并用磁盘的名字；磁盘名对、git 记录不对时提示 `git mv`；profile 里写的路径只差 agent 文件名大小写时，不再报 `profile-path` 要求把 profile 改成错的大小写。
3. `withoutFences` 跳过文件开头的 BOM（agy P3-3）。
4. 测试：缺陷 35 的测试改为排除 check 自身的检查名后，精确断言 onboard 停下的步骤；每种情形下仍能看到另一步的发现（`sub/agents.md` 的 `agent-file-name`）；决策表读不到时比较模板这一步也停、pending 为 null；profile 读不到时保留 gate 发现、无重复前缀（Pi P3-2、P3-3，agy P3-4）。新增：无效设置让结果未知的测试；大小写不敏感磁盘上 git 与磁盘名字不同的测试（磁盘区分大小写时跳过）；BOM 后的围栏测试。四条新测试都在 0d2f98b 的代码上失败。
5. 文档：接入指南第 1 步写明首行 unknown 和 no record 的含义（Pi P3-5）；README 的 onboard 一行加“or could not run”（7999/8000 字符）；计划第七节 onboard 的未通过清单补这一类（Pi P3-6）；“too”改“instead”（NIT 6）；walkthrough 首页去掉与横幅重复的一句（NIT 8）。
未改：Pi P3-7 已核对，快照提交 d840742 当时确实只有 17 项检查，横幅已说明之后的改动不在其中；Pi NIT 2（`the specification` 那步不读盘）留着让步骤表一致；缺陷 33、34 写进 GUIDE 和 #23 的契约补决策，仍待 owner。

请一次扫完，列出全部问题（不要只报第一个），按 P0–P3 分级，每条给位置、复现（输入→实际→期望）、改法；特别查本轮改动有没有带来新问题（例如 invalidKeys 判得太宽、让本来能比较的项目也变成未知；nameOnDisk 在目录读不到、同名不同大小写两个文件并存、符号链接时的行为；roleFailures 新的跳过条件会不会漏掉真的路径错误）。中文。最后一行“结论：……”，写明有没有 P1 及以上。
