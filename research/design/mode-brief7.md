调研第 7 轮：委托模式合并稿（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief6.md（owner 的新方向及补充：委托模式下，用户主要做两件事——提需求、验收成果；agent 承担技术与文档 owner 职责；工具要保证文档不过时、不腐化、在合适的时候更新），pi-mode6.md、agy-mode6.md（两份第 6 轮方案）。请先读这三份。下面是合并稿：两方一致的直接写定，分歧处给出取舍理由。请逐条表态（同意 / 有条件同意 / 反对，附理由），目标是本轮定稿。

## 1. 角色（两方一致）
`owner` 在 core 条文里只指人；agent 写作 the agent acting under the owner's delegation。委托模式下人负责两端：提需求、验收成果；中间的技术选型、工程规范与文档治理由 agent 依据一条人的决定（委托决定）承担。无论委托多宽都回到人（白话、带默认建议）：产品意图与 UI/UX；数据存哪、会不会丢、能否导出删除；联网、隐私、账号、付费、对外发布、不可逆操作；许可证与外部责任；治理本身（公理、core、模式与委托、底线，见 3）。判据是“这个选择会不会让 owner 对用户说过的话不再成立”，不是话题（Pi）。

## 2. agent 的决定（两方一致，定一处写法）
决策表加可选第 6 列 `By`：空或 `owner` = 人；`agent (D-x)` = agent 依据委托决定 D-x 做的。gate：D-x 存在、active、By 为 owner、且其落地节收下了 autonomy 行（不允许转委托）；By 与 Status 正交，行被 superseded 后 By 不变。只记“跨会话约束后续实现、且排除了合理备选”的技术决定，第 3 列写选了什么、排除了什么、理由；其余照旧写进描述和日志。日志里同一批有 `Delegated (D-x): …` 一条（Pi 提议“By 为 agent 的行，其 id 在日志里出现”做成 gate；请两方表态是否做 gate 还是 aid）。人推翻：新增 By 为 owner 的行，把 agent 行标 superseded，正文不动；委托有效期内 agent 也可以用新的 agent 行 supersede 旧的 agent 行，但永远不能 supersede owner 行。决策表表头的说明文字改为“谁的决定、依据哪条委托”，这是 core/GUIDE 和模板的改动，按本仓库规则要 owner 的决定。

## 3. 防 agent 调松检查：底线（键名判据）+ 不变量（集合判据）
取 agy 的“防腐底线”前五条（全是按键名、可精确判的），第六条（ignore/log 吞掉受保护文档）换成 Pi 的集合不变量，并加 Pi 的两条：
- 底线（在 delegated 下谁都不能放宽；agent 遇到时要改文档——拆分、修链接、退役进 history——而不是改设置；要放宽只能先切回 direct，切换本身是人的决定，所以不会去问一个答不了的新手）：
  1. 委托开关本身（只认 By 为 owner 的 active 决定）；
  2. 提高或删除 card 与 agent 文件 budgets 的上限，新增 budgets.exempt；
  3. 设置或扩大 pathExempt、codeDocExempt、decisions.citeExempt、garden.exempt；
  4. 删除或改动核心角色：card、decisions（file、id、landedSection）、research、history（dir、banner、erratum）、log 中模板原有的文件、模板的 entries 与 pathPrefixes、reachable；
  5. history.base 只能是分支引用，不能是 HEAD、空值或固定提交。
- 不变量 A（Pi，集合判据，替代底线第六条）：相对比较基线（一次通过检查的提交），基线时的每份现行文档或记录，若仍存在，必须仍在现行文档、记录或 history 里；若不存在，必须已退役进 history。这条挡住把现行文档放进 ignore、.gitignore、`git rm --cached` 或直接删掉；新增的 vendor、生成物从来不在基线的现行文档里，不受影响。没有基线或基线本身不通过时只出 note，并在模式行写 `autonomy: delegated (unverified: no base)`。
- 同批规则（Pi）：一项放宽所影响的路径与 base..HEAD 改动的文件相交时失败（不能一边改内容一边放宽对它的检查）。
- 版本不降（Pi）：core.version 只能向前。
- 底线以外的差异（如 ignore vendor、根 CHANGELOG 进 log）：agent 可以用 By 为 agent (D-x) 的决定以 docaxioms-allow 收下，每项在报告里一行白话（“这些不再检查：…”）。
- 写明挡不住的：分两次提交先放宽、后改内容；本地无法证明作者（A6）；语义漂移只能被点名，不能保证不过时——承诺是“隐藏被挡住，漂移被点名”，不是“文档一定不过时”。
- 这些新检查在 direct 下同样有用（不变量 A、同批、版本不降），两种模式都开；底线只在 delegated 下生效（direct 下放宽照旧由人用 AD-16 批准）。

