调研第 2 轮：balanced 与交互式 init（只读，不改仓库文件）。

同目录：bal-brief1.md（第 1 轮题目）、codex-bal1.md、agy-bal1.md（两方第 1 轮答复）。请先读两方答复，再核对下面的合并稿：同意，或给出会失败的具体输入。重点是“分歧”一节，请对每个分歧给出取舍和理由。

## 已一致（两方第 1 轮相同或可直接合并）
1. 机制：`autonomy` 取三值 `direct | balanced | delegated`，缺省 direct，模板不带该键；不加范围参数。校验用合法枚举集合，不用 `!== "direct"` 放过拼错的值。
2. 三层：(a) 必问清单（§1）与架构级技术决定 → 事前问人，记 `By: owner`；(b) 已定方向内、会约束后续会话的工程约定 → agent 定，记 `By: agent (D-x)`，进验收单第 4 行；(c) 单处局部实现 → 不进决策表。架构级的判据按影响/替换成本，不按话题名词或改动规模：推翻它要跨模块重写、迁移持久化数据、改外部或跨模块契约、换核心运行时/框架/构建链、引入或替换生产运行时依赖、改目标平台或最低系统门槛，或推翻一条 owner 决定。拆成多次小提交按累计结果判。人一次批准“方向及范围”，agent 在范围内连续做；给一个推荐加真正可行的备选（2–3 个为上限，不硬凑）；用人懂的概念讲，但类比不掩盖关键差异。
3. 文档家务：不放宽检查的日常文档维护（写/拆描述、修失真、pin、退役明显已完结的旧文档、维护阶段卡与日志）在 balanced 下归 agent；放宽检查、把旧文档里的隐含约束升格为决定行，归人。
4. owner 背景：core 只写通用规则（用通用架构概念讲取舍、不预设读者熟悉目标栈）；项目可在委托决定的落点节写一行 owner 背景（例如熟悉什么、不熟什么），冷启动会话可读到（A3）；平台类比不进 core。
5. By 列、读时/写时 gate、底线 1–8、同批规则、garden 阈值 aid、连线 aid、两段式交付验收、治理报告：balanced 与 delegated 相同。底线的作用域＝当前值 ∈ {balanced, delegated}；By 规则作用域＝基线或当前任一 ∈ {balanced, delegated}。
6. 放宽权：balanced 下 By 为 agent 的行收下任何允许行即 FAIL（不只是底线覆盖的那些）；底线 2、3 的放宽出路同 delegated（owner 同批切回 direct 后按 AD-16）。
7. 切换：底线 1 要求当前恰有一条 active、显式 `By: owner` 的行收下 `{"set":"autonomy","now":<当前值>}`（canonical 精确匹配，owner 只批了 balanced 时 agent 改成 delegated 当场 FAIL）。基线值 ∈ {balanced, delegated} 且当前值不同（含 balanced ↔ delegated、退回 direct）时，本批新增 `By: owner` 行并把基线的委托行标 superseded。写时 gate：本批新增或改动的 agent 行引用的 D-x 必须是当前模式的有效委托行。delegated → balanced 后历史 agent 行仍合法，旧 agent 名下的放宽回 pending。
8. 验收单 6 行不变：第 4 行“我替你定的实现选择及影响”，架构问题在实现之前就问（事前停下），不等到交付；事前停下时第 6 行的选项可按每题展开（每题 ≤8 行、最多 3 题），交付验收单仍 ≤10 行。
9. 交互：英文界面；先问模式（direct、balanced、delegated 顺序，默认高亮 direct；上下键移动、回车确定，光标项的解释与适用情况显示在列表下方；选定后折叠成一行 `Mode: balanced`），再问文档目录（保持现有自由输入，问句说明这是 init 新建结构的位置）。`NO_COLOR` 下用可见的 `>` 标记；`TERM=dumb` 降级为编号列表加行输入；Ctrl-C 退出 130、EOF 非零，都不写任何文件；所有答案收齐、预检通过后才进现有写入流程。写前拒绝（`initRefusal`、`--mode` 枚举、`--core`、已给的 `--docs`）在提问之前。
10. 旗标：`--mode <direct|balanced|delegated>`；TTY 下给了哪个旗标就跳过哪一问；`-d`＝direct + docs、不提问，与 `--mode`、`--docs` 同用报冲突（`-d --core` 照旧允许）；非 TTY 无旗标取 direct 并打印一句怎样指定；`update --mode` 拒绝。规程写明：agent 只在 owner 明确说了模式时才传非 direct 的 `--mode`。
11. 排期：并入总次序第 3 阶段（改称“多模式首版与交互式 init”），同一次发版；对照扩为 direct / balanced / delegated 三组，记录架构是否被事后追认、提问是否重复、是否滥记局部决定、交付是否被当成验收。

