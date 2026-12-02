读完 `mode-brief9.md`、`mode-brief8.md`、`pi-mode8.md`、`agy-mode8.md`，并在 `main` 上只读复核了相关源码/测试。未改任何文件。

## 先记结论性事实（以下表态都基于这些行）

- `src/check.mjs:154-159`：`all` 两个分支都被 `ignore` 过滤（git 路径 `ignoredPath`，无 git 走 `walk()` 同样跳过）；`p.all`／`currentDocs`（:165）里**没有**被 ignore 的文件 → 与 ignore 无关的枚举必须新建。
- `src/check.mjs:240-277`：AST 读 `cells[3]／cells[4]`；无表头回退按结尾 `|` 分格，`cells[4]／cells[5]` 都可读 → 两条路径对第 6 格结论相反，属实。
- `src/relaxations.mjs:125`：`recorded()` 只筛 `status === "active"`，**没有** `By`；`differences()` 覆盖 `ignore/gonePaths/garden.exempt/pathExempt/codeDocExempt/citeExempt/landedSection/entries/pathPrefixes/reachable/log/research.*/history.*/card/budgets*`，**不含** `codeExtensions`、`commands`、`core.*`，**也没有 `autonomy`**。
- `src/relaxations.mjs` → 只被 `src/onboard.mjs:341` 调用；`bin/docaxioms.mjs:169-196` 的 `onboard` 只读只打印。
- `src/check.mjs:69-79`：`resolveBase` 是 merge-base；`git.mjs:69` 用 `rev-parse --verify` → `HEAD`／`@` 能解析且 `degraded: null`。`history` 键缺失时该 gate `checked: 0`、无 note。
- `src/check.mjs:317-345`：`log` 是把文件**排除**在 `descriptionDocs` 之外 → 扩大 log 才是放宽。
- `src/check.mjs:581-582`：`pathPrefixes` 是“被检查的路径集”的范围，删一项 = 少查。
- `src/check.mjs:868`：`mapped-doc-unchanged` 确实存在。
- `test/docaxioms.test.mjs:640`：首段链接断言恰好 4 条（`AXIOMS.lock.md`、`CURRENT.md`、`docs/README.md`、`GUIDE.md#before-work`）。
- `templates/docaxioms.json`：budgets `**/AGENTS.md` 100 行／6000 字符；`reachable "(^|/)docs/"`、`log "docs/log.md"`、entries 含根 `AGENTS.md`/`README.md`（**不匹配 reachable**）；无 `core`。
- 本仓库 `docaxioms.json`：无 `core.dir/version`、无 `history/log/garden`、无 `research`。`test/check.test.mjs:43` 夹具 `core` 只有 `dir+files`。
- `test/check.test.mjs:307` ALLOWED：`core: { source: null }`；`test/check.test.mjs:319` ALLOWED：`log: ["docs/log.md","docs/journal/*.md"]`（注释“A log given as a glob is a log too”）；`onboard.test.mjs:675` 也用 glob log。
- `src/onboard.mjs:306`：`uncovered` 的建议原文含 “or list it under \"ignore\""。
- `src/manage.mjs:73-79`、`putCore`：`update` 整体重写 `profile.core`（`dir/source/version/commit/files`），`source` 恒写常量 URL。
- `docs/decisions.md:3-5`、`templates/docs/decisions.md` 表头 5 列；`core/GUIDE.md:29` 原文 “what was decided in the owner's words”。
- `decision-unknown`（`check.mjs:493-503`）确实覆盖 `superseded by AD-999` 这类悬空引用（决策表在 `currentDocs` 里）。
- `bin/docaxioms.mjs:46-58`：`check` 只有 `--root/--report/--strict-aids/--json`；结果项只有 `problems/notes/errors`，**没有** `degraded/base/level` 之外的结构化退化信号。

---

## §0 钩子 — 同意

三条都成立：`core.hooksPath` 是本地配置（不进仓库、不进 CI、新克隆必失效）；`.githooks` 被 gitignore 后克隆即消失（本仓库 `.gitignore` 只有 `.DS_Store`/`node_modules`，模板项目未必如此，所以“必须被跟踪”的判据 `git ls-files` 是对的）；`research/迭代方案.md:74` 原文正是“不加安装命令”，说“推翻指引而非命令合同”准确。

条件（2 条，落笔即可，不改方向）：
1. `core.hooksPath` 与 §3 底线 7 撞一处：把 `core/GUIDE.md:29` 改掉会改 `CORE()` 里 GUIDE 的 SHA（`manage.mjs:73-79`），消费项目必须走 `update` 才能同步 → 这条 owner 决定必须**带版本前进**一起落，否则“委托下 core 哈希不许变”与“改 GUIDE 措辞”在同一提交里看起来自相矛盾。见下 §3 条件 7。
2. 现在没有任何 `check --require-base`（`bin/docaxioms.mjs:46-58`），所以“CI 才是硬门禁”目前是计划陈述；GUIDE/模式行只能用将来时，别写成现状。

