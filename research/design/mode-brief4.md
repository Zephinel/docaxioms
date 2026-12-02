调研第 4 轮：docaxioms 的“直管 / 委托”模式，合并稿第 4 版（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief3.md（第 3 版）、pi-mode3.md、agy-mode3.md（两方对第 3 版都是“有条件一致”）。本版把两方的全部条件并进第 3 版，按条目给出定稿写法。请只核对：你的每个条件是否都已按你的意思落下；落下的写法有没有新问题；对方的条件你是否接受。目标是本轮定稿。

## 第 4 版（相对第 3 版的定稿写法）

**A. 模板与差异行**：模板不加 `autonomy`。按 `differences()` 现有约定（缺省的键按检查采用的值比较，如 `history.base` 缺省为 `origin/main`），缺省按 `"direct"` 比较；只有 `"delegated"` 产生差异，差异行固定为 `{"set":"autonomy","template":"direct","now":"delegated"}`，`recorded()` 现有的整行规范化比较不变（少字段或 template 写错都不算记录）。显式 `"direct"` 不产生差异。`src/profile.mjs` 新增枚举 kind，非法值报 profile 错误、按 direct 运行，消息列出允许值。

**B. 有效模式**：
- 有效 = delegated 当且仅当：profile 请求 delegated，且恰好一条状态正好 `active` 的决定在其落地节（现行文档、不在过渡文件里、标题节）用 `docaxioms-allow` 收下 A 的那一行。零条或多于一条：按 direct，打印 note，说明是哪一种（没有记录 / 落地节不是标题 / 落地节没提到该决定 / 落地文档不是现行或还是过渡文件 / 该决定不是 active（含 partly superseded）/ 多于一条决定收下了它）。
- 输出：onboard 在第一行 `replaced at init: …` 之后打印 `autonomy: direct` 或 `autonomy: delegated (D-x)`；check 的文本输出单独打印同一行。检查结果的 `notes` 只在“请求了 delegated 但没有生效”时才写（写在 profile 那项检查里），正常的 direct 和已生效的 delegated 不写 notes，所有检查保持 `ok`（notes 非空会把 `ok` 打印成 `note`，而 note 的含义是检查少比了东西）。`check --json` 顶层仍是数组；需要时在 profile 那项结果上加可选属性 `autonomy: { effective, by }`，不碰 notes。
- check 与 onboard 用同一个函数算有效模式：同样排除未退役的过渡文件（需要 transitions 的结果）、同样做真实路径归一。决策行和 `docaxioms-allow` 块的读取抽成新模块 `src/decisions.mjs`（只依赖 markdown 与 project 的只读接口），check、relaxations、onboard 都从这里取，消掉 check → relaxations → manage → check 的导入环；templateProfile 不进这个模块。
- profile 的 `autonomy` 是请求值：GUIDE 的 profile 表、接入指南、init 写的那一节都写明“这个键本身不生效，要 owner 的决定记录收下它”。

**C. 差异两分（白名单，fail closed）**：判据是这项差异是否缩小被检查的文档集合、被读的行，或放宽被允许的上限。
- 结构适配只有三类：
  1. 新增 `entries`（只增不删）。
  2. `log` 在保留模板原有 `docs/log.md` 的前提下新增字面文件路径（不接受 glob），且该路径不落在任何受检范围内。
  3. `ignore` 新增的名字或路径，且按路径范围（不按现在有没有文件）判断它不覆盖任何受检范围；判断和报告都在未应用 `profile.ignore` 的原始文件集上做（project() 的文件集已经去掉了 ignore 的路径），并按缺陷 32 的现行语义（不带 `/` 的名字匹配任意层级）。
  “受检范围”= `reachable`；`entries`；`card.file`、`decisions.file`、`research.items`、`research.dir`、`history.dir`；`log` 自身；过渡文件；任意大小写的 agent 文件可能出现的位置（含 `ignore` 的路径之下：凡新增 `ignore` 覆盖的目录，以后出现的 agent 文件也不再受检，这一条写进报告）。
- 其余一切差异都是放宽检查，需要一条独立的 owner 决定，D-x 自己的块里出现时不算数（列待确认并说明原因）：包括 `history.base`（设成 HEAD 会让历史检查和 codeToDocs 空转）、`card.file`、`decisions.landedSection`、`decisions.id`、`decisions.file`、`reachable`、`gonePaths`、各种 `exempt`、`research.*`、`history.dir/banner/erratum`、`card` 与 `budgets` 的上限、删除模板的 `entries` 或 `pathPrefixes` 或角色、替换或删除 `log` 原有文件、带 glob 的 `log`。`gonePaths` 判放宽是摩擦而非安全收益，接受这一点换取规则简单。
- `differences()` 目前不比较的键（`codeExtensions`、`commands`、`sections`、`codeToDocs`、`evolutionary`、`research.openUntil` 等）：加一个 schema 键审计测试，profile 的每个键必须被列为“结构适配 / 放宽 / 不比较（附理由）”之一，新键没有归类时测试失败；删除会让检查少读文件的键（如 `codeExtensions`、`research.openUntil`）纳入比较并判放宽。
- 报告逐个点名被移出检查的文件和路径；`landedSection` 等放宽项不在委托下生效，所以无需在结构适配里处理其受影响行数。
- `landedSection` 指向不存在的标题时，检查目前把整张表当旧行（`landedAtLine = Infinity`）：这是现有缺陷，单独记入缺陷表（报一条发现），不在本项里修。
- 文档写明：代码分的是差异的类别，不是批准人；放宽项另起一条决定仍能通过（A6）。

