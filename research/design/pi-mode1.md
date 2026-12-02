已读 `core/AXIOMS.lock.md`、`core/GUIDE.md`、`core/GARDEN.md`、`README.md`、`AGENTS.md`、`docs/decisions.md`（AD-1…AD-17）、`research/迭代方案.md`、`src/onboarding.md`、`src/onboard.mjs`、`src/relaxations.mjs`、`src/profile.mjs`、`src/check.mjs`（`decisionRows`、检查清单）、`bin/docaxioms.mjs`、`templates/*`。本次只读，未跑测试、未改文件；下面对代码的判断来自阅读，行号可复核。

## 先说一个发现（影响整个方案）

Dex 那 6 组问题，按你描述归类，**一半不是“该不该问 owner”，而是规则没写清**（我没有 agy 的原始记录，这是按描述做的推断）：

| 问题 | 性质 | 更好的修法 |
|---|---|---|
| 旧过程文档退役还是加 ignore | 定义缺口（“曾是现行文档”与“从不是文档”没分清） | 写死规则：曾是现行 → history + 横幅；从不是 → ignore；不得用 ignore 回避一份现行文档 |
| 根目录文档去留 | 同上 | 同上 |
| CHANGELOG 算不算 log | 定义缺口（`log` 角色定义太窄） | 写死：面向用户的变更清单是记录，不占 `log`；`log` 只记“做完什么、跑了什么、没跑什么” |
| 比较基线 | 可机械推导 | 从远端默认分支推；无远端 → note（`onboard` 建议段本来就计划做这条） |
| AGENTS.md 写哪些规则 | 可委托 + 一条规则 | 只抄项目里已有的规则，不发明；不确定写进计划 |
| 计划和决策表补录什么 | 可委托 + 一条硬边界 | 补事实与开放项；旧文档里“像决定”的话不追认为 owner 决定 |

**推论**：只加一个模式，大约只能消掉 2 组问题；另外 4 组要靠把定义补精确。补定义比加模式便宜、风险低，而且对严格模式同样有用。所以第一步应该是“补定义 + 一次性委托”，常驻模式排在其后（见第 7、8 节）。

---

## 1. 与 A0 怎么相容

**能成立，但不能说成“agent 有了决定权”。**

A0 的原文是“软件应该做什么由 owner 决定”（`core/AXIOMS.lock.md`）。它约束的是**产品意图**，不是“每个文档归类问题都要 owner 逐条回答”。所以正确的说法是：

- **委托是一次 owner 决定（K2）**：owner 说“这类文档问题你定，记录下来，我可以推翻”。这句话本身进决策表，有 id、有落地点、有范围、有状态。
- **委托之下 agent 的决定是“派生权威”，不是自有权威**：它借的是那条委托的权威，像下位规则之于上位法。记录里必须写 `By: agent under D-x`，永远不写成 owner 的决定。
- **区分方式**：决策表加**可选**列 `By`（缺省 = owner）与 `Category`（只在 `By` 是 agent 时必填）。现有项目不加列，全部按 owner 读，零迁移；`decisionRows`（`src/check.mjs:221`）按固定格位读，新列追加在第 6、7 格不破坏旧表。
- **追认与推翻都走现有机制**：owner 新写一行 `superseded by D-y`（追认或改掉）或 `withdrawn (<时间, 原因>)`（推翻）。不新增状态词，不重写旧行（A5、AD-12）。
- **范围必须封闭**：固定词表，不用自由文本。建议第一版四个：
  - `placement`（一份事实归哪份文档、现行/记录/历史/ignore）
  - `roles`（profile 取值、`ignore` 增加、`history.base`、`entries`）
  - `loosenings`（AD-16 的差异行，限预算是“不提高”）
  - `bookkeeping`（日志条目、计划项移动、阶段卡文字）
- **永不可委托**（写进代码和 GUIDE，不靠 agent 自觉）：公理与 core 副本、`update --accept-axioms`、gate/aid 级别、放宽检查的手段（`--report`、`--strict-aids`、把已受检文档塞进 `ignore`、扩大 `exempt`、提高预算上限）、切换模式本身、产品范围。
- **不该做的说法**：“agent 自己决定要做什么”。那直接违反 A0，且对非技术 owner 是真实的伤害（他会得到一个他没要求的产品）。