## §1 角色 — 同意

“放首段之后”与 `test/docaxioms.test.mjs:640` 断言的首段 4 条链接不冲突（已核对）。`templates/AGENTS.md` 现 24 行、约 2.4 KB，模板预算 100 行／6000 字符，加“只列问什么”的条件句有余量。无新条件。

## §2 By 列 — 有条件同意

四条新增条件本身准确：表头/列数 gate 必要（AST 与回退路径结论相反属实）；`recorded()` 认 `By` 必要（`relaxations.mjs:125` 现在只认 `active`）；两条 active autonomy 行无解需要 gate；`By` 全表读、空值等于 owner、悬空 superseded 复用 `decision-unknown`，都成立。

但有三处会失败：

1. **删除 autonomy allow 行＝静默降级，且与“切回 direct 不需要 allow 行”互斥。** 依据：`differences()` 没有 `autonomy` 键，模式完全靠 owner 落地节里那行 `{"set":"autonomy","template":"direct","now":"delegated"}` 生效（brief6 已定），而 brief9 又定“切回 direct 不需要 allow 行” → “合法切回”与“agent 删掉那行”在仓库里**无法区分**，且没有任何 gate 拦住删改它。具体输入：delegated 中的 agent 删掉 `docs/README.md#autonomy` 节里的那一行，然后放宽 `card.maxLines` 到 200 → 模式读成 direct，底线 1–8 全部不生效，`recorded()` 也不再要求 `By`（底线内 pending 规则失效）。修法二选一：把方向写进**决策行**（行不可删，靠 superseded 判定），或给“改动/删除 autonomy allow 行”加一条 `By: owner` 要求。
2. **AD-16 与新规则在文档里对撞。** `docs/decisions.md:21` AD-16 现文：“a confirmation is an active decision that links to a section holding those lines”，没有“By 必须是 owner”和“委托有效期内 agent 行也可”。具体输入：委托生效后 agent 写一条 `By: agent (AD-20)` 的确认行 → 按 AD-16 它合法且 recorded，按 brief9 §2 它只在“非底线”时才算 recorded；两处文本给出不同判据，读 AD-16 的实现者会把底线内的放宽收下。同一批改动必须改 AD-16 那一行（或在其落地节 `research/迭代方案.md#confirmed` 写例外），而 §2 列的 5 处措辞里没有它。
3. **“委托有效期内”是现在时还是历史时，两种读法结论相反。** 同段既写“只有委托有效期内的、不在底线内的放宽才算 recorded”，又写“撤回委托后挂在 agent 名下的放宽回 pending”。具体输入：D-20 有效期内 agent 记录 `{"set":"card.maxLines","now":60}`，一周后 owner 撤回 → 若按历史时读，这行仍 recorded（写在有效期内）；按现在时读则回 pending（§2 要的）。请定死为“读当前：此刻是否处于有效委托”，否则验收单第 5 行会时短时长。

## §3 底线、不变量、同批、版本 — 有条件同意

方向全对、`log` 方向纠正正确、`history.base` 禁 `HEAD`/`@` 必要（`HEAD`/`@` 能解析且 `degraded: null` 属实）、`core.version` 允许集与夹具问题属实、同批规则用基线树展开正确。但 **底线 6 的重写和三处锁键会失败**：

