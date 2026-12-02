已按 `main` 核对 `src/relaxations.mjs`、`src/check.mjs`、`src/profile.mjs`、`src/manage.mjs`、`bin/docaxioms.mjs`、`src/onboarding.md`、`templates/`、`docs/decisions.md`。下面按 A–J 表态，只写需要改的地方。

## A. 模板不加 `autonomy` 键

**同意。**

补三个实现条件：

- 只有 `"autonomy": "delegated"` 产生差异，且差异行固定为 `{"set":"autonomy","template":null,"now":"delegated"}`。显式写 `"autonomy":"direct"` 不得产生差异，否则新项目自己写默认值又永久多一条 pending。
- `src/profile.mjs` 的 `SCHEMA` 要加枚举 kind；非法值仍按现有规则报 profile 错误并回退 direct。
- 测试要覆盖：旧项目无键、零 pending；显式 direct 零 pending；只有 delegated 一条。

## B. 有效模式是算出来的

**有条件同意。** 方向对：profile 是请求值，`docaxioms-allow` 行才是确认值，能挡住“一个词翻开关”。条件：

1. **精确匹配整行。** `recorded()` 用 `canonical()` 比较整个对象（`src/relaxations.mjs:143-150`）。如果实现只匹配 `set === "autonomy" && now === "delegated"`，那么 `{"set":"autonomy","template":"direct","now":"delegated"}` 也会生效，等于放宽了确认条件。反之，输出行少了 `"template":null`，`recorded()` 永远对不上，模式永远 direct。必须固定整行形状，并测试“少一个字段不生效”。
2. **绑定唯一决定。** B 说“一条 active 的 owner 决定”，D 说“D-1 失效则委托失效”。如果 autonomy 行同时出现在 D-1 和 D-2 的块里，`recorded()` 会给出两个 id（`src/relaxations.mjs:150`），D-1 撤回后模式仍 delegated，和 D 矛盾。要定死：只认某一条决定（例如编号最小的 active 决定），或在多于一条时按 direct + note。D 的失效规则必须作用在同一条上。
3. **profile 键的语义要改名或强提示。** 键仍叫 `autonomy`，值却是“请求”，任何只读 profile 的脚本或 agent 会把它当有效模式。要么改名（如 `autonomyRequest`），要么 GUIDE/模板明确写“此键不生效，须看决定记录”，并在 AGENTS 声明里也写“requested”。否则会出现“agent 读 profile 按委托行事，工具按 direct 报告”的分叉。
4. **输出位置。** `onboard` 在现有第一行之后加一行，不破 `test/onboard.test.mjs` 的 `^replaced at init: ...` 断言；`check --json` 顶层仍是数组（`bin/docaxioms.mjs:59`）。模式可以进某一项检查的 `notes`，但不要新增顶层字段，也不要把它塞进不相关的检查名。加测试。
5. `recorded()` 只认 `status === "active"`（`src/relaxations.mjs:126`）。`partly superseded`、落地节不是标题、落地节没提到 D-1、落地文档被退役，都会让模式回 direct；note 要说清是哪一种，不能只说“not recorded”。

## C. 差异两分改为按效果、白名单、fail closed

**有条件同意。** 判据“是否缩小被检查的集合、被读的行、放宽上限”比按主题分好；但本版白名单和这个判据自相矛盾，必须改。

### C-1 `history.base` 不能算结构适配

本版把它列进白名单。但 `history.base` 是历史 gate 的比较基线（`src/check.mjs:802`、`:807`），也是 `codeToDocs` 的默认基线（`:842`）。把 `history.base` 设成 `HEAD`：

- `resolveBase()` 返回 HEAD；
- `git diff HEAD -- history/` 为空；
- 历史文件正文被改写也不会报 `history-changed`；
- `codeToDocs` 的 aid 也看不到改动。

这是“缩小被读的行”的典型，不是结构适配。应改判放宽，或至少只接受“远端默认分支”且不能被验证时按放宽。否则本版最危险的静默放宽就是它。

### C-2 `card.file` 不能无条件算结构适配

