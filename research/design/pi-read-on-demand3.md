## 先说明限制

本会话只有 `read/grep/find/ls`，**没有 shell**：`git diff main HEAD`、`git diff 3c9bc48 HEAD`、`npm run check`、探针都没跑。

因此以下每条标了来源：
- `[读码]` = 源码/测试原文可直接验证
- `[推断]` = 需实跑复核（我给出复现输入）

`core/` 是否真未改动、394 个测试是否真过，我无法验证。

---

## P0
无。

## P1
无 `[经静态审]`。没有"新项目被错误拦下""旧项目静默通过""规则被写反"这类问题。

## P2

### P2-1 `onboard` 在 GUIDE 读不到时抛异常，不再返回 findings `[读码]`

位置：`src/onboard.mjs:186-188`

```js
const unnamed = named.size && there(p.at(guide))
  ? p.sections(guide).filter(...)
```

`there()` 是 `lstatSync`：目录、坏符号链接、指向仓外的链接都返回真值。随后 `p.sections(guide)` → `read()` → `inside()` 为假时 `throw`，目录则 `readFileSync` EISDIR。

复现：新 init 项目，`rm docaxioms/GUIDE.md && ln -s /nowhere docaxioms/GUIDE.md`，跑 `npx docaxioms onboard --root .`
→ 实际：`bin/docaxioms.mjs:255` 顶层 catch 只打印 `docaxioms/GUIDE.md leads outside the repository`，stdout 没有 `replaced at init:` 行、没有其他 FAIL，`onboard()` 不再返回 `{failing,pending,...}`（对库调用者也破契约）
→ 期望：一条 FAIL（`links and anchors resolve` 已能报 link-missing），其余结果照常列出

改法：`there(p.at(guide))` → `p.isFile(guide)`（`check.mjs:196`，内部 `has`+`statSync`，坏链接/目录都是 false）。本轮之前 `entryFailures` 只走 `p.links`，不读文件内容，所以这是新引入的抛点。

### P2-2 老入口带了部分锚点，升级后从通过变失败，且信息与文档都没给出口 `[读码 + 推断]`

位置：`src/onboard.mjs:183-190`；`src/onboarding.md` 第 5 节；`research/迭代方案.md:42`

规则是"链了任一锚点 → 必须链到全部二级节"。老模板（见 `research/fact-check/codex-findings.md:137-142` 记录的旧文本）只链整份 GUIDE，所以 `named.size===0` 直接跳过——兼容性那条成立。但手写过一两个深链的项目不行：

复现：新 init 项目，把入口最后一行 `[`docaxioms/GUIDE.md`](docaxioms/GUIDE.md)` 保持，再加一句 `Profile: [the profile](docaxioms/GUIDE.md#the-profile)`（或只把整份链接换成 `#the-profile`）
→ 实际：`FAIL AGENTS.md: links to parts of docaxioms/GUIDE.md but not to #before-work, #which-document-owns-what, …: link each part by the task that reaches it`
→ 期望：至少 message 给出第二条出口；且工程上这是"升级老项目"的行为变化，`src/onboarding.md` §5 现在只写"链了就必须链全"，没写"链整份也算够"、也没写这条会让老入口新失败

改法（三处一起）：
1. message 补出口：`…: link each part by the task that reaches it, or link the whole guide and no part of it`
2. `src/onboarding.md` §5 补一句"只链整份 GUIDE 也算够；链了一节就要链到每个二级节，升级前就写了部分锚点的入口会因此新失败"
3. `research/迭代方案.md:42` 的代价段补这一条（现在只写了"改二级标题"和"新增二级节"两种代价）

### P2-3 该不变式只由 `onboard` 守，`check`/CI 不守 `[读码]`

位置：`src/onboard.mjs:182-191`（仅此一处）；`check.mjs` 无对应规则

`onboard` 是一次性验收；日常循环跑的是 `check`。`check` 只验"锚点存在"（`link-anchor-missing`），不验"每节都有入口"。

