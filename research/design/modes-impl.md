# 三种模式的实现方案（以 balanced 为主线）

owner 2026-12-02 批准了 [principle-agreed.md](principle-agreed.md) 第 6 节的 6 项（AD-20），并要求把 balanced 整理成完整的实现方案，排进总次序，等后续实现。本文是实现方案；设计依据按优先级是 [principle-agreed.md](principle-agreed.md)、[balanced-agreed.md](balanced-agreed.md)、[mode-agreed.md](mode-agreed.md)，冲突时前者为准。本文不再重述设计理由，只写做什么、改哪里、怎样算做完、按什么顺序合入。

balanced 不能单独落地：它和 delegated 共用 By 列、委托授权、底线与基线比较，又要求三种模式共有的维护机制先在。所以本文按总次序第 2、3 阶段写出 balanced 端到端能用所需的全部工作包，标明哪些是三种模式共有的、哪些只属于非 direct。

## 0. 做完的标准（端到端可观察）
1. 在终端里运行 `docaxioms init <dir>`：先出模式菜单，direct、balanced、delegated 三项，光标所在项下方显示解释与适用情况；选 balanced 后再问文档目录；结束语说明模式已写入、等 owner 的决定记下才生效。
2. 接入时 agent 记下一条 `By: owner` 的决定行，落点节收下 `{"set":"autonomy","now":"balanced"}`；此前 `check` 因底线 1 失败，此后通过。
3. balanced 下，agent 写一条 `By: agent (D-x)` 的行并在其落点收下一条放宽：`check` 失败。改由 `By: owner` 的行收下：通过。
4. 有可用基线 profile 时，balanced 下改宽一个预算而不登记：`check` 失败；direct 下同样的改动只出 aid。
5. 三种模式下，描述文档既没有代码 pin 也不在 codeToDocs 里，出连线 aid；代码提交满阈值，出 garden aid。
6. 从 balanced 切到 delegated、或退回 direct：本批没有新增 `By: owner` 行并取代旧委托行时失败。
7. 第 3 阶段末在 Dex 新副本上跑完 direct、balanced、delegated 三组对照并记数据。

## 1. 开工前提
- 合并顺序：#24（leftovers）→ guide-links → modes-plan；第 3 阶段的 core 改动依赖 AD-18（#24 里）。
- 总次序第 1 阶段做完：新副本能解析比较基线（本地裸仓库作 origin），direct 基线数据在手。
- 开工前要定的（第三节待决定）：第 8 项里“决策状态允许的转移”（第 2 阶段 3b 之前）；第 6 项待验收标记的写法、第 10 项 core 与模板的措辞、第 11 项模板升级与确认行（第 3 阶段开头）。

## 2. 第 2 阶段：三种模式共有，不改 `core/`
每个工作包一条分支，先写在旧代码上失败的测试；本仓库按 AD-7，新检查在自检里只作报告。

**W1 决策表解析模块。** 把 `src/check.mjs` 的 `decisionRows()` 抽到 src 下一个新的决策表模块（命名实现时定），`check`、`onboard`、`relaxations` 都从它取。返回每一格的文本，含可选的第 6 格（By）；无表头的回退分支同样；缺格与空格归一为同一个空值。测试：5 格表、6 格表、6 格表头下的 5 格行、格式化工具补出的空第 6 格、无表头旧表。

**W2 基线读取。** 一处读基线树：判路径在不在用 `git rev-parse --verify --quiet <rev>:./<path>`（退出码 0、1；1 而 stderr 非空仍抛）；读文件用 `git show`。基线 profile“可用”＝能解析、是对象、`profileProblems()` 为空；不可用时沿 `git log --format=%H <base> -- ./docaxioms.json` 往回找。基线分类照 mode-agreed 第 3 节：拿不到基线、首次接入、基线 profile 不可用、没有决策文件。测试：零提交、无远端、空远端、未 fetch、浅克隆、坏 JSON 进了 main、某版本删过 profile。

**W3 `check --require-base`。** 需要基线的检查逐项回报 degraded（base、原因，按 base 去重），任一非空即退出 1；没有一项时 PASS 并出 note。

**W4 决策表防改写（依赖图 3b）。** 按 id 配对比较基线与当前：问什么、决定什么两格不改（第 3 阶段起 By 格同样不改）；状态按第 8 项定下的转移演进；落点可改；基线有、当前没有的行失败。决策表 gate，日志 aid。

**W5 治理报告。** 只读的一段：放宽的规则、扩大的豁免（含新增 gonePaths、有基线时被删的 codeExtensions）、换掉的规范副本、改动的旧决策行；每行用 `from` 记基线值；`core.*` 只列出。

