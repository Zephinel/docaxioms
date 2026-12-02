# 第三种模式 balanced 与交互式 init：三方定稿（Claude、codex、agy）

前提：owner 的新需求（2026-12-02）——在直管（direct）与委托（delegated）之间再加一种 balanced：人有工程老本（基本概念、架构知识），但进入不熟的技术栈（跨平台、全栈），很多技术决定要 agent 辅助；`init` 改为交互式，先选模式（列出三种，光标所在项显示详细解释与适用情况），再问文档目录，其余按需再加。

来源：[bal-brief1.md](bal-brief1.md) 到 [bal-brief4.md](bal-brief4.md)，两方各轮答复（codex-bal*、agy-bal*）。第 1 轮各自出方案，第 2 轮合并并列出 5 处分歧，第 3 轮两方有条件一致，第 4 轮核对 agy 的两处条件（codex 补了合法分支名不误伤）。本文只写对 [mode-agreed.md](mode-agreed.md) 的增改；没提到的条文照旧，其中写 delegated（或“委托项目”）的地方，除下文另说的，按该条的作用域读：By 与决策表的规则看基线或当前任一 ∈ {balanced, delegated}（含退回 direct 的那一批）；其余条文（底线、时机、`differences()` 等）看当前值 ∈ {balanced, delegated}。mode-agreed §7 排期的第 3 阶段以本文第 6 节为准。

## 0. 待 owner 拍板
已被 [principle-agreed.md](principle-agreed.md) 第 6 节的 6 项取代（前 5 项不变，加第 6 项），owner 2026-12-02 六项都同意（AD-20）；下面保留原文。

1. 新增 balanced 及下面第 1 节的三层边界（架构级按替换成本判）。推荐：同意。
2. balanced 复用 delegated 的全部保护（By 列与 gate、底线 1–8、同批规则、garden 与连线 aid、两段式交付验收、治理报告）；By 为 agent 的行不得确认任何放宽。推荐：同意。
3. 两种非 direct 模式下、有可用基线 profile 时，新增而未登记的模板差异让 check 失败，包括收紧后仍宽于模板的新值（第 3 节）。这改变 AD-16 “待确认不失败”的退出行为，需要一条新决定，接入指南同步；迭代方案 AD-16 落点那句“收紧设置……都不用”同时写准为“收紧到不宽于模板时不用”。推荐：同意。
4. 交互式 `init`：先选模式再问目录；`init` 只写 profile；加 `@inquirer/select` 4.x 依赖（第 4 节）。推荐：同意。
5. 钩子安装授权（owner 2026-12-01 只批了 delegated）扩到 balanced：委托生效后安装，不覆盖已有。推荐：同意。不扩时 balanced 不装钩子，验收单第 3 行不提钩子，其余条文不依赖钩子。

## 1. balanced 的语义
- `autonomy` 取三值 `direct | balanced | delegated`，缺省 direct，模板不带该键；不加范围参数（拆键会造出“审架构却许 agent 放宽”一类无意义组合）。校验按合法枚举集合，不用“不等于 direct”放过拼错的值。
- 三层：
  1. 必问清单（mode-agreed §1）与架构级技术决定：事前停下问人，记 `By: owner`。架构级按影响与替换成本判，不按话题名词或改动规模：推翻它要跨模块重写、迁移持久化数据、改外部或跨模块契约、换核心运行时、框架或构建链、引入或替换生产运行时依赖、改目标平台或最低系统门槛，或推翻一条 owner 决定。多次小提交按累计结果判。
  2. 已定方向内、会约束后续会话的工程约定：agent 定，记 `By: agent (D-x)`，进验收单第 4 行。
  3. 单处局部实现：不进决策表。
- 问人的方式：人一次批准“方向及范围”，agent 在范围内连续做；给一个推荐加真正可行的备选（最多 3 个，不硬凑）；用人懂的概念讲，类比不掩盖关键差异；人听不懂不算默许，缩小问题或补证据。
- 文档家务：不放宽检查的日常维护（写、拆描述，修失真，pin，退役明显已完结的旧文档，维护阶段卡与日志）归 agent；放宽检查、把旧文档里的隐含约束升格为决定行，归人。
- `templates/AGENTS.md` 首段后的条件句与模式生效时的单次打印，在 balanced 下同时写架构级停下问人与放宽归人（冷启动会话只读入口，A3）。
- owner 背景：core 只写通用规则（用通用架构概念讲取舍，不预设读者熟悉目标栈）；项目可在委托决定的落点节写一行 owner 的技术背景，冷启动会话能读到（A3）；平台类比不进 core。
- 验收单仍 6 行：第 4 行写“我替你定的实现选择及影响”；架构问题在实现之前问，不等交付；事前停下时第 6 行每题可展开（每题 ≤8 行、最多 3 题），交付验收单仍 ≤10 行。

