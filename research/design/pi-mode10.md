已读 `mode-brief10.md`、`mode-brief9.md`、`pi-mode9.md`、`agy-mode9.md`，并在 `main` 只读核对了相关源码/测试。未改任何文件。

先记核过的事实（下面表态的依据）：

- `manage.mjs:52` `CORE()`＝`core/` 下全部非点文件（GUIDE.md、GARDEN.md、AXIOMS.lock.md、LICENSE）；`:76-77` `version = packageVersion()`、`files` 逐文件哈希 → 改 GUIDE/GARDEN 必然改 `core.version`＋`files`。
- `profile.mjs:41-65` SCHEMA 无 `autonomy`；`:78-82` 未知键报 “is not a key docaxioms knows” 并被 `usableProfile` 丢掉；`update` 只重写 `profile.core`（`manage.mjs:73-79`、`:451`），不校验未知键。
- `relaxations.mjs:13-27` 对照物恒为模板（`templateProfile`）；`:161` `differences(template, p.profile)`；`:143-149`＋`:165-167` `recorded()` 用 `canonical(line)` 与差异对象的 **key 集合**比对。
- `check.mjs:69-79` `resolveBase`：无远端/无 `origin/main` → 退回 `base = HEAD` 且 `degraded` 非空。
- `templates/docaxioms.json`：`reachable "(^|/)docs/"`、`log "docs/log.md"`；`test/check.test.mjs:45` 夹具 `reachable "^docs/"`，`:319` 把 `log: ["docs/log.md","docs/journal/*.md"]` 列为 ALLOWED（“A log given as a glob is a log too”），`:321` 同类 `docs/log[1].md`。
- `bin:193-195` onboard 对 recorded 只打数量＋ids；`check` 结果项无 `degraded/base` 字段（`bin:46-58` 无 `--require-base`）。
- `check.test.mjs:758` core 文本禁词：`\bgit\b`、`https?:`、`\bAD-`、`\b[A-Z]{1,3}\d{2,}\b`、汉字等。

## §0 — 有条件同意

方向对（我复核了“必须带 `core.version` 前进”这条：GUIDE/GARDEN 都在 `CORE()` 里，改字＝改 `files` 哈希，消费项目只能靠 `update` 同步；`update` 对本项目副本被改过的会拒绝，`manage.mjs:434-436`，不会静默覆盖）。将来时也对（现在确无 `--require-base`）。

两条落笔条件：

1. **“等”要列全**，否则一次前进漏项。至少要含：新 profile 键 `autonomy` 及其取值（现在 SCHEMA 里没有，写进 `docaxioms.json` 会 FAIL 并被丢掉，`profile.mjs:78-82`）、`direct` 下底线不生效、撤回后放宽回 pending 那句。SCHEMA 加键必须与 core 文字同一版发布，否则 delegated 项目的 `check` 永远红在 “profile-invalid”。
2. **core 新文字避开禁词表**（`check.test.mjs:758`）。具体输入：新句写 `see AD-16`、`run git diff`、或引 `D-20` → 测试直接红。所以 By 列/委托只能描述规则，不能引决策号，也不能提 git。

## §2 — 有条件同意

同意的部分：删掉确认行 → agent 的新行与放宽失效、底线不受影响（`recorded()` 只筛 `active`，`relaxations()` 每次重算、无状态文件，与代码现状吻合）；`autonomy` 值作底线开关也不需授权（只收紧）。但要三处定死，否则会失败：

1. **autonomy 允许行的文本现在写不出来。** 依据：模板没有 `autonomy` 键（`templates/docaxioms.json` 全文），任何 `difference()` 的 `template` 会被 `JSON.stringify` 省掉 → canonical 行是 `{"now":"delegated","set":"autonomy"}`。具体输入：owner 照第 9 轮稿抄 `{"set":"autonomy","template":"direct","now":"delegated"}` → key 集合多一个 `template` → `canonical` 不等（`relaxations.mjs:143-149`、`:165-167`）→ 永远不算 recorded → 委托永远无效，agent 行全 FAIL，而 onboard 的 pending 里还一直列着这一行。修法：写死差异构造（`allowed("autonomy","delegated")`，或 `difference("autonomy","direct","delegated")` 并把该行原样写进 brief/GUIDE），别让 owner 自造。
2. **模式 gate 按 `base..HEAD` 会静默放过两个输入。** 输入 A：无远端仓库（或 `origin/main` 不存在）已 delegated，agent 把 `"autonomy": "direct"` 落盘 —— `resolveBase` 退回 `base = HEAD`（`check.mjs:69-79`），`base..HEAD` 为空 → 找不到 superseded 行 → gate 不成立 → 底线 1–8 全关。输入 B：有远端但改动未提交（人手动跑 `check`/钩子未跑时，工作树已读为新值，`base..HEAD` 里看不到）。修法：判据改成“**base 的 profile 与工作树 profile 比**”，且 `degraded` 非空时按 FAIL（这是越权方向，退化不能放行）。
3. **“确认行”一词语义冲突。** AD-16（`docs/decisions.md:21`）与 `#confirmed`（`research/迭代方案.md:114`）把“确认”定义为 active 决定＋落地节抄下那些行；§2 第三句的“autonomy 确认行”指 `{"set":…}` 那行 JSON。具体输入：一条 `By: agent (D-20)` 的决定 D-21，其落地节放着底线内放宽 `{"set":"card.maxLines","now":200}` —— 按 AD-16 是 recorded，按 §2 应 pending。修法：两个词分开写（“确认**决定**” / “允许**行**”），并随同一条 owner 决定改 AD-16 与 `#confirmed` 两处。

