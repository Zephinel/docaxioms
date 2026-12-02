## 复审：补定义（3a）@ `0b87886`

### P1

**P1-1 根目录 CHANGELOG“不需要设置”是假的，且与第 2 步的 `ignore` 规则互相排斥 —— `src/onboarding.md:37`**

- 复现依据：`templates` 的 `reachable` 是 `(^|/)docs/`；根 `CHANGELOG.md` 落到 `onboard` 的 `coverageFailures`（`src/onboard.mjs:316-325`），而豁免条件是 `isLog(file)`。不在 `log` 里、又没被入口链到 → 报 `FAIL uncovered CHANGELOG.md: no check of what is reachable covers it: link it from a document an entry leads to, or list it under "ignore"`。同一行为有现成断言：`test/onboard.test.mjs:185-188`（修法就是 `ignore: ["CHANGELOG.md", ...]`）。
- 它不是“不受检”：去掉 `log` 后它就是一份 K3 描述文档，`descriptionDocs` 会读它（`src/check.mjs:364-390`），连带 `codeToDocs`、`pathPrefixes` 的内联路径、`commands`、`decision-unknown`（`check.mjs:544`，扫全部 `currentDocs`）。
- 后果：Dex 副本（根有 `CHANGELOG.md`）上 agent 一定会撞到这条 FAIL，而指南同页刚写了“只有从来不是项目文档的才进 `ignore`”。它只剩三条路：链进去（指南没这么说）、进 `log`（指南说“不需要设置”）、进 `ignore`（同页禁止，且 `relaxations.mjs:87` 出一行待确认）。这正好把这一组问题原样送回 owner，与 3a 的目的相反。
- 而且方向写反了：`log` 变动在 `relaxations.mjs:116` 是整项比较，加根 CHANGELOG 会出一条待确认行（H 条称它“结构适配”，那是 3b 的事，未实现）。
- 改法：写成“变更清单是记录。在文档目录外，把它加进 `log`，与 `init` 建的日志并列写成数组（`onboard` 会把这个变动列给 owner）；否则它必须被入口链到，不然 `onboard` 报 `uncovered`。在文档目录内，它同时要能被入口链到（`unreachable` 不看 `log`：`check.mjs:753-756`），再列进 `log`。”删掉“needs no setting”。

### P2

**P2-1 新退役路径会撞上两个 `/README.md` 豁免 —— `src/onboarding.md:76`**

- 依据：横幅检查跳过 `name.endsWith("/README.md")`（`check.mjs:731-737`），防改写检查跳过 `file.endsWith("/README.md")`（`check.mjs:861`）。`<history folder>/<path it had>` 保留原名，于是退役 `docs/README.md`（第 3 步正要把它的链接搬进新索引，随后它就是“不再现行”）→ `docs/history/docs/README.md`：不加横幅不报，之后改正文也不报。退役根 `README.md` → `<history folder>/README.md`，直接撞历史索引。
- 这是已记录的设计缺陷（`research/design/agy-onboard-r3.md` P2-1）在新入口复活；第 4 步第 2 条用 `.project.md` 后缀恰好避开了它。
- 改法：写死“名字不以 `README.md` 结尾，与第 2 步一样加 `.project.md`”，或直接说明“文件名还得改，别落成 `README.md`”。

**P2-2 新路径落在 `onboard` 唯一守卫之外 —— `src/onboarding.md:76`**

- 依据：`archiveFailures` 只查 `<history folder>/onboarding`（`src/onboard.mjs:300-313`）。第 4 步最后一句“Then no current document may link to or import what you retired”对 `<history folder>/<path>` 的退役文件不成立：`check` 的链接检查只验存在，`import-history` 覆盖 import，纯 Markdown 链接无人报。
- 改法：要么把这类退役也放进 `<history folder>/onboarding/<path>`（一个受守卫的前缀），要么在第 4 步明说“归档链接检查只看 `onboarding/`，这条路径的旧链靠你自己清”。

**P2-3 与 AD-13 的落点约定冲突 —— `src/onboarding.md:76` vs `docs/decisions.md` AD-13**

- AD-13 已定：“history keeps only the file name and refuses one already there”。新句写的是保留完整原路径（`<history folder>/<path it had>`）。将来 `retire` 落地会产出另一种布局，同仓两种历史布局。这条也不在任何简报来源里（H 条没说非过渡旧文档放哪），属“没定过的规则”。
- 改法：先和 AD-13 对齐（文件名 + 重名就停），或在决策表补一行把深路径定下来；不要只在指南里悄悄引入。

**P2-4 “in the same way, steps 2 to 4, at the path it had in the history folder” 两种读法 —— `src/onboarding.md:76`**

- 读法 A：目标是 `<history folder>/<仓库内原路径>`（例如 `docs/history/docs/design/old.md`）。读法 B：`<history folder>` 相对其自身/文档目录（`docs/history/design/old.md`）。无例子，定不下来。
- 读法 C（危险）：把“已在 `history` 里、没横幅的旧文件”也当成要“same way”处理 → 去改既有历史文件 → 撞 `history-changed`（`check.mjs:851-874`）。第 3 步末的“stop and ask the owner”能兜住，但两句在同一页、语义重叠。
- 改法：一句一读法，加一个具体路径例子；并明说“已在 history 里的旧文件不在本条内，按第 3 步末停下问 owner”。

