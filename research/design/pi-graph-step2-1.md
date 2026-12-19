结论：不同意，P1 有 2 条。

已按只读方式核对 `graph-step2.md`、`graph-step0.md`、`graph-step1-record.md`、`迭代方案.md` 第五、六节及所列源码；未改文件、未运行测试。

### 1. 第 2 节：pin 为节点、代码 pin 与坏 pin 为上游端点、同一张图

**反对（方向同意，不能直接照搬现有 `covered`）**

- `[P2]` 现在 `src/pin-cycles.mjs:22` 只保留 `one.pin.anchor && one.path` 的记录，代码 pin、无目标或结构错误的 pin 根本不进入图；`covered` 的第 2 个分支还用 `md.place(pin.anchor)` 判断“同一段里的 pin 不算”。对没有 `anchor` 的代码 pin，`md.place(undefined)` 会走到错误的分支，可能把同一文件里的代码 pin 当作“同一段内部 pin”排除，也可能错误包含。因此不是“只改一下过滤条件”。  
  替换：明确 `covered` 接收**全部** pin 记录；只有带 `anchor` 且 `path === file` 的锚点 pin 才套用“目标也在同一节直属文字里则不算”的例外；其余代码 pin、坏 pin 一律按位置计入。建图时先对全部记录建节点，再只给有目标位置的锚点按 `covered` 连边。
- `[P2]` 环内成员与环外上游：若环成员 A 的 `covered` 命中环外未处理 pin X，而 B 只通过 A 才能到达 X，遍历不能“遇到同环节点就停止”；必须跳过同环成员继续走它们的全部出边，或把 SCC 缩点后把 SCC 的外部未处理上游赋给整个环。否则会出现“B 看不到 X”的漏判。  
  替换：图按 SCC 缩点；等待集合 = 从该 SCC 沿原边可达、排除 SCC 内部后遇到的所有未处理 pin；缩点后的下游继承该 SCC 的全部外部根因。
- `[P3]` 把 `empty` 等仍有目标位置的“结构错误 pin”也当无下一级端点，会漏掉它实际覆盖到的上层 pin；虽已有 gate，但环检测/根因可能多绕一层。无目标位置的坏 pin 才应当作纯叶子。

### 2. 第 3.1、3.2 节：等待不写、同一命令写入算已处理

**3.1 同意；3.2 反对（P1）**

- `[P1]` “先把点名范围内可写的 pin 从上游往下标成已处理，再判其余的”在普通输入上会绕过范围外上游。例：A 已变且未点名，B 失配（或新 pin）并等待 A，C 等待 B；执行 `pin --write --file b.md --file c.md`。若先把范围内“可写”的 B、C 预标成已处理，B 不再检查环外 A，C 也看到 B 已处理，结果 B、C 都被写入；这正是等待要挡的“先刷下游”。  
  替换：按依赖图做定点，而不是预标。**只有本次命令实际写入的 pin 才计入“已处理”**；每个待写 pin 在写入前必须按“已处理集合 = 已为 ok 的 pin 加本次已实际写入的 pin”重新判断是否仍有未处理上游（环内成员互不等待，但环有外部未处理上游时整个环不写）。按拓扑轮询到不再新增写入；未写入的不标记，退出按第 3.4 节处理。
- 3.1 的“等待则不写”成立；环成员可单独点名刷新，`--relocate` 不受等待影响。按上述定点规则，普通状态（不含需要人工修改的结构错误）不存在永远无法刷新的 pin：拓扑最上游的未处理且可写 pin 总能先写，坏 pin 只能人工修是既定边界。
- `[P3]` 第 3.1 节没说 `pin --write --file` 是否会写行号移动的代码 pin；现有 `src/pins.mjs` 在 `write && inScope` 时会写 `moved` 代码 pin，而第 5 节只说 `--all` 留给 `--relocate`。应写明 `--file/--pin` 保留现有行为，只有 `--all` 不刷新已有摘要的 `moved`。

### 3. 第 3.3 节：只读范围内的上游

**同意（补一条错误边界）**

- 只要“上游闭包”是沿着全部 pin 记录的 `covered` 边递归展开（包括穿过 `ok` 但仍在等待的 pin，以及环内每个成员的外部边），判定等待和成环是充分的：任何能回到范围 pin 的路径都在它的上游闭包里。
- `[P2]` 现在只写了“范围外、非上游不打开”；未写上游文档打不开、读权限失败或 Git 出错时怎么办。不能把它当作“未处理”而静默继续，也不能继续写。  
  替换补句：上游闭包中的文档或 Git 读取失败时报错退出 1，不写任何 pin；范围外且不在上游的文档仍不读取、不影响结果。

### 4. 第 3.4 节：退出码

**同意，补清“要写”的含义**