一句话：**A0 不改。委托只借出“回答权”，有限、标来源、可撤回；“决定权”不动。**

## 2. 模式到底切换什么

逐项列现在需要 owner 的地方。“保留”一栏是即使委托也必须留给 owner 的。

| # | 现在的 owner 触点 | 委托模式下 | 必须保留给 owner | 依据 |
|---|---|---|---|---|
| 1 | `init` 在终端问文档目录（AD-8） | 不问，取默认并说明 | 无（纯机械） | AD-8 |
| 2 | 接入第 2 步 profile 取值：`codeExtensions`、`commands`、`pathPrefixes`、`entries`、`ignore`、`history.base` | agent 按仓库证据填，逐项记录 | 把**已受检的现行文档**加入 `ignore`；扩大 `exempt`；改 `core.dir` | A3、A6、AD-16 |
| 3 | 第 3 步：旧文档退役/去留/角色/补录 | agent 按第 0 节的规则判定，逐项记录；旧文档里“像决定”的话记为开放问题 | 改写或删除 owner 的记录；把 owner 的决定判为失效；追认 owner 没说过的话 | A0、A5 |
| 4 | 第 7 步：放宽设置由 owner 批准（`src/onboarding.md:90-102`） | 委托决定本身充当 AD-16 要求的“active 决定”；`docaxioms-allow` 块仍逐行可见；越界差异仍待 owner | 超出 `loosenings` 范围的差异；提高预算；扩 `exempt`；降 gate 级别 | AD-16、A6 |
| 5 | 第 8 步：向 owner 报告 | **保留，而且更重要**：改成“替你定了什么”的白话清单 | 不要求 owner 回答，但必须让 owner 看得见 | A0、A6、M4 |
| 6 | 决策表只记 owner 的决定 | 加 `By`/`Category`；owner 行照旧 | agent 不得写 `By: owner` 的行 | A0、M1 |
| 7 | 计划与阶段卡 | 记账、移已完成项、研究归档：agent 定并记录 | “下一步做什么”“砍掉哪个方向” | A0、M1 |
| 8 | `update --accept-axioms`（`bin/docaxioms.mjs:207,249`） | **不变，永远问** | 全部 | 公理文件“Changing this file”：only on the owner's explicit word |
| 9 | 改 `core/`、改 profile 的 `core` 节、改判据 | **不变** | 全部 | A4、AD-1、AD-15 |
| 10 | 切换模式本身 | **不变** | 全部 | A0 |
| 11 | `pin --write`、将来 `retire` 的写入确认 | 不变（AD-13 已允许 agent 确认机械写入） | 写入前提与范围 | AD-13 |
| 12 | `check` 的 gate/aid 级别 | **完全不变** | — | M2、A7 |
| 13 | `--report`、`--strict-aids` 的语义 | **完全不变** | — | M2 |

**检查本身不随模式变**，理由三条：

1. M2 说级别跟谓词的精度走，不跟“谁定的”走。一个谓词在严格模式下精确，在委托模式下同样精确。
2. A7：模式可切换的 gate 会训练人“换个模式就过”。这正是要防的。
3. 最直接的滥用路径：agent 为了让 `check` 过，把项目切到宽松模式。gate 一旦随模式变，这条路就通了。

能变的只有**问什么**和**怎么报告**，不是**查什么**。`onboard` 的退出码今天只看机械步骤（第 7 步的待确认本来就不影响退出码），委托模式下也不变。

## 3. 放在哪、谁能切换

**建议：不设“模式布尔键”，把委托做成一条记录。**

理由：M3（一个事实一个 owner）、A5（记录是带日期的快照），以及最实际的一条——**一个词就能翻掉的开关，正好是最容易被 agent 翻掉的东西**。改成记录后，翻转至少要写一行决定 + 一个落地点，diff 里藏不住。

具体形态（复用 AD-16 已有的块模式，`src/relaxations.mjs` 已经在读 `docaxioms-allow`）：

1. 决策表加一行：`D-3 | 接入期间哪些文档问题由 agent 定 | 接入期间文档归类、角色、ignore 与比较基线由 agent 决定，逐项记录并可推翻 | active | [documents](../docs/README.md#delegation)`。
2. 落地点那节里，除了提到 `D-3`，放一个块：

