# 依赖图第 2 步：影响报告、等待上游、收紧 `pin --write --all`

Status: 定稿（owner 2026-12-19 同意第 8 节四条，AD-31；Claude、codex、Pi 三轮，第 3 轮两方都同意，无遗留 P1）。讨论记录：第 1 轮 [codex](codex-graph-step2-1.md)、[Pi](pi-graph-step2-1.md)；第 2 轮 [codex](codex-graph-step2-2.md)、[Pi](pi-graph-step2-2.md)；第 3 轮 [codex](codex-graph-step2-3.md)、[Pi](pi-graph-step2-3.md)；处理见第 10 节。已实现，见[记录](graph-step2-record.md)

前提：[第 0 步的规则](graph-step0.md)（AD-30，第 5 节是本步的约束）、[第 1 步的记录](graph-step1-record.md)、[迭代方案](../迭代方案.md)第六节第 2、5 条。本文只写这三处没定的部分和怎样落地。

## 1. 要解决什么

改了 A，B 钉着 A，C 钉着 B。现在 `check` 只报 B 失配，没有说 C 也许要等；有人先刷新了 C，等 B 的正文改完，C 又要看一遍。另外，`pin --write --all` 一条命令就能把全仓失配的 pin 刷成“看起来是新的”，没有人读过。

做完以后：一次改动后运行 `impact`，按先上游、后下游的次序看到要复核哪几段；B 看过、正文没变，刷新 B 的 pin，C 就不再出现（提前截断）；B 的正文变了，C 变成直接失配，进入待复核。

## 2. 图和状态

**图**以 pin 为点。能唯一解析到现行文档里某个位置的锚点 pin，按第 1 步成环检查已经用的 `covered`，连到那个位置覆盖的全部 pin；目标正文为空的也连，保住现有的成环结果。代码 pin 和解析不到唯一位置的 pin 没有上游。成环、等待、`check` 的提示、`impact` 用同一张图和同一次计算：`src/pin-cycles.mjs` 扩成 `src/pin-graph.mjs`，不另写一份。

每条 pin 有两个互相独立的属性：

- **没处理完**：`inspectPins` 给的状态不是 `ok`（失配、没有摘要、代码行移动了、结构错误）。
- **等待上游**：把环收成一点后，往上能到达任何一条不在自己这个环里的、没处理完的 pin。中间经过的 pin 自己是 `ok` 也要继续往上看。

自己是 `ok` 又不等待，才对下游截断；这是推出来的，不另存状态。环内成员互不等待；环外上游没处理完，整个环都等；环里有一条没处理完，环外的下游也等。**根因**是没处理完、自己又不等待的 pin（或环）。状态按 pin 算，段落只用来归组展示：一段里可以有一条现在能看、另一条还在等。

## 3. `pin --write`

1. 等待上游的锚点 pin 不写，新 pin 和失配的都一样。打印 `waits <doc>:<line> <target>: first settle <doc>:<line>, …`，列出根因。代码 pin 没有上游，不受影响。
2. **同一条命令里实际会写的上游算已处理。** 按上游到下游的次序逐个环判断：环外的上游全部已处理（自己是 `ok` 又不等待，或本次已确定要写），这条才写，并从此算已处理；否则不写，也不算。上游自己是 `ok` 但还在等待，不算已处理。所以只点名 C 不写；B、C 一起点名都写；B 还等着没点名的 X，B、C 都不写。理由：刷新 pin 不改变锚点摘要（AD-30），两条又都是点了名的。不这样，一串新 pin 要按层数运行几遍。
3. **与 `--relocate` 同用时**，改了名的 pin 按新锚点连边，再判断等待：改指只解决位置，不说明新目标的上游处理完了。`--relocate` 本身不等待，它保留摘要，不代表有人核对过。
4. **只多读上游，不读全仓。** 从点名的 pin 沿 `covered` 往上读；只检查落在覆盖范围里的 pin。既不在点名范围、又不是上游的文档仍然不打开。读上游时出错，命令报错退出，什么都不写。
5. 退出码：命令该写而没写的（等待，或现有的结构错误），能写的照写，退出 1。本来就不归它写的（`--all` 留下的失配）只打印，退出 0。点名的范围里找不到 pin，照旧整条命令不写。

### 收紧 `--all`（改变现有行为，owner 单独定，见第 8 节）