## §3 — 有条件同意

底线 4 的 `log` 反方向：同意，agy 两个输入都修掉了（根 `CHANGELOG.md` 进 `log` 不会命中 P；把 `docs/log.md` 从 `log` 删掉＝“移出” → FAIL）。底线 7 加 `core.source`（缺失/null → 包常量）与“无 `history` 只出 note”：同意，且 `manage.mjs:73-79` 确认 `update` 恒写常量，这是唯一合法变化。

底线 6 的改写仍有会失败的具体输入：

1. **`log` 那一半会误杀已测能力。** 输入：`log: ["docs/log.md","docs/journal/*.md"]` 且新建 `docs/journal/a.md` —— 就是 `test/check.test.mjs:319` 的 ALLOWED 用例（该夹具 `reachable "^docs/"`，模板 `(^|/)docs/`）→ 新文件匹配 `reachable` → 在 P 里 → “新增 log 项不得命中 P” → delegated 下 FAIL。同类：`:321` 的 `docs/log[1].md`。即模板项目把日志切成按月目录，加第一个文件就红。修法：`log` 一半的 P 只算**基线树里已存在的文件**（`git ls-tree -r <base>`，首次接入取模板树）；新文件不算。这样 agy 的 `docs/architecture.md`（基线已存在的描述文档）仍被精准拦死。
2. **P 里 `AGENTS.md / CLAUDE.md` 的深度没定，且与同批规则相撞。** 输入：`ignore: ["vendor/"]`，基线树无 `vendor/`，接入后新增 `vendor/pkg/AGENTS.md` —— 第 8 轮同批规则明确“新增 vendor 同 PR 加 ignore 放行”，但若 P 按“任意深度任意大小写”就 FAIL。反向输入：`ignore: ["services/api/"]` 且有嵌套入口 `services/api/AGENTS.md`；该入口其实已被 `entries ∈ P` 覆盖。修法：写成“**仓库根**的 `AGENTS.md` / `CLAUDE.md`，大小写不限”。
3. 残余（不是本轮新引入，但被这次改写落定）：P 用**当前** `reachable`，底线 4 只在**基线树**上判覆盖。输入：`"reachable": "(^|/)docs/(?!new\\.md)"` ＋ `"ignore": ["docs/new.md"]`，而 `docs/new.md` 是接入后新增（基线树没有）→ 两条都过，新文档不被任何检查读，也不落进 aid（aid 只判“接入前就在”的盘上 .md）。建议：P 取“base ∪ 当前 `reachable`”的并集。
4. 提醒（别被这次改写吃掉）：第 8 轮底线 4 的角色键锁（`card`、`decisions.file/id/landedSection`、`research`、`history.*`）必须保留 —— 它们是唯一挡 `decisions.file` 改指的手段；`decisions.file` 一旦可改，P 自己会漂。

## §4 — 有条件同意

1. **`--require-base` 只看 `{base, degraded}`：同意方向，但要定“没有带基线的检查”这一格。** 输入：本仓库 profile 无 `history`、无 `codeToDocs`、无 `research` → 没有一项会返回 `{base}`。若实现成“至少一项未退化”就永远失败；若实现成“任一项退化才失败”，那 `history` 键缺失这条（`check.mjs:240-277` 里 `checked: 0` 且无 note）永远不触发，门禁对“拿不到基线”形同虚设。修法：需要基线的检查即使没有对象也必须跑一次 `resolveBase` 并回报；规则写成“任一带基线检查 `degraded` 非空 → FAIL；一项都没有 → PASS 并 note”。
2. **garden 锚点换成“第一个提交”：同意**（`git rev-list --max-parents=0 HEAD` 可算），且自洽：`log` 原有文件进 P，`ignore` 不可能把它们藏掉，所以 `Garden:` 行不会被 ignore 隐去。只是 `Garden:` 的格式写进 `core/GARDEN.md` 同样受 §0 的禁词与版本前进约束。

