# 复核报告：W9（stage-2 检查在 Dex 副本上各报出一次）

## 我读了什么、没能读什么

读了：`research/design/modes-impl.md`（第 0 节第 6 条、W2–W9 各段）、`research/design/dex-w9-record.md` 全文、`src/onboarding.md`（第 2 节 `log` 行、第 7 节）、`src/check.mjs`（`logFiles`/`logParts`、日志 aid、不变量 A、版本 aid、连线 aid、N、`code changed`、`--require-base`、可达性 gate、`project()`）、`src/floors.mjs`（`MEANT`、底线 2/4/6/7/8）、`src/relaxations.mjs`（`differences`、`loosers`、`recorded()` 的 note）、`src/onboard.mjs` 相关处、`core/AXIOMS.lock.md`（A5）、`core/GUIDE.md` 的 `log` 定义、`docaxioms.json`。

**没能读**：本会话的权限挡住了仓库外的路径，`/Users/rexxin/Development/Dex-w9-probes`、`/Users/rexxin/Development/Dex-w9`、`Dex-w9-origin.git` 全部拒绝（提示为 `/permissions trust … --read-only`）。按指示我没有跑 git、测试或建临时目录，`git diff c104868` 也取不到，只按工作树（= 该提交）读。因此记录里所有**原始输出类**断言我一律未核：19,515 个受跟踪文件、135 份不可达 / 37 处断链 / 1 处路径、469 个源码文件、140 / 150 / 152 / 7、8 次、3.5 秒与 2.4 秒、“只差一项”、哪几个提交报出、消息原文。下面每条都只依据“记录自身的文字 + 仓库里的代码”，凡结论依赖原始输出的我都写明。

## 发现

**1. P1 — 日志那一行报的是“开头”（head），不是“旧记录”；第 0 节第 6 条点名的“旧记录被改”一次也没被证明。**
`research/design/dex-w9-record.md:23`、`:51`；`src/check.mjs:420-430`、`:1020-1021`。
`logParts` 把“第一个标题文本含 `YYYY-MM-DD` 的分节之前的全部内容”算作 `head`，`head` 用 `===` 比；`records` 才用 `startsAt`/`endsAt`。回放里 11 个提交只在 `## [Unreleased]` 里加条目，而 Keep a Changelog 的已发版标题带日期，所以这一段落在 `head` 里——改的是 `head`。只有当日志里一个带日期的标题都没有时 `head` 才为空、整份文件成一块 `records`；那时“旧记录被改”与“任何一处改动”无从区分，同样没被单独证明。这条 aid 只有一句消息（“…its head or an earlier record changed…”），读输出分辨不出是哪一个，所以 `:51` 的“把整节看作一条旧记录”是代码不支持的说法，而第 0 节第 6 条“日志的旧记录被改，出 aid”这一支在整份记录里没有对应行。
修：造一条——在已发版的日期标题下改一条旧条目，记进表并标“造的”；`:51` 改为“`head`（日期标题之前，含 `[Unreleased]` 节）被改”。

**2. P1 — 第 0 节第 6 条的“当前删了 `core.version`”没有验，只验了“降”。**
`research/design/dex-w9-record.md:28`；`src/check.mjs:1099`。
第 6 条写的是“基线有 `core.version` 而当前删了或降了”，两者是两条独立的 reporting 路径（`core-version-removed` 与 `core-version-lowered`），记录只有“改成 0.0.9”一行。W5 自己的实现注还写明“写成 `null` 等于没写，是删除”，这条边界也没碰。
修：造一条（删掉 `core.version`，或写 `null`），记一行；或在记录开头写明验收只按“检查行”算，与第 6 条的分支口径不一致——但那样要说明第 6 条的这一支谁来验。