`pin --write --all` 只给还没有摘要的新 pin 填写，代码 pin 和锚点 pin 一样。已有摘要的一律不动：失配的打印为 `stale`，行号移动的打印为 `shift` 并提示 `pin --relocate`。与 `--file`、`--pin` 同用时，点名的照点名刷新（现有行为，含行号移动），其余只填新的。

## 4. `impact [--root <dir>] [--base <ref>] [--json]`

只读，整张是 aid：报告出来就退出 0，跑不起来才退出 1。

**报告头**写明：看的是工作树、HEAD、有没有未提交的改动、默认基线（`history.base`，缺省 `origin/main`）实际比较的提交，以及基线的 `degraded`、`notes` 和 `decisionNotes`。`codeToDocs` 的映射可以各有基线，不同于默认的逐个写明比较了哪个提交，或为什么没比较；一处没有基线，不影响别处。给了 `--base`，决策、映射、改动的文件和第 7 栏都改用它与 HEAD 的合并基点；取不到就退出 1。只有第 1 栏的标题改名始终用默认基线，并在报告头注明：`pin --relocate` 用的就是它，报告不能推荐命令做不到的事。没有基线的栏写“没有比较”和原因，不写成“没有”。

| 栏 | 内容 | 要基线 |
|---|---|---|
| 1 先处理 | 分两组。命令能改的：代码行移动、标题改名，用 `pin --relocate`。要人改的：结构错误 | 只有标题改名要（默认基线）；没有时仍列为锚点不存在，并说明没法核对改名 |
| 2 决策变化 | 按 ID 配对：新增的行，问题、决定或状态变了的行，各带落点。只列出，不参与等待：没有摘要能证明下游已核对。行被删改是否允许，仍由现有 gate 判。基线里读不到决策文件（含 `decisionNotes` 有内容、基线 profile 没有 `decisions`）时写“没有比较”和原因，不把全部行列成新增 | 是 |
| 3 现在复核 | 失配或没有摘要、又不等待的 pin，按下游段落归组，先上游后下游。环里有一条要看，就把整个环列在一起，`ok` 的成员注明“随组复核” | 否 |
| 4 等待上游 | 按根因折叠：“另有 N 段等待 docs/b.md:12”，N 段列在下一行，自己也失配的注明；等几个根因就在每个根因下都出现 | 否 |
| 5 粗提醒 | “映射的代码变了，文档没动或不存在”：直接用 `check` 那条 aid 的 findings 和 notes | 各用各的 |
| 6 没有登记依赖 | 改了的代码文件里，没有 pin 指着、也不在 `codeToDocs` 里的：只给总数，`--json` 给全部路径 | 是 |
| 7 pin 或链接动了、正文没动 | 见下 | 是 |

**归组**：pin 归它所在的最近标题，首个标题之前归文件根，与图里的归属相同。**次序**：环收成一点后取最长路径作层数，按层数、文件名、位置排；一段有几条时取现在要看的那几条里最深的一层。同一输入，输出逐字节相同。

**第 6 栏**：改动含删除的和未跟踪的文件；代码按 profile 的 `codeExtensions` 认，去掉 core、history 和 `ignore`；没配 `codeExtensions` 就写明没法判断。粒度是文件：只钉了几行的文件，别的行变了不在此栏。只给总数，是因为逐条列出就是天天响的噪声（A7）：2026-12-19 在 Dex 的 W20 direct 副本上实测，469 个代码文件有 468 个没有登记，最近 60 个提交里改了代码的 38 个全都命中，最多一次 52 个文件。总数仍说明报告没有看到多少（A6）。改了的文档段落没有人钉，不列：大多数段落本来就不该被钉。

**第 7 栏**逐节比较基线和现在。一节的直属文字（标题之后到下一个标题之前；文件根也算一节）按 v1 的规则没变，而其中的 pin 或链接目标变了，就列一行。在全文解析的结果上取范围，所以引用式链接照样解析。
- 按出现的次序比较，重复的也算；代码 pin 不看行号，所以 `--relocate` 代码行不会列出。
- 分两种：目标变了；只换了摘要。后一种只说明“摘要换了、本段正文没变”，看不出有没有人读过。列出来是因为顺手刷新和认真核对在文件里长得一样，只有这里能让审阅的人看见（A6）。
- 按文件名和锚点名配对。改名、搬家的节配不上，不猜，不列。

