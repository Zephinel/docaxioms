调研第 3 轮：docaxioms 的“直管 / 委托”模式，合并稿第 3 版（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录的材料：mode-brief1.md（owner 的需求原话和第 1 轮问题）、pi-mode1.md 与 agy-mode1.md（第 1 轮两份独立方案）、mode-brief2.md（合并稿第 2 版）、pi-mode2.md（Pi 对第 2 版的逐条表态：有条件一致，6 个条件）。agy 因额度没有回应第 2 版，请先读 mode-brief2.md 和 pi-mode2.md，再看本版。

本版 = 第 2 版 + Pi 第 2 轮的条件。只列与第 2 版不同之处；未提到的条目照第 2 版。

## 与第 2 版的差别

**A. 模板不加 `autonomy` 键**（Pi 条件 ①）。键缺失 = direct，GUIDE 写明。原因：模板有、旧项目没有，`differences()` 会对每个升级后的旧项目永久多出一条无法用“同意”消掉的待确认项。

**B. 有效模式是算出来的，不是读一个字段**（Pi 条件 ②）。profile 的 `"autonomy": "delegated"` 是请求值；只有当一条 `active` 的 owner 决定在现行文档的落地节里用 `docaxioms-allow` 收下 `{"set":"autonomy",...,"now":"delegated"}` 时，有效模式才是 delegated；否则按 direct 运行，并打印“requested delegated, not recorded: …”的 note，说明差哪一步。`onboard` 的文本输出在现有第一行（`replaced at init: …`，接入指南第 1.3 步和测试依赖它）之后加一行模式；`check` 的文本输出加一行，`check --json` 的顶层数组形状不变（模式进某项检查的 notes）。

**C. 差异两分改成按效果、白名单、fail closed**（Pi 条件 ③）。判据：这一项差异是否缩小被检查的文档集合、被读的行，或放宽被允许的上限。
- 结构适配（白名单，只有这些）：`history.base`；`decisions.landedSection`（输出受影响的决策行数）；`card.file`；新增 `entries`；`log` 增加文件、`ignore` 增加路径——这两项只在不命中 `reachable` 范围内的现行文档、过渡文件和任意大小写的 agent 文件时才算结构适配，并在白话报告里逐个点名被移出检查的文件。
- 其余一切差异一律按放宽检查，包括 `decisions.id`、`decisions.file`（换掉会让既有 owner 决策行整体不被解析）、`reachable`、`gonePaths`、各种 `exempt`、`research.*`、`history.dir/banner/erratum`、`card` 与 `budgets` 的上限、删除模板的 `entries`、`pathPrefixes` 或角色。将来新增的键默认也是放宽，直到被明确列入白名单。
- 文档写明：代码分的是差异的类别，不是批准人。放宽项另起一条决定仍能通过，本地无法验证作者（A6）；两分挡的是“诚实委托里的空白支票”，不是不诚实的 agent。

**D. 委托失效的情形写明并提示**（Pi 条件 ④）。D-1 变为 `superseded`、`withdrawn`、`partly superseded`，或其落地节所在文档被退役、读不到时，委托都失效：有效模式回到 direct，记在 D-1 下的结构适配重新待确认；onboard 和 check 打印 note，说明是哪一种。规则：D-1 的落地节放在长期现行的文档里（新项目就是 `AGENTS.md` 里 init 写的那一行声明）。

**E. agent 的决定**：不进决策表（第 2 版第 4 条），Pi 已放弃 `By` 列。日志行格式固定、可检索：`依据 D-x 决定：…（理由）`；onboard 和收尾报告给出“依据 D-x 记了 N 条”的计数。

**F. init**：`init --autonomy=delegated` 时 owner 在 init 时已作答；init 在 AGENTS.md 写声明行，在新建的决策表里留出 D-1 的位置并提示“照 owner 的原话补 D-1 的行和块”（init 不替 owner 写决定）；onboard 不再问模式，只要求补齐记录。

**G. 白话报告**只在接入完成、任务收尾、有未验证项时出，不在每次小改动后出（Pi、agy 一致）。

**H. 先补定义（3a）补齐两个缺口**（Pi 条件 ⑤）：
- 不是 init 改名的旧文档：`retire` 命令还没有，过渡规则是——曾是现行描述或计划的，按 GUIDE 的 Retire a document 手动移进 history 加横幅；只有生成物、外部材料、证据包这类从不是现行文档的，才进 `ignore`。接入指南第 2 步“归档或研究子文件夹用 ignore”的说法同步改成这条，否则两条规则互相抵消。
- 接入指南第 2 步的键表补 `log`、`research`、`history`，CHANGELOG 和 release notes 是否作 `log` 的判据写在表里。
- 其余（比较基线、AGENTS.md 只抄已验证规则、旧文档里像决定的话不追认、一次批量带推荐答案）照第 2 版。

**I. 排期**：照第 2 版第 9 条（先跑完当前 Dex 直管试跑作基线 → 3a 补定义并在新副本上跑 direct → 3b 委托模式与原第 4 项建议段同批 → 新副本上 direct / delegated 对照，完成第 3 项）。Pi 条件 ⑥（3a 之后若问题只剩 0–1 组，3b 降为候补）不采纳为门控：owner 已明确要这个模式，需求本身不随问题数消失；3a 之后的问题组数作为数据记下，用来定 3b 里报告和提问的形状。3b 的实现成本：模式要读 relaxations 的记录，relaxations、manage、check 之间有导入环，先把决策行和记录块的读取抽成不依赖 check 的模块。

**J. 第一版测试**（第 2 版第 8 条之外）：模板不含 autonomy 时旧项目不多出待确认；请求 delegated 而未记录时按 direct 并有 note；`decisions.id`、`decisions.file` 判为放宽；`partly superseded` 和落地节退役后结构适配回到待确认并有 note；`check --json` 形状不变；`init --autonomy=delegated` 后 onboard 不再问模式；`log` 和 `ignore` 的增量在报告里点名文件。

## 请回答
1. 逐条（A–J）表态：同意 / 有条件同意（条件）/ 反对（理由和替代）。
2. 还会出问题的具体输入（输入 → 会发生什么）。
3. agy：第 2 版和 Pi 的条件里，你第 1 轮的哪些做法被改掉了，你是否接受；不接受的，说明本版在什么情况下会失败。
中文。最后一行“结论：一致 / 有条件一致（条件……）/ 不一致（分歧……）”。