**P2-5 文档目录内的变更清单只写“并列进 log”不够 —— `src/onboarding.md:37`**

- `docs/CHANGELOG.md` 命中 `reachable`，`unreachable` 仍会报（`check.mjs:744-757` 不看 `log`），描述类检查的排除也要靠 `log`。只说“列进 log”，agent 会再撞一条 FAIL。
- 另：H 条要求“写明行为随位置不同”，现在只写了位置、没写“文档目录内这条是放宽、要 owner 决定”（实测 `relaxations.mjs:116` 是整项比较，两个位置都出待确认行）。
- 改法：补“并把它链进入口能到达的文档”。

### P3

1. `src/onboarding.md:37` 的 `log` 行太长且一词多义：“in it” 指文档目录还是 `log`；表格其他格都是一句。拆成两到三句。
2. 同页重复同一份清单，措辞不一致：表 `vendor`/“test samples”/“outside material” vs 散文 `vendored code`/“test fixtures”/“evidence bundles”。选一套词，散文只补例子。
3. `src/onboarding.md:55` “Put a rule you are not sure of into the plan” —— `into`→`in`；“not sure of” 有两种读法（不确定项目有没有这条规则 / 不确定要不要收）。建议 “A rule you are not sure the project has goes into the plan as an open item.”
4. `src/onboarding.md:47` “old reports of fixes and reviews” 拗口，`old fix and review reports`；`Step 4 says how` 指代不清，写 “Step 4 says where it goes”。该段还重复 `ignore` 的定义，可只留一句 + 例子。
5. `src/onboarding.md:34` “With no remote... then only print a note” 的触发条件其实是“找不到 base”，不只是“没有远端”。改 “If there is no remote, or no such branch, keep the value `init` wrote: a check that compares with it then only prints a note.”
6. `src/onboarding.md:39` “What never was the project's documentation” → “What was never the project's documentation”（同句 `:47` 一致）。
7. 键表缺 `history.banner` / `history.erratum`：第 4 步第 3 条要求照 `history.banner` 写字，而改 banner 在 `relaxations.mjs:118` 是待确认行。补一行或补一句“`init` 写的 banner/erratum 不要改”。
8. `src/onboarding.md:37` 说“`onboard` 把加进 `log` 的列给 owner”，3b 若有“结构适配”分流，这句会变成部分不实 —— 3b 落地时同步。
9. `research/迭代方案.md:169`（缺陷 27）其它行都用 `已修（#N）` / `已修：…（#N）` 指决策号，这一行只给分支名，且“已修”写在合入之前；建议写成“已修（补定义；合入后 #AD-xx / 分支 onboarding-definitions）”或留到合入后。
10. `research/迭代方案.md:58` 那串括注把 5 项定义塞进一个括号，可拆成“；”分号句，与其它阶段条目的写法一致。
11. 顺带：本仓库自己的 `docaxioms.json` 把 `research/design` 放进 `ignore`，而新散文说“旧设计笔记进 history”。本仓库不受接入指南约束，但读者会问；如需一致，可在散文里写“研究目录里的研究笔记按研究处理”。

### 对你四个问题的直接回答

1. **与代码**：
   - `log` 写成数组：`onboard` 会列（`relaxations.mjs:116` 整项比较，`onboard.mjs:439-441`）；保留模板 `docs/log.md` 才算不删原日志 —— 删掉同样是差异行，指南的“Keep the log `init` made”成立。
   - 根 CHANGELOG：**不成立**，见 P1-1。
   - `history.base` 无远端保留模板值：**成立**，`resolveBase`（`check.mjs:88-100`）退化为 note，只出现在 history 检查（`:851-852`）与 `codeToDocs`（`:904-906`），不会翻成失败。
   - 非要改名的旧文档按新句退役：横幅门禁和防改写门禁都**不会挡**（新增文件不进 `--diff-filter=MD` 比对），但 `/README.md` 豁免、归档链接守卫不覆盖新前缀，见 P2-1、P2-2。
2. **与 GUIDE/模板/README**：无硬矛盾（GUIDE 的 `log` 行“文件或 glob”、`history.base` 定义一致；模板 `history/README.md` 只说横幅）。重复与两读见 P2-4、P3-2。AD-13 冲突见 P2-3。
3. **遗漏/超定**：H 条的“CHANGELOG 并列不替换”落了一半（根目录那条写反）；“接入前就在 history、无横幅仍停下问 owner”保留了（`:61` 那句未删）；pi-mode1 第 0 级五条都落了。超定的只有 P2-3 的 `<history folder>/<path>`。
4. **英文**：短句基本到位；“in it”“needs no setting”“not sure of”“reports of fixes and reviews”需改（P3-1/3/4/6）。

**结论：有 P1 —— P1-1（根 CHANGELOG“needs no setting”与 `uncovered` 及同页 `ignore` 规则冲突），会让 Dex 试跑把这一组问题重新变成一次 owner 提问。**
