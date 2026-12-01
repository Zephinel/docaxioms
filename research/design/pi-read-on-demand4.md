## 先说明本次复审的限制

本会话只有 `read / grep / find / ls`，没有 shell。所以：

- `git diff main HEAD`、`git diff 147ff92 HEAD` **都没跑**。以下按当前工作树内容 + 你给的改动摘要逐条核对。
- `npm run check` **没跑**。凡结论依赖运行结果的，我标了「静态推断」。

---

## 一、修法 1–4 逐条核对

| 修法 | 状态 | 说明 |
|---|---|---|
| 1. 只读 `p.isFile(guide)`；滤 `outside`/`image`；锚点走 `p.passage` | 基本到位 | 目录、FIFO、悬空链接都不再进 `read`（`has()`=inside+existsSync，`isFile()` 只 statSync）。`p.isFile` 为真但 `readFileSync` 失败（EACCES）仍会逃出 → 见 P2-2。文本比对留两个洞 → 见 P2-1 |
| 2. 两条出路 + 文档同步 | 到位 | 报错含 `or link only the whole guide`（onboard.mjs:193）；`src/onboarding.md:77` 明写「整份+一两节会失败」；`research/迭代方案.md:42` 有代价与「只由 onboard 守」；`:264` 未通过清单已同步。遗留措辞/标签问题 → P3 |
| 3. 入口措辞 | 到位 | `before a documentation commit` 回来了；`before you finish a change`；Accept a change 带锚点；pins 一条覆盖写段落/改被钉代码/`aid`·`note`；owns-what 按事件；`Adding a rule or a check`（链接文字仍等于节标题，模板测试过得去）；profile 加「读某个键对文档的要求」 |
| 4. 测试 | 到位 | 模板测试锁了 title→paragraph、definitions 引用式、每节有入口、链接文字=节标题；onboard 测试用最小入口，覆盖只链整份/整份+一节/大写/百分号/`./`/引用式/图片/目录/悬空链接；`docaxioms.test.mjs:275-277` 断首段文字改写。缺口见 P3 |

7 个二级节与模板 7 条任务逐一比过：都对得上 `core/GUIDE.md` 的节内容（owns-what 表的 10 行除 3 条决策行外全覆盖）。core 未改（GUIDE 标题仍 `Before work`…`The profile`，与模板链接文字一致），AD-1..4 无冲突。

无 P0、无 P1。

---

## 二、P2

### P2-1 `reached` 用段落文本比对，不是位置

**位置**：`src/onboard.mjs:186-191`

**复现 A（静默放过）**：`core/GUIDE.md` 里出现两节标题与正文完全相同，如两个 `## Notes` + 同样一行正文 → slug 成 `notes` / `notes-1`；入口只链 `#notes`。
实际（静态推断）：`reached` 是 `Set<string>`，装的是 `passage` 文本；`p.passage(guide,"notes-1")` 返回的字符串与 `#notes` 相同（`markdown.mjs` 里 heading 锚的 `passage` 就是 `section.text`），于是第二节被算作「已链到」，`unnamed` 为空，onboard 通过。
期望：每个二级节各算一处。注意 `anchor-duplicate` 也不报（`notes` 与 `notes-1` 不同名），所以 **check 与 onboard 都不会发现**。

**复现 B（误报）**：GUIDE 某节内放 `<a id="pins-in-practice">` 紧接一段文字，入口链 `GUIDE.md#pins-in-practice`。
实际（静态推断）：该锚的 `passage` 是那**一段**文字，不等于整节文本 → 该节与其 6 个兄弟一起进 `unnamed`，报文要求补 `#该节标题`，而入口已经链到节内部。
期望：链到节内的一处算链到该节，或不把该节列为缺失。

**复现 C（重名标题）**：`## Same` 两次 → 第二个锚是 `#same-1`。入口只能靠字面写 `#same-1` 才算链到；报文里出现 `#same-1`，agent 无法从「按任务到达」推出这个名字，模板测试也表达不了。

**现状**：`core/GUIDE.md` 现在既无 `<a id>` 也无 `###`，A/B/C 都是潜在；但 GUIDE 是钉住的副本，消费者项目无法自救，改由 docaxioms 侧一改就悄悄影响所有项目。

