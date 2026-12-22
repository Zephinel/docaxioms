# 接入陷阱与六条待决定：只读 subagent第 2 轮

S，第 2 轮。路径相对仓库根（2ccd1c7，工作区未改动）。结论来自读代码，没有跑 `check`、`onboard` 或测试；标〔请实跑〕的三处请先跑再采纳。

**一：CHANGE（第 1、3 点）；第 2 点 AGREE**
1. **第 1 点只该认 owner 的行。** 场景：delegated，重构后路径 gate 停在根目录的 `ARCHITECTURE.md`；agent 不修，把它列进 `ignore`，自己记一行决定。照方案就全过了：文件没改，同批规则不报（src/floors.mjs:534-538）；`reachable` 不匹配它，底线 6 不保护（:435-439）。今天拦住它的是 `current-doc-unread`（src/check.mjs:1388）；以后只剩合入前的一行 aid 和验收单里的一行设置，文档就放着过时。底线 3 不许设 `pathExempt`，防的正是这条路（core/GUIDE.md:145）。改法：只认 `holders` 里 owner 的行（src/relaxations.mjs:298-305），消息末尾写 `… and have a decision of the owner record that line`；direct、balanced 的结果不变。〔请实跑〕
2. **两条消息的新尾巴，有一种情形照做仍失败。** 场景：balanced，基线里的 `docs/api/old.md` 是生成的，照消息列进 `ignore` 并由 owner 登记，底线 6 还是拦（src/floors.mjs:447、454）。balanced、delegated 下，文件被 `reachable` 匹配时不印这半句。
3. **第 3 点的新句子挡不住这个陷阱。** 陷阱来自 `init` 的提交先到了基线，“keep the move off” 读起来却只管后面的改动。Dex 的准备步骤就是先推 `init` 的提交再接入（research/design/dex-trial-prompt.md:11），照这句话不算违反。
4. **“已经推上去的：direct 靠第 1 条走得通”不全对。** `init` 已在基线、旧表编号以 `D-` 开头时，照第三节设 `landedSection` 会报 `decision-unlanded`，三种模式都是 gate：基线的 profile 没有这一项，旧行都算在它之后（src/decisions.mjs:130-137），现在到了它之前（:276；src/check.mjs:1130、1182）。退出模式也解不开。〔请实跑〕更省的出路是在基线上撤销 `init` 的提交，从那里开分支再带回来：基线没有 `docaxioms.json` 就重新算首次接入（src/baseline.mjs:94-95、119-123，没找到直接覆盖它的测试）。三种模式都适用，不必退出模式。〔请实跑〕
   - src/onboarding.md:20 改成：“Start from a commit that holds what `init` did, so that each later change shows in a diff. Keep that commit and the whole move off the branch `history.base` names until `onboard` passes: once that branch holds the profile, the check takes every document and decision row there for the project's own, and under balanced or delegated no decision lets a document that `reachable` matches go under `ignore` or into `log`. If that branch already holds the profile, revert that commit there first, then start a new branch and bring it back on it. Ask first if you may not commit or push.”
   - `init` 最后一行里的 “work on a branch” 改成 “put this and the move on a branch”。
5. **在分支上接入，丢文档的 gate 整段不生效。** 首次接入时它不比较，只印 note（src/check.mjs:1353-1356，test/invariant.test.mjs:133），而删改文档最多的就是这一段。场景：agent 把 `docs/old-setup.md` 并进 `docs/setup.md`，改好链接后直接删掉旧的，`check`、`onboard` 都过。W20 的 balanced 组就在搬动中丢过 123 个受跟踪的文件，检查没有发现（research/design/dex-w20-record.md:42）。不必加检查，在 src/onboarding.md:133 后加一条：“- Each document the move deleted without retiring it, and why. In a first onboarding no check compares them; `git diff --merge-base <history.base> --diff-filter=D --name-only -- '*.md'` lists them.”（git 认得出的改名不会列进去，我在 9db280a 上只读试过这个过滤。）
6. **有两句话会变得不实，要在同一个 PR 里改。** src/onboarding.md:123 末句改成：“In every mode, a current document of the base that the checks no longer read also fails, until it is read again, retired into history, or left out by an `ignore` line that a decision of the owner records; files in root folders that start with a dot are not compared.” 检查名 src/check.mjs:1337 末尾加 `, or left out by a decision of the owner`。
- 第 2 点后一半推不翻：文档从 `docs/` 搬进点目录，旧路径照样报（src/check.mjs:1400）；有链接指向的文件被删，链接检查会报（:795）。实现时留一个例外：`init --docs .docs` 是允许的（src/manage.mjs:119-128），`init.docs` 里的文件不豁免。