`card` gate 只读 `card.file`（`src/check.mjs:750-764`）。把 `card.file` 改成一个小文件，旧 `CURRENT.md` 不再是 card，card 大小上限只量新文件，旧卡可以无限增长。按本版判据，这是缩小被检查的行。应改判放宽，或要求新 card 是 entry 可达的现行文档，并在报告里点名旧路径和新路径。

### C-3 `decisions.landedSection` 只能有条件算结构适配

`decisionRows()` 从 `landedSection` 起才读 status 和 landing（`src/check.mjs:226-251`）。把 `landedSection` 往后移，前面的 active 行立刻变成 `status: undefined`、`landing: undefined`：

- landing gate 过滤掉 `landing === undefined` 的行（`:721`）；
- `oldRows()` 把 `status: undefined` 当旧记录（`src/onboard.mjs:274`），于是导入/归档链接检查也放过它们。

只报“受影响行数”不够。条件：如果 `landedSection` 之前存在任何有 status 或 landing 的行，判放宽；否则才算结构适配，并点名受影响的决策 id，不只给计数。

### C-4 `log` / `ignore` 的“不命中现行文档”不够

本版只检查“是否命中 reachable 范围内的现行文档”。但新增 `ignore: ["docs/archive"]`（目录现在为空）会被判结构适配；以后把旧设计文档放进 `docs/archive`，它们不在 `all` 里（`src/check.mjs:139-159`），也不会有 pending。`log` 加 `docs/notes/**` 同理：现在没有匹配文件，判结构；以后写进去的笔记不再是 description。

条件：

- `log` 的结构适配只接受**字面文件路径**，不接受 glob；`ignore` 接受名字/路径，但必须按**路径范围**判断，不按“现在有没有文件”判断。
- 新增路径若落在 `entries`、`reachable`、`research.dir`、`decisions.file`、`card.file`、`log` 自身或任何大小写 agent 文件的范围内，一律放宽。
- 报告点名被移出检查的具体文件/路径，不只给计数。

### C-5 “将来新增的键默认也是放宽”目前不成立

`differences()` 只比较它列出的键（`src/relaxations.mjs:76-110`）。删掉 `codeExtensions`、`commands`、`sections`、`codeToDocs`、`evolutionary`、`research.openUntil` 都不会产生任何差异行，也不会 pending。比如删 `codeExtensions` 后 `p.code` 为空，代码相关检查直接少读文件；删 `research.openUntil` 会改变“哪些研究算已完成”的判定。这些都不经过两分。

条件：要么把这些键纳入比较，要么在文档里明确“两分只覆盖 `differences()` 会产出的键”，并加一个 schema-key 审计测试：每个键必须被列为“白名单 / 放宽 / 明确不比较（附理由）”，不能有默认沉默。

### C-6 `gonePaths` 判放宽是过度分类

`gonePaths` 新增路径本身不会放宽，反而有 `gone-path-exists` gate 检查它是否真的不存在（`src/check.mjs:585-587`）。把它判放宽只会多问 owner。可以保留 fail closed，但要知道这是摩擦，不是安全收益。

## D. 委托失效的情形

**有条件同意。** 写清 `superseded`、`withdrawn`、`partly superseded`、落地文档退役/读不到，方向对；`recorded()` 确实只认 active，`partly superseded` 会让整条委托失效。补三点：

- 必须和 B 的“绑定唯一决定”一致；否则 D-1 失效但 D-2 仍记录 autonomy 行，模式不会回 direct。
- note 要区分：D-1 状态不对、落地节不是标题、落地节没提到 D-1、落地文档不是现行文档、落地文档在 `moving` 集合里。现在 `recorded()` 的 notes 已经有部分信息（`src/relaxations.mjs:136-146`），模式 note 要把它们带出来。
- “D-1 的落地节放长期现行文档”要写成硬规则，并测试 `AGENTS.md` 被改名/退役/读不到时模式回 direct。`AGENTS.md` 是最稳的落点，但 `init` 可能把它改名成 `AGENTS.project.md`，要明确新模板的 `AGENTS.md` 才是落点。

## E. agent 的决定

**有条件同意。** 不进决策表、日志行可检索、报告计数，方向对。两个条件：

