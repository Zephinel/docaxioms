读完四份（`mode-brief8.md`、`mode-brief7.md`、`pi-mode7.md`、`agy-mode7.md`），并在 `main` 上只读复核了源码事实。未改任何文件。

## 复核到的事实（后面的表态都建立在这里）

- `src/check.mjs:137-158`：`all` 由 `git ls-files --cached --others --exclude-standard` 得到，再用 profile 的 `ignore` 过滤（`ignoredPath`）；无 git 时走 `walk()`，**同样**跳过 `ignore`。所以“被 ignore 吞掉的文件”在 `all`／`currentDocs`／`code`（:164-165）里**根本不存在**，任何建在 `p.all` 上的“ignore 不许吞掉”检查都是空转。
- `src/check.mjs:240-277`：AST 路径读 `cells[3]`／`cells[4]`；无表头回退路径按结尾 `|` 分格，`cells[5]` 可读。两条路径对第 6 格的可见性**不一致**（见下文失败输入 1）。
- `src/check.mjs:40-46` `fileFault` 用 `isFile`＝`existsSync`，**不看** `ignore`：角色文件（decisions、card）即使被 ignore 也照旧被读；但所有以 `currentDocs` 为遍历源的检查（links、anchors、pins、budget、descriptionDocs、`codeToDocs` 命中判定）会静默跳过它。
- `src/relaxations.mjs:114-176`：`differences()` 与**模板**比，不与 git 基线比；覆盖 `ignore/gonePaths/garden.exempt/pathExempt/codeDocExempt/decisions.citeExempt/landedSection/file/id/entries/pathPrefixes/reachable/log/research.*/history.*/card.file/budgets*`；**不含** `core.*`、`codeExtensions`、`codeToDocs`、`commands`。`recorded()`（:121-152）只认“任意 `status === active` 的决定”，**没有 `By` 概念**。
- `src/check.mjs:69-79`：`resolveBase` 是 merge-base；目标不存在**或** merge-base 失败（浅克隆 exit 1）都回退 HEAD 并出 degraded。`src/check.mjs:802` 用 `history.base`，`codeToDocs[].base`（:842）另一套，其余默认 `origin/main`——**没有单一“profile 基线”**。
- `bin/docaxioms.mjs:46-72`：`check` 只有 `--root/--report/--strict-aids/--json`；`--base`、`--require-base` 都不存在（`research/迭代方案.md:73` 只是规划）。
- `templates/docaxioms.json`：`log: "docs/log.md"`、`reachable: "(^|/)docs/"` → 模板自己的 `docs/log.md` 就落在 reachable 命中集里。
- 本仓库 `docaxioms.json` 无 `core.version`、无 `history`、无 `log`、无 `garden`；`core.dir` 也没有。底线 5、7 在本仓库一落地就是“报告项”（AD-7 允许）。
- `src/manage.mjs:73-79`：`core.version/files/commit` 由 `coreRecord()` 一起写；`update` 换版本时三者必然同时变。
- 5 处措辞已核对：`templates/docs/decisions.md:3`＝“Only what the owner decided…”；`docs/decisions.md:3`＝summary＋AD-6 例外；`core/GUIDE.md:29`＝“what was decided in the owner's words”；两处表头都是 5 列。
- `templates/AGENTS.md` 现 34 行／约 2.0 KB，模板预算 `**/AGENTS.md` 100 行／6000 字符，装必问清单有余量。

## 逐条表态

### §0 钩子（owner 已定）
**同意**（这是 owner 的取舍，不是技术判断），三个条件：

1. 明写**钩子只是本地便利，不是执行面**：`core.hooksPath` 是本地配置，不进仓库、不进 CI、新克隆与他机全无。验收单第 3 行若写“钩子已装”，在任何别的机器上就是假话（A6）。写法：模式行／清单写“本机装了；CI 才是硬门禁；新克隆需重设 `core.hooksPath`”。
2. 钩子文件必须**被 git 跟踪**，判据 `git ls-files .githooks/pre-commit` 非空。失败输入：项目 `.gitignore` 里有 `.githooks`（不罕见），文件在本地、克隆后消失，`core.hooksPath` 指向空目录 → 清单声称已生效，实际无钩子。
3. 记一条 owner 决定：`research/迭代方案.md:74` 是“只给示例、不加安装命令”，委托模式走的是“agent 写文件”，没有新增 CLI 命令，所以不是推翻命令合同，是**推翻“不许自动装”这句指引**。请把这条写成决定行（本仓库要 AD-6 摘要），别只在简报里提一句。