```docaxioms-delegation
{"to":"agent","scope":["placement","roles","loosenings","bookkeeping"]}
```

3. `check` 扫这两处：有 `By: agent under D-3` 的行，就必须有 active 的 `D-3` 和一个块；块里的 `scope` 必须覆盖该行的 `Category`；块存在但没有 active 决定 → 失败；两边不一致 → 失败。
4. 没有块、没有 `By` 列 = 今天的严格模式。**默认严格**：沉默不等于同意，`update` 永不翻模式。
5. 输出第一行打印当前状态：`decisions: delegated (D-3: placement, roles, loosenings, bookkeeping)` 或 `decisions: owner`。

**可选折中**：如果你坚持要一个 profile 键，只放指针，不放布尔：`"authority": { "decision": "D-3" }`，且 `check` 要求它与块一致。别做 `"mode": "delegated"`。

**谁能切**：只有 owner 的决定行。工具**无法证明谁写的**（A6，和 AD-16 的已知洞同一类），所以只能靠：默认严格、输出常显、远端必需检查 + owner 审批（README“Protect the axioms”已有的那层）、以及路线图 3b 的决策表防改写。

**`init` 时怎么选**：`init --authority owner|delegated`，默认 `owner`；无终端时也取 `owner` 并说明（和 AD-8 同一套默认逻辑）。`delegated` 时，`init` 在**自己新建的**决策表和落地点里写上面那两样；项目已有自己的决策表（是记录，`init` 不动）时，`init` 只打印要加的那一句和块，`onboard` 报“缺委托记录”，由 agent 补、owner 看一眼。

**从委托切回严格**：

- 新 owner 行 `superseded by D-y`，被委托行原样保留（A5）。
- **已经做出的决定继续有效**，除非逐条推翻。理由：批量作废是一次看不见的大改动（A7），而且会把“我改主意了”和“这些设置错了”混在一起。
- 切换决定那一行要**列出仍在生效的委托决定**，owner 一眼看到自己可以逐条改。
- 不自动重问（否则切回严格等于一次 30 问的迁移，比原来的问题更糟）。

## 4. 怎样防止被滥用

先承认：**委托模式会让 AD-16 的洞变大**。原来 agent 只能自己写一条放宽确认；现在它能自己写一条“owner 授权我决定”。本地机制挡不住（迭代方案第五节已接受的边界）。能做的和不做的要分清：

**做**：

1. **默认严格 + 记录制**：默认不需要委托记录；切到委托要写决定 + 块，且一直打印在第一屏。
2. **范围白名单**：`scope` 只接受固定词表，未知值按 profile 同款规则失败（`src/profile.mjs` 的“未知键失败”先例）。防“委托一切”。
3. **黑名单写死**：第 1 节列的那几项，`check` 不认，写了也失败。
4. **“替你定了什么”报告，不可选**。设计约束：≤10 行、一行一句、不含 ID 串（ID 放行尾括号）、末尾一句“想改哪条：加一条决定推翻它”。`onboard` 与 `check` 都打；`check` 只打一行汇总 + 指向文件，防止每天刷屏。**委托的是“问”，不是“告知”。**
5. **数量上限**：一次改动新增委托决定超过 5 条 → aid，提示“这一类该回去问 owner”。这是 A7 的阀门：批量的静默决定通常说明分类没划对。
6. **治理文件变更的报告**（迭代方案第二节已批准待实现）：`ignore` 增长、`exempt` 扩大、预算上调、换规范副本、改旧决策行——正是委托模式最需要的护栏，两者共用同一次 base diff，建议同批或紧邻。
7. **3b 的决策表防改写**：保护委托行本身不被 agent 事后改写（改成更宽的范围）。在 3b 之前，这条只有“输出可见 + 远端审批”，要在文档里写明。

**不做**：

- 让 LLM 判“这个问题该不该问 owner”。判据不精确，M2/A7 都不过，而且失败方向是“悄悄不问”。
- 让模式改 gate/aid。
- 用 `--mode` 命令行参数当真相来源：一次运行一个模式、不留记录，等于给 agent 一个静默开关。参数只能**打印**，不能**设置**。