## 2. 作用域、切换与允许行归属
- 底线的作用域＝当前值 ∈ {balanced, delegated}；By 规则的作用域＝基线或当前任一 ∈ {balanced, delegated}。
- 底线 1：当前恰有一条 active、显式 `By: owner` 的行收下 `{"set":"autonomy","now":<当前值>}`（canonical 精确匹配：owner 只批了 balanced，agent 把值改成 delegated 当场 FAIL），且全表不得另有 active 行收下别的 autonomy 允许行（首次接入时同样判）。底线 1 全程照判，首次接入也不降为报告（降了，缺授权的首个 PR 能合入 main，下一个 PR 才 FAIL）。
- 切换：基线值 ∈ {balanced, delegated} 且当前值不同（含 balanced 与 delegated 互换、退回 direct）时，本批新增 `By: owner` 行，并把基线的委托行标 superseded。写时 gate：本批新增或改动的 agent 行引用的 D-x 必须是当前模式的有效委托行。只改状态（按合法转移）或落点的基线行，在 By 校验与允许行归属里都按“未改动的旧行”算：保留原来的 By 与引用，不要求重新取得当前委托，也不要求补 By；只认领它的基线 Landing 在基线树里原有的允许行，本批新出现的允许行（含第 3 节的 N）只能由本批新增的 active 行收下（治理报告照列这些状态与落点变化）。约束落在配对的新增行上，有基线决策表时写成门禁：基线行新标为 `superseded by <id>` 或 `partly superseded (… by <id>)` 时，`<id>` 须是本批新增的行（不要求它此刻仍 active：本批内 D-1 由 D-2 取代、D-2 再由 D-3 取代是合法的取代链）；原行是显式 `By: owner` 或空 By 时，`<id>` 须显式 `By: owner`。基线行新标为以 `withdrawn` 开头的状态（含不带括号的 `withdrawn`，没有取代行）时：原行是 `By: agent (D-x)` 的，D-x 须此刻仍是当前模式的有效委托行，否则只能由新增行取代；原行是 owner 或空 By 的，须带括号并写明是 owner 撤回（如 `withdrawn (2026-12-02, by owner: …)`，同样是声明不是证明）。旧委托期的 agent 行、空 By 的旧行因此都能被合法取代。
- 允许行归属：一条 `By: agent (D-x)` 行只在 D-x 此刻 active 且是当前模式的有效委托行时，才参与允许行的归属（recorded 与“agent 名下”）。D-x 被 superseded 后，它的历史 agent 行只是证据：不计有效 recorded，不触发下一条的 FAIL，owner 在同一节新增 `By: owner` 行重新确认时也不再让它算 agent 名下。不改写旧 By，不要求删旧允许块。delegated 切到 balanced 后，旧 agent 名下的放宽回到 pending。
- balanced 下的放宽权：存在 active、By 为 `agent (D-x)` 且 D-x 是当前 balanced 有效委托行的行，其落点节收下了允许行，即 FAIL。这条不依赖基线，首次接入与本地无基线时也判；放宽只能由 `By: owner` 的行收下。底线 2、3 的放宽出路同 delegated（owner 同批切回 direct 后按 AD-16）。

## 3. 新增未登记的差异
- N＝`differences(T, 当前)` 减去 `differences(T, 基线)`，按 canonical 比较，两侧用同一个模板对象 T。有可用基线 profile、当前值 ∈ {balanced, delegated} 时，N 中每行都须被当前有效的确认收下：balanced 只认 `By: owner`；delegated 认 owner，或当前有效委托下的 agent。按第 2 节的有效归属判：未改动的旧行不认领本批新塞进它落点的允许行。收下后仍过底线与同批规则。
- 收紧后仍宽于模板的新值也在 N 里，要重新确认（AD-16：值变了就重新确认）；收紧到模板值的不在 N 里。
- 不把存量 pending 升成 FAIL：原有的 pending、撤回授权后回到 pending 的行照旧只报告。首次接入、基线没有可用旧版本时只报告；拿不到基线时明说算不出 N，计一项 degraded（`--require-base` FAIL）。验收单第 5 行仍是 pending ∪ N。
- 底线 4 加锁：有可用基线 profile 时，`init.docs` 须与基线 profile 一致，不得增、删、改（它决定模板参照系）；首次接入时 `init` 写下的 `init.docs` 不算新增。
- 保证范围照实写：有基线时，新增的模板差异不能不登记就通过；不追溯存量 pending；`By: owner` 是声明不是证明（A6）。