1. **固定中文格式不能写进 `core/GUIDE.md`。** `test/check.test.mjs:758` 明确禁止 core 出现 `\p{Script=Han}`。`依据 D-x 决定：…（理由）` 只能放 `src/onboarding.md`、模板或项目文档；core 里最多写一个语言中立的标记，例如 `Decision D-x: ... (why: ...)`。否则 `npm run check` 直接红。
2. **计数来源要定义。** 是从配置的 `log` 文件里匹配固定行，还是从所有文档里匹配？如果 `log` 未配置或日志被 glob 覆盖，计数会为 0 但 agent 实际做了决定。报告要写“依据 D-x 记了 N 条”，并注明“只读 log，未读到的选择不算”。这不是 gate，不能假装能证明 agent 都记了。

## F. `init`

**有条件同意。** `init --autonomy=delegated` 写 profile 和 AGENTS 声明、不替 owner 写 D-1，方向对。但有一个会直接失败的输入：

**`init --autonomy=delegated` 在 AGENTS.md 写 `Autonomy: delegated (D-1)`，但决策表里没有 D-1 行。**

`decision numbers are unique, and every cited decision exists` 会扫描所有现行文档，包括 `AGENTS.md`（`src/check.mjs:496`）；`D-1` 不在决策表里，报 `decision-unknown`。onboard 不能通过，agent 很可能为了变绿自己补一条 D-1，正好变成伪造 owner 决定。

条件：

- `init` 要么不写 `D-1` 这个 token，只写“delegated requested; the owner's decision is still to be recorded”；要么写一个 check 能解析、但明确不是 owner 决定的占位行。后者会污染决策表，我倾向前者。
- 项目已有 `docs/decisions.md` 时，`init` 不得往记录里插 D-1 占位；只能打印要补什么。`init` 的 `REPLACED` 不含 decisions，记录本来就不该动（AD-14）。
- `-d`、非 TTY、`--autonomy=delegated` 的组合要定死优先级。建议 `-d` 与非 TTY 默认 direct；显式 `--autonomy=delegated` 可以写，但必须打印“这是请求，未记录”，不能静默生效。
- `onboard` 不再问模式，要在 `src/onboarding.md` 第 2、7 步明确“不要问 direct/delegated，只要求补 D-1 的记录”。

## G. 白话报告频率

**同意。** 只在接入完成、任务收尾、有未验证项时出，避免 A7 的疲劳。补一个边界：

- “有未验证项”要定义成“本次接入/本次任务新增或改变的 `Not verified`”，不是“项目里存在任何未验证项”，否则每次 check 都会触发。
- `check` 每次打印的模式行不算白话报告；白话报告不能进 `check --json`。
- 报告里的结构适配必须点名文件和路径，不能只写“4 项已记录”；否则 owner 不知道哪几份旧文档被移走了。

## H. 先补定义

**有条件同意。** 两个缺口都真实：`src/onboarding.md` 第 2 步现在确实写着 archive/research 子文件夹用 `ignore`；键表也确实没有 `log`、`research`、`history`。补法对，但有三处要定死：

1. **`retire` 不存在时的过渡规则要可执行。** “曾是现行描述或计划的，手动移进 history 加横幅”需要：
   - `history` 必须已配置；没有 `history` 的项目先补 profile，否则没有地方可移；
   - 移动、加横幅、修链接在同一个 commit；
   - 不修改正文；只加标题下横幅和链接目标；
   - 新 history 文件不受 `history-changed` 的 MD diff 约束（`--diff-filter=MD`），但 `history-banner` gate 会检查横幅，所以横幅不能漏。
2. **CHANGELOG 规则和 C 的 log 白名单会打架。** 根目录 `CHANGELOG.md` 不在 `reachable` 内，加入 `log` 是结构适配；`docs/CHANGELOG.md` 在 `reachable` 内，按 C 会判放宽，仍要 owner 确认。H 说“CHANGELOG 作 log 的判据写在表里”，但位置不同结果不同，Dex 的问题不会自动消失。要么给“文件名/内容像 changelog”的显式例外，要么承认 `docs/` 下的 changelog 仍要一条 owner 决定。
3. **“曾是现行 / 从不是现行”的边界要给例子。** 旧设计笔记、旧计划、旧 README、生成的 API 文档、测试夹具、vendor 代码，各归哪边。只写一句原则，agent 仍会在 Dex 那种项目上分叉。

