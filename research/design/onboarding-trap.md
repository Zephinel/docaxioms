# 接入时的陷阱与六条待决定：方案（Claude、Pi、只读 subagent 三轮，owner 2026-12-21 同意，AD-42、AD-43、AD-44）

编号按[迭代方案](../迭代方案.md)第三节“待决定”。基于 `main` 的 2ccd1c7。标“实跑”的，是在临时项目里跑出来的；标“原型”的，另改了一份临时副本再跑。

## 1. 接入时的陷阱（讨论中新发现；改了 AD-34、AD-36 定的范围，AD-42）

**问题（实跑）。** 2026-12-20 加的 gate（AD-34）拦下基线里“不再被读到”的现行文档。`init` 的提交先到了基线，再照接入指南把 `vendor` 列进 `ignore`，里面有 `.md` 就一直失败，owner 记了决定也解除不了。工具自己的文件（`.changeset/x.md`、`.claude/commands/release.md`）合入后再删，同样失败，还要求退役进 history。

1. **owner 登记过的 `ignore` 行算数。** 它盖住的基线文件，不算读不到，也不算丢失。只认 owner 的有效决定行，agent 的行不算（原型：认 agent 的行时，delegated 下 agent 能自己把过时的 `ARCHITECTURE.md` 藏起来）。没登记的照旧失败，底线 6 不变。
   - 两条消息末尾加：`; or, if it was never the project's documentation, list it in "ignore" and have a decision of the owner record that line (under balanced or delegated, not for a document that "reachable" matches)`
   - 检查名末尾加：`, or left out by a decision of the owner`
2. **工具按位置找的文件不算项目文档。** 根下以点开头的目录里的 Markdown（`reachable` 匹配的除外），不参加“走不到”和“基线的现行文档丢失”两项检查；链接、路径、命令检查照旧读它们。owner 同意的稿子写的是 `init.docs` 指的目录除外；实现前改成看 `reachable`：它在每份模板里都包含文档目录，也包含 `.github/docs/` 这样的，少一个判断，也多留住几份文档。
3. **接入连同 `init` 的提交都放在分支上，做完再合并。**
   - `src/onboarding.md:20`：“Start from a commit that holds what `init` did, so that each later change shows in a diff. Keep that commit and the whole move off the remote's default branch until `onboard` passes: once that branch holds the profile, the check takes every document and decision row there for the project's own, and under balanced or delegated no decision lets a document that `reachable` matches go under `ignore` or into `log`. If that branch already holds that commit and its files have not changed there since, revert it there first, then start a new branch and bring it back on it. Ask first if you may not commit or push.”（实跑：direct 下 `D-` 旧表、balanced 下 `vendor` 加 ADR 目录，撤销再带回后都通过。）
   - `init` 最后一行：“To move the project's own documents to docaxioms, put this and the move on a branch, merge it once onboard passes, and follow: npx --no-install docaxioms onboard --guide”
4. **在分支上接入时，删掉文档没有检查会报**（实跑），所以交接清单加一条，`src/onboarding.md:133` 之后：“- Each document the move deleted without retiring it, and why. In a first onboarding no check compares them; `git diff --merge-base <history.base> --diff-filter=D --name-only -- '*.md'` lists them.”（实跑：列出删掉的，不列只是移动的。）
5. `src/onboarding.md:123` 末句改成：“In every mode, a current document of the base that the checks no longer read also fails, until it is read again, retired into history, or left out by an `ignore` line that a decision of the owner records (under balanced or delegated, not for a document that `reachable` matches); files in root folders that start with a dot are not compared, unless `reachable` matches them.”

## 2. 第 4 条：日常 `check` 加三条提示（AD-43）

`onboard` 的这些条件接入之后照样会被日常改动破坏，而 `check` 看不见（实跑）。都是 aid，不拦合并；谓词只有一处定义，两边共用；`onboard` 照旧失败。

1. **没有入口通向的现行文档。** 消息：`no entry leads to it: link it from a document an entry leads to, or retire it if it is out of date; list a change list in "log"; or, if it was never the project's documentation, list it in "ignore" and have a decision of the owner record that line`
2. **不该有的导入，和根 `CLAUDE.md` 的问题**（有导入行以外的文字、没有导入入口、导入了别的文档）。
3. **入口没有链到公理或 GUIDE 各节。** 只在设了 `core.dir` 时判。
4. `src/onboarding.md:97`：删掉 “The line `onboard` prints names only these two ways:”，后面以 “A change list goes into `log` instead (step 2), and …” 起头。

## 3. 第 3 条：项目原有的决策和日志（AD-44；找不到标题就报错归 AD-43）

