调研第 8 轮：委托模式定稿稿（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief7.md（第 7 轮合并稿）、pi-mode7.md、agy-mode7.md（两方第 7 轮答复，都是“有条件一致”）。请先读这三份。下面把两方的条件合进第 7 轮稿，只列改动；没列的条目按第 7 轮稿不变。两方条件冲突的地方写了取舍理由。目标：本轮定稿。

## 0. owner 已决定
钩子：委托模式下允许 agent 安装钩子，但不覆盖已有的；直管模式维持迭代方案 :74（只给示例、不加安装命令）。这条推翻 :74 在委托模式下的部分，由 owner 本轮批准。

## 1. 角色（补 Pi 条件）
- GUIDE 写明：agent 行是委托决定 D-x 的一个应用，它的权威仍是那条 owner 决定（对应 M1 “its authority is the owner's decision”，公理不改）。
- “会不会让 owner 对用户说过的话不再成立”是散文判据，不做 gate；兜底是验收单第 4 行。
- 必问清单写进 templates/AGENTS.md，委托生效时由工具打印一次。

## 2. By 列（两方一致的条件）
- 读时 gate（全表）：D-x 存在、不自指、D-x 的 By 为 owner；`By` 里的 id 按 profile 的 `decisions.id` 前缀解析，不写死 `D-`。
- 写时 gate（只对 base..HEAD 新增或改回生效的 `By: agent` 行，以及 `By: agent (D-x)` 名下 docaxioms-allow 的放宽效力）：D-x 此刻 active 且其落地节收着 autonomy 行。撤回委托后，历史 agent 行保持合法，挂在它名下的放宽回到 pending。
- 精确 gate：By 为 owner 的行若写 `superseded by X` / `partly superseded (… by X)`，X 的 By 必须是 owner。
- 模式切换＝新增一条 By 为 owner 的 autonomy 行，旧的标 superseded；生效取未被 superseded 的那条。
- agent 行“在日志出现”：aid，只查 base..HEAD 新增的 agent 行（两方一致）。
- 5 处措辞（templates/docs/decisions.md:3、templates/docs/README.md:3、core/GUIDE.md:29、本仓库 docs/decisions.md:3＋表头）、By 列、底线同批改，走一条 owner 决定。GUIDE:29 改为“owner 行按 owner 的话；agent 行写选了什么、排除了什么、理由”。

## 3. 底线、不变量、同批、版本（合两方）
底线（只在 delegated 生效；放宽要先由人切回 direct；模式行写明“direct 下底线不生效”）：
1. 委托开关本身（只认 By 为 owner 的未被 superseded 的 autonomy 行）。
2. 提高或删除 card 与 agent 文件 budgets 的上限，新增 budgets.exempt。
3. 设置或扩大 pathExempt、codeDocExempt、decisions.citeExempt、garden.exempt。
4. 角色：card、decisions（file、id、landedSection）、research、history（dir、banner、erratum）不许删改；`reachable`、`entries`、`pathPrefixes`、`log` 改为集合判据——基线时它们覆盖的文件集合不得缩小（加宽、换入口文件后覆盖集不变都允许，只报告）。（Pi：键名禁令挡住了加严，例如把 reachable 从 docs/ 加宽到 docs|spec。）
5. `history.base` 必须能解析（解析不到时模式行写 unverified）；不再禁止固定提交（merge-base 下固定提交更严）。
6. 保留（agy）：ignore 与 log 不许吞掉当前树里被 reachable 命中的文件、entries、角色文件、过渡文件、agent 文件；log 不许用 glob。这条不需要基线，补上首次接入和无远端项目的盲区（agy 失败输入 A、B）。有了这一条，Pi 提的“init 记录采纳时的 .md 集合”不再必要（请 Pi 确认）。
7. `core.*` 下除 `core.version` 前进外不许改；`core.version` 必须存在且不减，按 SemVer 比较（含预发布段，0.1.0-alpha.0 < 0.1.0）。
8. ignore 不得吃掉基线时被 codeExtensions 命中的代码路径；codeExtensions 不得缩小（Pi）。