## 5. 和 minimal / full 的关系

**两个维度，正交，不要合并。**

- minimal / full 是**文档结构**（单表计划 vs 一事一文件、决策目录 + 生成索引）。
- 委托是**谁回答文档问题**。

四种组合都成立；“非技术 owner + full 档”和“工程 owner + minimal”都不矛盾。合并会让非技术 owner 被迫先选结构，而结构本来就是 agent 的活。

**交集**在两处：依赖图第 5 步（关闭任务的标记）和第 8 步（full 的任务页与生成索引）。在 full 档里，agent 需要维护更多结构，委托收益更大。所以：

- 第一版 `scope` 只覆盖今天已经存在的触点（接入、放宽、记账），不碰“关闭任务”和“目录式决策”。
- 第 5 步时加 `closing`，第 8 步时加 `structure`。
- 第三节待决定第 6 项（“两档的结构”）**照旧独立定**，不被本方案绑架。

## 6. 命名

**“严格 / 宽松”不能用**，三个撞词加一个误读：

1. CLI 已有 `--strict-aids`（严格 vs 非严格 = aid 是否阻断）。
2. AD-16 与 `src/relaxations.mjs` 通篇用 “looser than the template” 指代**放宽检查**。
3. M2 的 gate/aid 本身就是“严/宽”。
4. 最要命的一条：“宽松”会被读成“检查放松”，而这正是本方案明确**不做**的事（第 2 节第 12 项）。

**推荐**：

- 键/输出：`authority`，值 `owner` / `delegated`；输出 `decisions: owner` 或 `decisions: delegated (D-3)`。
- 中文：**“本人定 / 代定”**（或“问 owner / 由 agent 代定”）。对 owner 的一句话：**“文档里的这些问题，你想自己答，还是让 agent 答完再给你一张清单？”**
- 名字要回答“谁回答”，不要回答“查得多严”。

**否掉**：`auto`（读成自动写文档）、`vibe`（受众不是机制，还会给“跳过检查”背书）、`yolo`、`trust`（暗示“信了就不用看”）、`review/auto`（和代码评审混）。

## 7. 最小可交付的第一步

分两级。**第 0 级不改代码，应该先做**；第 1 级才是机制。

### 第 0 级：补定义（只改 `src/onboarding.md`，必要时 GUIDE）

写死第 0 节那五条规则。文件：`src/onboarding.md`（第 2、3、4、7 节各加两三句）。零代码、零 gate、零核心改动。**先做这一级，然后重跑 Dex，看 6 组剩几组。** 我预判剩 2 组。

### 第 1 级：委托记录 + 报告 + 三个精确 gate

改动清单：

| 文件 | 改什么 |
|---|---|
| `core/GUIDE.md` | “Which document owns what”加一行（“the agent decided something under a delegation”）；“The profile”若要用 `authority` 键再加一行。**这是 core 改动，走本仓库决策 + 更新 `docaxioms.json` 的 core 哈希** |
| `templates/docs/decisions.md` | 表头加 `By` / `Category`，说明缺省 = owner |
| `templates/AGENTS.md` | 一句：“若项目记录了委托，按它的范围办；范围外问 owner”。不加分支，模板不按模式分叉 |
| `src/onboarding.md` | 新增一小节“owner 答不了时”：一句委托的原文、能委托什么、不能委托什么、报告怎么写 |
| `src/check.mjs` | 3 个 gate：`By` 值的语法与引用存在；引用决定 active；`Category` 在 `scope` 内（块存在但无 active 决定也失败） |
| `src/relaxations.mjs` | 复用块解析；被委托覆盖的差异行算“已记录”，但仍逐行打印 |
| `src/onboard.mjs` | 输出分两类：`owner to confirm` 与 `decided under D-3`；后者带白话一行 |
| `src/manage.mjs` | `init --authority delegated`：建了决策表就写行 + 块，否则打印待补 |
| `bin/docaxioms.mjs` | 第一行打印 `decisions: …`；`init` 透传参数 |
| `README.md` | 一行命令表说明。**预算 8000 字符，要同时删别的** |
| `test/check.test.mjs`、`test/onboard.test.mjs`、`test/docaxioms.test.mjs`、`test/self.test.mjs` | 见下 |

