# 直管与委托两种模式：三方定稿（Claude、agy、Pi）

第三种模式 balanced 与交互式 init 的增改见 [balanced-agreed.md](balanced-agreed.md)；三种模式的分界原则见 [principle-agreed.md](principle-agreed.md)，与本文冲突时以它为准（例如第 4 节 garden 阈值 aid 改为三种模式都有）；§7 排期以 principle-agreed 第 5 节为准；实现方案见 [modes-impl.md](modes-impl.md)。

前提：owner 的新需求（2026-12-01）——除现在的直管模式（direct），再有一种委托模式（delegated）：人只提需求、验收成果，agent 承担技术与文档 owner 的职责；工具仍要保证文档不过时、不腐化、在合适的时候更新。

来源：[mode-brief1.md](mode-brief1.md) 到 [mode-brief20.md](mode-brief20.md)，两方各轮答复（agy-mode*、pi-mode*）。第 7 轮是合并稿，第 8 轮是定稿稿；第 9–19 轮逐条并入两方给出的失败输入，第 12 轮起两方没有方向分歧，只剩精确化；第 20–21 轮两方确认全文（第 21 轮 agy 一致，Pi 的唯一条件——写时 gate 的“改回”统一成“改动”——已照改）。下文只写定下的；被推翻的写法只留在各轮记录里（A4）。最后一节“实现注”是落地时照做的细节，不是设计取舍。

## 0. owner 已决定与发布
- 钩子（owner 2026-12-01；装法与直管一句已被 AD-26、AD-27、AD-28 取代：命令 `docaxioms hooks` 写进 git 自己的钩子目录，不设 `core.hooksPath`，见 modes-impl W18）：委托模式下允许 agent 安装钩子，但不覆盖已有的；直管模式维持“只给示例、不加安装命令”。钩子是本机便利，不是门禁：`core.hooksPath` 不进仓库、不进 CI，新克隆要重设；CI 的 `check --require-base` 才是硬门禁。
- 同一次发版一起发布：profile 的 `autonomy` 键（`direct` / `delegated`，缺省 `direct`）、GUIDE 的相关句子、`By` 列、`Garden:` 行格式。core 新句只描述规则，不引决策号、不提工具（禁词测试）；写进现有二级节，不新增二级节（AD-18）。本仓库的 core/ 是源：改 GUIDE、GARDEN 时前进 package.json 的版本；本仓库 docaxioms.json 只钉公理、不动。项目侧由 `docaxioms update` 一次重算 `core.files` 与 `core.version`。本仓库与模板的决策表表头、分隔行同时补第 6 格。

## 1. 角色
- core 条文里 `owner` 只指人；agent 写作 the agent acting under the owner's delegation。agent 的决定是委托决定 D-x 的一个应用，权威仍是那条 owner 决定（M1，公理不改）。
- 无论委托多宽都回到人（白话、带默认建议）：产品意图与 UI/UX；数据存哪、会不会丢、能否导出删除；联网、隐私、账号、付费、对外发布、不可逆操作；许可证与外部责任；治理本身（公理、core、模式与委托、底线）。判据是“会不会让 owner 对用户说过的话不再成立”，是散文判据，不做 gate；兜底是验收单第 4 行。
- 必问清单写进 `templates/AGENTS.md` 首段之后，写成条件句（只在委托下生效），只列问什么；委托生效时工具打印一次（拿不到基线时判断不了是否生效于本批，只出一行 note 指向清单；见 modes-impl W15）。