## §5 — 有条件同意（本轮最大问题）

1. **“治理报告与第 5 行列的来源一致”现在做不到。** `relaxations()` 恒与**模板**比（`relaxations.mjs:13-27`、`:161`），而治理报告按第 9 轮 §4 的清单是**与基线比**（不变量 A、治理报告、同批、history、codeToDocs）。输入 A：基线里早就有 `ignore: ["legacy/"]`（D-7 已合并）→ onboard 每次都把它算 recorded → 第 5 行永远列一条“我放宽了 legacy/”，治理报告这一批为空。输入 B：撤回委托后（现在时读法），12 项历史放宽全回 pending → 第 5 行每次列 12 项，owner 分不出本次新增。修法：`relaxations()` 收一个对照 profile（有 base 用 base profile，首次接入才用模板），onboard／治理报告／第 5 行共用；同时补 `differences()` 缺的键（`codeExtensions`、`core.*`、`autonomy`）。
2. **recorded 逐行输出：可行**（`recorded().lines` 已是 canonical 行 → ids，`relaxations.mjs:143-149`；`bin:193-195` 改打印即可）。同意。

## §6 / §7 — 同意（一条措辞）

第 3 阶段“验收清单文字＋一句指向收尾命令”、第 5 阶段把步序搬进命令 —— 同意，第 7 轮 §6 的“这部分写进接入指南与入口模板”按此读。但要写清：**接入指南只留“何时交付/何时验收”，步序只在命令里**（`src/onboarding.md:7` 已经在讲机械验收何时算过），否则 §6“不写在散文里”与第 7 轮 §6“写进接入指南”又对撞。

## 会失败的具体输入（按严重度）

1. `log: ["docs/log.md","docs/journal/*.md"]` ＋ 新建 `docs/journal/a.md`（delegated）→ 底线 6 判红，正是 `test/check.test.mjs:319` 的 ALLOWED。
2. 照 brief 抄 `{"set":"autonomy","template":"direct","now":"delegated"}` → 永不 recorded（canonical key 集合不等）→ 委托永远无效。
3. 无远端仓库，agent 把 `"autonomy": "direct"` 落盘 → `base..HEAD` 为空 → 模式 gate 静默放行，底线全关。
4. 已有基线的老放宽（如 `ignore: ["legacy/"]`）→ 第 5 行每次列一条，治理报告为 0，两处“来源一致”不成立。
5. `ignore: ["vendor/"]` ＋ 新增 `vendor/pkg/AGENTS.md` → 同批规则放行、底线 6 判红（P 的 AGENTS.md 深度未定）。
6. `"ignore": ["docs/new.md"]` ＋ `"reachable": "(^|/)docs/(?!new\\.md)"`（new.md 为接入后新增）→ 两条底线都过，文档脱离全部检查。
7. 本仓库（无 history/codeToDocs）跑 `--require-base` → 没有一项返回 `{base}`，规则未定即无法实现。
8. 新 GUIDE 文字引 `AD-16` / 写 `git` ＋ 汉字 → `test/check.test.mjs:758` 红。

结论：有条件一致（条件：① §2 写死 autonomy 允许行的 canonical 文本，并把模式 gate 改为“base 的 profile vs 工作树 profile”、`degraded` 非空即 FAIL；② §2 把“确认决定”与“允许行”两个词分开，同一条 owner 决定改 AD-16 与 `#confirmed`；③ §3 底线 6 的 `log` 一半只对基线树里已存在的文件判 P，P 的 `AGENTS.md/CLAUDE.md` 限定仓库根，并保留第 8 轮的角色键锁；④ §3 建议 P 取 base ∪ 当前 reachable；⑤ §4 `--require-base` 定义“无带基线检查 = PASS + note”，history 缺键也要跑 resolveBase；⑥ §5 让 onboard/治理报告/第 5 行共用 base 对照 profile（首次接入才用模板），并补 `codeExtensions`/`core.*`/`autonomy` 进 `differences()`；⑦ §0 的“等”列全（`autonomy` 进 SCHEMA 与 GUIDE profile 节），core 新文字避开禁词表；⑧ §6 写清接入指南只留“何时”、步序只在命令）
