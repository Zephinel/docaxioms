## 复审范围与限制（先说清楚）

- 我**没有 shell**：不能跑 `git diff main HEAD`、也不能跑测试。全部结论来自读代码：把 main 的检出 `/Users/rexxin/Development/docaxioms`（`refs/heads/main` = `40dca46`，即 leftovers 的分出点）与工作树 `/Users/rexxin/Development/docaxioms-leftovers`（`a9b4fac`，`3479c3a` 合入 defect-fixes）**逐文件对读**。
- 所以「414 个测试通过」「缺陷 35 新测试在旧代码上抛 EACCES」等自测结论我**未实跑验证**；我只核对断言与代码是否对得上。
- 下面每条都标了「读过/未实跑」性质；凡属推测，明说。

## 结论性核对（用户点名要查的项，先报结果）

| 待查项 | 结果 |
|---|---|
| 两边测试有无丢失 | **无丢失**。逐条比 `test/onboard.test.mjs`（main 49 条 → 53 条）、`test/docaxioms.test.mjs`（main 38 → 46）、`test/check.test.mjs`、`findings`、`self`：main 的测试全在，新增的是缺陷 6/28/33/34/35 与 walkthrough、GUIDE 标题 |
| 入口以 BOM 开头 | **无问题**。`treeOf`/`tokensOf` 统一 +1，`sections[].node.position.start.offset` 与 `place()` 取自同一份 `mdCache`，两者可比；`dropped()` 只去行文本的 BOM，行号不受影响 |
| 入口链接写成盘符 | **无问题**。`targetOf` 不走 `isAddress`（单字母加冒号不算地址），`resolveTarget` 判 outside，`entry-specification` 如实报缺 |
| 入口是符号链接 | **符合设计**：`isRead` 为假 → 只有 `entry-unread`，`entry-guide-parts` 不参与计算（`else` 分支之外） |
| `//` 仍是地址 | 是。`targetOf` 先过 `isAddress`，`//host` 直接被当作站外地址跳过；`resolveTarget` 的 `//` 分支对链接其实不可达（见 NIT-4） |
| defect-fixes 第 4 轮 P2（Windows `dev:ino` 缺兜底） | **已修，方向正确**：`node()` 返回 undefined、`loaded` 过滤 Boolean，未知文件号时链接按自己的名字量，不会被丢。代价是一条新边界没写（见 P3-5） |

## P0

无。

## P1

无。

## P2

### P2-1 `replaced` 在“读不到”时被说成“没有记录 / 没有替换”，是正面断言

- 位置：`src/onboard.mjs:344-350`（`project()` 失败时的 early return 里根本没有 `replaced` 字段）、`src/onboard.mjs:366`（`step("files replaced at init", () => transitions(p))` 失败时返回 `[]`）、`bin/docaxioms.mjs:180`（`replaced ? … : "no record"`，`[]` 落到 `"nothing"`）。
- 复现（二分）：
  ```bash
  printf '[]' > docaxioms.json
  node bin/docaxioms.mjs onboard --root .
  ```
  实际：一串 `FAIL … not run: …`，首行却是 `replaced at init: no record`。
  期望：`replaced at init: unknown (a step could not run)`。
  另一半：`transitions` 抛错时 `replaced = []` → 首行打印 `replaced at init: nothing`，同时 `moving` 为空，`coverageFailures` 会把“还没退役”的 `.project.md` 当 `uncovered` 报出来，`relaxations` 也可能把过渡文件里的确认当成“已记录”。
- 为什么算 P2 而不是 P3：这轮的整个立论是 A6——**跑不成的东西不能读成确定的事实**；这里恰好把“未知”印成了“无”，且 `replaced` 的文档契约（`src/onboard.mjs:319-324`）只说“没有 init 记录时为 undefined”，`[]` 违反了它。退出码仍为 1，所以不阻断。
- 改法：`replaced` 三态：对象＝已知、`undefined`＝确实没有 init 记录、`null`＝步骤失败无法判定；CLI 三分支（`unknown`）。`recorded.count`/`pending` 同理（`relaxations` 失败时 `{count: 0}` 也是断言）。`step` 的 `otherwise` 建议用 `undefined` 而不是空结构，让调用方必须显式处理。

