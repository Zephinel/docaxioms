读了三份（`mode-brief6.md`、`pi-mode6.md`、`agy-mode6.md`），并在 `main` 上只读核对了实现细节：`src/check.mjs:221-279`（`decisionRows`）、`src/check.mjs:69-80`（`resolveBase`）、`src/relaxations.mjs`（差异行与 `recorded()`）、`src/profile.mjs:43-64`（键与必填性）、`src/onboard.mjs:303`、`templates/`、`core/GUIDE.md:29`、`core/AXIOMS.lock.md`（M1）、`docs/decisions.md`、`research/迭代方案.md:52-75,91-101,163-185`。未改任何文件。

核对出的事实（后面每条都建立在这上面）：

- 决策行按固定格位读：`status = cells[3]`、`landing = cells[4]`（`check.mjs:264-276`），第 6 格确实零迁移；无表头回退行靠结尾 `|` 分格，6 格同样成立。
- `relaxations.mjs` 已经按“一条差异一行”产出：`ignore`、`card.*`、`budgets*`、`pathExempt`、`codeDocExempt`、`decisions.citeExempt`、`decisions.landedSection`、`entries`、`pathPrefixes`、`reachable`、`decisions.file/id`、`log`、`research.*`、`history.*`、`card.file`、`gonePaths`、`garden.exempt`。**不含** `core.*`、`codeExtensions`、`codeToDocs`、`commands`、`evolutionary`。
- `recorded()` 只认“任意 active 决定”，AD-16 的文字是“a confirmation is an active decision”——**不点名 owner**，所以委托下 agent 决定收下 AD-16 行不需要改 AD-16。
- `relaxations` 只被 `onboard` 用，`check` 不用它。底线要在 `check` 里生效＝新接一个入口。
- `resolveBase` 用 **merge-base**，目标找不到就回退 HEAD 并出 degraded note；`history.base` 设成固定 SHA 其实**更严**（比较区间变长），不是放宽。
- `core.version` 在 schema 里是可选的（`profile.mjs:43`）→ 删键就能绕过“版本不降”。
- 模板 `templates/docs/decisions.md:3`＝“Only what the owner decided”，`templates/docs/README.md:3`，`core/GUIDE.md:29`＝“in the owner's words”，本仓库 `docs/decisions.md:3`＋表头——共 5 处要改。
- 公理 M1 原文：“K2 norm (must hold; its authority is the owner's decision…)”。agent 行不是“owner 的决定”。
- 迭代方案已定：钩子只给示例、“不加安装命令”（:74）；“改 profile 都挡不住”（:184）；日志防改写“先做 aid”（:60）；`--require-base` 待实现（:73，没有 `--base`）；待决定第 6 项（:98）要求“minimal 下关闭任务和暂停的标记”在依赖图第 5 步前定。
- `init` 早于模式决定（模式由 init 之后的 owner 决定生效），`init` 不知道 delegated。
- `onboard` 的 `uncovered` 建议原文是“or list it under `ignore`”（`onboard.mjs:303`）。

## 1. 角色

**有条件同意。**

- 相容性成立：A0 说的是 *what the software should do*，技术选型与文档治理不在其字面里；委托是一条有 id、有落点、可撤回的 owner 决定，agent 的权威从它派生。
- 条件一（必须写进 GUIDE，公理不改）：M1 说 K2 的权威是“the owner's decision”，agent 行不是。写法只能是“agent 行是委托决定 D-x 的一个应用，它的权威仍是那条 owner 决定”。不写这句，冷启动 agent 按 M1 字面会把 agent 行判成非 K2，然后悄悄不遵守。
- 条件二：判据“这个选择会不会让 owner 对用户说过的话不再成立”无法精确判，按 M2 只能是散文＋验收单第 4 段，**不做 gate**。失败方向是“agent 自己判成不用问”，唯一兜底就是第 5 节第 4 段。
- 条件三：必问清单进 `templates/AGENTS.md`（模板预算 100 行/6000 字符，够），委托生效时由工具打印一次。

## 2. By 列

**有条件同意**——结构对，但 gate 写成现在这样会自己把项目变红。

- **反对“D-x 必须 active”作为读时谓词。** 具体输入：owner 撤回委托（切回 direct）→ `D-1` 不再 active → 表里所有历史 `By: agent (D-1)` 行同时 FAIL，项目红着，agent 又没有权把 `D-1` 改回 active（不许改 owner 行）。而历史技术决定不会因为撤回委托就失效。
  改成：读时只要求 **D-x 存在，且 D-x 的 By 是 owner**；“active 才能写新 agent 行”只在写时判，而且“新行”靠基线比对识别（3b 已有这套）。
- **id 前缀不能写死 `D-`。** AD-12 明年项目保留自己的前缀；`By` 的语法必须按 `profile.decisions.id` 解析，否则 `AD-`/`ED-` 项目全挂。
- “agent 永远不能 supersede owner 行”可以做成精确 gate，不必只写在规程里：若某行 By=owner 而 Status 写 `superseded by X`／`partly superseded (… by X)`，则 X 行的 By 必须是 owner。文件自身就能表达，`check.mjs:726` 已有状态正则可复用。
- 撤回/切换：还要定“两条 autonomy 行同时 active 时谁生效”。具体输入：切回 direct 后 `{"template":"direct","now":"delegated"}` 与 `{"template":"delegated","now":"direct"}` 都在 → 现在没有取舍规则。建议沿用 AD-12：切换＝新增 owner 行＋旧委托行标 superseded，生效取未被 superseded 的那条。
- 5 处文字（`templates/docs/decisions.md:3`、`templates/docs/README.md:3`、`core/GUIDE.md:29`、本仓库 `docs/decisions.md:3`＋表头）同批改，并作为一条 owner 决定——同意把这一点写明，这属于 core 改动。
- 本仓库 AD-6 只允许“改公理的决策行引原话”；agent 行的第 3 格本来就无原话可引，所以 GUIDE 那句“in the owner's words”必须同时改成“owner 行按 owner 的话，agent 行写选了什么、排除了什么、理由”。

## 3. 底线＋不变量

**有条件同意**（细节见“第 2 问”）。方向我接受：键名底线（精确、可判）＋集合不变量（抓“文件消失”）＋同批＋版本不降，两模式共开不变量，底线只在 delegated。但现在的写法有 6 个会失败的点，见下。

## 4. 时机

**有条件同意**，其中“init 写钩子文件”我**反对**。

- 具体输入：模式是 init 之后的一条 owner 决定，`init` 时不知道 delegated。要么 init 无条件写 `.githooks/`（违反“direct 下不自动装”），要么这个写入根本不在 init。改为：init 不写；agent 在“委托生效”那一步写。
- 具体输入：项目已有 husky（`core.hooksPath=.husky`）。设 `core.hooksPath=.githooks` 本身就是覆盖——husky 静默失效，“不覆盖已有钩子”被绕过。规则应写成：`core.hooksPath` 已指向别处就**不动**，在验收单第 3 段写“钩子没装：这个项目有自己的钩子”，把这一句留在可见处（A6）。
- `check --base` 不存在，也没有规划。已规划的是 `--require-base`（迭代方案:73），基线本来就来自 profile（`history.base`、`codeToDocs[].base`，merge-base）。CI 那行改成 `check --require-base`，不新增 `--base`。
- `impact` 未落地（`src/` 无此命令），而第 4 节把它列为 delegated 必需。checklist 必须写降级路径（先用 `codeToDocs` 的 aid），否则开工核对第一步就报 command not found。
- garden 的两个计数器没有可算定义：“每 10 次改代码的提交”“codeToDocs 累计命中 3 次”都需要状态。改成：**自日志里最新一条 `Garden:` 行之后的、触及代码路径的提交数 ≥ 10**（`git log` 算得出）；命中数用“最近一次 garden 之后 aid 报告过的 mapping 数”。仍是 aid，仍可被伪造，写清就行。
- 反对把“钩子自动装”当成已定方向：它推翻了迭代方案:74（owner 已批的“只给示例、不加安装命令”）。这一条要么标成待 owner 决定，要么明写“推翻 :74”。

## 5. 验收单

**同意**，三处要修。

- 段数：现在写“五段”但列了 6 项（第 5 段含“放宽”和“需要你定”两部分）。既然靠“改 2”推翻，就写成 **6 行编号**，一个号一件事。
- 第 5 行必须由工具产出，不许 agent 凭记忆写。数据已有：`relaxations()` 的 `pending`／`recorded` 就是逐行差异。让 `check`／`onboard` 直接打印“这次哪些不再检查”，agent 抄进验收单；否则这句最常见的内容会是“没有”。
- 本仓库 AD-6 明写“owner 的原话不发布”。第 4 行“本次新增的 owner 决定原话回显”在消费项目模板里成立，在本仓库要退化为摘要——验收单是全项目共用的格式，得写清这条按项目而定（AD-15 允许 GUIDE 讲自己的格式）。

## 6. 交付／验收两段式

**有条件同意**，内容我认同（交付≠关闭、人没表态不算验收、驳回三路分流都对，A5/A0/A2 站得住）。条件：

- “待验收”这个标记**没有语法**：迭代方案待决定第 6 项（:98）已写明“minimal 下关闭任务和暂停的标记”必须在依赖图第 5 步前定。第 6 节把它当既有能力用，排期里却没定它。
- accept 段的三步（清 Not verified、删计划条目、研究退 history）有顺序约束：AD-13 要求“现行文档还链着源文件时不写入”，计划条目正是那个链接，所以必须**先删计划条目再退役**，写进收尾命令，别留给 agent 记性。
- 不要为“沉默计数”新增状态文件（迭代方案:289 反对恢复状态文件）：用阶段卡 `Not verified` 的条数就够。

## 7. 排期

**有条件同意**，顺序对（先“防改写＋防消失”，再委托；5–7 不整体提前）。四处要补：

- **不变量 A 在档期里只能是 aid**，不能是 gate：它唯一合法出路是“退役进 history”，而 `retire` 在第 5 阶段才有（迭代方案第 4 步）。gate 先上＝没有合法出路＝A7 说的“训练人绕过”。升 gate 放在 `retire` 之后。
- **同批规则要按 By 收窄**：只对 `By: agent` 的放宽生效；owner 确认过的放宽不受限。否则 direct 下人会撞上自己的合法改动（“上限提高＋同一份文档变长”＝FAIL），而这条 gate 的正当性只来自“agent 自己给自己放水”。
- **`--require-base` 归入第 2 阶段**（3b 和不变量 A 都要它），否则 CI 那行无从落地。
- 补一项工作：验收单第 5 段由工具生成（见第 5 节）。
- 另外提醒级别事实：本仓库按 AD-7，这些新检查先只作报告；消费项目才 gate。

## 第 2 问：第 3 节的取舍

**有条件同意**。“底线只在 delegated、要放宽先切回 direct”这个设计自洽（切换本身是人的决定，所以不会去问一个答不了的新手）。但现在的底线集合有 6 个具体失败输入：

1. **`ignore` 一个纯代码目录，底线和不变量都看不见。**
   输入：delegated 项目，`{"codeExtensions":[".mjs"],"ignore":["src/server"]}`，`src/server/**` 里写着引用 `AD-xx`／`D-xx` 的注释。`currentDocs` 只收 `.md`（`check.mjs:164`），不变量 A 只看文档与记录；`code` 由 `all` 过滤（:165），于是“代码引用决策号”“代码里的章节引用”“代码里提到的文档路径”三条 gate 对这些目录全部空转，而第 4 节的连线 aid 因为 `codeExtensions` 非空也不响。补一条集合谓词：基线时被 `codeExtensions` 命中的代码路径，现在必须仍在 `code` 里（与不变量 A 同形，同批比较）。
2. **基线语义没定，且“一次通过检查的提交”可以自我喂毒。**
   输入：commit A 删掉 `docs/old.md` 和所有指向它的链接（此刻 check 绿，因为没有别的规则禁止删文档），A 变成“最近一次通过的提交”→ 基线 = A → `old.md` 从 D₀ 里消失 → 不变量 A 永远沉默。改成：基线＝与远端默认分支的 merge-base（`resolveBase` 已是这个语义），不是“最近绿”。没有远端时如实写 `unverified: no base`。
3. **D₀ 必须用基线那份 profile 算。**
   输入：先提交 `"ignore":["spec"]`，再提交删 `spec/rules.md`。若 D₀＝“基线树 ∩ 今天的 ignore”，`spec/rules.md` 从来不在 D₀，两批全绿。必须 `git show <base>:./docaxioms.json` 取基线 profile 再算 D₀。
4. **底线第 4 条按“键名”禁改动，挡住的恰好是加严。**
   输入：项目文档在 `docs/` 与 `spec/`，模板 `reachable` 是 `(^|/)docs/`，于是 `spec/design.md` 永远不会被“必须从入口可达”检查覆盖（`check.mjs:704-705` 只测匹配的那批）——这是一个假通过。agent 把 `reachable` 加宽成 `^(docs|spec)/` 修好它，却被底线判 FAIL，而且这是新手答不了的机制题——正是本轮要消掉的东西。把 `reachable`／`entries`／`pathPrefixes`／`log` 从“键名禁改”换成集合谓词：**基线被覆盖的文件集合不得缩小**（加宽、增加入口照常允许，只报告）。
   `entries` 的具体输入：项目把 `docs/README.md` 换成 `docs/index.md`，底线禁止删模板入口 → agent 必须去问一个答不了的问题。
5. **底线第 5 条没有防护价值，还挡了合法用法。**
   `history.base` 设成固定 SHA：`resolveBase` 用 merge-base，区间变长、比较更严，不是放宽。真正让历史门禁空转的是**目标解析不到时静默回退 HEAD**（`:75`）——这条底线改不了它，回退照旧。改成：`history.base` 必须解析成功；解析不到就把模式行写成 `unverified`。另外 `history` 文件被删，不变量 A 本身就能抓（它删掉的是一份记录），比这条键名禁令强。
6. **“版本不降”能被删键绕过。**
   输入：`docaxioms.json` 删掉 `core.version`（schema 里可选，`profile.mjs:43`）→ 比较对象不存在，没有一条底线要求它存在。写成“`core.version` 必须存在且不减”，删除＝FAIL。

## 第 3 问：By 与日志的联动，gate 还是 aid

**aid。**

- 迭代方案:60 已经把日志的级别定了：“决策表：gate。日志：先做 aid，模板和 GUIDE 写定日志的格式后再升 gate”。这一条现在是 aid，升 gate 还要先定日志格式（待决定第 8 项），不能跳级。
- 精确不等于有意义：`Delegated (D-18): see row` 就能满足字符串匹配。按 A7，会被人用一句空话通过的门禁比没有更糟。
- 理由本来就在行里：`By` 行的第 3 格已经要求写“选了什么、排除了什么、理由”（A8 靠它）。日志是时间线，不是理由的唯一载体。
- 3b 给日志的防改写（gate/aid）会先上，两者叠起来会对同一件事报两次。

配套：`check` 打一行 aid（“D-18 是 agent 行，日志里没有它”），并由验收单第 4 行列出来。这样“忘了记”会被看见，不阻断。

## 第 4 问：本版还会出问题的具体输入

除上面 6 条＋第 2 节那条（撤回委托把整表变红）＋第 4 节 3 条（init 写钩子、husky、`--base`），还有：

1. **接入期的窗口没有任何保护。** 新项目 adopt 时，基线的 `docaxioms.json` 还不存在 → D₀ 为空、`unverified`；而 `onboard` 的 `uncovered` 建议原文就是“or list it under `ignore`”（`onboard.mjs:303`）。也就是说最危险的一步（把历史 `.md` 塞进 ignore）恰好落在不变量 A 的盲区。补一条本地基线：`init` 已经在 profile 里记 `init.replaced`，把“采纳时的 `.md` 集合（或每份摘要）”一并记下，并把 `init.*` 列入“只许按退役收窄”的谓词——这样接入期也有可判的集合。
2. **`core.*` 不在任何一张差异表里。** `relaxations.differences()` 不比较 `core`，底线也不含 `core`。删 `core.files` 会被 `core-extra` 撞上（`check.mjs:405`），但 `core.dir` 改名/设空只产生一串 `file-unreadable`，性质是“配置错”而不是“钉没了”；而 `core.version` 删键完全无声。
3. **`codeExtensions` 被删／改小：没有任何一行报告。** `relaxations` 把它当“只能加严”，底线没有它，`codeToDocs` 的 aid 只在为空时响。删成 `[]` 时第 4 节的连线 aid 会响（“有源码而 codeExtensions 为空”）——这是唯一捕获点，要确保它在委托下确实打印，并且进验收单第 5 行。
4. **`gonePaths` 加条目**可以静默消掉“路径不存在”的 gate，两张表都没有它（不变量 A 只覆盖文档与记录，路径不是）。
5. **切回 direct 后边的语义**：底线在 direct 不生效，所以“delegated→direct→放宽”的两步只要 owner 愿意切换就成立——这在设计上是对的（切换是人决定），但模式行的措辞要写清“direct 下底线不生效”，别让报告看起来像一直有保护。
6. **上线即摩擦**：不变量 A 一上 gate（`retire` 之前），任何“内容并入别处、删掉小 stub”的动作都 FAIL，而唯一出路（退役进 history）还没有命令。这就是第 7 节那条“先 aid”的理由；若坚持先上 gate，就必须同时上 `retire`。

结论：有条件一致（条件：①第 2 节 gate 只要求委托决定“存在且 By=owner”，active 只约束新增行，id 前缀按 profile 读；②不变量 A 的基线定为远端默认分支的 merge-base、D₀ 用基线那份 profile 算，没有基线时只 note；③底线第 4 条的 `reachable/entries/pathPrefixes/log` 改为“基线覆盖集不得缩小”的集合谓词，第 5 条改为“`history.base` 必须解析成功”，并补 `core.version` 必须存在且不减、`ignore` 不得吃掉基线时被 `codeExtensions` 命中的代码路径；④同批规则只对 `By: agent` 的放宽生效；⑤不变量 A 先作 aid，`retire` 落地后再升 gate；⑥By 与日志的联动做 aid；⑦钩子不在 init 写、不覆盖已有 `core.hooksPath`，CI 用已规划的 `--require-base`，并明写这一条推翻迭代方案:74；⑧验收单写 6 行编号，第 5 行由工具输出，本仓库第 4 行按 AD-6 退化为摘要；⑨5 处决策表措辞改动、`By` 列、底线同批，并按本仓库规则走一条 owner 决定；⑩待决定第 6 项（待验收/关闭标记）必须在依赖图第 5 步前定）