- 应明确：命令范围内存在本应写入但被等待挡住或遇到现有结构错误的 pin，退出 1；范围内本就没有待写、或摘要在等待者只被 check/impact 列为等待时，不因它退出 1。`--all` 收紧后，已有摘要而被有意遗留为 `stale` 的 pin 不属于“命令要写”，退出 0 但打印 `stale`/`shift` 提示。这样与现有 `src/syncPins` 对结构性错误逐项报错、其余退出 0 的行为一致。

### 5. `--all` 只填无摘要的新 pin，行号移动留给 `--relocate`

**同意，补实现语义**

- 方向正确：保留摘要的 `changed`/`moved` pin 不能被批量抹平，代码 pin 行号移动由专门的 `--relocate` 处理；已失配的代码 pin、锚点 pin 仍由 `--file/--pin` 点名刷新。
- `[P3]` 现有 `src/pins.mjs` 中 `inScope` 是 `all || fileSet || pinSet`，即 `--all` 会让所有 pin 都处于完整写范围。要满足“`--all` 与 `--file/--pin` 同用时，点名的照点名刷新，其余只填新的”，必须拆成“完整刷新范围（file/pin）”和“仅新 pin 范围（all）”；否则实现者沿用 `all ||` 会继续刷新全部旧 pin。写明这一点即可。

### 6. 第 4 节：七栏、顺序、无基线、第 6 栏计数、第 7 栏、决策与 `--base`

**反对（多处需改述）**

- `[P2]` 基线不是一个。默认时 `check` 的 `history` 用 `history.base` 的 merge-base，而每个 `codeToDocs` 映射还可有自己的 `base`（`mappingOutcome`/`getChanged`）；报告头却只写“比较基线是哪个提交”。这不实，也容易让第 5 栏被误读为用了头部的提交。  
  替换：默认头部逐项列出实际比较基线：history 的提交，以及每个不同 `codeToDocs` 映射的提交（注明对应的映射）；第 6 栏明确用 history 基线。给 `--base <ref>` 时仍按 `findBase` 取 `<ref>` 与 HEAD 的 merge-base，所有比较（含各映射自己的 `base`）统一使用该结果；ref 不存在、无共同历史或浅克隆无法确定时退出 1。另须打印 `readBaseline` 的 `notes`/`decisionNotes`（基线 profile 不可用、取自更早版本、决策文件缺失等），否则报告会掩盖实际使用的基线规则。
- `[P2]` 第 1 栏标“不需要基线”，但“能由 `pin --relocate` 改好的”包含重命名标题的锚点 pin，而 `renamed()` 明确依赖 `p.baseline()`；无基线时无法判断哪些锚点改名可由 `--relocate` 修复。替换：第 1 栏拆成“代码行移动（无需基线）”和“锚点改名（需基线）”；无基线时不声称列出全部可 relocate 的锚点 pin，写明改名候选无法判断，只列结构错误和代码移动。
- `[P2]` 第 3 栏只收“失配或没有摘要、且不在等待”的 pin，但环规则要求整组一起复核。若环中只有 A 失配、B 为 `ok`，B 既不在等待栏也不在第 3 栏，报告会把该环只列一半。替换：只要一个环有任一成员进入第 3 栏，就把该环全部成员作为一个组列出，`ok` 成员标注“环内已匹配，随组复核”。
- `[P2]` 第 4 栏“根因”和 `docs/b.md#policy` 的写法未定义：根因应是“自身未处理、且没有同 SCC 外未处理上游”的 pin；链 A→B→C 要折到最上游，不能停在第一个未处理 pin。标识应能区分 pin 的位置（`file:line`）和它的目标。替换补定义：根因为未处理 pin 中在 SCC 缩点图上没有未处理祖先者；每项写 pin 位置与目标，且按 `--base` 无关。 
- `[P2]` 第 7 栏逐节比较漏掉首个标题前的文件根（preamble）中的 pin/链接变化；“直属文字按 v1 摘要”也不是现成的 `passages` 节摘要（后者包含子节），需明确切片到下一个任意级标题，且按节配对。替换：把文件根作为一行特殊节（如 `<file>#`）比较，或明确写进已知边界；第 7 栏定义“从本节标题后到下一个任意级标题前的直属文字，按 AD-30 去标题外的目标/ pin 规则算摘要”。
- `[P2]` 第 6 栏“代码文件”未定义：以 `codeExtensions` 还是 `p.code` 为准，删除/忽略/核心/历史下的文件是否计入，“有 pin 指着”是否包括无摘要、坏 pin。替换补明：以历史基线到工作树的差异中、按 profile 的代码扩展名认定且在项目受检范围内的文件为准（删除文件也算），只要存在任何解析到该路径的 pin 记录（含无摘要/结构错误但能解析路径者）就不列；其余列总数，`--json` 列全部路径。另：`469/468、38、52` 在仓库记录中只核到 `dex-w9-outputs.md` 的 469 个源码文件，其余数字无依据，不能作为已核对数据。
- `[P2]` “决策变化”不能直接复用 `rewrittenRows`：该函数只报非法状态移动、改写/删除等，不返回新增行，也不返回合法状态前进；而第 2 栏要求新增行和任何状态变化。替换：第 2 栏需单独按 ID 配对后输出“新增 / 问或决定改变 / 状态改变”三类，并说明 `landing` 只改目标时由第 7 栏显示（若第 7 栏覆盖该节）。另外“决策只列不等待”同意，但位于决策表节内、`landing` 目标本身受 pin 关系约束时应按普通 pin 等待规则处理，不能因它是决策行就豁免。
- `[P2]` 第 1 栏把“可 relocate 的机械动作”和“需要人工先修的结构错误”混在一起。第 5 步任务收尾命令需要知道哪些能自己运行、哪些必须停下来找人；建议第 1 栏分开或给每条动作加 `kind`。同时第 4 节没定义 `--json` 的完整结构（目前只提第 6 栏全部文件），而第 5、7 步要程序化读取，必须现在定 JSON 字段和排序。
- `[P3]` 第 3 栏“按下游段落归组”未定义 pin 写在两段之间或文件根时归哪一段；应与图中的 pin 所属节点/段落使用同一规则，否则输出次序和分组无法稳定复现。