1. **把“角色文件”从底线 6 比较集里减掉，等于放开了 `ignore` 对决策表的吞没。** `p.all` 被 ignore 过滤（`check.mjs:154-159`），而 links/anchors/pins/descriptionDocs 全部遍历 `currentDocs`（:165）。具体输入：delegated 项目写 `"ignore": ["docs/decisions.md"]` → `decisionRows`／`recorded()` 靠 `p.isFile` 仍能读（`check.mjs:40-46` 糊弄过去），但**落地链接与锚点不再被检查**，决策表里所有指向失效的落地节都静默通过。修法：减角色文件只在 `log` 那一半做；`ignore` 那一半保留角色文件（`decisions.file`、`card.file`）。
2. **entries 被悄悄降级成 aid。** 模板与本仓库的 entries（根 `AGENTS.md`、`README.md`）**都不匹配** `reachable`（模板 `(^|/)docs/`，本仓库 `^(docs|core)/`）。brief8 的底线 6 明确把 entries 列进 gate 保护；brief9 把比较集改写成“匹配 reachable 的文件 − 角色文件”后，entries 掉出集合。具体输入：模板项目写 `"ignore": ["README.md","AGENTS.md"]` → 两个 entry 从 `currentDocs` 消失，链接/描述检查全静默，`entries-missing` 仍通过（`p.isFile` 仍真），只剩 Pi 那行 aid 提一句。修法：比较集改为“reachable 命中 ∪ entries 可达文档 ∪ 角色文件 ∪ 过渡文件 ∪ agent 文件”，再按 `log` 减角色文件。
3. **“log 不许用 glob”与现有已通过、已测的能力对撞。** `test/check.test.mjs:317-322` 明写“A log given as a glob is a log too”并作为 ALLOWED 通过；`onboard.test.mjs:675` 也用 `"docs/notes/*.md"`。具体输入：delegated 项目把 `log` 从 `["docs/log.md","docs/journal/a.md"]` 改成 `["docs/log.md","docs/journal/*.md"]`（覆盖集不变、甚至更窄）→ 按底线 6 判红，而按底线 4“覆盖集不变都允许”应通过，两条自相矛盾。修法：删掉语法禁令，只保留底线 4 的集合判据（log 在基线树上的展开不得扩大）；真要禁，也只能禁“扩大展开的 glob”。
4. **底线 7 锁 `core.source` 会判红合法 `update`。** `coreRecord()`（`manage.mjs:73-79`）恒写 `source` 常量并把整个 `profile.core` 重写。具体输入：base profile 是 `"core": {"source": null, ...}`（`test/check.test.mjs:307` 就是这么写的、且 ALLOWED）或干脆没有 `source` 键 → `npx docaxioms update` 写成 URL → 锁键被改，判红。修法：`core.source` 进允许集（只许变成包常量，或只许从缺失/null 变成常量）。
5. **底线 6 是 delegated-only，而“首次接入靠底线 6”这句话不成立。** 默认 direct（brief6 已定），首次接入通常就是 direct。具体输入：新项目 direct 接入，`ignore` 把 3 份 legacy `.md` 吞掉；不变量 A 无 base → 只 note；底线 6 不生效；而 `onboard` 自己在 `src/onboard.mjs:306` 建议 “or list it under \"ignore\""。修法：底线 6（含那行与 ignore 无关的 aid）在两种模式都跑，或明写“首次接入必须在 delegated 下复核”。
6. **底线 6 的枚举漏了守卫细节。** 已定的 `git ls-files --cached` ∪ 只跳 `.git`/`node_modules` 的磁盘遍历方向正确，但现有 `walk()`（`check.mjs:143-150`）还跳符号链接与 `.DS_Store`；新枚举若照抄一半，跟随 symlink 会读到仓外（`project.read` 直接抛错），把 gate 变成 error。条文里补一句“沿用现有跳 symlink 与 `.DS_Store`”。
7. **改 `core/GUIDE.md:29` 必须带版本前进。** 见 §0 条件 1。
8. 细节：本仓库没有 `history` 键，不变量 A 的退役判定按“当前的 `history.dir`”取到空 → 应写“profile 无 `history` 时退役判定无对象，只出 note”，否则实现者会让它 FAIL。

`pathPrefixes` 与 `reachable`／`entries` 用“覆盖集不得缩小”是对的（`check.mjs:581-582`、:704-708 都是“范围集”，删项=少查），与 `log` 的反方向并列不冲突；只是“覆盖集”一词在四项里含义相反，建议各写一句方向，别只写“方向相反”。

## §4 时机 — 有条件同意

`--require-base` 的作用域定义和 garden 换阈值方向都对，但两处缺可算依据：

1. **“任一退化”目前没有结构化信号。** `check()` 结果项只有 `problems/notes/errors`（`bin/docaxioms.mjs:54-68`），退化只以 `notes` 字符串出现（如 `check.mjs:805`、`:857`），`history` 键缺失时更是 `checked: 0` 且无 note。具体输入：profile 无 `history`、`codeToDocs` 无、无远端 → 不变量 A 退化 → 实现者只能靠匹配英文 note 文本，或漏判。修法：条文写明“需要基线的检查额外返回 `{base, degraded}` 结构字段，`--require-base` 只看该字段”。
2. **garden 第一阈值的锚不存在。** `core/GARDEN.md` 没有任何 `Garden:` 日志行格式，本仓库也没有 `log`；第二阈值可算（`mapped-doc-unchanged`，`check.mjs:868`）。具体输入：任何项目都永远没有 `Garden:` 行 → 第一阈值永远退回“接入提交”，而“接入提交”在仓库里没有记录（GARDEN/日志都不存）。修法：要么把 `Garden:` 的日志格式写进 `core/GARDEN.md` 或日志格式，要么把锚换成 `resolveBase` 的 merge-base。