## 分歧（请逐条表态）
D1. 选择器：codex 推荐 `@inquirer/select`（description 正好对应需求，Ctrl-C、raw mode、resize 由库处理）；agy 推荐自写 node:readline（零依赖，但要自己处理折行重绘、resize、raw mode 清理、Windows `\r\n` 吞掉第二问等）。核对：`@inquirer/select` 4.x（如 4.3.4）engines 为 `>=18`，依赖 `@inquirer/core`、`@inquirer/ansi`、`@inquirer/type`、`@inquirer/figures`、`yoctocolors-cjs`；5.x 起要求 `^22.13` 等，5.3 要求 `^22.22.2`。我的倾向：用 `@inquirer/select` 4.x 锁大版本（本包 engines `>=22.0.0` 可满足），文档目录继续用现有 readline；理由是终端重绘、按键、清理这类边角正是本仓库此前手写 HTML 解析时一轮轮补丁的同类问题。请给出会失败的输入（例如 4.x 与第二问 readline 共用 stdin 时的残留按键、Windows、测试注入），或同意。
D2. init 选非 direct 时写什么：codex 只写 profile 的 `autonomy`，授权行交给 onboard 按 AD-16 补（不伪造 owner 行；TTY 与旗标都不能证明是人）；agy 在 init 新建决策表时同时写 `D-1`（`By: owner`）、AGENTS.md 末尾 `## Autonomy` 节与允许块，已有决策表时只写 profile。agy 的理由：否则 init 后第一次 `check` 就撞底线 1 FAIL。我的倾向：取 codex 的“只写 profile”，但把底线 1 在“没有基线 profile”（首次接入）时降为报告——init 之后到接入完成前，项目本来就处在首次接入一支，autonomy 行此时进 pending 并由 onboard 提示补 `By: owner` 行；有基线 profile 后底线 1 照判。这样 init 不伪造记录，也不当场 FAIL。请核对这会不会给“首次接入就以 delegated 推送到 main”留下绕过口（例如首个 PR 直接带 autonomy 进 main，之后基线 profile 有了 autonomy 但没有决定行），以及怎样补。
D3. 未登记的放宽（agy 2.1）：pending 不让 check 失败（AD-16 现行），于是 agent 不写确认行、只改 profile，check 照样绿——balanced 下比写 `By: agent` 被 FAIL 还宽松。agy 提议：非 direct 且有基线 profile 时，`differences(模板, 当前)` 里不在 `differences(模板, 基线)` 的新行，必须同批被 active 的决定行收下（balanced 下只认 `By: owner`，delegated 下 owner 或有效 agent），否则 FAIL。codex 只写明“拒绝 agent 行确认放宽不等于证明 agent 没改 profile”。我的倾向：采纳 agy 的 gate，作用域两种非 direct 模式（这是 delegated 的同一个洞），首次接入照只作报告。请核对与 AD-16、验收单第 5 行、§3“拿不到基线”一支、同批规则的衔接，以及会不会误伤 owner 当面口头批准后由 agent 落笔（By: owner 即可）。
D4. 底线 5 与全新本地仓库（agy 4.4）：`git init` 后还没有提交或没有 origin 时，`history.base` 缺省 `origin/main` 解析不了，底线 5 现文“照判”会让 init 后第一次 check 就 FAIL。agy 提议：base 不得指向 HEAD 自身；显式改离缺省值时必须能解析；保持缺省而本地还没有提交或远端时，普通 check 出 degraded note、`--require-base` 照 FAIL。请核对（对 delegated 同样适用）。
D5. 钩子：owner 只批了“delegated 下 agent 可装钩子、不覆盖已有”。两方都建议 balanced 同样；这要 owner 确认，列入拍板项。请确认 balanced 不装钩子时还有没有别的条文依赖钩子（验收单第 3 行等）。

请回答：逐条（已一致 1–11 可合并作答）“同意”或给出会失败的具体输入；D1–D5 逐条表态。中文。最后列 owner 需要拍板的问题（≤5，带推荐答案）。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
