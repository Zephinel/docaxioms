# 接入陷阱与六条待决定：只读 subagent第 1 轮

第 3、4、8 条要改，第 5、7、9 条同意。请先看第六节：`init` 的提交一旦先到了基线，`ignore` 就补不了，第一个真实项目可能在接入第 2 步就卡住。

六条都没有整条定过。已定的边界有四处：用别的前缀的项目保留自己的前缀（AD-12，`docs/decisions.md:17`）；让文档保持最新的机制在 direct 下是 aid（AD-20，`:25`）；根 `CLAUDE.md` 可以再导入待退役的文件（AD-40，`:45`）；覆盖缺口只排除 `.github/` 是“暂行默认，可复议”（`research/迭代方案.md:162`）。路径都相对仓库根。

第 4 条：CHANGE。选 4B，都作 aid，但要放三步（覆盖、导入、入口），并改消息和豁免。
- 4B 漏了简报自己列的一半。根 `CLAUDE.md` 里的 `@docs/plan.md` 不归 `importFailures`，它排除了这个文件（`src/onboard.mjs:268`）；报错的是 `entryFailures`（`:228`、`:239`、`:246`）。场景：owner 说“记住用 pnpm”，agent 写进 `CLAUDE.md`。只读 `AGENTS.md` 的工具看不到这条，模板又让 garden 不审这个文件（`templates/docaxioms.json:15`），以后过时了没人发现。
- `entry-specification` 和 `entry-guide-parts` 也放。场景：`docaxioms update` 带来的 GUIDE 多了一个二级节，入口没有链到它。`check` 不说，`update` 只提示补 `docaxioms start` 那一行（`src/manage.mjs:486`），以后的会话走不到新的一节。`research/迭代方案.md:52` 已记着这个缺口。只在设了 `core.dir` 时判，否则本仓库会一直报（`src/onboard.mjs:184`）。归档那一步不放：普通引文链到 history，已定不管（`research/design/graph-step4.md:77`）。
- 不直接作 gate。direct 下已定是 aid。balanced 下，提示词、测试样本这类 `.md` 也算“走不到”，要 owner 确认放宽 `ignore` 才能过，agent 得停下等人；导入则没有任何设置可以放行。先在真实项目上量，之后先升导入：它绕开的预算本来就是 gate（`src/check.mjs:1244`）。
- “列进 `ignore`”这条出路，文件合入后就走不通。场景：aid 不拦，`ARCHITECTURE.md` 合入了；下一个会话照提示列进 `ignore`，`check` 报 `current-doc-unread`（`src/check.mjs:1388`，gate）。消息按它是不是基线的现行文档分开写（首次接入算不是），`src/onboarding.md:97` 同改：
  - 不是：`no entry leads to it: link it from a document an entry leads to, or list a change list in "log"; if it was never the project's documentation, such as a generated file or a test sample, list it in "ignore" in this same change: once merged, it has to stay a current document`
  - 是：`no entry leads to it: link it from a document an entry leads to, list a change list in "log", or retire it into <history folder>`
- 噪声。各包的 README 在索引里链一次，各包的变更清单用 glob 列进 `log`，都只处理一次。会反复报的是工具按位置去找的文件：每加一个 `.claude/commands/release.md` 就报一次；把 `.claude` 列进 `ignore`，路径和命令检查就不再读它，里面的命令改名后没人发现。所以豁免从 `.github/`（`src/onboard.mjs:328`）扩到根下点开头的目录，路径前缀的建议已经这样排除（`:475`）。
- 不选 4C：文档维护不算交付（`core/GUIDE.md:67`），单独加一份文档的改动跑不到 `onboard`。
- 实现：谓词放进共用模块。待退役的清单 `check` 已经在算（`src/check.mjs:595`），`onboard` 不收 aid 的发现（`src/onboard.mjs:596`），不会报两遍。