## 2. 模式与 `By` 列
- **进入委托**：profile 设 `"autonomy": "delegated"`，owner 用一条确认决定收下允许行 `{"set":"autonomy","now":"delegated"}`（模板没有这个键，行里不带 `template`；值为 `delegated` 时 `onboard` 把它列为 pending；GUIDE 写出这一行）。比对一律按 `canonical()`。
- **两套作用域**：底线（含底线 1）按**当前**有效值判，当前是 `delegated` 才跑（底线只收紧，不需要授权）；离开委托那一批当前是 `direct`，底线不跑。`By` 的规则按“基线或当前任一为 `delegated`”判，含进入委托的那一批。agent 的权限看确认：By 为 agent 的新行与放宽，要求 D-x 此刻 active、By 为 owner、落地节收着 autonomy 允许行；删掉那行，agent 的新行与放宽立即失效，底线不受影响。
- **离开委托**（有效值从 `delegated` 变成别的，缺省算 `direct`）：要求本批有一条新增的 `By: owner` 决定行；基线已有委托决定行时还须把它标 superseded。拿不到基线时普通 `check` 出 note，`--require-base` 下 FAIL。普通 `check` 不是控制点，只有 `--require-base` 是；没有远端的委托项目，这道 gate 挡不住，GUIDE 照实写。
- **By 列**：决策表可选的第 6 列，追加在 Landing 之后；行比表头少一格合法，等于空。空或 `owner` 是人；`agent (D-x)` 是 agent 依据委托决定 D-x 做的。By 记谁决定，不记谁敲：owner 口头决定、agent 落笔时写 `By: owner`。id 按 profile 的 `decisions.id` 前缀解析；`owner` 去首尾空白、不分大小写；不合格式的值单独报；某行格数比表头多时报“表头没有 By 列”。
- **直管项目**（两侧都是 `direct`）：5 格行与空 By 一律算 owner，不产生任何新发现；出现 By 为 agent 的行时，读时 gate 照样判：其 D-x 不存在、或 D-x 的 By 不是 owner 时报。
- **委托项目、有基线 profile**：新增或改动的行必须写 By。基线已有、本批没动的行，只收下它在基线树里同一块中已有的允许行（按该行在基线决策表里的 Landing 从基线树取）；新出现的允许行要由一条新增或改动、写了 By 的行收下，否则出 note 说明哪一行、被哪条基线行丢下、怎样改。基线里空 By 的旧行算 owner 行；autonomy 允许行与把 owner 行标 superseded，只认显式 `By: owner` 的行。
- **委托项目、没有基线 profile**（首次接入或拿不到基线）：分不出新旧行；空 By 的存量行照旧算 owner、它们收下的允许行照旧 recorded；缺 By 只进报告。必须显式写 `By: owner` 的只有两种：active 且收下 autonomy 允许行的行；把显式写了 `By: owner` 的行标 superseded 的行。已知边界：这一支里空 By 的存量行可以被 `By: agent` 的行取代（A6）。
- **gate**：读时（全表）By 为 agent 的行，其 D-x 存在、不自指、D-x 的 By 为 owner；写时（本批新增或改动的 agent 行，及 agent 名下的放宽）D-x 此刻有效；多于一条有效的委托行报错。被标 superseded 的行收下的允许行不再计 recorded（AD-16），该节不再被任何 active 行提到时回到 pending——agent 推翻一条存量行，不会静默继承它收着的豁免。agent 行只记跨会话约束后续实现、排除了合理备选的技术决定，第 3 列写选了什么、排除了什么、理由。agent 行“在日志出现”：aid。
- 撤回委托后，历史 agent 行保持合法，挂在它名下的放宽回到 pending（验收单第 5 行会变长，GUIDE 写明这是预期）。
- `By: owner` 是声明不是证明（A6）：本地挡不住有意冒充，靠远端审阅与验收单。
- 5 处措辞（`templates/docs/decisions.md:3`、`templates/docs/README.md:3`、`core/GUIDE.md:29`、本仓库 `docs/decisions.md:3` 与表头）、By 列、底线、AD-16 加上 agent 确认的规则，作为一条 owner 决定一起改。

## 3. 基线、底线、不变量、同批规则
**有没有基线**（全文共用一个口径）：基线 ref 是 `history.base`（缺省 `origin/main`）与 HEAD 的 merge-base（`resolveBase`），基线树按项目根相对化。
- `resolveBase` 的 `degraded` 非空（含无 git、零提交、缺远端、浅克隆而退回 HEAD）→ 拿不到基线。退回的 HEAD 不当基线用。
- 基线树里没有 docaxioms.json → 首次接入，对照模板，不计 degraded。
- 基线树里的 docaxioms.json 不可用（解析失败、不是对象或有 profile 问题）→ 往回找最近一份可用的版本当基线并出 note；一份都没有，只出 note、按没有基线 profile 处理，不退回模板、不计 degraded（坏 JSON 进了 main 时，修复它的 PR 仍能合入）。
- 基线 profile 里没设的键就是没设：豁免没设＝空集，上限没设＝基线没有上限。
- 基线树里没有决策文件、或解析不出行 → 基线的决定行集为空，不计 degraded；“这一行是基线已有的”此时按 id 在基线文件里字面出现判。

底线只在当前有效值为 `delegated` 时生效，direct 下放宽照旧由人用 AD-16 批准。有基线 profile 时对照基线 profile，首次接入对照模板；首次接入时，底线 6 的两半、底线 8、同批规则、不变量 A 只作报告。拿不到基线时，凡须与基线比的（底线 2、3、4、6、8、同批规则、不变量 A）都只作报告，并计一项 degraded；底线 1、5、7 照判。