规则：编号不以 `decisions.id` 开头的旧决定就是记录，放在自己的文件里，列进 `log`，新决定写进模板的表。`decisions.id` 不变，底线 4 不用改。实跑：`ADR-` 旧表和一事一文件的目录，在 direct、balanced 下都走得通；旧文件被改写报 aid，末尾加一行带日期的说明不报；新表从 `D-7` 开始编号也通过。

`src/onboarding.md:67` 改成：

> Records that were there before stay as they are: old decisions, a log, files in the history folder. Do not rewrite them. (A5, A0)
>
> - **Old decisions with no id, or with ids that do not start with `decisions.id`**, in a table or one file each, are records in files of their own. When the old table is the file `decisions.file` names, move it to another name beside it and start a new file there with the header `| Id | What was asked | What was decided | Status | Landing | By |`. List the old files in `log`, link them from the documents index and above the new table, and show the owner the setting. New decisions go into the new table, numbered on from the last old one; one that overturns an old decision names it, and a dated line at the end of the old file says so.
> - **An old table whose ids start with `decisions.id`** belongs in the file `decisions.file` names, because the check looks there for each such id: if it is elsewhere, move its rows there as they are. After them, start a table with that header under a heading of its own, and set `decisions.landedSection` to the heading's whole line, such as `## Decisions since docaxioms`. The rows before it need no status and no landing, and the check keeps them as they are. Show the owner the setting.
> - **An old log** keeps its entries. Add each new one under a heading of its own with its date, after the others, or before them when the log keeps its newest first.
> - **Old files in the history folder without a banner** stay as they are: the check fails on a banner added to one. List them in `ignore` and show the owner the setting; the check still fails when one of them changes or is deleted.
>
> If the check still cannot read the old records, stop and ask the owner.

另外三处：
- 找不到 `decisions.landedSection` 指的标题时报错，gate，和 `research.openUntil` 同样处理。现在少写 `## ` 会默默不查状态和落点（实跑）。
- `core/GUIDE.md:60` 末句改成：“A row from before `decisions.landedSection`, and an old decision in a file `log` lists, stay as they are, whatever status they show: a new row names the old decision and says what holds now; in a file `log` lists, also add a dated line at its end.” `:59` 引用它。
- `core/GUIDE.md:125` 的 `log` 一行加上 “and old decisions kept in files of their own”。

## 4. 第 8 条：日志和入口的写法（AD-44）

- `core/GUIDE.md:63`：“One short entry for each step, under a heading of its own with its date, `## YYYY-MM-DD`, after the others, or before them in a log that keeps its newest first: what was run, and what was not; the id of each decision made in it.”
- `templates/docs/log.md`：“One short entry per finished step, each under a heading of its own with its date, `## YYYY-MM-DD`, the newest last: what was done, what was run, what was not.”
- `core/GUIDE.md:96` 和 `core/GARDEN.md:32`：“the log's entry for the day” 改成 “the log's entry for the step”，因为一天可以有几条。
- `core/GUIDE.md:94`：“Entry documents stay concise routing maps: put detail in dedicated documents and link to them. Do not import them with `@` and a path: an import puts the whole file into every session, past the entry's budget. A file that only leads a tool to the entry imports the entry and nothing else; during a move to docaxioms it may also import the files still to retire (A3, M4).”
- `core/GUIDE.md:93` 末尾加：“Link each new document from one an entry leads to.”
- `templates/AGENTS.md`：“Link a document here; do not import it with `@`.”
- 日志防改写保持 aid。只有文件头变、记录完整时，消息改成：`the part before its first dated heading changed since the base; its records did not. Leave it if this is the unreleased part of a change list; otherwise put it back`。

## 5. 不做的三条

- 第 5 条，pin 路径接受 `/` 开头：现在的报错已说清怎么改。
- 第 7 条，旧决策行加勘误：写一条新决定取代旧的就够；`main` 上 31 次改动决策表的提交里，没有一次改过旧行的问题或决定。
- 第 9 条，批准记在哪：不需要新的记录处。改公理、改 GUIDE 本来就要回到 owner（`core/GUIDE.md:44`），答复照现有写法记。

## 6. 顺序和决策行

1. 第一个 PR：代码和描述它的文字。第 1、2 节全部；第 3 节里“找不到标题就报错”；第 4 节里日志的新消息。决策行 AD-42（取代 AD-34、AD-36 的相应部分）和 AD-43。
2. 第二个 PR：其余措辞。`src/onboarding.md:67`、GUIDE、GARDEN 和模板。决策行 AD-44，写明与 AD-12 的关系：旧编号留在旧记录里，direct 下 owner 仍可把 `decisions.id` 设成旧前缀。
3. 然后发 0.1.0-alpha.3（另问 owner），再接入第一个真实项目。