**在旧代码上失败的测试**（每条都要先看到红）：

1. `check.test.mjs`：决策行写 `By: agent under D-9`，表里没有 D-9 → 期望 FAIL `delegation-missing`。旧代码没有这个检查 → 测试失败（红）。
2. `check.test.mjs`：`Category` 是 `placement`，委托块 `scope` 只有 `bookkeeping` → FAIL `delegation-scope`。旧代码通过 → 红。
3. `check.test.mjs`：有 `By: agent under D-3`，但 D-3 是 `superseded` → FAIL。红。
4. `onboard.test.mjs`：一份 `ignore` 差异行在委托块覆盖范围内 → 输出含 `decided under D-3`，且**不**出现在 `owner to confirm`。旧代码把它列为待确认 → 红。
5. `onboard.test.mjs`：一份预算上调（不在 `scope`）→ 仍出现在 `owner to confirm`。这条是新旧都通过，用来防止“整段免确认”的退化解法。
6. `docaxioms.test.mjs`：`init --authority delegated` 后 `check` 通过、决策表有委托行；默认 `init` 后没有任何委托痕迹、`check` 也通过。
7. `self.test.mjs`：core 改过 → 哈希同步；本仓自己的决策表若是 owner 行，`By` 列可省，`check` 仍通过。
8. 每个新 gate 各自的**播种故障**（GUIDE“A new rule or check”要求，未见过失败的检查不算数）。

**在 Dex 副本上验证**：

- 严格跑（基线）：记录 agy 停了几次、问了几组、每组几个问题。
- 委托跑（新副本，先写好一句委托）：指标不是“问题数=0”，而是：
  1. owner 被打断次数（目标 0，允许 1，只允许落在黑名单项上）；
  2. **有没有越界**：`scope` 外有没有决定、gate 级别有没有变、预算有没有升、已受检文档有没有进 `ignore`；
  3. 每个决定有没有一句话的白话记录；
  4. `check` 在副本上是否通过、`onboard` 是否退 0；
  5. 旧文档里“像决定”的话有没有被追认成 owner 决定（这是最危险的失败，必须逐条看 diff）。
- 两次跑用同一个副本内容、同一个提示词，只差委托有没有。
- 记录进 `research/`，供 AD-7 的外部实证计数。

**第一版明确不做的**：常驻预设名、`reviewBy` 过期、数量上限、`retire`/关闭任务的 scope、自动推断类别、任何 LLM 判断、和 full 档联动。

## 8. 在 roadmap 里排在哪

**插在“接入链收尾”第 2 项之后、第 3 项之前，作为 3a；第 3 项改成严格/委托双跑。**

理由：

1. 第 3 项（Dex 试跑）的目的之一就是“agent 有没有靠放宽规则过关”。委托模式正是这件事最可能发生的地方，试跑必须在有它的时候做，否则测不到。
2. 那 6 组问题已经出现，属于**已知摩擦**，不是等数据才做的事。
3. 再往后做，接入链的其他项会按“每次都问 owner”的假设写死，返工更贵。

依赖关系：

- **不依赖**依赖图第 0–2 步（锚点、影响报告），可以并行。
- **依赖** AD-16 的确认记录（已做）。
- **与“治理文件变更的报告”共用同一次 base diff**：建议同批或紧邻实现。没有它，委托模式只有“输出可见”，没有“增长可见”。
- **与 3b（决策表防改写）共用决策表解析**：委托行真正被保护要等 3b；在那之前文档里写明这条不成立（A6）。
- **与第 4、5、8 步**：第 4 步 `retire` 给“退役”这个类别提供机械动作；第 5 步关闭任务是 `closing` 类别的落点；第 8 步 full 档是最大受益者。三处都是**扩展 `scope` 词表**，不是重做机制。
- **与“其他小项”**：`--require-base` 无关；钩子示例无关；缺陷 30/32（`ignore` 语义）要先落地或至少写清实际行为，否则委托里对 `ignore` 的描述会和实现不一致（缺陷 32 未定前，按“名字匹配任意层级”写）。

## 9. 风险与反对意见

