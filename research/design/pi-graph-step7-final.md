已按只读方式核对：`final.diff` 的全部内容、`src/git.mjs`、`src/start.mjs`、`src/impact.mjs`、`src/check.mjs` 的 `openItems`/`projectFiles`、`src/manage.mjs` 的 `update`、`bin/docaxioms.mjs`、`src/index.mjs`、`core/GUIDE.md`、`templates/AGENTS.md`、`src/onboarding.md`、`README.md`、`docs/decisions.md` 的 AD-32、`test/start.test.mjs` 与改动测试；并对照 `graph-step7.md` 第 2–7 节、`graph-step7-record.md`、`graph-step7-index-brief.md` 及第 4 轮评审记录。

## 核对结论

未发现 P1。最终形态的 `options()`、`indexCopy()`、`git()` 与约定方案一致：`GIT_OPTIONAL_LOCKS=0`、`core.fsmonitor=false`、`core.splitIndex=false` 通过环境传给所有 git 子进程及子模块；`git diff` 仍用索引副本且副本时间不晚于真实索引；原先调用处的 `-c` 和 `--no-optional-locks` 已全部去掉。逐个核对 `git(` 调用方，未发现注入配置破坏 `hooks`（`config --list` 前后比较仍一致，`--get core.hooksPath` 不受影响）、`floors`（`init`/`read-tree`/`checkout-index` 的必要写入仍进行）、`init`、`garden`、`onboard`。`uncommitted()` 对 `status.showUntrackedFiles=no`、未跟踪目录逐文件、冲突排序、改名、子目录前缀、无首次提交、不可读目录的处理与设计一致。

`graph-step7-record.md` 除下面第 1 条外，其余所述与代码相符（无法实跑的验证数字见最后一节）。

## 发现

1. **P2 — `src/manage.mjs:39`：`source()` 仍是第二处直接读取未提交改动，且仍受 `status.showUntrackedFiles=no` 影响。**  
   例：从 docaxioms 的 Git 检出运行 `init`/`update`，用户配置了 `status.showUntrackedFiles=no`，检出里有新的未跟踪文件（例如尚未 `git add` 的源码或 core 文件）。`source()` 读到空输出并返回提交号，项目会固定一个不包含该文件的提交，而不是拒绝。记录中“未提交改动的读取只有一处（`uncommitted`）”因此不准确。属于既有行为未被本次整合覆盖，不是本次回归。  
   修法：让 `source()` 使用 `uncommitted(from)`（或至少加 `--untracked-files=all`），并在 `checked:false` 时按不干净处理。

2. **P2 — `src/start.mjs:26–36`、`src/check.mjs:183–190`：`research.openUntil` 值无效时，`usableProfile()` 静默删掉该字段，`start` 的计划栏退化成“整份计划都算未完成”。**  
   例：`docaxioms.json` 有 `"openUntil": 5`（或误写成非字符串），计划在 `## Done` 之后还有 `(paused ...)` 条目。`openItems()` 因 `openUntil` 不存在而返回 `Infinity`，`start` 会把 `## Done` 之后的条目当作暂停/待验收显示；同一次运行中 `impact` 又因 `profileProblems` 拒绝运行。属于无效配置输入（非 P1），但会“凭空显示暂停条目”。同样机制会让无效的 `card.maxLines`/`card.maxChars` 静默回退到默认值。  
   修法：`start` 读取计划/阶段卡时检查 `invalidSettings(profile)` 或对 `research`/`card` 走严格校验，在计划或阶段卡栏写明原因，而不是以“没有上限/没有 openUntil”继续解释。

3. **P2（版本依赖，后果为推断，未实跑）— `src/git.mjs:21–24`：只靠 `GIT_CONFIG_COUNT` 注入配置，需要 Git ≥ 2.31。**  
   例：Git 2.30（如 Debian 11）上 `GIT_CONFIG_COUNT` 被忽略，仓库配置了 `core.fsmonitor=true` 或 `core.splitIndex=true` 时，`core.fsmonitor=false`/`core.splitIndex=false` 不生效；并且本次已删掉 `git diff` 原来的 `-c core.splitIndex=false`，在这些版本上可能重新写 `sharedindex.*` 或启动 fsmonitor 守护进程。未在旧 Git 上实测；仓库 README 未写最低 Git 版本。  
   修法：写明最低支持的 Git 版本，或在关键调用保留显式 `-c core.fsmonitor=false -c core.splitIndex=false` 作为兜底。

4. **P3 — `src/start.mjs:58–59`：`docaxioms.json` 不是 JSON 对象时 `start` 直接抛错退出 1。**  
   例：`docaxioms.json` 误写成 `[]` 或 `null`。`check` 会把非对象 profile 报成 `profile-invalid` 结果，而 `start` 没有简报；这属于手工异常输入，按题意不列入 P1。  
   修法：在 `usableProfile` 返回 `undefined` 时仍生成简报（把各栏原因写成 profile 无效），或与 `check` 同样处理。

5. **P3 — 测试覆盖缺口：`test/start.test.mjs:91–106` 只比较 `.git`/子模块 `.git` 的顶层文件名和 index 字节。**  
   约定第 7 节要求工作树、索引和 `.git/` 中其他文件的内容都不变；当前测试未比较其他 `.git` 文件内容，也未比较工作树文件内容（`test/impact.test.mjs` 只抽查了一个文件）。同样，`test/start.test.mjs:70–89` 只覆盖“尚未拆分的 splitIndex”，未覆盖已有 `sharedindex.*` 的索引经 `indexCopy()` 读取的路径。属测试缺口，未发现对应代码缺陷。  
   修法：对工作树和 `.git` 递归做内容哈希快照；在已有拆分索引的仓库上再加一次 `git diff` 断言。

## 未能核对的

本环境没有 shell 工具，只有读/列目录工具：未运行 `git diff`、任何命令、测试或构建，未创建临时目录。因此没有独立验证记录中的 62 项断言、33 处故意改坏、`npm run check`、Dex 临时副本结果、README 8000 字符上限，也没有实跑第 3 条所述旧 Git 版本行为或 `indexCopy()` 在已拆分索引/子目录项目上的运行结果。以上判断均为静态审查结论。

P1 or worse: 0