**结构**：计算和打印分开，一个只读函数返回结果，CLI 打印文字或 `--json`。JSON 不折叠：报告头各项；每条 pin 的文件、行、目标、状态、所属段落和它的行范围、层数、环、等待的根因；每个动作是命令能改还是要人改；每栏是“没有比较”还是“比较了、没有”。第 5–7 步读它，所以字段名要有测试；在 1.0 之前不承诺不变。每份报告对应一次读取，写过文件要重新读。

## 5. `check` 的改动

不加检查项，级别和条数不变，只改提示里的命令：

- 等待上游的失配 pin 和新锚点 pin：提示先处理哪一条（位置）。
- 其余失配和没有摘要的 pin，代码 pin 也一样：由 `--write --file <doc>` 改成 `--write --pin <doc>:<line>`。现在照着一条提示做，会把同一份文档里没看过的 pin 一起刷新。`pin` 命令末尾的提示同样改。
- 摘要没失配、只是在等待的 pin，`check` 不报，只在 `impact` 里看。

## 6. GUIDE 和 README

改三处，规则一致：看过哪条，就点名哪条。

1. Code pins 一条的刷新指令，“review the passage against the code and refresh explicitly with `docaxioms pin --write --file <doc>` (or `--pin <doc:line>`), which prints …” 换成：

> review the passage against the code and refresh that pin with `docaxioms pin --write --pin <doc>:<line>`, or with `--file <doc>` once you have reviewed every pin it would refresh; it prints the newly covered lines for verification.

2. Anchor pins 一条开头的首次填写，“let `docaxioms pin --write --file <doc>` fill in the hash” 换成 “let `docaxioms pin --write --pin <doc>:<line>` fill in the hash”。

3. Anchor pins 一条里，“Read the two, correct yours if needed, then refresh the pin by name with `--file` or `--pin`.” 换成：

> Read the two, correct yours if needed, then refresh the pin with `--pin <doc>:<line>`, or with `--file <doc>` once you have reviewed every pin it would refresh. Your pin waits while a pin upstream of it is unsettled (changed, moved, without a hash or broken), also through several passages; for a named block, pins in its section's own text can count too. A waiting pin that the command would otherwise write is left alone: the command writes the others, names what to settle first and exits 1, unless it settles that too. Pins in a cycle do not wait for one another, only for what is upstream of the cycle. `docaxioms impact` lists what to review, from the source down. Used alone, `pin --write --all` fills in only pins that have no hash; with `--file` or `--pin`, the pins these name are refreshed too (A2, A6, A7).

二级标题不改（AD-18）。README：命令表加 `impact`；“`check` and `garden` also take `--json`”加上 `impact`；`pin` 一行若因此不成立就改，不超过字符预算。CLI 用法写明 `--all` 的新含义。`walkthrough/` 里三处提到 `--all` 的说明随代码改对。

## 7. 验收

- 链 A→B→C：只改 A，B 待复核、C 等待；B 自己是 `ok` 只是在等待时，点名 C 也不写；刷新 B，C 消失；改 B 正文再刷新，C 待复核。中间一环是 `ok`、末端自己失配；菱形只处理一边；环、环外上游、环外下游；空段落互钉；子节里的 pin、`<a id>` 块所在节的 pin、代码 pin 作起点。各有正例和反例。
- `pin --write`：第 3 节第 2 条的三种点名；同一文件里一条可写、一条等待，写一条、退出 1；`--relocate --write` 同用而新目标的上游失配，下游仍等待；非上游的文档打不开也不影响，上游打不开则什么都不写。
- `--all`：新 pin 一次填完整串；失配的、移动的都不写；与点名混用时只刷新点名的。现有的 `--all` 测试按新行为改。
- `check`：照一条提示运行，同一文件的另一条失配不变。
- `impact`：每栏一个会出现、一个不出现的例子；默认基线缺失而映射的基线在，以及反过来；`--base` 不存在；`--base` 认得出改名而默认基线认不出时，不推荐 `--relocate`；基线里没有决策文件；删除的和未跟踪的代码；第 7 栏的文件根、节外的引用定义、重复目标；连跑两次逐字节相同；前后工作树不变；`--json` 的字段。
- 新行为的测试先在旧代码上失败；守住旧行为的测试前后都通过。改坏等待、环、次序、`--all`，测试要能发现。
- 在 Dex 的临时副本上造一条三段链（代码 → 架构页 → 设计页），真的改代码，报出一次、处理一次、截断一次；不动现有副本。