## 4. 时机（两方一致，钩子按 owner 方向取 agy）
委托下必需：会话开始的开工核对（读阶段卡、计划、Not verified、git status、impact；未收尾的改动先对账；检查钩子是否生效）；交付前（impact、更新受影响描述、阶段卡、日志、check 通过）；CI（若有远端，`check --base`）；garden 由一个新开的、只读的会话按阈值做（每 10 次改代码的提交、或 codeToDocs 累计命中 3 次、或发版前，取先到者；日志记 `Garden:` 一行，check 找不到最近记录时出 note），并在报告里写明“这次 garden 是我自己跑的”。钩子：按 owner 的方向，要不要装钩子是新手答不了的技术问题，所以 delegated 下由 agent 装好受 git 跟踪的 `.githooks/pre-commit` 与 `pre-push` 并设置 `core.hooksPath`（init 写文件，接入时 agent 激活，开工核对检查），不覆盖已有钩子；direct 下不自动装。另加 delegated 下默认的“代码—文档连线” aid（有源码而 codeExtensions 为空，或有描述文档既无 pin 也不在任何 codeToDocs 里）。

## 5. 给人的报告：验收单（合并两方）
只在接入完成、一个需求做完请人验收、遇到第 1 节必问边界、garden 发现代码违背人的决定时出；≤10 行、无术语；写进日志当天条目（K1），同时在对话里给出。五段，编号便于“改 2”这样推翻：
1. 做好了哪些需求（对照人的原话）；
2. 请你去试哪一处（具体路径和步骤）；
3. 哪些还没实跑确认（对应阶段卡 Not verified，区分“我跑过测试”和“需要你亲眼看”）；
4. 我替你定的、你能感觉到的事（≤3 条，翻译成使用后果；本次新增的 owner 决定原话回显）；
5. 我放宽了哪些检查（没有就写“没有”，这一段永远出现）；需要你定的（≤3 条，带默认答案，没有就写“没有”）。

## 6. 交付与验收的两段式，以及“这里不对”怎样回到文档（agy）
交付 ≠ 关闭：交付时在阶段卡 Not verified 挂验收点，计划条目标为待验收，不删条目、不把研究退进 history。人说“行了”：清 Not verified、删计划条目、研究退进 history、日志记“经 owner 验收通过”。人没表态就提新需求：不阻塞，Not verified 积到 2–3 项时在验收单末尾问一句，沉默不算验收。人说“这里不对”，按根因分三路：实现 bug（不加决定；修好则核对描述并补回归测试，修不完则先把描述改回真实表现，计划加修复项）；补全意图（新增 By 为 owner 的决定，冲突的 agent 决定 superseded）；推翻旧需求（新增 owner 决定，旧决定 superseded，重写描述）。这部分写进接入指南与入口模板的委托一节，并在依赖图第 5 步的收尾命令里分成 deliver 与 accept 两段。

## 7. 排期（取 Pi 的“防改写先于委托”，合并 agy 的阶段）
1. 收尾当前 Dex 直管试跑作基线；3a 补定义（只改文档），新副本跑 direct 记数据。
2. 保护层（两种模式都用）：不变量 A、同批规则、版本不降、治理文件变更的报告、依赖图 3b（决策表与日志防改写，含 By 列不可改）。理由：agent 开始写记录之后，记录本身可被改写就等于没有记录。
3. 委托首版：src/decisions.mjs、autonomy 请求与生效、By 列与 gate、底线、连线 aid、钩子、验收单与两段式规程（文字，即原第 5 步的清单部分），与原接入链第 4 项（onboard 建议段）同批；然后新副本上 direct / delegated 对照，完成接入链第 3 项。
4. 依赖图 0 → 1 → 2（锚点、impact）→ 7（开工核对）→ 6（沿图起草规程）。
5. 4（retire）→ 5（收尾命令，deliver / accept 两段）→ 3（生成物）→ 8（full 档，By 字段随目录式决策保留）。

## 请回答
1. 逐条（1–7）表态。
2. 第 3 节的取舍：agy 的底线前五条 + Pi 的不变量 A 替代底线第六条，再加同批与版本不降；“底线在 delegated 下谁都不能放宽、要放宽先切回 direct”。你是否接受；如不接受，给出一个会失败的具体输入。
3. 第 2 节“By 为 agent 的行必须在日志出现”做 gate 还是 aid。
4. 本版还会出问题的具体输入（如有）。
中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