**改法**：按位置比。`markdown.mjs` 里 `named()` 已经解析出 `at`（`under()` 就这么取），导出 `place(anchor) → at | undefined`；onboard 用 `one.node.position.start.offset` 比，需要「节内任意位置」时用 `start <= at < end`。同时把 C 的重名标题在报文里注明「该节标题重复」。

### P2-2 GUIDE.md 是普通文件但读不到时，异常逃出 `onboard`

**位置**：`src/onboard.mjs:186`（`p.passage` → `read()` → `readFileSync` 抛 EACCES）

**复现**：`chmod 000 docaxioms/GUIDE.md`，入口链了某一节 → `p.isFile` 为真（statSync 不需读权限）→ `p.passage` 抛 `EACCES` → 异常自 `entryFailures` 抛出，而 `onboard()` 只在 `project()` 外套了 try/catch → CLI 打栈退出，而不是列失败项。
期望：不抛；`core` 检查的 `file-unreadable` 或 `check-not-run` 已能说明原因（`runCheck` 会把这类异常转成 `errors`，所以 `check` 侧是安全的，只有 onboard 自己读的那一处没包）。
**改法**：这段 `reached` 计算包 try/catch，读失败时按 `reached = []` 跳过，把原因留给 check。触发条件罕见，但迁移期 onboard 是主工具，栈崩溃比一条 finding 差很多。

---

## 三、P3

**P3-1 `.filter(Boolean)` 与 check 的「锚点解析得到」口径不一致**（`onboard.mjs:189`）
`check` 用 `p.passage(doc, anchor) !== undefined`；onboard 用 `.filter(Boolean)`。而 `passage` 可为 `""`（`markdown.mjs` 的 `after()` 在容器内后面没有可见块时返回 `passage: ""`）。
输入：入口里一个链到文末 `<a id>` 的链接 + 若干真节链接 → 实际：空串被丢掉，若它恰好是唯一 GUIDE 链接则 `reached.size===0`，规则整条静默失效；若还有别的，则可能多报。
期望：与 check 同判据。改法：`.filter((one) => one !== undefined)`，或直接采用 P2-1 的位置比法。

**P3-2 模板措辞三处**
`templates/AGENTS.md`：
- 第 5 行 `…again whenever the task reaches another:` → 缺名词，读作「到达另一个」。期望 `…reaches another one:` 或 `…another of them:`。
- 第 6、7 行同一个锚点 `#which-document-owns-what` 出现两次，第 6 行已覆盖该表 7 行、第 7 行只补 3 条决策行。实际：重复一行，弱化路由表（M4/A3 要短）。改法：并成一条，把「owner 决定了/推翻/撤回（只记 owner 决定的）」放进第 6 行的事件串。
- 第 6 行一句话塞 7 个事件（改代码、改文档、完成一步、加条目、加研究、发现限制、改阶段、关闭条目）→ agent 扫读时容易漏「改代码」。期望拆两行：改代码或改文档行为 / 计划与阶段状态。

**P3-3 报文和指南把「只链整份」与「链全」并列，agent 会选省事那条**
`onboard.mjs:193` 与 `onboarding.md:77`。实际：一个只想通过验收的 agent 会删掉已有的按需链接改回整份，正好抵消本轮目标（缩短必读链）。期望：主推「链全」，整份作为退路，如 `link each part by the task that reaches it; if no task reaches one, link only the whole guide instead of a few`。注意：改措辞要同步 `test/onboard.test.mjs:102` 的正则。

**P3-4 `src/onboarding.md:77` 新句子不合本页体例，且把不可校验的话写成规则**
该页每条规则都以 `(A3)`、`(A6, M2)` 之类结尾，新句没有；且 `each by the task that reaches it` onboard **并不校验**（只查在不在）。期望：补标签（应是从 M4/A3 推导），并写明「onboard 只查有没有这一节，不查句子有没有对到任务」。
另：`:19` 第 1 步仍要「Read the axioms and `GUIDE.md`」，与本轮「按需读」并列出现；对迁移者合理，但没写清为什么迁移时例外。

**P3-5 `research/迭代方案.md:264` 清单不全**
写的是「链了 GUIDE 的某一节却没链到每个二级节」，没写「只链整份也通过」和「GUIDE 不是仓库里的文件时不报，由 check 报」。与本轮代码一致但不完整，读者会以为整份也不够。