## 7. 讨论结果

三轮。最后一轮两位都同意第 2、5、6 节；对第 1、3、4 节只剩措辞更正，都已写进上文，改后的文字没有再送审。

没有照取的一条：Pi 第 2 轮建议“登记过的 `ignore` 行只免除读不到，不免除丢失，且只限没有入口走到的文件”。按它的场景做了原型（`docs/api/` 列进 `ignore` 并由 owner 登记，同一改动里删掉手写的 `docs/api/README.md`）：索引还链着它，链接检查失败；连链接也删掉，当时以为 balanced 下底线 6 会失败；复审时实跑，它看不见已删的文件，见第 8 节第 1 点。反过来，若丢失一律照拦，把 `test/samples` 列进 `ignore` 并删掉样本，owner 登记了也过不去。所以改为只认 owner 的行。

讨论记录：Pi [第 1 轮](pi-onboarding-trap-1.md)、[第 2 轮](pi-onboarding-trap-2.md)、[第 3 轮](pi-onboarding-trap-3.md)；subagent [第 1 轮](subagent-onboarding-trap-1.md)、[第 2 轮](subagent-onboarding-trap-2.md)、[第 3 轮](subagent-onboarding-trap-3.md)。

## 8. 实现复审后，与上文不同的地方（2026-12-21）

第 1 至 4 节是 owner 同意的原稿。第一个 PR 复审时，下面几处照原稿做会出错，或话说得比代码保证的多，已经收窄：

1. **balanced、delegated 下，`ignore` 免不掉 `reachable` 匹配的文档**（第 1 节第 1 点）。原稿靠底线 6 拦，可是底线 6 只看磁盘上还在的文件。实跑：owner 登记 `ignore: ["docs/api"]`，同一次改动里删掉那份文档和指向它的链接，`check` 通过，而消息和指南都说这种情况不行。现在那条 gate 自己也拦。
2. **合并的时机是“接入完成”，不是“`onboard` 通过”**（第 1 节第 3 点）。实跑：`onboard` 退出 0 时，放宽的设置可能还在等 owner 确认；合并之后 `check` 不再点名它。接入指南第 7 行已经定义了接入完成：每一项都确认或拒绝过，owner 抽查过。
3. **交接清单里的命令**（第 1 节第 4 点）改成同 `init` 之前的那个提交比，没有远端的项目也能用；并加 `--no-renames`：旧文档并进新文档再删掉时，git 当成改名，原来的命令不列它（实跑）。加上之后，退役进 history 的也会列出。
4. **第二、三条提示都只在设了 `core.dir`、并且检查读得到根 `AGENTS.md` 时判**（第 2 节）。原稿只给第三条加了条件。实跑：手写的 profile 以 `README.md` 为唯一入口，提示叫人导入一个不存在的 `AGENTS.md`。
5. **三条提示的名字只说它们真正查的**：入口只链整份 GUIDE 也算通过，日志、角色文件等有自己的位置，根 `CLAUDE.md` 和子目录里的能导入的不一样，都写进了名字。
6. **日志的新消息**（第 4 节）里的 “its records did not” 改成 “the base's records are still there”：记录后面紧接着加了字时，前一句不成立。
7. **验收单那句按名称指交接清单的各项**，不按序号：清单里插了一项，原来的“第四项”就指错了。

## 9. 第二个 PR 与上文不同的地方（2026-12-21）

1. 接入指南第 2 步原来写，曾经现行的文档不进 `ignore`；第 3 节却要把原来就在 history 里、没有横幅的旧文件列进去。照着读会自相矛盾，所以在那里加了一句，写明只有这一种例外。
2. `templates/docs/history/README.md` 仍写“这里的文件都有横幅”，对这些旧文件不成立。没有改：它说的是以后退役进来的文件，模板措辞归 owner。
3. 接入指南第 3 步的引文，复审后改准五处，都由实跑确认：
   - 旧表换文件夹时，行里相对链接的目标要按新位置改；其余不动。原样搬会断链。旧文件里没有别的内容就删掉，留着会因为没有入口走到而失败。
   - 没有横幅的旧 history 文件：`README.md` 除外，它不需要横幅，删了检查也不报；“仍会失败”改成指向第 4 步的规则，因为只改链接目标、追加带日期的勘误是允许的。
   - 旧日志只有已经用带日期的标题分条、新的在前时，才往前插；没有日期标题的插在最前会多一条提示。
   - 列进 `log` 时逐个写路径或用 glob：写文件夹名不起作用，也不报错。
   - 一事一文件、编号又以 `decisions.id` 开头的旧决定，两条走法都不覆盖，写明停下来问 owner。