## 4. 底线 5 与新仓库
- 不在 git 仓库：非 direct 下 FAIL。
- `history.base` 是以伪引用 `HEAD` 或它的缩写 `@` 为起点的修订表达式时 FAIL：`HEAD`、`refs/HEAD`，或 `HEAD` 后接 `~`、`^`、`@{`；单独的 `@`，或 `@` 后接 `~`、`^`、`{`。区分大小写；按 Git 语法判，不按字符前缀，合法分支名（如 `@topic`、`head`）不误伤。理由：`HEAD~1` 能解析、有 merge-base，一个 PR 两个提交时会遮住第一个提交。不按“解析后提交等于 HEAD”判：干净 main 与合并后 main 上的 CI 正常相等。
- `history.base` 是缺省 `origin/main` 而它不存在或求不出 merge-base（零提交、无 origin、空远端、未 fetch、浅克隆）：普通 check 出 degraded note，`--require-base` FAIL。显式改离缺省值时，ref 与 merge-base 都须可用，否则 FAIL。git 本身执行出错照报错。固定提交允许。

## 5. 交互式 init
- 顺序：先写前拒绝（`initRefusal`、`--mode` 的枚举、`--core`、已给的 `--docs`），再提问，所有答案收齐、预检通过后才进现有的写入流程；取消或参数错误时不写任何文件。
- 第一问选模式：英文界面；direct、balanced、delegated 顺序，默认高亮 direct；上下键移动、回车确定，光标项的解释与适用情况显示在列表下方；选定后折叠成一行 `Mode: <m>`。解释写清：谁定技术方向、agent 做什么、什么总回到人、适合谁；非 direct 两项另说明需要可核对的 Git 比较基线、保护底线不能由 agent 放宽；balanced 另说明其余放宽也须 owner 确认。
- 第二问文档目录：保持现有自由输入，问句说明这是 init 新建结构的位置，不是自动搬走旧文档。
- 选择器用 `@inquirer/select` 4.x（锁大版本，选在 Node 22.0.0 上实测过的发行版；顶层 engines 不代替依赖树与实测）。调用侧：`TERM=dumb` 不进选择器，改用编号列表加行输入；`theme` 固定可见的 `>` 光标，NO_COLOR 由库处理；捕获它的取消错误：Ctrl-C 退出 130、EOF 非零，都不进第二问。第二问的 readline 同样显式处理 Ctrl-C 与 EOF（现有目录问答收到 Ctrl-C 退出 13）。第一问清理完再建第二问。
- 旗标：`--mode <direct|balanced|delegated>`；终端下给了哪个旗标就跳过哪一问；`-d`＝direct 加 docs、不提问，与 `--mode`、`--docs` 同用报冲突（`-d --core` 照旧允许）；非终端且没给旗标取 direct，并打印一句怎样指定；`update --mode` 拒绝。agent 只在 owner 明确说了模式时才传非 direct 的 `--mode`。
- 落盘：只写 profile 的 `autonomy`（direct 不写键）；不代写 owner 决定行、不动决策表、不装钩子。选非 direct 时结束语不印“run: … check”，改印：模式已写进 docaxioms.json，等一条 owner 决定记下它才生效，接入指南说怎样做。授权补齐前 check 因底线 1 失败是预期，接入指南写明；缺有效授权时 agent 不得据此新增委托决定、确认放宽或装钩子。
- 接入指南：本次会话里人已明确选了模式（含刚在交互式 init 里选的），agent 照记一条 `By: owner` 的决定行与 autonomy 允许行，不再重问；只有 agent 自己传的 `--mode` 不算人的选择。迭代方案里“init 之后 onboard 应当直接通过”只对 direct（无改名文件）成立。
- 测试：注入流为主（选择器的第 2 个 context 参数），不为菜单加原生 PTY 依赖：提问顺序、旗标优先级、默认值、非法模式、非终端不等待输入；移动时解释切换、回车返回值、`\r\n` 同块与分块输入不误答第二问、两问各自 Ctrl-C 与 EOF、窄窗口、resize、NO_COLOR、`TERM=dumb`；三种模式的落盘、旧决策逐字保留、冲突预检与失败回滚。实现时另在 Node 22.0.0 与真实 Windows 终端上实测。

## 6. 排期
- 并入总次序第 3 阶段，改称“多模式首版与交互式 init”，与 delegated 同一次发版：两者改的是同一批文件，消费项目 `update` 一次。不先发一个能选 balanced、却没有它的授权与检查的菜单；目录那一问已是交互式，不单独先改。
- 第 3 阶段末的对照扩为 direct、balanced、delegated 三组（direct 复用第 1 阶段的数据），另记：架构是否被事后追认、提问是否重复、是否滥记局部决定、交付是否被当成验收、agent 有没有未授权的治理改动。