## P3

### P3-1 缺陷 35 的测试锁得太少，“其余步骤照常”这条核心没被锁

- 位置：`test/onboard.test.mjs:243-259`。
- 复现（读断言即知）：只断言 `failing` 里有 `check-not-run` + `message` 含 `could not run`，以及 `Array.isArray(out.pending)`。没断言：步骤名（`imports:` / `the entry:`）、其余步骤的发现仍在、`replaced` 仍正确、CLI 退出码。
- 后果：把 `step` 改成“吞掉错误但返回空数组”也能过；把 `step` 的 `name` 写错也能过。
- 改法：改成精确断言，例如
  `assert.deepEqual(out.failing.filter(o => o.code === "check-not-run").map(o => o.message.split(":")[0]).sort(), ["imports", "the entry"])`；同时保留一个已知的其它发现（如 `uncovered`）证明“其余照常”；再补一条 `spawnSync(node, [CLI, "onboard", "--root", root])` 断言 `status === 1`。另外补一例“入口本身读不到”（现在只测了 `docs/notes.md` 和 `GUIDE.md`，`AGENTS.md` 读不到的路径没测）。

### P3-2 GUIDE 标题唯一性测试锁的是**标题**，不是**锚点**

- 位置：`test/docaxioms.test.mjs:625-627`。
- 复现：在 `core/GUIDE.md` 末尾加 `## The profile.`（多一个句点）。`titles` 不重复 → 测试通过；但 slugger 给出 `the-profile-1`，入口只能写 `#the-profile-1`，正是第 3 项要堵的那件事（消费者的 `onboard` 会报，本仓测试不报）。
- 改法：比较锚点而非标题，例如
  ```js
  const parts = guideText.sections.filter(o => o.top && o.level === 2);
  assert.deepEqual(parts.filter(o => /-\d+$/.test(o.anchor)).map(o => o.anchor), [], "a part whose anchor is only its title plus a number");
  ```
  （只锁“唯一”没用：slugger 保证唯一，只会加后缀。）顺带：这条断言藏在名叫 “the template entry leads to each part…” 的测试里，失败时只有两个字符串数组，看不出为什么——给它一句 `message`。

### P3-3 walkthrough 横幅测试锁死了 HTML 细节

- 位置：`test/docaxioms.test.mjs:766`。
- 复现：给横幅加 `class="lead snapshot" style=…`、改成两行、或把 `README.md` 与 `GUIDE.md` 两个链接换个顺序，测试即红；语义没变。
- 改法：`assert.match(text, /<\/h1>\s*<p[^>]*class="[^"]*snapshot[^"]*"[^>]*>[\s\S]*?<\/p>/)` + 单独断言该段含 `../README.md` 与 `../core/GUIDE.md`（顺序无关）。

### P3-4 `check()` 里还有一处文件系统调用在 `runCheck` 之外

- 位置：`src/check.mjs:905`（`let failure = fileFault(p, file, "projectChecks");` 在 `try` 之前）。`fileFault` → `p.isFile` → `statSync`。
- 复现（窄）：`projectChecks` 指向一个 `existsSync` 为真、随后消失/异常的文件（TOCTOU，或某些 FS 上的 EIO/ELOOP）。`existsSync` 对 ELOOP 返回 false，所以真实触发面很窄；但一旦触发，`check` 与 `onboard` 都**直接抛**，退回本轮要消灭的行为（`onboard` 的 `await check(...)` 也**不在** `try` 里）。
- 改法：`let failure; try { failure = fileFault(...) } catch (error) { failure = `${file}: ${why(error)}` }`，走已有的 `project checks load` error 通道。其余 `fileFault` 调用都在 `runCheck` 内，已安全；`project()` 的两处调用都包了 try。
- 已核对的守卫面（无问题）：`there`/`realPath`/`inside`/`has`(existsSync)/`lstatSync` in `isLink` 都有 try；`readdirSync(p.root)`（`rootBridges`）、`text()`、`p.markdown` 抛错都被 `step` 接住；`onboard` 里唯一在 `step` 之外的 `identity(...)`（`moving` 那行）只在 `p.root` 中途消失时会抛，属同类边角。