**D. 委托失效**：B 列出的每一种都让有效模式回到 direct，记在那条决定下的结构适配重新待确认，note 说明原因。落地节必须是标题节。新项目的落地节是 `<文档目录>/README.md` 里 init 写的 `## Autonomy` 一节（索引是 entries 里的长期现行文档，不占 AGENTS.md 的每会话预算）；AGENTS.md 只放一行链向它的声明。旧项目由 agent 在同样性质的长期现行文档里建这一节。

**E. agent 的决定**：不进决策表。日志行的识别前缀是语言无关的 ASCII：`Delegated (D-x): <决定> (<理由>)`，冒号后的内容用项目自己的语言。GUIDE 只写这个英文形式（core 不能有汉字，测试守住）。计数只读 profile 配置的 `log` 文件、跳过围栏代码，报告注明“只读日志；没记进日志的选择不在计数里”。这是报告，不是检查。

**F. init**：
- `init --autonomy=delegated`（以及交互终端里选 delegated）写 profile 的请求值、在新建的 `<文档目录>/README.md` 里写 `## Autonomy` 一节（说明这是请求、需要 owner 的决定收下、给出要抄的那一行）、在 AGENTS.md 写一行链向它的声明。这些文字里不出现任何具体决定编号（写 `D-<n>` 或 “the owner's decision”），否则决策表还没有这一行时 check 会报引用了不存在的决定；新 init 的项目 check 必须立即通过。
- 已有决策表的项目，init 不改它（AD-14）；只打印要补什么。
- `-d` 与非交互终端默认 direct；显式 `--autonomy=delegated` 可以写，但输出写明“这是请求，尚未记录”。
- 接入指南写清跨会话的衔接：本次会话里 owner 说过委托的话（如“技术细节你定”），就照原话补那条决定；没说过，就按直管的规则问，不能自己补决定。onboard 不再问 direct 还是 delegated，只提示补记录。（agy 第 3 轮建议“没有原话时先按委托规则做完、最后请 owner 确认”：不采纳，因为在 owner 的决定落下之前，有效模式就是 direct，按委托规则做等于先斩后奏；如有异议请说明。）

**G. 白话报告**：只在接入完成、任务收尾、本次新增或改变了未验证项时出；check 每次打印的模式行不是报告；报告不进 `check --json`；结构适配逐个点名文件和路径。

**H. 先补定义（3a）**：
- 旧文档的过渡规则（retire 未落地前）：曾是现行描述或计划的，手动移进 history，同一个提交里加横幅、修链接，不改正文；没有配置 history 的先配。子目录里仍开放的研究移到根的研究目录并从计划链接（缺陷 27）。只有生成物、第三方代码、测试样本、外部材料这类从不是项目现行文档的才进 `ignore`。给例子：旧设计笔记、旧计划、旧 README → history；生成的 API 文档、vendor、测试夹具、证据包 → ignore。接入指南第 2 步原来“归档或研究子文件夹用 ignore”的说法改成这条。
- 第 2 步键表补 `log`、`research`、`history`。CHANGELOG 和 release notes：与 `docs/log.md` 并列写成数组，不替换它；根目录的 CHANGELOG 不在受检范围内，是结构适配；`docs/` 下的 CHANGELOG 落在 `reachable` 里，按 C 是放宽、需要 owner 的决定（行为随位置不同，写明，不另开例外）。
- 接入前就在 history 里、没有横幅的旧文件：加横幅会触发防改写检查，不加会触发横幅检查，改 banner 设置又是放宽。这是机械死锁，两种模式下都要停下问 owner 一次（接入指南第 58 行的兜底保留）。
- 其余照第 2 版。

**I. 排期**：照第 3 版（先跑完当前 Dex 直管试跑作基线 → 3a 补定义，新副本跑 direct，数剩余问题组数作为数据 → 3b 委托模式与原第 4 项建议段同批，先抽出 src/decisions.mjs → 新副本上 direct / delegated 对照，完成第 3 项）。问题组数不作门控。

**J. 测试**（在第 3 版 J 之上，两方第 3 轮要求的全部补上）：缺省与显式 direct 都不产生差异，只有 delegated 一条；差异行少字段或 template 写错不算记录；两条 active 决定都收下 autonomy 时按 direct 并有 note；partly superseded、落地节不是标题、落地文档在过渡文件里时按 direct 并有对应 note；check 与 onboard 对同一项目算出同一模式；正常 direct 和已生效 delegated 下所有检查仍是 ok；`check --json` 顶层仍是数组；`history.base = HEAD`、`card.file` 改指、`landedSection`、`decisions.id`、`decisions.file`、带 glob 的 `log`、替换 `docs/log.md`、把 `README.md` 或 `CURRENT.md` 放进 `log` 或 `ignore`、`ignore` 一个现在为空但在 `docs/` 下的路径、`ignore` 一个已有现行文档的目录（`"messy"`、`"docs/messy"`）都判放宽；schema 键审计；`init --autonomy=delegated` 后立即 check 退出 0、AGENTS.md 和索引里没有具体决定编号；已有决策表时 init 不改它；`log` 和 `ignore` 的增量在报告里点名文件；日志计数只认 ASCII 前缀、跳过围栏代码。

## 请回答
1. 你第 3 轮的每个条件：已按你的意思落下 / 落下了但写法有问题（说明）/ 没落下。
2. 对方第 3 轮的条件（Pi 读 agy-mode3.md，agy 读 pi-mode3.md）在本版里的写法，你是否接受。
3. F 里不采纳 agy“先按委托做完再请 owner 确认”的理由，你是否接受。
4. 本版还会出问题的具体输入（如有）。
中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