**3. P1 — “要 owner 看的”第 1 条的建议二（“只改指南的一句话，检查不变”）代价没算，而且对 Dex 本身做不到。**
`research/design/dex-w9-record.md:51`。
- 先纠正定框：A5 管的是记录（dated snapshot），尚未发版的 `[Unreleased]` 节还不是记录；这里的冲突在**接入指南 `log` 那一行**（`src/onboarding.md:37`）与 `logParts` 的切分规则上，不在 A5 上。定框错会把人推向“项目改写法”（选项 1），而定框对了才推得动指南（选项 2）。
- 选项 2 说“检查不变”，确实不变；但对**项目**不是一句话的事：
  - 底线 4 的 `log-unlisted` 对“基线里在 `log`、现在不在”的每个文件出一条（`src/floors.mjs:123-125`），而 mode-agreed 第 3 节第 4 条要求“基线原有的 log 文件不得移出 `log`”，W12 在 delegated 下变 gate。Dex 的基线已把 `CHANGELOG.md` 写进 `log`，照选项 2 做就出这条 aid，delegated 下直接失败。
  - 移出 `log` 后 `CHANGELOG.md` 仍在 `all` 里（`src/check.mjs:271` 的 `currentDocs`），`descriptionDocs` 不再排除它，于是 W6 的 `doc-unwired` aid 顶上（`src/check.mjs:1108-1140`）：没有 pin、不在 `codeToDocs`。要消掉它得加进 `garden.exempt`，而那本身是相对模板的新差异（`src/relaxations.mjs:91`）→ `difference-unrecorded`，得再写一条新的 owner 决定行。等于“一条 aid 换一条 aid + 一条决定行”。
  - 若变更清单落在 `reachable` 里（如 `docs/CHANGELOG.md`，缺省 `^docs/`），它还要从入口链到，否则 `unreachable` 是 **gate**（`src/check.mjs:806-820`）：aid 变 gate 失败。“它照现行文档受检”这句字面对，但没写受检的是 gate。
修：把建议二写成“发版的版本说明留在 `log`，有原地编辑‘未发布’节的变更清单当现行文档”，并写明三条后果（底线 4 的 aid / delegated 下的 gate、`doc-unwired` 与它可以怎样收、`reachable` 命中时要一条入口链接）；对 Dex 这种已在 `log` 里的存量项目，出路只能是 owner 决定（W12 前是 aid，之后是 gate）。仍不引入“推断哪一节是未发布”。

**4. P2 — 计数不闭合：150、152、140 与“7 项”凑不上。**
`research/design/dex-w9-record.md:13`、`:24`、`:32`。
`descriptionDocs` 只受 `log` 与 `codeToDocs`（外加 entries / `init.replaced` / `sections` / `garden.exempt`，接入都没动）影响。按 `:13` 的接入清单：`150 − 140 = 10`，减去 `CHANGELOG.md` 1 份、减去映射进 `codeToDocs` 的架构页 1 份，剩 8 份版本说明；而 `:32` 说去掉版本说明那一条 glob 出 7 项。三者必有一处不对：要么版本说明是 8 份（底线 4 应为 8 项），要么基线是 141，要么 `:13` 漏了第三处会改分类的设置。
修：对一遍原始输出，把漏掉的那一项写出来或改数；`140` 最好注明“是 Claude 接入后的数，不是 Dex 自身的数”。

**5. P2 — “W2–W8 新加的 14 行”数不出 14。**
`research/design/modes-impl.md:100`，`research/design/dex-w9-record.md` 表头的“14 行”。
W2–W8 新增的检查行是 13 个：决策 gate（`check.mjs:859`）、日志（`:1001`）、不变量 A（`:1029`）、版本（`:1085`）、连线（`:1108`）、N（`:1148`）、底线 2/4/5/6/7/8（`:1179/1186/1193/1200/1207/1214`）、`--require-base`（`BASES`）。表里第 3 行 `code changed, but the documents mapped to it did not` 是旧行，只被 W8 换了取基线的方式。
修：改 13；若坚持 14，写明把哪一项算进来（note 或治理报告已被单列，不能重复计）。

