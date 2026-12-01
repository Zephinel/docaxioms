已扫完。工作树只读，未改文件；探针在 `/tmp/probe-{main,head}`、`/tmp/init-{a,b,c,d}`。

## 结论先行

- 机制无 P0。`init --docs/--core` 改目录时 7 条带锚点链接全部改对，`check` 通过（含 `links and anchors resolve`），`onboard` 通过；`main` 上该测试确实失败（探针复现：7 个 h2 全未链）。
- 有 P1 1 条：新入口任务表漏掉最常见的一类任务（改代码 / 记录一步、一事项、卡、owner 决策），导致 A1/M1/A0 的必做记录失去路由。

---

## P1

### 1. 入口任务表里没有“改代码 / 记录”这一类，日志、计划、卡、owner 决策都无路由

**位置**：`templates/AGENTS.md:6-11`

**复现**：给第一次进项目的 agent 两个真实任务，只按入口走：
- 输入「实现 X 功能」→ 入口 6 条任务无一条对上（第 6 行是“Changing what a document **says**”，写代码不在其中）→ 实际从不打开 `#which-document-owns-what` → 表里“How something behaves → 那唯一一份描述”“A step is finished → the log”都不执行。
- 输入「记录 owner 决定 Y」→ 只能猜着落到第 6 行；入口没有任何字面提示“只记 owner 的决定”，A0 的边界（GUIDE 表首行：“Record only what the owner decided”）完全靠猜。
- 期望：改代码、完成一步、新增/关闭事项、开工研究、更新阶段卡这 5 个动作（都在同一张表里）各有一条入口。

**为什么算 P1**：改动前整份 GUIDE 必读，这些是强制的；改动后它们只在 `#which-document-owns-what` 里，而入口没有一条任务通向那里。这些又都没有门禁（A6：门禁只保证它的判断），所以丢了不会被任何检查发现。同时研究文件写“GUIDE 的每一节都有入口”——节有了，任务没有。

**改法**（不动预算，现 16 行/1196 字符，限 100/6000）：
```markdown
- Changing code or a document, or recording a finished step, an open item or the card: [which document owns what](docaxioms/GUIDE.md#which-document-owns-what).
- The owner decided something, or withdrew it: [which document owns what](docaxioms/GUIDE.md#which-document-owns-what).
```
（第一条把“改代码 → 改描述 / 一步 → 日志 / 一事项 → 计划 / 卡”收进来；第二条把 A0 的“只记 owner 的决定”显式点名。两条同锚点不违规——`onboard` 的 `entry-specification` 只看有没有链到文件。）
第 5 行 “Open the part … the task reaches” 建议加“before you start”类时点词，避免 agent 写完才去读。

---

## P2

### 2. 新测试没有按“二级标题”过滤，任何 h3+ 都会误报

**位置**：`test/docaxioms.test.mjs:619`
```js
const parts = guide.anchors.filter((one) => one.heading && one.line > 1).map((one) => one.name);
```
**复现**：在 `core/GUIDE.md` 的 `## The profile` 下加 `### A subsection nobody must read` → 跑该测试 → 失败，报 `a-subsection-nobody-must-read` 未链。期望：只要求 h2。同理 `line > 1` 是按行号排除 h1，若 GUIDE 首行前多一个空行，h1 `# Guide` 会被要求链接。

**为什么算 P2**：GUIDE 现在没有 h3，属潜伏误报；一旦有人给 GUIDE 加小节，`npm run check` 会以“入口缺入口”为由逼着把 h3 也塞进入口，正好撞 M4/A7（入口是路由图，不是手册；门禁频繁误报会训练人绕过）。

**改法**：`parseMarkdown` 已暴露 `sections`（含 `level`、`anchor`）：
```js
const parts = guide.sections.filter((one) => one.level === 2).map((one) => one.anchor);
```

### 3. 测试只锁“集合完整”，不锁“任务→节”的对应关系

**位置**：`test/docaxioms.test.mjs:620-621`

**复现**：把第 9 行与第 10 行的锚点互换（“Before a commit” 链到 `#a-new-rule-or-check`，“A new rule or check” 链到 `#accept-a-change`）→ 集合仍完整 → 测试通过，但入口把两个任务指错了节。这直接让“每条任务对得上那一节”退化为“每节都被链过”。

**改法**：六个链接文字目前恰好等于目标节标题（忽略大小写）：
```js
const titles = new Map(guide.sections.filter((one) => one.level === 2).map((one) => [one.anchor, one.title.toLowerCase()]));
// 每个 GUIDE.md#x 链接，文字.toLowerCase() === titles.get(x)
```
第 7 条现在文字是 `[why]`，需同时按 P3-5 改成 `[Before work](…#before-work)`，这条断言才能覆盖全 7 条。

---

## P3