第 3 条：CHANGE。只改指南不够，还要改两处代码和 GUIDE 四行。
- 改底线 4，不写绕路：基线里没有旧前缀的决策行时，允许改 `decisions.id`（`src/floors.mjs:119`；首次接入时用模板的 `D-` 去读基线）。锁前缀是怕旧行看不见，没有行就没有可丢的。场景：owner 在 `init` 里选了 balanced，旧表是 `ADR-0001`。先 direct 再换模式要合入两次，留着 `D-` 却一次就过；agent 留着 `D-`，旧决定以后被改写也不报。放开后仍躲不掉检查：底线 1 要读到 owner 记下模式的那一行（`src/authority.mjs:189`）。不用“基线已有别的前缀的行”作条件：旧表原在 `DECISIONS.md`、照 `src/onboarding.md:27` 搬进 `docs/decisions.md` 时，基线那个路径上没有行（`src/baseline.mjs:171`）。`core/GUIDE.md:146` 加 ``decisions.id may change while the base has no row with the old prefix.``
- `landedSection` 找不到标题时要报，作 gate。它按整行开头匹配，找不到就没有一行要查状态和落点，也不提示（`src/decisions.mjs:130`）。场景：agent 照“set it to that heading”写成 `Decisions since docaxioms`，少了 `## `；direct 下全部通过，以后的决定没有落点，描述没跟着改也没人知道。`research.openUntil` 同样的错已经会报（`src/check.mjs:1039`）。
- 旧行失效时要有写法。旧行除 By 和链接目标外都不能改（`src/decisions.mjs:272`），GUIDE 却让人去改状态（`core/GUIDE.md:59`），只对“没有状态列”的撤回说了不动（`:60`）。简报只试了没有状态列的旧表，旧表常有自己的状态列。场景：`ADR-3` 写着 `Accepted`，被推翻后 agent 改成 `Superseded`，gate 要它改回去，旧表就一直说它有效。`:59` 加 ``A row from before `decisions.landedSection` stays as it is, whatever status it shows: the new row names it and says what it replaces.`` `:60` 的 `A row with no status column` 改成 ``A row from before `decisions.landedSection` ``。
- ADR 目录只说停下问 owner 不够。场景：它们在 `docs/` 下被当成现行描述，代码搬家后路径 gate 拦在旧 ADR 上，最省事的修法是改 ADR，记录就被悄悄改写。列进 `log` 今天就能走通，在文件末尾加一行也不报（`src/check.mjs:1328`）。`core/GUIDE.md:125` 的 `log` 一行补 `old decisions kept in files of their own`。
- 没有横幅的旧 history 文件，owner 也答不出能过的办法：不补报 `history-banner`（`src/check.mjs:1064`），补了报 `history-changed`（`:1300`）。列进 `ignore` 能过，改动和删除照样报，因为那条检查直接比 git（`:1282`）。这一条和 ADR 那条，在 balanced、delegated 下要赶在基线有 profile 之前做，之后底线 6 会拦（`src/floors.mjs:447`、`:449`）。
- `src/onboarding.md:67` 第一段照简报，后面换成：
> - **A decisions table in another form** keeps its rows as they are, in the file that `decisions.file` names. After it, start a table with the template's header under a heading of its own, and set `decisions.landedSection` to that heading's whole line, such as `## Decisions since docaxioms`: the rows before it need no status and no landing, and the check keeps them as they are. Set `decisions.id` to the prefix the old ids have; with another prefix the check does not see the old rows, so nothing keeps them. Above the old rows, say that a later row says when one of them no longer holds. Show the owner both settings.
> - **One file per decision** stays as it is. List the files in `log`, by a glob such as `docs/adr/*.md`: the check then keeps them as records and does not read them as descriptions. Link them from the documents index. New decisions go into the table; one that overturns an old file names it, and a dated line at the end of that file says so. Do the same with an old table whose prefix also reads other names in the project, as `D` reads `D3`: put it in a file of its own. Show the owner the setting.
> - **A log in another form** stays as it is. Add new entries where it keeps its newest, each under a heading of its own with its date.
> - **Old files in the history folder without a banner** stay as they are, as the check fails on a banner added to one. List them in `ignore`; the check still fails when one of them changes or is deleted. Show the owner the setting.
>
> If the check still cannot read the old records, stop and ask the owner.