### §1 角色
**同意**。三条条件都进来了（GUIDE 写明“agent 行是 D-x 的一个应用，权威仍是那条 owner 决定”；判据只做散文＋验收单第 4 行；必问清单进 `templates/AGENTS.md`）。

补一条：必问清单进模板后，模板自身的 `budgets` 规则（`**/AGENTS.md` 100 行／6000 字符）要跟着测一次；现 34 行，加到 ~45 行仍安全，但清单里别再长解释，只留“问什么”。

### §2 By 列
**有条件同意**。第 7 轮我提的三条（读时只要求 D-x 存在且 By=owner、写时 gate 只约束 base..HEAD 新增／改回生效行、id 前缀按 `profile.decisions.id` 解析）都已并入，撤回委托不再把历史 agent 行全部判红。四个新条件：

1. **必须加表头／列数一致性 gate**（新发现，本版会静默失效）。GFM 规定 header 与 delimiter 行格数不一致时整表不被识别；识别成功时**多出的单元格被丢弃**。失败输入：表头仍是 `| Id | What was asked | What was decided | Status | Landing |`（5 列），agent 写
   `| AD-7 | q | d | active | [x](y.md) | agent (AD-1) |`
   → `decisionRows` 的 AST 路径 `cells[5]` 为 undefined → **By 读成 owner**，写时 gate、supersede gate、放宽效力、日志 aid 全部静默放行。更糟的是同一行在无表头回退路径（:259-276）里 `cells[5]` 反而读得到，两条路径结论相反。修法：`decisions.mjs` 里加一条 gate——某行 pipe 数 ≥5 而 AST 给出的 cell 数不足时，报“表头没有 By 列，这一格被丢弃”，并给出要改成 6 列的提示。
2. **`recorded()` 必须认 `By`**，否则底线 2／3 自我作废。失败输入：agent 写一条 `AD-9 … status: active, By: agent (AD-1)`，落点节下放一行 `{"set":"card.maxLines","now":80}`；`recorded()`（relaxations.mjs:125-127）只筛 `active`，不看 `By` → 该放宽变成 recorded → 验收单第 5 行不列 → 底线 2 被这一条绕过。条文要写成“**确认行**的 By 为 agent 时，在委托有效期内该行不算 recorded，回 pending”。
3. **两条 autonomy 行同时 active 要有明确处置**：不要“取未被 superseded 的那条”就完（两条都未被 superseded 时无解）。失败输入：手改或合并冲突留下 `{"template":"direct","now":"delegated"}` 与 `{"template":"delegated","now":"direct"}`，两者都 active。规则：多于一条 active 的 autonomy 行 → 一条 gate，报“两条委托行都有效，请把旧的一条标 superseded”（可精确判、可修，不是机制题）。
4. **By 的语法与作用行范围**：`By` 只在取 `status`／`landing` 处受 `landedSection` 约束，`By` 必须**全表**读（含 `landedSection` 之前的行）；非法值（`agent`、`agent (D-1)(D-2)`、`human`）单独一条消息。另：`By` 为空等于 owner，这条要写死在 GUIDE，否则空值与 `owner` 的区别会漂。

§2 其余（改动／撤回、精确 supersede gate）同意。补充事实：`superseded by AD-999` 这种悬空引用**已有**检查覆盖——决策表本身在 `currentDocs` 里，`decision-unknown` 会报（`src/check.mjs:493-503`），别重复实现。5 处措辞同批走一条 owner 决定：同意，但要同时算上**core 副本摘要刷新**（`core/GUIDE.md` 字节变了 → `core.files` 哈希变 → 消费项目要 `update`），这与底线 7 直接冲突，见下。

### §3 底线、不变量、同批、版本
**有条件同意**。方向全对（底线只在 delegated、要放宽先由人切回 direct），第 7 轮我提的 6 条都进去了：`reachable/entries/pathPrefixes/log` 改集合判据、`history.base` 改“必须解析成功”、`core.version` 必须存在且不减、`ignore` 不得吃掉基线 codeExtensions 命中的代码、基线＝merge-base 且 D₀ 用基线那份 profile、同批只对 `By: agent` 生效。**但 4 处仍会挂**：