1. **空白支票**：一条委托覆盖未来所有同类决定，等于 owner 对未见过的问题预先同意。缓解：固定词表、黑名单、可撤回、每条决定单独记录。但这不能消除，只能收窄——要承认。
2. **权威洗白**：三年后没人分得清哪条是 owner 真的说的。缓解：`By` 列从第一天就有、状态只增不改、绝不把 agent 的话写进 owner 行。
3. **模式变成自选放宽**：agent 为了让检查过而切模式。缓解：切换本身不可委托、gate 不随模式变、输出第一屏、远端审批。
4. **agent 自授**：`init --authority delegated` 由 agent 执行。本地无法区分（A6）。缓解：默认 `owner`、`init` 打印它写了什么、治理报告、owner 审批。**不假装能挡住。**
5. **报告没人看**：给非技术 owner 一份 30 行清单，等于没给。缓解：≤10 行、一行一句、只列结论和推翻方法。
6. **两处真相**：profile 写一个模式、决策表写一个范围，迟早分叉。缓解：只留记录（推荐）或只留指针键 + 一致性 gate。
7. **把 K2 写成 K3**：agent 把自己的选择写成“现在就是这样”，绕开决策记录。检查看不出来（A6）。缓解：靠 review；把“为什么”写进记录的习惯；garden 抽查。
8. **静默批量作废**：切回严格时把旧决定全部判失效。缓解：切换只改“以后谁答”，旧决定逐条改。
9. **术语撞车**：strict/loose 与 `--strict-aids`、AD-16、gate/aid 混淆，输出读不懂。缓解：`owner` / `delegated`。
10. **过度委托产品意图**：owner 说“都你定”，agent 开始加功能。缓解：`scope` 词表里没有产品项；拿不准 → 记成开放计划项，不实现；这不是委托能覆盖的问题。
11. **半懂 owner 的过度自信**：委托让他以为不用看。缓解：委托的是“答”，不是“读”；每次变更一句汇总必须出现。
12. **未来迁移成本**：如果 owner 后来学了工程，混在一张表里的历史决定要拆。缓解：`By` 列从第一天就有，拆分是筛选，不是考古。
13. **这不是唯一解，甚至可能不是最好的解**。更好的一步可能是“每个问题都带推荐答案 + 一次批量回复”，在严格模式下就能把 6 组压到 1 次交互。委托模式是“长期不问”，批量确认是“这次少问”。**建议先试批量确认（第 0 级 + 一句话规程），再决定要不要常驻模式**——如果 Dex 第二次跑只问 1 次，常驻模式就没有需求，按仓库自己的规矩（“没有需求的不立项”）进候补。

## 需要 owner 定的点（一次列全）

1. 委托是否只借“回答权”、限定在文档问题，产品意图永远归 owner？（建议：是）
2. `scope` 首版四个类别（`placement`/`roles`/`loosenings`/`bookkeeping`）够不够、要不要加/删？
3. 黑名单（公理、core、`--accept-axioms`、gate 级别、预算上限、`exempt`、把已受检文档加入 `ignore`、模式本身）是否完整？
4. 用“决策行 + `docaxioms-delegation` 块”而不设模式布尔键？（建议：是）
5. 决策表加可选 `By` / `Category` 两列，旧表零迁移？（建议：是）
6. 默认 `owner`、`update` 不翻、无终端取 `owner`？（建议：是）
7. 切回严格时旧委托决定继续有效、逐条可推翻？（建议：是）
8. 报告硬约束（≤10 行、一行一句、`check` 只打汇总）？（建议：是）
9. 排期：3a 放第 3 项之前，第 3 项改双跑？（建议：是）
10. 是否先只做第 0 级定义修复 + 批量确认规程，观察一次 Dex 再决定常驻模式？（建议：是）

结论：**A0 不用改——委托只是 owner 把“回答文档归类问题”的权力有限、标来源、可撤回地借出去；落成一条 owner 决定 + 一个 `docaxioms-delegation` 块 + 决策表可选 `By`/`Category` 列，默认 owner，gate/aid 与 `--accept-axioms` 永不变；名字用 `authority: owner | delegated`（本人定/代定），不用“严格/宽松”；先补五条定义缺口、用 3a 的委托记录跑一遍 Dex 双跑，再决定常驻模式与 minimal/full 的扩展。**