## I. 排期

**同意。** 3a 先补定义、在新副本跑 direct、数剩余问题组数作为数据；3b 与建议段同批；最后 direct/delegated 对照。Pi 条件 ⑥ 不设为门控，理由成立：owner 已明确要这个模式，需求不随问题数消失。

实现成本判断也对，但路径要更具体：

- 现在 `src/relaxations.mjs:4-5` 从 `check.mjs` 和 `manage.mjs` 导入，`src/manage.mjs:8` 又从 `check.mjs` 导入。`check` 要算模式就会形成 `check → relaxations → check/manage → check` 的环。
- 把 `decisionRows()`、`recorded()` 的块读取、`currentDocs` 相关判断抽到 `src/decisions.mjs`，只依赖 `markdown.mjs` 和 `project` 的只读接口。`check` 和 `relaxations` 都从这里取，不要再让 `check` 导入 `relaxations`。
- `templateProfile` 仍可留在 `manage`，但模式模块不要碰它；否则又会把 `manage → check` 拉回来。

## J. 第一版测试

**有条件同意。** 本版列的测试方向对，但不够。除 J 原有条目外，至少加：

- `history.base = HEAD` 被判放宽，或不能在没有独立 owner 决定时生效；历史 gate 不能空转。
- `card.file` 改到一个更小的文件：旧 card 不再被大小检查，必须判放宽或有硬护栏。
- `landedSection` 之后移，前面有 active 行时判放宽；只有前面全是无 status/landing 的旧行才允许结构。
- `ignore` 添加一个当前为空、但落在 `docs/` 下的路径；以后放文档进去仍应被检查，不能当时判结构就永久放行。
- `log` 添加 `docs/**`/`docs/notes/**` 这类 glob，结构适配必须拒绝。
- `init --autonomy=delegated` 后立即 `check`：不能出现 `decision-unknown` 的 D-1 悬空引用。
- 项目已有 decisions 表时，`init --autonomy=delegated` 不改记录。
- 显式 `"autonomy":"direct"` 不产生 pending。
- 两个 active 决定都记录 autonomy 行时，模式/D-1 失效行为确定。
- `check --json` 顶层仍是数组；onboard 第一行仍是 `replaced at init: ...`。
- 删 `codeExtensions`、`research.openUntil` 等未被 `differences()` 覆盖的键，确认要么产生差异，要么有明确“不比较”记录。

## 2. 会出问题的具体输入

1. `history.base = "HEAD"`，记在 D-1 下 → 结构适配，不 pending；历史 gate 的 diff 为空，`codeToDocs` 也按 HEAD 比较，旧记录正文可被改写而无 finding。
2. `card.file = "NOW.md"`，NOW.md 很小 → card gate 只量 NOW.md；旧 `CURRENT.md` 不再受 card 上限约束。
3. `decisions.landedSection = "## Later"` → 前面的 active 行变成无 status/landing；landing gate 跳过，`oldRows()` 把它们当记录，导入/归档检查也放过。
4. `ignore += "docs/archive"`（目录当前为空）→ 结构适配；以后把旧设计文档放进去，文件不在 `all` 里，links/coverage/description 都不看。
5. `log += "docs/notes/**"`（当前无匹配）→ 结构适配；以后写进去的笔记不再是 description。
6. `ignore += "vendor"`，且 `vendor/AGENTS.md` 目前不存在 → 结构适配；以后 vendor 里出现 agent 文件，不再被预算/导入检查读到。
7. `init --autonomy=delegated`，AGENTS 写 `D-1`，决策表没有 D-1 → `decision-unknown`，onboard 不过；agent 可能补一条假 D-1。
8. 项目已有 `docs/decisions.md`，`init` 为“留位置”往表里插占位行 → 改了记录，违反 AD-14/A5。
9. `docs/CHANGELOG.md` 加入 `log` → 它在 `reachable` 内，按 C 判放宽，仍要 owner 确认；H 想用它消掉的问题还在。根目录 `CHANGELOG.md` 则判结构，行为随位置变。
10. profile 写 `"autonomy":"delegated"`，没有 D-1；agent 只读 profile 就按委托行事，工具按 direct 报告，AGENTS 没有声明，直到有人跑 onboard/check 才看到 note。
11. `docaxioms-allow` 行写 `{"set":"autonomy","now":"delegated"}`，少 `template:null` → 与 `differences()` 的整行不一致，模式永远 direct；若实现改成只匹配 set/now，则又会让带错 template 的行生效。
12. D-1 改成 `partly superseded`，但 autonomy 行也在 D-2 的 active 块里 → 按 D 应 direct，按 `recorded()` 仍 delegated。行为取决于实现，文档没定死。
13. 把 `依据 D-x 决定：…` 写进 `core/GUIDE.md` → `test/check.test.mjs:758` 的 Han 字符禁令失败，`npm run check` 红。
14. 删除 `codeExtensions` 或 `research.openUntil` → `differences()` 不产出任何行，不 pending、不判放宽；代码/研究检查静默少读。