1. **底线 6 的字面读法会判红模板自己的项目。** `templates/docaxioms.json`：`reachable: "(^|/)docs/"`、`log: "docs/log.md"`。规则写“ignore 与 log 不许吞掉当前树里被 reachable 命中的文件”→ 每个项目都 FAIL（`docs/log.md` 正是被 log 吞掉的 reachable 命中文件）。同理会撞上 `research.dir` 下的笔记（在 `docs/` 下、被 `descriptionDocs` 排除）。改写：被比较的集合 = “匹配 reachable 的文件”**减去 profile 自己点名的角色文件**（`log` 命中、`decisions.file`、`card.file`、`research.dir` 下、`research.items`）。若本意只是“不得用 glob 扩大 log”，就只保留“log 不许用 glob”＋下面第 4 条的集合方向。
2. **底线 6 若实现成 `p.all` 上求交，就是空转。** 见事实第 1 条。要真判，必须引入**与 ignore 无关的枚举**：`git ls-files --cached -z`（含被 `.gitignore` 屏蔽的已跟踪文件）∪ 一次只跳 `.git`／`node_modules` 的磁盘遍历（抓 `git rm --cached` 后仍在盘上的文件）。这一条不写清，实现者一定会复用 `p.all`，检查全绿而漏洞还在——正是这条规则要堵的东西。
3. **底线 7 会把每次 `docaxioms update` 判 FAIL。** 失败输入：消费项目 `npx docaxioms update` 升到新版本 → `core.version` 前进（允许），但 `core.files`／`core.commit` 必然同时变（`manage.mjs:73-79`）→ 按“除 `core.version` 前进外不许改”判红，唯一的合法升级动作被判成篡改。改为：**允许集** = `core.version` 前进时连同 `core.files`／`core.commit`／`core.source` 一起变；**禁止集** = `core.dir` 增删改名、`core.files` 丢失某个已登记文件、`core.version` 后退或删键。
4. **底线 4 的 `log` 方向反了。** `log` 的作用是把文件从 `descriptionDocs`（:328-345）里排除：**扩大** log 集合才是放宽（把 `docs/architecture.md` 加进 `log` → 它的“正文里点的路径是否存在”、`garden` 清单覆盖、演化措辞提示全部消失）。所以 `reachable`／`entries`／`pathPrefixes` 用“覆盖集不得缩小”，`log` 必须用“**覆盖的文档集不得缩小**”，等价于“log 自身不得扩大”。四项不能共用一句话。

底线的落点也要写明：`relaxations` 只被 `onboard` 使用，`check` 完全不读它；底线要进 `check` 是一条新入口，且它需要“基线 profile ＋ 基线树”两样东西——只有 delegated 生效时才去读，direct 下不产生这次 git 读（成本与语义都要写进去）。

其余细节条件：
- 不变量 A 的 D₀ 读取路径按仓库根算（项目可能是子目录），`git show <base>:<root-relative>/docaxioms.json`；基线 profile 解析失败 → note，不 FAIL。
- 退役判定用**当前**的 `history.dir`（退役发生在现在），不是基线那份；`init.replaced` 的目标由 `onboard` 的 `transition-*` 管（:132-140），不变量 A 不要再造一套。
- “撤回委托 → 名下放宽回 pending”会把原先 recorded 的行整体翻成 pending，验收单第 5 行会突然变长。这是对的（诚实），但要在 GUIDE 写一句，免得被当成回归。
- 同批规则的“受影响路径”要用**基线树**展开（新值 × 基线树），不能用当前 `ignore`／当前树，否则“同一提交里既删文件又加 ignore”会因为路径已不存在而求交为空——又是一次静默放行。
- “direct 下底线不生效”写进模式行：同意（第 7 轮条件 5 已成立）。

### §4 时机
**同意**（`init` 不写钩子、不覆盖已有 `core.hooksPath`、`--require-base` 归第 2 阶段、impact 的降级路径、garden 只在有效 delegated 且过阈值才出 aid，都不再出 note——agy 那条对新项目的判断是对的）。两个条件：

