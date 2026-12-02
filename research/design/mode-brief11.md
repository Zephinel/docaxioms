调研第 11 轮：委托模式定稿确认（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief10.md（第 10 轮稿）、pi-mode10.md、agy-mode10.md（两方第 10 轮答复）。下面并入两方第 10 轮的全部条件，只列相对第 10 轮稿的改动。请只核对这些改动：同意，或给出会失败的具体输入。

## §0
- 同一次 core.version 前进里一起落：profile SCHEMA 加 `autonomy` 键（取值 direct / delegated，缺省 direct）；GUIDE 的 profile 一节写它；“direct 下底线不生效”“撤回后放宽回 pending”两句；By 列与 Garden: 行格式。SCHEMA 与 core 文字同版发布，否则 delegated 项目会红在 profile-invalid（Pi）。
- core 新文字只描述规则，不引决策号、不提 git（test/check.test.mjs 的禁词表）（Pi）。

## §2
- 用词分开：“确认决定”＝一条 active 决定；“允许行”＝它落地节里 docaxioms-allow 块中的一行 JSON。AD-16 与迭代方案 #confirmed 两处随同一条 owner 决定改（Pi）。
- 委托的允许行文本写死：模板没有 autonomy 键，canonical 行是 `{"set":"autonomy","now":"delegated"}`（不带 template）；onboard 把它作为 pending 原样打印，owner 照抄，GUIDE 写出这一行（Pi）。
- 离开委托的 gate：比较基线 profile 与工作树 profile（不是 base..HEAD 的提交），值从 delegated 改掉或删键时，要求 base..HEAD 或工作树里有一条新增的 By 为 owner 的决定行；基线已有委托决定行时，还须把它标 superseded（agy：只有请求、还没有委托决定行时不要求 supersede 不存在的行）。拿不到基线（degraded）时按 FAIL：这是越权方向，退化不能放行（Pi）。

## §3
- 底线 4 的角色键锁（card、decisions 的 file/id/landedSection、research、history 的 dir/banner/erratum）照第 8 轮保留（Pi）。
- 底线 6 的受保护集合 P：
  - reachable 取基线与当前两份的并集（Pi：防“改 reachable 排除新文件＋ignore 它”）。
  - AGENTS.md / CLAUDE.md 只算仓库根的（大小写不限）；子目录的入口已由 entries 覆盖（Pi：否则新增 vendor/pkg/AGENTS.md＋ignore vendor 被误判）。
  - log 那一半：新增的 log 文件只在它是基线树里已有的文件时才与 P 比（首次接入取 init 后的树）；新建的文件进 log 不算（Pi：test/check.test.mjs:319 的 docs/journal/*.md 能用）。
- 底线 6 的枚举（agy：不全仓盲扫，避免 .venv、target、.next 里第三方包的 docs/*.md 与 AGENTS.md）：
  - 查 profile.ignore：`git ls-files --cached --others --exclude-standard`（只去掉 profile.ignore 过滤，保留 .gitignore 过滤）；无 git 时 walk()，跳符号链接与 .DS_Store。
  - 查 .gitignore（含 git rm --cached 后仍在盘上的）：只查 profile 点名的文件（entries、角色文件、init.replaced、根 AGENTS.md / CLAUDE.md）与项目文档目录树（init 的 docs 目录、research.dir、history.dir）；其余目录里已入库文档被 .gitignore＋git rm --cached 藏起，由不变量 A 对基线树兜住。
  - “被排除、无检查读的 .md”那行 aid 用同样的两种枚举。

## §4
- `--require-base`：需要基线的检查即使没有对象也跑一次 resolveBase 并回报 `{ base, degraded }`；任一 degraded 非空 → FAIL；一项都没有 → PASS 并出 note（Pi）。

## §5
- relaxations() 收一个对照 profile：有基线用基线那份 profile，首次接入（基线没有 docaxioms.json）才用模板；onboard、治理报告、验收单第 5 行共用这一份，三处列出的放宽一致（Pi：否则老放宽每次都列、撤回后历史放宽全涌出）。differences() 补 codeExtensions、core.*、autonomy。onboard 的返回加 recordedLines 字段，保留 recorded 原结构（agy）。

## §6
- 接入指南只写“何时交付、何时验收”；accept 的步序只在收尾命令里（第 5 阶段），第 3 阶段只留清单文字和一句指向（Pi）。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