### 7. 第 5 节：`check` 只改提示

**同意**

- 只改锚点 pin 在等待时的提示，不改级别、不增条数，方向正确；摘要没失配且只是等待的 pin 继续不报，留给 `impact` 看。
- 实现上提示必须和 `pin --write` 共用同一张图和同一根因计算，并写清新提示要指出“先处理哪一条上游 pin（最好带位置）”；`pin --write` 等待跳过时的消息也应同源。

### 8. 第 6 节：GUIDE 文案

**反对（P1）**

- `[P1]` “`pin --write` leaves it alone”是无条件承诺，但第 3.2 节明确同一条命令点名上下游时会一起写；读者按 GUIDE 同时点名两个文件，期待下游被跳过却会被写入。这是承诺了代码不成立的保证。另有三处不完整：
  1. “a pin inside the pinned passage”漏了 `<a id>` 块还要看所在节直属文字中的 pin；
  2. “pins that form a cycle do not wait for one another”未说明环有环外未处理上游时整个环仍等待；
  3. “`pin --write --all` only fills in pins that have no hash yet”在 `--all` 与 `--file/--pin` 同用时也不成立，且冷读者不知道“unsettled”包含失配、无摘要、移动和结构错误。
- 替换文案（可直接替换该段）：

> While a pin this passage covers is not settled — its hash is absent or wrong, its line range has moved, it cannot be read, or it waits on such a pin — this pin waits: `pin --write` leaves it out and names what to settle first, unless the same command also names and writes that upstream pin. A named block also waits for pins in the direct prose of its enclosing section, except a pin whose target is in that same prose. Members of a cycle do not wait for one another, but a cycle still waits for an unsettled pin upstream of it. Work from the source down; `docaxioms impact` lists what to review in that order. `pin --write --all` used alone only fills pins that have no hash yet (A2, A7).

- `[P3]` README 不能只加一行 `impact`：README 现在写“`check` 和 `garden` also take `--json`”，加上 `impact` 后会变成假话；`pin` 行“`--write` update them”也遗漏了等待时不写和 `--all` 只填新 pin。应同时改这一句及 `pin` 行说明，并检查 README 的 8000 字符预算。

### 9. 可删与后续步骤 5–7 会迫使改动的地方

**可删**
- 第 6 栏按顶层目录的计数可以删，只保留总数和 `--json` 全文件列表；在 Dex 这类几乎全仓未登记的项目上，分目录计数只增加噪声，不增加“报告没看到哪些范围”的信息。
- 第 3 栏若已单列第 4 栏按根因汇总的等待项，则“其中还在等的也注明”可删，避免同一等待项在报告里出现两套口径；保留的话须明确两栏是交叉引用还是重复列出。

**缺失 / 后续会迫使改设计**
- `[P2]` 缺 `impact --json` 的稳定结构：应含 `base(s)`、`head`、`dirty`、每一栏的有序条目、pin 的 `file/line/target/anchor/status`、等待根因、SCC 组 ID、层级/顺序、动作类型（relocate/人工/后续生成物/退役）和“无比较”的原因。第 5 步收尾命令与第 7 步开工核对若现在只按文字栏实现，后面必然要做破坏性改接口。
- `[P2]` 第 5 步会加入生成物重算和退役改链（第 3、4 步），第 7 步会要求“仅未提交改动”的核对（可用 `impact --base HEAD`）。现在应把图与影响收集做成可扩展的公共结构（动作节点不只 pin relocate），并明确 `impact --base HEAD` 只比较工作树相对 HEAD 的结果，避免第 5 步时重写报告格式。
- `[P3]` 建议把 `check`、`pin --write`、`impact` 共用的等待/根因/SCC 算法定义为独立模块导出，测试直接断言三者一致；否则第 5、6、7 步很可能各自复制一套等待判断。

结论：不同意，P1 有 2 条