**P3-6 本轮四轮复审没有落盘记录**
`迭代方案.md:9` 说「依赖图和接入链的各轮简报与复审都在 `design/`」，但 `research/design/` 下没有 read-on-demand 的 brief/review；我 grep 全 `research/`，`entry-guide-parts`、`必读链` 只出现在方案第 42 行。AD-10 的精神是计划项链到研究，这条断了。改法：把第 3 轮 Pi/agy 的发现补成 `design/read-on-demand-r3*.md`，或在第 42 行注明「复审不落盘」。

**P3-7 顺带（本轮外）**：`onboard.mjs:180` 只缺一个时仍说 `link both`。改成按 `missing.length` 措辞。

**P3-8 测试两处过紧**
- `test/docaxioms.test.mjs:648` `assert.equal(guide.filter(({anchor}) => !anchor).length, 1)`：多链一次整份不违反「按需读」契约。建议 `>= 1`。
- `test/onboard.test.mjs:102` 硬匹配报文结尾 `.*or link only the whole guide$`：按 P3-3 改措辞就必改测试。这本身可接受（改了就要有意识），但请在同一提交里改。

**P3-9 测试缺口**
- 未覆盖：GUIDE 里出现 `<a id>` 时算不算链到（P2-1B）、链 `#guide`（h1，`passage` = 整篇）时的行为、`link.outside`（`../../GUIDE.md#…`）不计入、自定义 `--core` 目录下 `entry-guide-parts` 的报文路径。
- 模板测试只按字面 `docaxioms/GUIDE.md` 过滤，且不校验模板侧文件存在（`templates/CURRENT.md`、`templates/docs/README.md`、`core/AXIOMS.lock.md`）。`templates` 在 `docaxioms.json` 的 `ignore` 里，本仓 check 不看它，所以模板断链只有消费项目的 check 才会发现。建议加 3 条 `existsSync` 断言。

**P3-10 入口够用性：两处真实缺口**
- `Adding a document` 指到 Accept a change，但「新增文档要挂到索引或入口，否则 `every current document is reachable` 报 uncovered」这条规则 **GUIDE 里根本没写**，只由 check 兜。以前也没写（不是回归），但入口缩短后 agent 只读入口和被点的节，更容易漏。建议在 GUIDE 的 owns-what 表加一行，或入口一句话。
- A1 派生的「只把核对过的写成现状」只出现在 `src/onboarding.md` 的 Rules，GUIDE 与入口都没有。同理不是回归，但入口现在是唯一必读面。建议并入 owns-what 的「How something behaves」行。

---

## 四、其余核对过、无需改的

- 目录/FIFO/悬空链接/仓外符号链接：`inside()` 走 realpathSync，`isFile()` 需 statSync().isFile()，四种都不会进 `read`；符号链接指向仓外也使 `inside` 为假 → 不会再出现第 3 轮的挂起或 EISDIR。
- `p.links()` 已滤掉带 scheme/`//` 的外部链接，`link.outside` 只需处理「看起来在仓内、实际越界」。
- 重算顺序：`p.links(AGENTS)` 先算，`p.passage`/`p.sections` 只在过滤后非空时才解析 GUIDE → 无额外解析开销。
- 现有 GUIDE 7 个二级节与模板 7 条任务一一对应，`#before-work` 出现在首段（测试锁住），链接文字与节标题一致（改节标题会让模板测试与 `link-anchor-missing` 同时报）。
- `init` 的 `moved()` 单趟改写 `docs/`、`docaxioms/`，锚点路径一起改写；`--docs docaxioms --core spec` 不会级联。
- `relaxations` 只比 profile，不比模板正文；模板变长不影响 pending 判定；AGENTS.md 预算 100 行仍宽裕。
- 本仓 `AGENTS.md` 只链整份 `core/GUIDE.md`，即便跑 onboard 也通过；AD-7 下本仓不跑 onboard，无冲突。

---

结论：无 P1 及以上。2 条 P2（`p.passage` 文本比对的两个方向、GUIDE 不可读时异常逃出 onboard）需要在合并前定夺，其余 10 条为 P3（措辞、文档体例、复审记录、测试松紧与缺口）。另：本次未能执行 `git diff` 与 `npm run check`，凡标「静态推断」处需以实跑复核。