**6. P2 — “都报出了一次”只到“每行一个消息码”；13 个码从头到尾没出现。**
依据同表与代码里的 `found()` 码。未出现的：`log-deleted`（`check.mjs:1015-1016`）、`decision-unlanded`（`:910`）、`current-doc-unread`（`:1075`）、`reachable-narrowed`/`entries-narrowed`/`path-prefixes-narrowed`/`init-docs-changed`（底线 4）、`protected-logged`/`md-unread`（底线 6）、`core-dir-changed`/`core-pin-changed`（`floors.mjs:169,183`）、`code-ignored`（`:202`）。其中 `md-unread` 是底线 6 行名“**and no other Markdown file newly goes unread**”的那一半，整个没碰；`current-doc-unread` 是不变量 A 行名里“still read”的那一半。
修：在记录开头明说验收单位是“检查行”而非“消息码”（这样与第 6 条的可读性一致），并补最便宜的两条（`log-deleted`、`current-doc-unread`），底线 6 的第二半至少造一条。

**7. P3 — “旧代码报核心文件与 pin 不符”点错了 finding。**
`research/design/dex-w9-record.md:17`；`src/check.mjs:490-494` 与 `:512-518`。
旧代码与现在只差的那一项最可能是 `core-version`（“pins docaxioms version X, but the docaxioms running is version Y”）：副本 pin 的是 0.1.0-alpha.0，而 760a045 那个包的 `PACKAGE_VERSION` 更早——正是括号里“副本 pin 的是新版的核心”想说的事。写成“核心文件与 pin 不符”指的是 `core-changed`（哈希不符），读者会以为新代码丢了核心哈希的 gate。
修：改成“旧代码报 `core-version`：它运行的包版本与副本 pin 的 0.1.0-alpha.0 不同”，并点一句这不涉及哈希。

**8. P3 — owner 条目数：说明写一条，记录列四条。**
`research/design/modes-impl.md:100`（“要 owner 看的一条”）对 `research/design/dex-w9-record.md:51-56`（四条，且第 3、4 条是分组与措辞）。
修：改“四条”，或把 3、4 条并成一句。

**9. P3 — 第 4 条对共用提示的归属与贴切度说得不准。**
`research/design/dex-w9-record.md:56`；`src/floors.mjs:18`（`MEANT`）、`:169`、`:172`、`:183`、`:195`、`:202`、`:323`。
这句也在底线 7 的 `core-dir-changed` 与 `core-pin-changed` 上（记录只提 `core.source`），还在底线 8 的两条上；而括号里的例子（a folder moved, source retired）只对底线 4（挪目录）与底线 8（源码退役）贴切，对底线 2（预算提高）、底线 6（把文档藏起来）、底线 7 的 pin 哈希变，只有“给 owner 看并写理由”这半句贴切。
修：把这条改成“`MEANT` 的括号例子只覆盖底线 4、8；底线 2、6、7 需要各自的例子”，并列出底线 7 的三条消息。

## 查过、没有问题的部分

- 13 个检查行在表里都有对应行，且第 6 条里“决策行 FAIL”“删现行文档点名路径”“预算提高 aid”“治理报告列放宽与同批交集”都真被造到；`current-doc-deleted` 那条的“点名路径”与消息一致（`check.mjs:1079`）。
- 引用的消息与代码对得上：N 的 `{"set":"card.maxLines","template":45,"now":60}` 与 `difference()` 的键序一致（`relaxations.mjs:18`）；`core-version-lowered` 的 0.1.0-alpha.0 → 0.0.9 确实按 SemVer 判为降；`axioms-changed` 的“核对有没有记下 owner 原话的决定行”一字不差（`floors.mjs:181`）；`recorded()` 的 note 确实点名行、落点与那几行（`relaxations.mjs:213`）；`--require-base` 按 ref 去重、写出设置名（`BASES`）；治理报告无一行且比完时才说 “nothing changed”。
- 第 3 条（底线 4 一条设置出 7 行、底线 6 已合一行）描述正确：`log-unlisted` 按文件 push，底线 6 用 `sample()` 合并且只点一个文件时 `file` 是它（`floors.mjs:124`、`:323-331`）。
- “W1 没有自己的检查行”正确；W3 的“状态只往前走”不造的理由正确（基线行是 active，退不回去）。
- 新记录文件落在 `research/design`，而本仓库 `ignore` 含该目录，故不进自检、不影响 AD-7 的合并判据。

P1 or worse: 3