复现：新 init 项目 → 删掉 `- A new rule or check: […]` 一行 → `npm run check` 全绿；只有 `onboard` 报 `entry-guide-parts`
→ 期望（择一，并写进文档）：
- (a) 认定它是"接入验收"的一部分：保持，但在 `src/onboarding.md` §5 和迭代方案里写明"这条只由 `onboard` 守，`check` 不守，路由图以后被删一条没有任何门禁"
- (b) 长期守：把同一段逻辑抽成 `check` 的一条 gate（老项目只链整份仍通过，风险低）。代价明确：项目 `update` 后核心新增二级节，会让一个纯代码 PR 被"入口缺节"卡住。按 GUIDE "A new rule or check" 的精度要求，先做 `aid` 更稳，等真项目上数过误报再升。

## P3

### P3-1 新入口文案三处 `[读码]`
`templates/AGENTS.md`：

- 第 9 行 `Changing code that a description pins, a review aid, or a check that prints a note` — 三个并列主语不成句：改 `aid` 的 level、读一条 note 都不是"changing code"。
  建议：`Changing code that a description pins, a check's level or wording, or reading a note a check printed`
- 第 11 行 `A new rule or check: [A new rule or check]` — 任务词等于节名，给不出线索。
  建议：`Adding a rule or a check that must fail`
- 第 10 行 `Adding a document or a link, closing an item, and before you finish a task` — 没覆盖"改标题/改锚点"，而锚点规则正好在 `#accept-a-change` 里。
  建议加 `renaming a heading`

（第 6–12 行其余各条与 GUIDE 表格逐行对得上：`A limit became known`→"a known limit"✓、`An item is done or dropped`→"closing an item"✓、`Research starts`→"research"✓、`A step is finished`→"a finished step"✓。7 个二级节全部覆盖✓。）

### P3-2 首段把"按节跳读"挂在 GUIDE 名下 `[读码]`
第 3 行 `…, as [Before work](…/#before-work) says.` —— `core/GUIDE.md` 的 "Before work" 只说"读公理、阶段卡、索引里与任务相关的页"，没说 GUIDE 可以按节读。core 不能改，建议去掉 `as … says`，或改成"这是本文件的要求；读的顺序见 Before work"。

### P3-3 `entry-guide-parts` 没排除图片 `[读码]`
`src/onboard.mjs:184`：`p.links(AGENTS).filter((link) => link.anchor && …)`，而上面第 179 行 `entry-specification` 有 `!link.image`。
复现：入口加 `![x](docaxioms/GUIDE.md#the-profile)` → 该节被算作已路由。
改法：加 `!link.image`。

### P3-4 锚点比较没做 percent-decode `[读码]`
`onboard.mjs:185` 直接 `link.anchor.toLowerCase()`；`markdown.mjs` 的 `named()` 有 exact → `safeDecode` 两级回退（所以 `check` 会通过）。
复现：入口写 `#code-pins%2C-review-aids-and-gardening` → `check` 过，`onboard` 误报缺节。
改法：比较前套一次 `decodeURIComponent`（try/catch，同 `safeDecode`）。

### P3-5 读不到就静默跳过，没有 note `[读码]`
`named.size && there(...)` 为假时整条检查消失，`notes` 里什么都没有。GUIDE "Code pins…" 的 **Notes** 条要求"不能比较时打印 note"。这里被 `check` 的 link-missing 兜住了，但按本仓惯例应有一行 note（例如"GUIDE 未被读取，未比较入口的路由"）。