不变量 A（两种模式都开）：
- 基线＝与远端默认分支的 merge-base（`resolveBase` 现有语义），不是“最近一次通过的提交”；D₀ 用基线那份 profile（`git show <base>:docaxioms.json`）算。没有基线时只出 note，模式行写 `unverified: no base`（此时靠底线第 6 条）。
- 退役判定按路径：history 下有对应文件即可，不比字节（退役要加横幅、改链接）；豁免删根 CLAUDE.md（接入指南允许）。
- 在 retire 命令落地前只作 aid，retire 之后升 gate（Pi；否则唯一合法出路没有命令）。

同批规则：只对 `By: agent` 的放宽生效（Pi）；只与“基线里已存在、且在 base..HEAD 被改或删”的文件求交（agy：新增 vendor 同 PR 加 ignore 放行）；gonePaths 豁免（agy：否则无合法提交序列）。gonePaths 新增条目进治理报告与验收单第 5 行。

## 4. 时机（合两方）
- 钩子：init 不写；委托生效那一步由 agent 写受 git 跟踪的 `.githooks/pre-commit`、`pre-push` 并设 `core.hooksPath`；`core.hooksPath` 已指向别处（如 husky）或 .git/hooks 下已有同名钩子时不动，验收单第 3 行写“钩子没装：这个项目有自己的钩子”。
- CI 用已规划的 `check --require-base`（基线来自 profile），不新增 `--base`；`--require-base` 归入第 2 阶段。
- impact 未落地前，开工核对与交付清单写降级路径（先用 codeToDocs 的 aid）。
- garden：只在有效 delegated 且到阈值时出 aid，不在没有 `Garden:` 记录时出 note（agy：新项目会从 ok 变 note）。阈值可算：日志最新一条 `Garden:` 行（没有则取接入提交）之后、触及代码路径的提交数 ≥ 10，或此后 codeToDocs aid 报过的 mapping 数 ≥ 3（Pi）。

## 5. 验收单
6 行编号，一行一件事：1 做好了哪些需求；2 请你去试哪一处；3 哪些还没实跑确认（含钩子没装）；4 我替你定的、你能感觉到的事（≤3，含本次新增的 agent 行）；5 我放宽了哪些检查——由 check/onboard 输出（relaxations 的 pending/recorded、gonePaths 新增、By: agent 名下的放宽），agent 抄写，没有写“没有”；6 需要你定的（≤3，带默认答案，没有写“没有”）。第 4 行里 owner 原话回显按项目而定；本仓库按 AD-6 写摘要。

## 6. 两段式（补 Pi 条件）
- accept 的顺序：先删计划条目，再把研究退进 history（AD-13），写进收尾命令。
- 不为“沉默”新增状态文件，用阶段卡 Not verified 的条数。
- “待验收”标记的语法即待决定第 6 项，必须在依赖图第 5 步前定（排进第 3 阶段之前）。

## 7. 排期（定稿）
1. 收尾 Dex 直管试跑作基线；3a 补定义（只改文档），新副本跑 direct 记数据。
2. 保护层（两种模式都用）：先抽出 src/decisions.mjs；`check --require-base`；不变量 A（aid）；版本存在且不降；治理文件变更报告（含 gonePaths、codeExtensions 变化）；依赖图 3b（决策表与日志防改写，含 By 列不可改）。本仓库按 AD-7 先只作报告。
3. 定待决定第 6 项（待验收标记）；委托首版：autonomy 请求与生效、By 列与 gate、底线 1–8、同批规则、连线 aid、钩子、验收单（第 5 行工具输出）与两段式规程文字、必问清单，与原接入链第 4 项（onboard 建议段）同批；然后新副本 direct / delegated 对照，完成接入链第 3 项。
4. 依赖图 0 → 1 → 2（锚点、impact）→ 7（开工核对）→ 6（沿图起草规程）。
5. 4（retire；不变量 A 升 gate）→ 5（收尾命令，deliver / accept 两段）→ 3（生成物）→ 8（full 档，By 字段随目录式决策保留）。

## 请回答
1. 对第 0–7 节逐条表态（同意 / 有条件同意 / 反对，附理由；反对请给会失败的具体输入）。
2. Pi：底线第 6 条保留后，你的“init 记录采纳时 .md 集合”是否可以不做。agy：同批规则按 By: agent 收窄后，你是否仍主张降为 aid。
中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