第 8 条：CHANGE。改两处措辞和一句消息；不升 gate 同意，模板的两句同意。
- `core/GUIDE.md:63` 的 “at the end of the log” 对新的在最前的旧日志不对，`init` 会保留原有的日志。场景：今天的记录接在最旧一条下面，只看开头的人把上个月当成最新。改成 ``One short entry under a heading with its date, `## YYYY-MM-DD`, at the end of the log, or, in a log that keeps its newest first, before the others under a heading of its own: what was run, and what was not; the id of each decision made in it.`` 各有自己的标题，同一天第二条也不误报（`src/check.mjs:1329`）。旧日志没有日期标题、又是新的在最前时，第一次会报一条 aid，合入后不再报。
- aid 的消息要改，AD-22 的界线不动。场景：agent 往 `[Unreleased]` 记一笔，消息叫它 “put them back as they were”（`src/check.mjs:1330`），它照做删掉刚写的一笔，用户看的变更清单就过时了。只有文件头变、记录完整时改说：`the part before its first dated heading changed since the base; its records did not. Leave it if this is the unreleased part of a change list, otherwise put it back`
- 不升 gate，但别写“作废”，写成“有旧记录被改写的证据时，只对项目自己的日志升”。不加键也分得开：它就是模板点名、指南要求保留的那一份（`src/onboarding.md:37`）。“写定后再升”只写在计划里（`research/迭代方案.md:126`、`:145`），AD-22 那一行没有，所以不用新决定。
- “imports the entry and nothing else” 与 AD-40 冲突。场景：接入时 agent 先读 GUIDE（`src/onboarding.md:19`），照这句删掉 `init` 写的 `@CLAUDE.project.md`；旧规则还没搬，新会话就不再加载它们。`core/GUIDE.md:94` 已经说用链接，所以并进这一条，不另开一条：``Entry documents stay concise routing maps: put detail in dedicated documents and link to them. Do not import them with `@` and a path: an import puts the whole file into every session, past the entry's budget. A file that only leads a tool to the entry imports the entry and nothing else; during a move to docaxioms it may also import the files still to retire (A3, M4).``
- 选了 4B，这一条仍然要：aid 事后才报，规则要事先写。同理 `core/GUIDE.md:93` 末尾加 `Link each new document from one an entry leads to.` 入口把“加一份文档”指到这一节（`templates/AGENTS.md:12`），这一节却没说要链上。

第 5 条：AGREE。消息已经说清怎么改（`src/pins.mjs:56`），没有找到会过时或卡住的平常场景。

第 7 条：AGREE。合入前记错可以直接改；合入后写新行取代，并说明旧行记错了。我跑了 `git log --first-parent -m -p -- docs/decisions.md`：31 次提交里，旧行的问题和决定确实没有改过。例外是 #5 整行删掉了 AD-5，那时 AD-12 还没有定下“不删行”。

第 9 条：AGREE，理由改一句。“随版本前进则不用批准”不对：GUIDE 把改 `this guide` 列为要回到 owner 的事（`core/GUIDE.md:44`），入口在 balanced、delegated 下也要求动 `docaxioms/` 前先问（`templates/AGENTS.md:5`）。写成“先问 owner，答复照 GUIDE 现有的写法记，检查不另查”。不需要新的记录处，也没有找到会过时或卡住的平常场景。

六、现在该定的有一条：`init` 先到了基线，`ignore` 就补不了。
- 场景：owner 装好、跑过 `init`、推上 main，再请 agent 接入（你们的试跑就是这样准备的，`research/design/dex-trial-prompt.md:11`）。agent 照指南第 2 步把 `vendor` 或测试样本列进 `ignore`，里面每份 `.md` 都报 `current-doc-unread`，三种模式都是 gate（`src/check.mjs:1388`，`test/invariant.test.mjs:93`、`:126`）；不列，`onboard` 又叫它列（`src/onboard.mjs:329`）。记决定也解除不了，你们的原型实测过同一种失败（`research/design/ignore-from-root.md:21`）。Dex 三份副本的 `ignore` 都是空的（同文件 `:8`），所以没碰到。
- 接入以后也会遇到：`.changeset/*.md` 这类文件合入过一次，发版时被工具删掉，就报 `current-doc-deleted`（`src/check.mjs:1400`）。能过的只剩当作退役搬进 history，而那里的文件不能再删（`:1289`），所以晚改更贵。
- 改法：owner 的有效决策行登记过的 `ignore` 行，它覆盖的基线文件不算丢失；底线 6 不变。用现成的 `docaxioms-allow`，不加键。它改变 AD-34、AD-36 写下的范围，要 owner 定。定了以后，第 4 条“是”的那句消息补上这条出路。
- 同时在 `src/onboarding.md:20` 加一句，免得撞上底线 6：``Do not push that commit to the branch `history.base` names until the settings of step 2 are in too: once the base has a profile, the floors of balanced and delegated stop a document that `reachable` matches from going under `ignore` or into `log`.``

核对。读代码核对过上面引用的各处和 `onboard` 的步骤表（`src/onboard.mjs:655–666`）。只跑过只读命令（`grep`、`sed`、`awk`、`git log`、`git show` 等），没有跑 `check`、`onboard`、测试或构建，所以“会报”“能过”都是从代码推出来的。没有核对简报第二到四节的实跑结果；Dex 的 11 个提交报 8 次只对过 W9 记录（`research/design/dex-w9-record.md:68`）。没有读 Pi 的报告。

### Critical Files for Implementation
- src/onboard.mjs
- src/check.mjs
- src/floors.mjs
- src/onboarding.md
- core/GUIDE.md

CHANGES: 3 4 8
