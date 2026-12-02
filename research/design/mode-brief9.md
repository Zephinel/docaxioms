调研第 9 轮：委托模式定稿确认（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief8.md（第 8 轮稿）、pi-mode8.md、agy-mode8.md（两方第 8 轮答复，都是“有条件一致”，条件都是精确化，没有方向分歧）。下面把两方第 8 轮的条件全部并入第 8 轮稿，只列改动；没列的按第 8 轮稿。请只核对这些改动是否准确、彼此是否冲突，回答“一致”或给出会失败的具体输入。

## §0 钩子
- 写明钩子是本机便利，不是门禁：`core.hooksPath` 不进仓库、不进 CI，新克隆要重设；CI 的 `check --require-base` 才是硬门禁（Pi）。
- 钩子文件必须被 git 跟踪（`git ls-files .githooks/pre-commit` 非空），否则视为没装，验收单第 3 行照实写（Pi）。
- 推翻迭代方案 :74 “不许自动装”这句指引（不是命令合同），本仓库记一条决定行，AD-6 摘要（Pi）。

## §1 角色
- 必问清单写进 templates/AGENTS.md，写成条件句（只在委托下生效），放在首段之后（不碰首段链接断言，test/docaxioms.test.mjs:640），只列“问什么”，不写解释（两方）。

## §2 By 列
- “模式切换＝新增 autonomy 行”指决策表的决定行；切回 direct 不需要 docaxioms-allow 行（agy）。
- 表头与列数一致性 gate：某行格数比表头多（GFM 会丢掉多出的格）时报“表头没有 By 列，这一格被丢弃”，并提示改成 6 列；AST 路径与无表头回退路径对 By 的读法必须一致（Pi）。
- `recorded()` 认 By：确认行的 By 为 agent 时，只有委托有效期内的、不在底线内的放宽才算 recorded；底线内的放宽一律 pending（Pi）。撤回委托后挂在 agent 名下的放宽回 pending，验收单第 5 行会变长，GUIDE 写一句说明这是预期（Pi）。
- 多于一条 active 的 autonomy 决定行：gate，报“两条委托行都有效，请把旧的一条标 superseded”（Pi）。
- By 全表读（不受 landedSection 限制）；空等于 owner，写死在 GUIDE；非法值（`agent`、`human`、多个 id）单独一条消息；悬空的 superseded 引用已有 `decision-unknown`，不重复实现（Pi）。

## §3 底线、不变量、同批、版本
- 底线 4：`reachable`、`entries`、`pathPrefixes` 用“覆盖集不得缩小”；`log` 方向相反——`log` 把文件排除在描述检查之外，所以“log 覆盖的文件集不得扩大”（Pi）。
- 底线 5：`history.base` 必须能解析，merge-base 失败（浅克隆）算解析不到；不许指向 HEAD 自身（`HEAD`、`@` 等）；固定提交允许（agy、Pi）。
- 底线 6：被比较的集合＝匹配 reachable 的文件，减去 profile 点名的角色文件（log 命中、decisions.file、card.file、research.dir 下、research.items）；枚举必须与 ignore 无关（`git ls-files --cached` ∪ 只跳过 .git 与 node_modules 的磁盘遍历），不能建在 `p.all` 上（被 ignore 的文件不在里面，会空转）（Pi）。另加一行 aid：盘上有、但被 ignore 或 .gitignore 排除、任何检查都不读的 .md，若接入前就在，按记录退役进 history（Pi，替代“init 记录 .md 集合”，已撤回）。
- 底线 7：锁 `core.dir`、`core.source`；委托下公理文件的哈希不许变（改公理回人）；`core.version` 存在且按 SemVer 不减；其余 `core.files` 哈希与 `core.commit` 随版本前进同步变（`docaxioms update` 合法），它们的内容已由 core 钉住检查逐字节锁死（两方）。第 2 阶段的通用检查：基线已有 `core.version` 时不许删、不许降；delegated 下与 onboard 中必须存在（agy：本仓库与 test/check.test.mjs:43 的夹具没有 version）。
- 首次接入（`<base>:docaxioms.json` 不存在）：底线 4 以模板默认设置在当前树上的覆盖集为参照；底线 8、同批规则、不变量 A 只报告不阻断，此时靠底线 6 与连线 aid（agy）。
- 同批规则保留为消费项目的 gate（两方一致）；受影响路径用“新值 × 基线树”展开，不用当前树（同一提交里删文件再加 ignore 也能抓到）（Pi）。
- 不变量 A：基线 profile 按仓库根的相对路径取（`git show <base>:<相对路径>/docaxioms.json`），解析失败出 note 不出 FAIL；退役判定用当前的 history.dir；init 改名的过渡仍由 onboard 的 transition-* 管，不另造（Pi）。
- 底线进 check 是新入口：只在有效 delegated 时读基线 profile 与基线树，direct 下不做这次 git 读（Pi）。

## §4 时机
- `--require-base` 的语义：拿基线做比较的检查（不变量 A、治理报告、同批、history、codeToDocs）任一退化或拿不到基线即失败，不只看 history.base（Pi）。
- garden 阈值：自日志最新 `Garden:` 行（没有则取接入提交）之后触及代码路径的提交数 ≥ 10，或当次运行 codeToDocs 的“映射文档没跟着改”条数 ≥ 3；都当次可算，不建状态文件（Pi）。

## §5 验收单
- 第 5 行定死：跑 onboard，抄它的 pending/recorded（check 目前不出这一段）（Pi）。

## §6 两段式
- accept 步序（先删计划条目、再退役研究）写成收尾命令里的固定步序，不写在散文里（Pi）。
- “定待决定第 6 项（待验收标记）”写成第 3 阶段的第一条显式任务（Pi）。

## §7 排期
- 第 2 阶段只做“差异 + 报告”（aid），底线语义留到第 3 阶段，避免半边实现被读成底线已生效；版本检查按 §3 底线 7 的允许集写（Pi）。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