**W6 分界原则的共有检查**（principle-agreed 第 2 节第 3、8、9、10 条）：
- 连线 aid：有源码而 `codeExtensions` 为空；描述文档既没有代码 pin 也不在 codeToDocs（锚点 pin 随依赖图第 1 步并入）；排除集写死；没有候选源码时后半句出 note。
- N 的检出：`differences(T, 当前)` 减 `differences(T, 基线)`（canonical，同一个模板对象 T），三种模式都报，此阶段一律 aid。
- 未改动的基线旧行（含只改状态或落点的行）不认领本批新塞进落点的允许行：改 `recorded()`，出 note。
- 底线的“削弱看得见” aid：底线 2 相对基线（预算提高或删除、`budgets.exempt` 新增）；底线 4（覆盖集缩小、基线 log 文件移出、`init.docs` 变动）；底线 5（`history.base` 为 HEAD 或 @ 起点的表达式，git 且有提交时显式值解析不了）；底线 6（受保护集合 P、没有检查读取的 .md，照 mode-agreed 第 8 节实现注）；底线 7（core 相对基线异动、公理哈希变）；底线 8（`codeExtensions` 缩小、`ignore` 吞掉基线时覆盖的源码）。
- 测试每条至少一个真阳性、一个合法调整（迁移目录、源码退役）照报不失败、一个首次接入不把初值算变动。

**W7 在 Dex 副本上各报出一次。** 合入前每个新检查在真实项目上真的报出一次（总次序已定的要求）。

## 3. 第 3 阶段：三种模式的共同规程与模式权限、交互式 `init`
同一次发版；改 `core/` 的部分前进包版本，项目 `update` 一次后看到。

**W8 profile 的 `autonomy`。** `src/profile.mjs` 的 KINDS 加一个只认 `direct`、`balanced`、`delegated` 的类型，SCHEMA 加 `autonomy` 引用它（普通字符串会放过拼错）。模板不带这个键。`differences()` 在当前值为 balanced 或 delegated 时出 `{"set":"autonomy","now":<值>}`。

**W9 By 列与授权。**
- 解析 By：空或 `owner`（去首尾空白、不分大小写）是人；`agent (D-x)` 按 `decisions.id` 前缀解析；格式不对单独报；行比表头多格时报“表头没有 By 列”。
- 作用域：By 规则看基线或当前任一 ∈ {balanced, delegated}。
- 读时 gate：agent 行的 D-x 存在、不自指、By 为 owner；写时 gate：本批新增或改动的 agent 行引用当前模式的有效委托行；多于一条有效委托行报错。
- 允许行归属：agent 行只在 D-x 此刻 active 且是当前模式的有效委托行时参与；被 superseded 的行收下的允许行不计 recorded。
- 只改状态或落点的基线行按未改动行算；取代链门禁（`<id>` 是本批新增行；原行为 owner 或空 By 时 `<id>` 显式 `By: owner`）；以 `withdrawn` 开头的状态的门禁（agent 行要 D-x 仍有效；owner 或空 By 行要在括号里写明 owner 撤回）。
- `onboard` 另返回 `recordedLines`（每行带收下它的决定 id 与 By）。

**W10 底线 1–8 的禁令与同批规则（当前值 ∈ {balanced, delegated} 时 gate）。** 在 W6 的比较之上加模式判断：
- 底线 1：恰有一条 active、显式 `By: owner` 的行收下当前值的 autonomy 行，且全表没有别的 active 行收下别的 autonomy 行；首次接入也照判。
- 切换：基线值 ∈ {balanced, delegated} 且当前值不同时，本批新增 `By: owner` 行并取代基线的委托行。
- 底线 2–8 照 mode-agreed 第 3 节与 balanced-agreed 第 4 节；底线 5 按 Git 语法禁 HEAD 与 @ 起点的表达式，不误伤 `@topic`、`head`；缺省 `origin/main` 解析不了时普通 `check` 出 degraded note。
- balanced：active、By 为当前 balanced 委托下的 agent 行，落点收下任何允许行即失败（不依赖基线）。
- 同批规则：只对 agent 名下的放宽。

**W11 N 在非 direct 下升 gate。** 有可用基线 profile、当前值 ∈ {balanced, delegated} 时，N 中每行须被当前有效的确认收下（balanced 只认 `By: owner`；delegated 认 owner 或有效委托下的 agent）；含收紧后仍宽于模板的新值。存量 pending 照旧只报告。