### P3-6 测试：绑写法 + 覆盖缺口 `[读码]`
- `test/onboard.test.mjs:96` `entry.replace(/\nOpen the part[^]*?\n\n/, "\n")` 绑模板句子 "Open the part"。本轮目标之一正是"不绑写法"，在 fixture 层面又绑了一次：改模板措辞就红。建议直接写死一个只含 `#before-work` 锚点的最小入口，或按 AST 删首段之后的段落。
- 模板侧 `test/docaxioms.test.mjs:644` 的 else 分支（"别的锚点只要求 GUIDE 里有"）实际从未执行——模板里没有三级/非节锚点。要用就补一条，不用就删，别留死分支。
- onboard 侧无测试：坏锚点、`./docaxioms/GUIDE.md#x`、引用式链接（`[t]: docaxioms/GUIDE.md#the-profile`）、`GUIDE` 为目录/坏链接。至少补"坏锚点"和"引用式"两条——`p.links` 经 definition 解析这条能力目前只被模板测试间接用过。
- "整份 GUIDE 只准链一次"（`docaxioms.test.mjs:644`）只存在于测试，`src/onboarding.md` 和 GUIDE 都没这条；项目照抄入口时无从知道。

### P3-7 首段那句 `docaxioms/` 的改写无测试 `[读码]`
`templates/AGENTS.md:3` 的反引号内 `docaxioms/` 依赖 `manage.mjs:370` 的文本替换（lookbehind `(?<![\w./-])` 允许反引号）才能变成 `spec/law/`。链接部分的改写被 `test/onboard.test.mjs:209`（`core: "spec/docaxioms"` 且 `failing` 空）间接守住；**散文里的那处没有任何断言**——删掉 lookbehind 或在反引号里加字，测试不会红。
建议：`test/docaxioms.test.mjs` 的 `init --core` 用例里加一句 `assert.ok(read("AGENTS.md").includes("The files in `spec/docaxioms/` are pinned"))`。

### P3-8 与 `src/onboarding.md` §1.1 的张力（确认可接受）`[读码]`
§1.1 仍要求"Read the axioms and `GUIDE.md`"，§5 又说入口按节链接。接入任务确实会碰到每一节，所以不冲突；建议 §1.1 补半句 "in full, because this move reaches every part"，省得下轮复审再报一次。

### P3-9 预算与体量
`[读码计数]` `templates/AGENTS.md` 现 16 行、约 1.9 KB（旧 552 B，约 3.4×；字符数是估算，未实测）。模板预算 `budgets: 100 行 / 6000 字符` 还有 3 倍余量，所以"入口是路由图"这个性质没有任何机械约束。要收，就得改 `templates/docaxioms.json` 默认值（影响所有新项目），属于 owner 决定，不在本轮。

## 一致性抽查（结论：无失步）`[读码]`
- `core/GUIDE.md` 未出现与按节读相斥的话；7 个二级节的锚点（`#before-work`、`#which-document-owns-what`、`#retire-a-document`、`#code-pins-review-aids-and-gardening`、`#accept-a-change`、`#a-new-rule-or-check`、`#the-profile`）与入口写法逐一对上（slugger 去逗号、空格转 `-`）✓
- `src/onboard.mjs` 的 `--core` 拼法 `${core}/GUIDE.md` 与 `entry-specification` 的拼法一致 ✓；`init --core` 的替换顺序（`docs` 在前、`docaxioms` 在后，`replace` 不重扫）不会互相污染 ✓
- 大小写：onboard 双方小写比较，`check` 的 `named()` 有不区分大小写的回退，两者一致 ✓
- `src/onboarding.md` §5、README `onboard` 行（"退出 1 当还有机械步骤")、`AD-14/-15` 都不与新规则冲突 ✓
- 本仓 `AGENTS.md` 仍要求通读、`walkthrough/` 是旧快照——按你的说明属有意 ✓
- `research/迭代方案.md:42` 的"已做 + 代价"与实际代码相符（缺 P2-2 那条代价）

结论：没有 P1 及以上（此判断为静态审，未经实跑）；三条 P2 是 GUIDE 读取失败使 onboard 抛异常、带部分锚点的老入口升级后失败且信息/文档没给出口、该不变式只由 onboard 守而 CI 不守；其余为 P3 文案、比较细节、测试覆盖与文档缺口。