### P3-5 Windows `dev:ino` 兜底的新边界没写、也没测

- 位置：`src/check.mjs:196-205`（`node()`/`leadsToLoaded`）、`src/onboarding.md` 第 5 节（“A link straight to another agent file … is that file, measured once under that file's name”）、`test/docaxioms.test.mjs:708`、`726` 等（win32 直接 `return`）。
- 复现：在报 `ino = 0` 的盘（FAT/exFAT、部分 SMB、旧 Windows 栈）上，`sub/CLAUDE.md → AGENTS.md`，预算只写 `**/AGENTS.md`。实际：`agent-file-unbudgeted sub/CLAUDE.md`；期望（按 onboarding.md）：无发现。
- 判定：这是第 4 轮 P2 修复的**正确取舍**（宁可多量不可漏量），但让文档的承诺变成有条件成立。改法：在 onboarding.md 第 5 节与 plan 缺陷 28 行补一句“磁盘不报文件号时，链接按自己的名字量”；或在 `node()` 里加 `dev + realpath` 兜底（成本高，仅 dangle 时）。测试上至少让 `708` 的断言在 `existsSync`/`ino` 不可用时明确 skip 并注明原因。

### P3-6 新行为没有写进消费者文档

- `src/onboarding.md:23` 只说 `check --report` “It still fails when a check cannot run”，**没写** `onboard` 自己会打印 `FAIL <step>: could not run: …`；而第 1 步说“Each `FAIL` line is work to do”，对这类行是误导（修权限/IO 再跑，不是改文档）。
- `README.md` onboard 行 “Exits 1 while a mechanical step of a move to docaxioms is left” 未覆盖“读不到”这一种。
- 改法：onboarding 第 1 步加一句“A line that says `could not run` is not a document fault: fix the file's permission or the run, then run it again”；README 改成 “while a mechanical step is left or could not run”。

### P3-7 缺陷 33/34 的行为只记录在 plan 里

- 位置：`research/迭代方案.md:158-159`（缺陷 33/34 行）。
- 现象：首行 BOM 不算正文、**文件中间行首的 U+FEFF 是正文**，会改变消费者可见结果（`Status: open (…)` 不再识别、无表头决策行不再读）；`C:`/`\\server` 一律“出了仓库”。GUIDE、README、`src/onboarding.md` 全无提及（我 grep 过 `BOM|byte order|address|outside the repository`）。
- 判定：GUIDE 是 core，改动要 owner 点头（AD-1、AD-2）。但至少 README 的 profile/检查说明可以加一句；否则消费者遇到“我的 `Status:` 行明明在第一行”无从解释。改法：优先在 GUIDE 的 `research`/`decisions` 段各加半句（走 owner），退一步只在 README 记一条边界。

### P3-8 计划文档自身的三处不一致（第 6 项）

- `research/迭代方案.md:38-40`：**#22 出现两次**，且措辞不同（“`onboard` 的 `@` 导入改为自有检查（接入链收尾第 1 项）”与“`onboard` 用自有的三条规则查 `@` 导入，去掉 `marked`”）。main 的列表到 #21 为止，本轮应只补一行。
- `:3`：`快照：main 的 a283674（#20 合入），2026-11-30` 与同文档新增的 #22/#23 已合入矛盾（main 现在是 `40dca46`）。
- `:74`：`缺陷：6、28、33、34 已修（leftovers）` 漏了 35（表格 `:160` 已写“已修”）。
- `:160` 措辞：缺陷 35 说“在可达性那步抛”。按现码，读不到一份现行 `.md` 时**最先抛的是 `imports`**（`importFailures` 读每份现行文档），`the entry`（读 GUIDE 时）次之；只有被 git/`ignore` 排除但仍被链接到的文件才会在 `coverage` 抛。建议写“某一步”。
- 改法：以上四处直接改字。