## §5 验收单 — 有条件同意

“跑 `onboard` 抄”安全（`onboard` 只读，`bin/docaxioms.mjs:169-196`）。但：

1. **`onboard` 对 recorded 只打数量与决定 id，不打行**（`bin/docaxioms.mjs:193-195`：“{n} looser than the template and recorded in {ids}”）。验收单第 5 行要“我放宽了哪些检查”，agent 抄不出 recorded 的具体项。修法：`check`/`onboard` 输出 recorded 的 canonical 行，或把第 5 行对 recorded 定义成“N 项已由 D-x 记录”。
2. 第 5 行列举的来源漏了 `codeExtensions`／`core.*` 的变化，而 §7 第 2 阶段把它们放进治理报告。两处列表要对齐，否则同一批改动在两行里各说一半。

## §6 两段式 — 有条件同意

accept 步序固定进收尾命令、第 6 项写成第 3 阶段显式任务，都对。一句冲突：§6 说“不写在散文里”，而 §7 第 3 阶段仍要“两段式规程文字”，第 5 阶段才做收尾命令。请写成“第 3 阶段留验收清单文字＋一句指向，第 5 阶段把步序搬进命令”，否则实现者按 §6 会把第 3 阶段的交付物删掉。

## §7 排期 — 同意（带上面 §6 的措辞约束）

第 2 阶段只做“差异＋报告”、底线语义留到第 3 阶段、版本检查按允许集写，方向与我上一轮的条件一致，且与 `迭代方案.md` 第 2、3 步、3b/4/5 的编号不冲突。

---

## 会失败的具体输入（按严重度）

1. `"ignore": ["docs/decisions.md"]`（delegated）→ 决策表落地链接/锚点/pins 检查静默消失（底线 6 把角色文件从比较集减掉）。
2. `"ignore": ["README.md","AGENTS.md"]`（模板项目）→ entries 从 gate 掉到 aid，链接/描述检查静默。
3. `log: ["docs/log.md","docs/journal/*.md"]` → 底线 6“log 不许用 glob”判红，与 `test/check.test.mjs:319` ALLOWED 及底线 4 的集合判据冲突。
4. `"core": { "source": null, ... }` 或 base 无 `source` → `update` 写常量 URL → 底线 7 锁键判红（`manage.mjs:73-79`）。
5. 首次接入、默认 direct、`ignore` 吞掉旧文档 → 底线 6 不生效，不变量 A 只 note，`onboard.mjs:306` 还主动建议 ignore。
6. 删掉 owner 落地节的 `{"set":"autonomy",…}` 行 → 模式静默回 direct（`differences()` 无 `autonomy` 键），底线 1–8 全失效，且与“切回 direct 不需要 allow 行”无法区分。
7. AD-16（`docs/decisions.md:21`）没有 By 约束 → 与 §2“确认行 By 为 agent 时不算 recorded”对撞，同一行两种结论。
8. `--require-base`：`history` 键缺失、不变量 A 退化 → 结果项无 `degraded` 字段（`bin:54-68`），只能靠英文 note 文本判。
9. garden 第一阈值：`Garden:` 行无规范来源、`core/GARDEN.md` 无此格式、本仓库无 log、接入提交无记录 → 永不成立。
10. 验收单第 5 行抄 recorded：`onboard` 只打数量＋id（`bin:193-195`）。
11. 底线 6 新枚举若照抄并放宽 `walk()` → 跟随 symlink 读仓外，`project.read` 抛错把 gate 变 error。

以上 1–4、6、7 是条文层面的真冲突（不是实现细节），其余是“会静默失效/无法判定”。

结论：有条件一致（条件：① §0+§3 的 GUIDE 措辞改动必须带 `core.version` 前进；② §2 定死“委托有效期”为现在时，并把 AD-16 那行并入同一 owner 决定，同时给 autonomy allow 行的删改一条归属规则；③ §3 底线 6 的比较集改为“reachable 命中 ∪ entries 可达 ∪ 角色/过渡/agent 文件”，角色文件只在 `log` 一半减掉，删去“log 不许用 glob”改为“基线树上 log 的展开不得扩大”，并把底线 6 与那行 ignore 无关的 aid 改成两种模式都跑；④ §3 底线 7 的允许集加 `core.source`（缺失/null → 包常量），并补“无 `history` 时退役判定只 note”；⑤ §4 `--require-base` 要求检查返回结构化 `{base, degraded}`，garden 第一阈值改用 merge-base 或先把 `Garden:` 日志格式写进 core；⑥ §5 第 5 行要有 recorded 的行级输出，并补上 `codeExtensions`/`core.*`；⑦ §6 与 §7 第 3 阶段的“两段式规程文字”措辞对齐）