1. 委托开关本身：只认显式 `By: owner`、未被 superseded 的 autonomy 决定行。
2. 阶段卡与 agent 文件预算的上限不得高于基线、不得删除；`budgets.exempt` 不得新增条目。
3. `pathExempt`、`codeDocExempt`、`decisions.citeExempt` 不得新设或改写，`garden.exempt` 不得新增条目。正则豁免改窄也算改写，会 FAIL：这是有意保守，等价判定做不到。底线 2、3 的放宽在委托下的出路：同一批由 owner 离开委托后再放宽，或在直管下按 AD-16 确认（GUIDE 写明）。
4. 角色键锁：card、decisions 的 file/id/landedSection、research、history 的 dir/banner/erratum 不许删改。`reachable`、`entries`、`pathPrefixes` 在基线树上的覆盖集不得缩小；基线原有的 log 文件不得移出 log。
5. `history.base` 必须能解析（浅克隆 merge-base 失败算不能），不许指向 HEAD 自身；固定提交允许。所以委托要求项目在 git 里，GUIDE 写明。
6. 受保护集合 P 的枚举两侧写死：基线一侧用 `git ls-tree -r -z <base>`，当前一侧用不跳 ignore 的 walk（§8），都不经 `ls-files` 与本机 exclude，所以 P 与机器无关、本批新建又被同批忽略的文件也在 P 里。P＝匹配 reachable 的 .md（基线与当前两份按检查实际用的有效值展开再取并集）∪ entries ∪ 角色文件 ∪ 过渡文件（基线与当前 `init.replaced` 的并集）∪ 任何目录的 AGENTS.md / CLAUDE.md（大小写不限），减去排除集。排除集＝基线 profile.ignore 已排除的路径 ∪ 按基线树里的 .gitignore 规则、基线时未跟踪且被忽略的路径；不认本机的 `.git/info/exclude` 与 `core.excludesFile`（同一提交在不同机器上结果相同；本机 exclude 里的目录要排除，就写进 .gitignore）；本批新加的忽略规则不进排除集。`ignore` 与 `.gitignore` 都不得命中 P：`.gitignore` 那半只判 git 判为忽略、检查读不到的文件（已跟踪的不算）。log 允许 glob，按展开判；新增的 log 文件若是基线树里已有的文件就不得命中 P，新建的文件进 log 不算。delegated 下是 gate，direct 下同一判据作 aid；“被排除、无检查读的 .md”一行 aid 两种模式都跑。
7. `core.dir`、`core.source` 锁定（`core.source` 从缺失或 null 变成包常量允许）；公理文件哈希不许变；`core.version` 存在且按 SemVer 不减（含预发布段）；其余 `core.files` 哈希与 `core.commit` 随版本前进同步变。
8. `ignore` 不得吃掉基线时被 `codeExtensions` 命中的代码路径；`codeExtensions` 不得缩小。

- 不变量 A（两种模式都开）：基线时的每份现行文档或记录，仍存在就仍在现行文档、记录或 history 里，不存在就已退役进 history（按路径判，豁免删根 CLAUDE.md）。profile 没有 history 时只出 note。`retire` 落地前作 aid，之后升 gate。
- 同批规则（只对 By: agent 的放宽）：放宽影响的路径（新值 × 基线树展开）与本批改或删的、基线已有的文件相交时失败；gonePaths 豁免，新增条目进治理报告与验收单第 5 行。
- 写明挡不住的：分两次提交先放宽、后改内容；本地无法证明作者（A6）；语义漂移只能被点名。承诺是“隐藏被挡住，漂移被点名”，不是“文档一定不过时”。