### P3-9 #23 的契约只在 research，未落进决策表

- `docs/decisions.md` 最新是 AD-17；本轮确立的契约是“GUIDE 的每个二级节就是项目入口的锚点，入口链了任一节就要链全，改二级标题按破坏性变更”。它改变消费者的升级行为（`update` 不改入口），却只写在 `research/迭代方案.md:45` 与两个测试里。
- 改法：由 owner 补一行决策（如 AD-18），landing 指 `research/迭代方案.md#…` 或 GUIDE 相应段；这符合本仓“决定写进决策表、研究只是参考”的分工。

### NIT

1. `src/onboard.mjs:347`：`errors: why = []` 的形参 `why` **遮蔽**了同文件从 `check.mjs` 导入的 `why`（第 366 行才用真的）。改名 `said`/`reasons`。
2. `src/onboard.mjs:366` 与 `:359`：两个不同步骤共用名字 `"files replaced at init"`，出错时两条 `could not run` 无法分辨；建议过渡归属那步叫 `"files still to retire"`。另 `step("the specification", () => coreFailures(p))` 是死包装（`coreFailures` 不读文件、不会抛）。
3. `src/check.mjs:75`：`resolveTarget` 的 `//` 分支对链接不可达（`targetOf`/`managed.redirected` 都先过 `isAddress`）。留着当兜底可以，加一句注释说明它只服务“路径入参”而非链接。
4. `walkthrough/style.css`：无 `.snapshot` 规则，快照横幅与其它 `.lead` 视觉完全相同，快照语义只靠读文字。加一条边框/警示色即可。
5. `walkthrough` 横幅“本导读写于提交 `d840742`”与 `index.html` 下一段“本导读基于提交 `d840742`”重复；`flows.html` 又说命令是在 `d840742` 上实跑。统一成“描述 `d840742` 的代码”。

## 我认为合理、不必改的部分（避免二次返工）

- `step` 的粒度（按步骤报 `check-not-run`，其余照常）与 `check` 的 `runCheck` 语义一致，A6 依据给得对；`why` 从 `check.mjs` 复用而非另写一份，正确。
- 缺陷 33 的偏移只在 `treeOf`/`tokensOf` 两处加回，`blankRanges`/`htmlComments`/`pin` 切片都吃移动后的偏移，`decisionRows` 与 `research-status` 只对**行首**去掉一个 BOM——与“中间行首 U+FEFF 是正文”的判据一致，测试也锁了两侧（`anchors.test.mjs:194-216`、`check.test.mjs:950`、`docaxioms.test.mjs:751-760`）。
- 缺陷 34 的“先认文件、再认地址”在 `resolveImport` 里顺序正确，`notes:draft.md` 与 `@https://…` 两侧都有测试；盘符在 POSIX 上报 `missing`、在 win32 上报 `outside`，是平台事实的合理差异，测试也分平台断言。
- 缺陷 28 的“一份清单、两种用途”（`agentFiles` 查改名、`measuredAgentFiles` 查预算）在 `check` 与 `onboard` 走同一个 `measures()`，不会漂移；main 原来的“检查读不到的 agent 文件”分支被 defect-fixes 的 `agentFiles` 覆盖，不是遗漏。
- 第 4 项 AGENTS.md 改法与 AD-1/AD-7/AD-15 无冲突；19 行、明显在 50 行/2000 字符内（字符数我未逐字计，以 `check` 的 budget 为准）。
- 第 6 项把 `defect-fixes` 改成 `leftovers` 已在缺陷 6/28/33/34/35 行与 `:74` 落地，仓库内除 `research/design/` 历史记录外无残留。

结论：无 P1 及以上；有 1 个 P2（`replaced` 在失败路径上把“未知”印成“没有记录 / 没有替换”）与 9 条 P3 / 5 条 NIT，均不阻断合并。