1. **`--require-base` 的作用域要定义成“任一条需要基线的检查退化就失败”**，不是“`history.base` 解析不到就失败”。失败输入：profile 没有 `history` 键（本仓库就没有）→ history 门禁 `checked: 0`、不解析基线 → `--require-base` 永不失败，而真正需要基线的是不变量 A 与治理差异。参数语义写清：拿基线做比较的检查（不变量 A、治理报告、同批、history、codeToDocs）任一 degraded／null → 失败。
2. **garden 阈值第 2 条不可算。** “此后 `codeToDocs` aid 报过的 mapping 数 ≥ 3”需要跨次运行的状态（仓库里没有任何记录），`codeToDocs` aid 只输出 findings，不输出“报过几个 mapping”。换成一个当次可算的判据：**当次运行 `codeToDocs` 的 `mapped-doc-unchanged` 条数 ≥ 3**，或“自日志最新 `Garden:` 行之后触及代码路径的提交数 ≥ 10”（这条 `git log` 可算，保留）。不要为了阈值新增状态文件（迭代方案:289 已反对）。

### §5 验收单
**同意**（6 行编号、第 5 行工具输出、AD-6 退化为摘要，三条都进来了）。条件：第 5 行的“工具输出”今天只有 `onboard` 有（`relaxations()` 只被 `onboard` 调用），`check` 没有；要么把这一行规定为“跑 `onboard` 抄它的 pending／recorded”，要么给 `check` 加一段。不定死，agent 会凭记忆写“没有”。

### §6 两段式
**同意**。补两条落点：

- accept 顺序（先删计划条目 → 再退役研究）与 AD-13 一致，同意；请把它写成收尾命令里的**固定步序**，不要写在散文里靠 agent 记。
- “待验收”标记的语法＝待决定第 6 项，必须在依赖图第 5 步前定：§7 第 3 阶段已列，同意；但要在那一阶段里写成一条显式任务（“定第 6 项”），否则排期表看起来像已经具备。

### §7 排期
**同意**（`decisions.mjs` 在第 2 阶段开头抽出、保护层先于委托、不变量 A 先 aid 后 gate、`--require-base` 归第 2 阶段）。两个提醒：

- 第 2 阶段的“治理文件变更报告”不能顺带把底线的语义实现进去：底线依赖 `By` 列与 autonomy 行（第 3 阶段），半边实现会被读成“底线已经生效”。第 2 阶段只做“差异 + 报告”，判级写 aid。
- 第 2 阶段的“版本存在且不降”实现时要按上文的**允许集**写，否则第 3 阶段一改 GUIDE 就会在本仓库触发一堆报告项（AD-7 下不挡合并，但会淹没真问题）。

## 请回答 2：Pi —— 底线第 6 条保留后，“init 记录采纳时 .md 集合”是否可以不做

**可以不做，但有一个前置条件。**

- 第 6 条是静态规则，不依赖基线，正好盖住首次接入与无远端项目：`ignore`／`.gitignore` 吞掉被 reachable 命中的文件、`entries`、角色文件、`init.replaced` 的目标、agent 文件——这些都在它手里。
- 剩下的唯一孔隙是**不匹配 reachable 的存量 `.md`**（根目录 `DESIGN.md`、`notes/*.md`）。这类文件在接入期被塞进 `ignore`：`currentDocs` 里没有它，`unreachable`（:702-709）与 `onboard` 的 `uncovered`（:295-303，建议原文正是 “or list it under `ignore`”）都不会响；而基线的 D₀ 此刻还是空的（`origin/main` 上还没有 `docaxioms.json`，`resolveBase` degraded），不变量 A 沉默。
- 所以：**只要把第 6 条那套与 ignore 无关的枚举顺手复用一次**，让 `onboard`／`check` 多打一行 aid——“这些 `.md` 在盘上但不被任何检查读（被 ignore 或 .gitignore 排除）：如果它们接入前就在，它们是记录，按退役进 history 处理”——孔隙就关上了，且**不需要新键、不需要迁移、对无远端项目同样成立**。这比在 `init` 里存一份 `.md` 集合更好：那是给仓库加状态（`profile.mjs:44` 要加 schema 条目、`relaxations` 要认新键、还要定义“只许按退役收窄”的第四套谓词），而 aid 是零状态、可复核。
- 反过来，如果第 6 条最后被实现成在 `p.all` 上求交（就会空转），那么这个键**不能省**——两者是绑定的，请在条文里把这条依赖写明。

结论：我的条件改为可撤，替代条件＝第 6 条必须用 ignore 无关枚举，并把“被 ignore 排除的 `.md`”列成一行 aid。

## 请回答 2：agy —— 同批规则按 `By: agent` 收窄后，是否仍主张降为 aid