## 8. owner 已定的（2026-12-19，AD-31，四条都同意）

1. **收紧 `pin --write --all`**（第 3 节）。方向已写在迭代方案第六节第 5 条，这里请你确认它对现有用法的影响。
   - 现在：填写新 pin，刷新全仓失配的 pin，并改好能唯一定位的移动行号。
   - 以后：单独用时（不带 `--file`、`--pin`、`--relocate`）只填新 pin。失配的只打印 `stale`，移动的只打印 `shift`，只剩这些时仍退出 0。新 pin 因等待没填，或有结构错误，退出 1，其余照填。与 `--file`、`--pin` 同用时，点名的照旧刷新，其余只填新的。
   - 谁受影响：用它批量刷新或顺带改行号的人和脚本，尤其是只看退出码的脚本，会以为已经刷完；直接调用公开的 `syncPins()` 并传 `write: true, all: true` 的程序。看过的文档改用 `--file`（可写几个），行号用 `--relocate`。
   - 现状：GUIDE、README、接入指南从未推荐它；CLI 用法和 `walkthrough/` 提到它；本仓库里实际调用它的只有测试。别的项目是否在用，无从得知。
   - 建议收紧：取消“不看内容就刷新全仓”的入口，点名的范围不变。
2. **该写的 pin 因等待没写，退出 1**（第 3 节第 1、5 条），包括点名刷新和 `--all` 填新 pin。能写的照写；自己是 `ok` 的等待项不算。跳过早已在定稿里，退出 1 是新的。
3. **提示由 `--file` 改成 `--pin`**（第 5 节）：`check` 的单条提示和 `pin` 命令末尾的提示。`--file` 照常可用。
4. **用户读到的文字**（第 6 节）：GUIDE 三处，README 的命令表（含 `pin` 一行）和 `--json` 一句，CLI 用法，`walkthrough/` 三处。

## 9. 不做和已知边界

- 不做钩子接入（第 5、7 步用 `impact`）、起草规程（第 6 步）、生成物和它的边（第 3 步）。
- 不给决策落点记“已核对”，不加 profile 键，不存状态，不从正文推断依赖。
- **用代码 pin（整份文件或行号）钉另一份文档时**，那份文档里的 pin 注释也算进摘要，这是 AD-30 保留的旧规则。所以两份一起刷新后，下游可能立刻又失配；gate 会报，按依赖次序再刷，直到不报。互相整份钉住或钉住自己，则永远刷不平。现有行为，本步不改；钉文档用锚点 pin。
- **提示里的命令不带 `--root`**：`check --root <dir>` 给出的路径从项目根算起，命令要在项目根下运行，或自己补上 `--root`。一直如此；在别处照抄，没有 profile 就报错退出。

## 10. 评审意见的处理

第 1 轮：

- **采纳**：同批写入只算实际写的（Pi P1）；改名后按新锚点连边（codex P1，已复现）；各映射的基线分别写明（codex P1）；提示改成 `--pin`（codex P1，已复现）；GUIDE 重写（Pi P1）；空段落保留边、根因的定义、整环一起列、第 1 栏分两组、文件根、第 6 栏的口径和只留总数、JSON 的内容、README 的那句话。
- **降为已知边界**：整份文件的代码 pin 在一起刷新后又失配（codex P1，已复现）。它是现有行为，gate 会报出；为它做“写后重算”是给旧写法加补丁。
- **不成立**：`covered` 会漏掉同文件的代码 pin（Pi P2）。代码 pin 的记录没有 `path`，走不到“同一处直属文字”的例外，照常计入；留一个测试。

第 2 轮（codex 3 条 P1，Pi 4 条，重叠 2 条）全部采纳，都是收窄，没有加功能：

- 第 3 节第 2 条把“上游是 `ok`”写清为“已处理”，`ok` 但在等待的不算（Pi）。
- GUIDE 的首次填写和代码 pin 刷新也先用 `--pin`（codex）；退出 1 和 `--all` 的说法限定到实际行为（两方）。
- 改名识别始终用默认基线（codex，已复现：默认基线下 `--relocate` 报锚点不存在，换成 HEAD 才改得成）。
- 读不到基线的决策文件时写“没有比较”（Pi）。
- 第 8 节写全影响面。

第 3 轮：两方同意，没有新的 P1；几处措辞已照改。