## 3. agy：第 1 轮哪些做法被改掉，是否接受

按 agy 第 1 轮原案对照：

**接受被改掉的部分：**

- 方案 B 的 `provisional` 状态 → 第 2 版改为方案 A，agent 的选择不进决策表。接受。`recorded()` 只认 `active`（`src/relaxations.mjs:126`），加 `provisional` 会立刻和状态白名单不一致。
- `autonomy` 作为唯一机器事实源、模板默认 `direct` → 第 3 版去掉模板键，改成“请求值 + 计算有效模式”。接受，旧项目永久 pending 和“一个词翻开关”都是真问题。
- `decisions.id` 归结构适配 → 第 3 版改判放宽。接受。改 id 会让既有 `D-*` 行不被 `decisionRows()` 解析（`src/check.mjs:224`），landing/编号/引用一起静默跳过；agy 原案这里错了。
- `log`/`ignore` 只做笼统“安全/不安全”分类 → 第 3 版要求点名文件、白名单。接受方向，但当前只按“现有文档”判断还不够，见 C-4。
- 白话报告在每个里程碑出 → 第 3 版只在接入完成、任务收尾、未验证项时出。接受，符合 A7。
- `retire` 在委托下自动执行 → 第 3 版因 `retire` 未落地改成手动过渡规则。接受，但要求 `history` 已配置、横幅/一 commit/修链接都写清，否则会和 history gate 打架。
- 第 7 步逐行展示所有差异 → 第 3 版结构适配只汇总、放宽项单独决定。接受，但汇总必须点名，不只计数。

**不接受、且本版会失败的部分：**

- `history.base` 仍算结构适配。输入 `history.base = HEAD` → 历史 gate 和 `codeToDocs` 都空转。这是本版最明确的失败点，必须改判放宽或加“只能是远端默认分支”的硬限制。
- `card.file` 仍算结构适配。输入 `card.file = NOW.md` → 旧 `CURRENT.md` 不再受大小上限约束。
- `decisions.landedSection` 仍只靠“受影响行数”兜底。输入把它移到所有 active 行之后 → 这些 owner 决定的 landing 检查被跳过，只看到一个计数。
- `log`/`ignore` 的判定只看现有文档。输入一个当前为空、但位于 `docs/` 下的 ignore 路径 → 以后放进去的文档永久逃出检查。
- `autonomy` 键仍叫 `autonomy`，但语义变成“请求”。输入 agent 只读 profile → 它会按 delegated 行事，工具按 direct 报告。要么改名，要么在 profile/AGENTS/GUIDE 三处都写“requested only”。

结论：有条件一致（条件：① `history.base`、`card.file`、`decisions.landedSection` 改判放宽或加硬护栏，`history.base` 不得静默接受 HEAD；② `log`/`ignore` 增量按路径范围而非仅现有文件判定，`log` 结构适配禁 glob，报告点名文件；③ profile 的 `autonomy` 明确为请求值并绑定唯一 active 决定，D-1 失效与多决定冲突定死；④ `init --autonomy=delegated` 不得留下 D-1 悬空引用，不得改既有决策表；⑤ 固定日志格式不得写进 core（Han 字符测试），计数来源要定义；⑥ 补 `differences()` 未覆盖键的审计测试）