我不能代 agy 表态（本轮我只拿到它的第 7 轮文本）。按它自己给出的理由评估：它主张降为 aid 的两条失败输入（`gonePaths` 三路死锁、单 PR 新增 `vendor` 被同批规则拦死）**都已被本稿修掉**（`gonePaths` 豁免；“只与基线里已存在、且在 base..HEAD 被改或删的文件求交”让新增 `vendor/` 放行）；它没给出第三条独立理由。因此它的条件在本稿里已满足，**没有剩余理由坚持降级**。

我的结论：**保留 gate**。理由：底线 1–8 在 delegated 下把“加宽预算／开豁免／改角色／改基线”全禁死后，同批规则是唯一挡住“同一提交里既改内容又放宽对它的检查”的东西（这正是本轮要防的 agent 自放水）；收窄到 `By: agent` 之后它不再伤及 owner 的合法改动，也不会误伤 direct 模式。附带一条使用约束：owner 自己想放宽，必须由 owner 行确认，agent 不能替 owner 写一条 `By: agent` 的确认行——否则同批规则连同第 2 节条件 2 一起失效。

## 本版还会出问题的具体输入（汇总，按严重度）

1. **5 列表头静默吞掉 `By` 格**（表头／delimiter 格数不足 → GFM 丢弃多出的 cell）：所有按键 `By` 的 gate 一起空转，且与无表头回退路径行为相反。修法见 §2 条件 1。
2. **`recorded()` 不认 `By`**：agent 用一条 `By: agent` 的 active 决定 + `docaxioms-allow` 行自批放宽，底线 2／3 与验收单第 5 行同时失效。
3. **底线 7 与 `update` 冲突**：`core.version` 前进时 `core.files`／`core.commit` 必变 → 合法升级被判篡改。
4. **底线 6 字面读法判红模板项目**：`docs/log.md` 同时匹配 `reachable` 与被 `log` 吞掉。
5. **底线 6 若建在 `p.all` 上即空转**：被 ignore 的文件不在 `all` 里。
6. **底线 4 的 `log` 方向反了**：应禁“扩大 log”，不是禁“缩小 log”。
7. **同批规则的受影响路径若用当前树／当前 `ignore` 展开**：同提交内“先删文件再加 ignore／加豁免”求交为空 → 放行。
8. **两条 autonomy 行同时 active** 时“取未被 superseded 的那条”无解，需要一条明确 gate。
9. **`--require-base` 只看 `history.base`** 时，没有 `history` 键的项目（含本仓库）永远不必提供基线，等于没加这个参数；同时“基线来自 profile”这句不成立（基线是 `history.base` ／`codeToDocs[].base` ／默认 `origin/main` 三套）。
10. **garden 阈值第 2 条不可算**：需要跨次运行状态。
11. **钩子的可见性**：`core.hooksPath` 不进仓库、不进 CI；`.githooks` 被 gitignore 时文件在克隆后消失。验收单会写出无法复核的“已装”。
12. **`history.base` 的“解析不到”要含 merge-base 失败**（浅克隆 exit 1 → 回退 HEAD，`src/check.mjs:78`），否则浅克隆 CI 上底线 5 静默通过。

结论：有条件一致（条件：① §0 钩子须写成“本机便利、CI 才是门禁”，钩子文件必须被 git 跟踪，并补一条推翻 `迭代方案.md:74` 指引的 owner 决定行；② §2 补表头／列数一致性 gate，`recorded()` 认 `By`，两条 active autonomy 行的明确处置，`By` 全表读且非法值单列消息；③ §3 底线 6 改为“匹配 reachable 的文件减去 profile 点名的角色文件”且必须用与 ignore 无关的枚举，底线 4 的 `log` 方向改为“不得扩大”，底线 7 允许 `core.version` 前进时 `core.files/commit/source` 同步变化，同批规则的受影响路径用基线树展开；④ §4 `--require-base` 作用域定义为“任一需要基线的检查 degraded 即失败”，garden 第 2 个阈值改为当次可算的 `mapped-doc-unchanged ≥ 3`；⑤ §5 第 5 行定死由 `onboard` 输出；⑥ §6 把 accept 步序写进收尾命令，第 6 项定级写成第 3 阶段的显式任务；⑦ §7 第 2 阶段只做差异报告、底线语义留到第 3 阶段；⑧ 我撤回“init 记录采纳时 .md 集合”，替代条件是第 6 条用 ignore 无关枚举并多打一行“被 ignore 排除的 `.md`”aid）