## 4. 时机
- 钩子（本条的写法已被 AD-28 取代，见第 0 节）：`init` 不写；委托生效那一步由 agent 写受 git 跟踪的 `.githooks/pre-commit`、`pre-push` 并设 `core.hooksPath`；已指向别处、`.git/hooks` 下已有同名钩子、或 `.githooks/pre-commit`、`pre-push` 已存在时不动，验收单第 3 行写“钩子没装：这个项目有自己的钩子”。
- `check --require-base` 只看能不能核对，不看检查是 gate 还是 aid：需要基线的检查（含离开委托的 gate、底线 4、6 自己解析的基线，与 aid 的 codeToDocs）即使没有对象也解析一次，逐项回报 `degraded`（哪个 base、原因；按 base 去重、顺序稳定，`codeToDocs[].base` 自成一项）；任一非空即 FAIL，一项都没有就 PASS 并出 note；退化同时进 notes，该行打 note。
- 开工核对与交付清单在 impact 落地前写降级路径（先用 codeToDocs 的 aid）。
- garden：（按 principle-agreed 第 2 节第 4 条，阈值 aid 三种模式都有；下面“只在有效 delegated”一语已被取代）只在有效 delegated 且到阈值时出 aid——日志最新一条 `Garden:` 行（没有则从第一个提交起）之后触及代码路径的提交数 ≥ 10，或当次 codeToDocs 报出的映射数 ≥ 3；不建状态文件。由一个新开的只读会话做，报告里写明是 agent 自己跑的。

## 5. 验收单与治理报告
- 验收单只在接入完成、一个需求做完请人验收、遇到必问边界、garden 发现代码违背人的决定时出；≤10 行（第 5 行里的条目不计）、无术语；写进日志当天条目，同时在对话里给出。6 行编号：1 做好了哪些需求；2 请你去试哪一处；3 哪些还没实跑确认（含钩子没装）；4 我替你定的、你能感觉到的事（≤3）；5 我放宽或改动了哪些检查（没有写“没有”）；6 需要你定的（≤3，带默认答案，没有写“没有”）。
- `onboard` 的 `relaxations()` 仍与模板比（AD-16 不变）：撤回委托后 agent 名下的放宽回 pending；没有远端时，未确认的放宽提交后仍在 pending。`onboard` 另返回 `recordedLines`（每行带收下它的决定 id 与该行的 By），`recorded` 结构不变。一行被多条决定行收下时，任一 By 为 agent 就算 agent 名下。
- 验收单第 5 行只印与 pending 同形状、能照抄进确认块的行：有基线 profile 时＝当前 pending ∪ 这一批需要重新确认的变化，后者是 `differences(模板, 当前)` 中 canonical 不在 `differences(模板, 基线)` 里的行（两侧用同一个模板对象；收紧但仍宽于模板的值也出一行新值，不叫“放宽”）；没有基线 profile 时＝当前 pending ∪ 当前 By 为 agent 名下生效的 recordedLines，并注明没有比较基线。按 `canonical()` 去重。
- 治理报告是只读的一段，不写成 `docaxioms-allow` 块、不用来抄进确认块；行用 `from` 记基线值（只在报告层，不改 `difference()`）。对照物按上面“有没有基线”的口径；拿不到基线时写“没有基线，看不出这一批改了什么”。`codeExtensions` 只在有基线时报被删掉的扩展（delegated 下另由底线 8 挡）；`core.*` 不进 pending，只在“列出、不按基线判”一节。

## 6. 交付与验收两段式
- 交付不等于关闭：交付时在阶段卡 Not verified 挂验收点，计划条目标为待验收，不删条目、不退役研究。人说“行了”：清 Not verified、删计划条目、研究退进 history（AD-13）、日志记“经 owner 验收通过”。没表态就提新需求：不阻塞，Not verified 积到 2–3 项时在验收单末尾问一句，沉默不算验收，不另建状态文件。
- 人说“这里不对”，按根因分三路：实现 bug（不加决定；修好则核对描述并补回归测试，修不完先把描述改回真实表现、计划加修复项）；补全意图（新增 By 为 owner 的决定，冲突的 agent 决定 superseded）；推翻旧需求（新增 owner 决定，旧的 superseded，重写描述）。
- 接入指南只写何时交付、何时验收；accept 的固定步序（先删计划条目、再退役研究）只在收尾命令里。`src/onboarding.md` 的 `docaxioms-allow` 例子块保留，仍是指南输出里第一个这样的块、仍是一行。