### 4. `[why]` 名不副实，且诱导跳过阅读规则
**位置**：`templates/AGENTS.md:3`。`#before-work` 是“阅读顺序 + 别碰历史 + 按记录/规范/描述/计划读断言”的规则段，不是理由段。标 `[why]` 会让 agent 当成可选注脚。**改法**：改成 `[Before work](docaxioms/GUIDE.md#before-work)`（同时满足 P2-3 的标题对齐）。

### 5. “or a note”歧义
**位置**：`templates/AGENTS.md:8`。GUIDE 里 Notes 指的是**检查打印 `note`**（“a check with a note held less than its name says”），不是“写一条笔记”。现措辞会让人把研究笔记误路由。**改法**：`A code pin, a review aid, or a check that prints a note: …`。

### 6. “不按顺序读”只锁了一个字面量
**位置**：`test/docaxioms.test.mjs:622`，`/in this order/i` 之外无约束；`Read the whole guide before work` 能通过。**改法**：把结构锁死而不是锁字符串——第 3 行那段（首个 paragraph）里除 axioms、`CURRENT.md`、索引外不得出现 GUIDE 链接；GUIDE 全文只允许一处裸链（第 5 行的“按任务开一节”入口），其余 GUIDE 链接必须带锚点。

### 7. 测试注释陈述了未断言的东西
**位置**：`test/docaxioms.test.mjs:615`。注释说“asks for the axioms and the stage card up front”，测试本身没断言三件必读物（公理、卡、索引）。目前只被**间接**覆盖：公理由 `test/onboard.test.mjs:89` 的 `entry-specification` 链路，卡由 `test/docaxioms.test.mjs:38` 的 `every current document is reachable`（`CURRENT.md` 只从入口可达）兜住；索引那句是纯粹指示，删掉全绿。**改法**：在 615 那条测试里顺手断言第 3 行含 `AXIOMS.lock.md`、`CURRENT.md`、`docs/README.md` 三个链接。

---

## 已核对、无问题的部分（供复审采信）

- **init 改目录**：`--docs documentation --core spec/specification`、`--docs docs/dev --core spec/docaxioms`、`--docs mydocs --core core-spec` 三种实测，锚点链接全部改到新前缀（`src/manage.mjs:370` 的 `moved()` 只换前缀，`#...` 原样保留）；三种都 `check` 通过、`onboard` 通过（含带改名文件的 `mydocs/README.project.md` case）。已有测试 `test/docaxioms.test.mjs:269-289`、`485-492` 用自定义 `core`/`docs` 跑全量 `failing() === []`，这条路径有覆盖。
- **GUIDE 标题改动**：探针把 `## Retire a document` 改名 → 新测试失败，抓到；删/改名同时被“a new project passes its own check”里的 `links and anchors resolve` 抓到（实测）。
- **与 GUIDE 的一致性**：新入口顺序（公理→卡→索引→按任务开 GUIDE 节）与 `core/GUIDE.md:7` 的 Before work 一致；旧入口把 GUIDE 排第 2，其实和 GUIDE 冲突，这次改正是顺带修好的。`core/` 零改动（AD-1），AD-2/3/4 不受影响（`templates/` 不在 `core/`），AD-15 不受影响。
- **onboarding / README / 本仓 AGENTS.md**：`src/onboarding.md` §1.1“读公理和 GUIDE”是给搬迁者的，不与入口冲突；§3/§4/§5 依赖的“Read first 列表”“入口链公理 + GUIDE”都仍成立（`src/manage.mjs:356` 注入逻辑未改，`init` 后 `**Read first.**` 仍在首段，测试 `test/docaxioms.test.mjs:85-87` 通过）。README 未描述读序，无需同步。本仓 `AGENTS.md` 未动，`npm run check` 通过（394/394）。
- **预算**：`templates/AGENTS.md` 16 行 / 1196 字符，限 100 / 6000，余量足够放下 P1 的两行。
- **`test/onboard.test.mjs:93` 的改动**：意图不变（去掉全部 GUIDE 链后仍只报 `entry-specification`），且不影响“未改动的入口必须通过”的后半段断言。唯一脆点：正则假设 URL 后紧接 `)`（`(?:#[^)]*)?\)`），模板若改用带 title 的链接会漏替换——可加 `(?:\s+"[^"]*")?` 兜一下，属可选加固。
- **研究文件**：`research/迭代方案.md:42` 的“已做 / 测试守住”两句经探针核实为真；`:109` 补“（已做）”与第 1 项写法一致。

结论：无 P0；有 P1 1 条（入口任务表漏掉改代码与各类记录，日志/计划/卡/owner 决策无路由），P2 2 条（测试未按 h2 过滤、只锁集合不锁对应关系），P3 4 条，需修 P1 与 P2 后再复审。