**二：CHANGE（消息和第二条的范围）；做三条 aid、不作 gate，AGREE**
1. **消息漏了退役。** 场景：去年的 `NOTES.md` 已经过时，没有入口通向它；消息给的三条路都不合适，最省事的是从索引链上，读者就把旧内容当现状。改成：`no entry leads to it: link it from a document an entry leads to, or retire it if it is out of date; list a change list in "log"; or, if it was never the project's documentation, list it in "ignore" and have a decision of the owner record that line`。
2. src/onboarding.md:97 的 “The line `onboard` prints names only these two ways:” 随之不实。删掉这半句，后面以 “A change list goes into `log` instead (step 2), and …” 起头。
3. **第二条 aid 要写明也含根 `CLAUDE.md` 的 `bridge-form`（有导入行以外的文字，src/onboard.mjs:228）和 `bridge-import`（没有导入入口，:234）。** 场景：有人让 Claude Code 把“用 pnpm”记进 `CLAUDE.md`；别的工具读不到，`garden.exempt` 又列着它，`check` 不报。只写“不该有的导入”会漏掉这两种。

**三：CHANGE（规则 AGREE，文字改四处）**
1. **两条按“形式”分，会重叠也会漏。** 编号 `D-1`、列不同的旧表两条都符合，照第一条搬走就报 `decision-deleted`（src/check.mjs:1163-1166）；编号 `ADR-1`、列与模板相同的，两条都不符合。应按编号分。
2. **“stays where it is, because the check reads its rows” 只在旧表就是 `decisions.file` 时成立。** 场景：根目录的 `DECISIONS.md`，编号从 `D-1` 起；留在原处，每个编号都报 `decision-unknown`（gate，src/check.mjs:866-871），balanced、delegated 又不许改 `decisions.file`（src/floors.mjs:108-121）。
3. **只从文档索引链旧文件不够。** 场景：agent 要换数据库，直接打开 `docs/decisions.md`，只见新表，不知道 ADR-3 定过 Postgres；别处原来指向旧表、不带锚点的链接也都落到新表，没有检查会报。
   - 1 到 3 的改法：第一条开头改成 “**Old decisions with no id, or with ids that do not start with `decisions.id`**, in a table or one file each, are records in files of their own.”，“link them from the documents index” 后加 “and above the new table”。第二条开头改成 “**An old table whose ids start with `decisions.id`** belongs in the file `decisions.file` names, because the check looks there for each such id: if it is elsewhere, move its rows there as they are. After them, start a table …”。
4. **GUIDE 没说自成文件的旧决定怎么推翻**，而这是第三节的主路。场景：几个月后 agent 照 core/GUIDE.md:59 把旧 ADR 的 Accepted 改成 Superseded，日志 aid 叫它放回原样（src/check.mjs:1330）；放回后，旧文件就一直只写着 Accepted。:60 末句改成：“A row from before `decisions.landedSection`, and an old decision in a file `log` lists, stay as they are, whatever status they show: a new row names the old decision and says what holds now; for one in a file of its own, also add a dated line at its end.”，:59 引用它。
- 其余 AGREE：找不到 `landedSection` 的标题就报错，旧日志和无横幅的旧 history 文件两条，core/GUIDE.md:125。旧 ADR 写着已不存在的代码路径也不会卡人：`log` 里的文件不查路径和命令（src/check.mjs:195-200、691-694）。

**四：AGREE。五：AGREE。**
**六：AGREE。** 第一个 PR 还要带一行 owner 的新决定：一的 1、2 收窄了 AD-34、AD-36 定的范围（docs/decisions.md:39、:41）。

**七.2 的四问**
- 一.1 的口子：有一处，delegated 下 agent 自己记的行。一.2 后一半：推不翻。
- 三的规则：补上旧文件的链接后，没找到比“旧表留在原处、放开底线 4”更差的平常结果。与 AD-12 不冲突：已在用的项目保留自己的前缀（README.md:55）；首次接入时旧编号原样保留，direct 下 owner 仍可把 `decisions.id` 设成旧前缀，balanced、delegated 本来就受底线 4 限制。新决定里写明即可。
- 照做会出问题的英文：接入指南第 1 步的新句、两条消息的尾巴、第三节第二条。

### Critical Files for Implementation
- src/check.mjs、src/onboard.mjs
- src/onboarding.md、core/GUIDE.md
CHANGES: 一 二 三