## 7. 排期
1. 收尾 Dex 直管试跑作基线（首轮已交付并抽检通过，见迭代方案）；补定义（只改文档），新副本跑 direct 记数据。
2. 保护层（两种模式都用，不依赖 autonomy；级别逐项写）：把决策表的解析抽成单独的模块；`check --require-base`（基线退化时退出 1）；不变量 A（aid）；基线已有 `core.version` 时不删、不降（aid；要求存在是第 3 阶段底线 7）；治理文件变更报告（只读，含 gonePaths、codeExtensions）；依赖图 3b（决策表 gate、日志 aid；实现前先定决策状态允许的转移；By 列不可改随第 3 阶段的 By 列同批补上）。本仓库按 AD-7 先只作报告。
3. 定待验收标记的写法（待决定第 6 项）；委托首版：autonomy 请求与生效、By 列与 gate（含新增 agent 行见于日志的 aid）、底线 1–8、同批规则、连线 aid（首版只认代码 pin，锚点 pin 随依赖图第 1 步并入）、garden 阈值 aid、钩子、验收单（含第 5 行工具输出）与两段式的规程文字、必问清单，与接入链收尾第 4 项同批；然后新副本 direct / delegated 对照，完成接入链收尾第 3 项。
4. 依赖图 0 → 1 → 2 → 7 → 6。
5. 依赖图 4（retire；不变量 A 升 gate）→ 5（收尾命令，deliver / accept 两段；首版只串已落地的 0–2、3b、4）→ 3（交付时同批接进收尾） → 8（By 字段随目录式决策保留）。

## 8. 实现注（第 12–19 轮两方给出，落地时照做）
- profile：KINDS 加一个只认 `direct`、`delegated` 的类型，SCHEMA 的 `autonomy` 引用它（写成普通字符串会放过拼错）；模板不带这个键，模板将来若带上，autonomy 的特判不再出。`differences()` 补 `autonomy`，只在当前有效值为 `delegated` 时出。
- 决策表：`decisionRows()` 返回第 6 格，无表头的回退分支同样；6 格表头下的 5 格行 `cells[5]` 不存在，按空读。
- 基线读取：判路径在不在基线树里用 `git rev-parse --verify --quiet <rev>:./<path>`（退出码 0、1；退出 1 而 stderr 非空仍抛，与 `commitOf` 同），不用 `git show` 或 `cat-file -e` 探存在（它们缺失时退出 128）；读文件用 `git show <base>:./<path>`。基线 profile“可用”＝能解析、是对象、`profileProblems()` 为空，通过后再过 `usableProfile()`。往回找用 `git log --format=%H <base> -- ./docaxioms.json`，逐版本按上法跳过不在树里的。
- id 字面匹配用 `(?<![\w-])<转义后的 id>(?![\w-])`，不用 `\b`（id 前缀可以是 `#`）；`src/relaxations.mjs` 的 mention 判据同步改。（2026-12-02 实现时沿用已有的 `citing()`，理由见 [modes-impl.md](modes-impl.md) W1。）
- `recorded()`：“基线行丢下新允许行”的 note 在读到落点节之后、跳过 moving 与不在 currentDocs 的落点之前判；先守住落点是 .md、是文件。
- 底线 6 的 git 判定：在仓库外的临时目录建临时 GIT_DIR（`git init --object-format=<仓库的格式>`），对象经 alternates 指向 `git rev-parse --git-common-dir` 下的 objects（兼容 worktree 与 submodule）；每个 base 一个新 index，`read-tree <base>`；工作树只放基线树里的 .gitignore 文件，这个临时库只判“基线 .gitignore 下未跟踪且被忽略”的一半；“基线 profile.ignore 已排除”的一半在 JS 里按基线 profile.ignore 用 `ignoredPath()` 的同一逻辑过滤（已跟踪、未跟踪都算，路径按项目根相对）；`core.excludesFile` 指向一个空临时文件（不用 /dev/null）；以临时工作树为 cwd 跑 `check-ignore`（`--stdin -z` 一次判，退出码 0、1），路径用仓库根相对（show-prefix 前缀），目录末尾带 `/`。`src/git.mjs` 的 `LOCAL` 会删掉 `GIT_DIR`、`GIT_INDEX_FILE`、`GIT_ALTERNATE_OBJECT_DIRECTORIES`，这类内部只读调用要显式放行。不碰仓库的 `.git/index`、`.git/worktrees`。这一步失败时按“不排除任何路径”跑并出 note（P 只会变大，只会假红）。
- P 当前一侧（含入口文件）的枚举用不跳 ignore 的 walk（有无 git 都是），跳 `.git`、`node_modules`、`.DS_Store`、符号链接，不进排除集里的目录；无 git 时收窄到 profile 点名的文件与项目文档目录树，只作报告。
- 排期：§0 引的 AD-18 在 #24 里，委托首版在它合入之后。
- 待定（与本设计无关的旧问题，落地前定）：模板升级而项目值没变时，`onboard` 的确认行因 `template` 字段变了转回 pending，与 AD-16“模板升级而该项没变，不用重新确认”不符（Pi 第 19 轮）。