**W12 交互式 `init`。**
- 依赖：`@inquirer/select` 4.x，锁大版本，选在 Node 22.0.0 上实测过的发行版。
- 流程（`bin/docaxioms.mjs` 的 init 分支）：先做写前拒绝（`initRefusal`、`--mode` 枚举、`--core`、已给的 `--docs`），再问模式、再问目录，收齐后进现有写入流程。
- 菜单：英文；direct、balanced、delegated，默认 direct；光标项的解释与适用情况显示在下方；选定后折叠成 `Mode: <m>`。`TERM=dumb` 改用编号列表加行输入；`theme` 固定可见的 `>`。
- 取消：两问的 Ctrl-C 都退出 130、EOF 非零，不写任何文件（现有目录问答 Ctrl-C 退出 13，一并改）。第一问清理完再建第二问。
- 旗标：`--mode`；给了哪个旗标跳过哪一问；`-d` 与 `--mode`、`--docs` 冲突报错（`-d --core` 照旧）；非终端无旗标取 direct 并打印怎样指定；`update --mode` 拒绝。
- 落盘：只写 `autonomy`（direct 不写）；结束语见 balanced-agreed 第 5 节。
- 测试：注入流为主（select 的第 2 个 context 参数）；矩阵见 balanced-agreed 第 5 节；另在 Node 22.0.0 与真实 Windows 终端上实测一次，结果记进实现提交。

**W13 共同维护规程与工具输出（三种模式）。**
- garden 阈值 aid 与 `Garden:` 行格式；没有 log、不在 git 或零提交时“提交数”一支降为 note。
- 新决定见于日志的 aid（没有 log 跳过，首次接入的存量决定不算）。
- 验收单第 5 行的工具输出（pending ∪ N）。

**W14 `core/`、模板与接入指南（第三节待决定第 10 项的一批）。**
- `core/GUIDE.md`：决策表说明的措辞、By 列、`autonomy` 三个值与底线、balanced 的三层边界（通用措辞，不提具体平台）、开工核对与交付清单、两段式状态、`Garden:` 行、AD-16 的新规则（非 direct 有基线时未登记的新差异失败；收紧到不宽于模板时不用重新确认）。写进现有二级节，不新增二级节（AD-18），禁词测试照过。
- `core/GARDEN.md`：阈值、只读会话与披露、`Garden:` 行。
- `templates/AGENTS.md`：首段后的条件句（非 direct 的必问清单；balanced 另写架构级停下问人与放宽归人）；可选的 owner 背景行写在委托决定的落点节。
- `templates/docs/decisions.md`：表头补第 6 格 By。
- `src/onboarding.md`：人已明确选了模式就照记 `By: owner` 的决定行与 autonomy 允许行，不重问；agent 自己传的 `--mode` 不算；授权补齐前 `check` 失败是预期；`init` 之后直接通过只对 direct 成立。
- 本仓库 `docs/decisions.md` 表头同步补第 6 格；`package.json` 前进版本。

**W15 钩子（balanced 与 delegated）。** 委托生效那一步由 agent 写受 git 跟踪的 pre-commit、pre-push 钩子并设 `core.hooksPath`；已有钩子或 hooksPath 指向别处时不动，验收单第 3 行写明。direct 只给示例。

**W16 6 行验收单与两段式交付（规程）。** 只在 balanced、delegated 用 6 行白话单；交付与验收两段的规程三种模式共有，direct 下人当场实跑可一步验收。收尾命令（deliver / accept）仍在依赖图第 5 步。

**W17 对照。** Dex 新副本上 direct（同一版工具重跑）、balanced、delegated 三组；记循环轮次、提问是否重复、架构是否被事后追认、是否滥记局部决定、交付是否被当成验收、有没有未授权的治理改动。

## 4. 合入顺序与复审
- 第 2 阶段：W1 → W2 → W3 → W4、W5、W6 → W7。W1、W2 是其余各包的基础。
- 第 3 阶段：W8 → W9 → W10、W11 → W12 → W13、W14、W15、W16 → W17。W14 作为一条 owner 决定（第 10 项）先定措辞再改。
- 每个工作包：独立分支，先写失败测试，codex 与 agy 复审到没有 P1，owner 说了才推送、开 PR、合并。

## 5. 风险与未定
- `@inquirer/select` 4.x 的依赖树与 Node 22.0.0：实现前实测；不合用时改用自写选择器，测试矩阵不变。
- Windows 终端的取消与重绘只能实测，注入测试代替不了。
- 底线 6 的临时 GIT_DIR 判定在只读沙盒或 partial clone 下失败时不排除任何路径（只会假红）。
- 本地无法证明作者（A6）：`By: owner` 与“owner 撤回”都是声明；控制点是远端的 `check --require-base` 与审阅。
