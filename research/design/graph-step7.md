# 依赖图第 7 步：开工核对

Status: 三方一致（Claude、codex、Pi 三轮，2026-12-19，无遗留 P1）；owner 2026-12-19 同意第 8 节四条（AD-32）。已实现，见[记录](graph-step7-record.md)。第 1 轮：[简报](graph-step7-brief1.md)、[codex](codex-graph-step7-1.md)、[Pi](pi-graph-step7-1.md)；第 2 轮：[简报](graph-step7-brief2.md)、[codex](codex-graph-step7-2.md)、[Pi](pi-graph-step7-2.md)；第 3 轮：[简报](graph-step7-brief3.md)、[codex](codex-graph-step7-3.md)、[Pi](pi-graph-step7-3.md)；处理见第 9 节

前提：[迭代方案](../迭代方案.md)第二节的表（第 7 步）、第五节“时机”、第八节“会话”；[graph-agreed](graph-agreed.md)（无状态的开工核对进简报）；[第 2 步](graph-step2.md)的 `impact`。

## 1. 要解决什么

上一个会话可能停在半路：额度用完、终端关了、上下文满了。留下的改动没有提交，也没有人说过它们属于哪件事。下一个会话照入口读了公理、阶段卡和索引，这几份都不会提到工作树是脏的；它接着做自己的任务，两件事混在一起，或者把没写完的代码当成现状写进文档。

做完以后：开工时运行一条命令，动手之前先看到遗留的改动，再看到阶段卡、暂停的和等验收的条目，以及要复核哪些段落。

已定、不再议：不建状态文件，不写前日志，每次从 Git 和计划重新核对；只观察和归因，绝不自动 reset 或重跑命令（A7）；级别是 aid；minimal 档。full 档读任务页，随第 8 步做。

## 2. 暂停标记

停下时条目还没做完：在计划的那一条末尾写 `(paused <date>)`，日期写成 YYYY-MM-DD，条目里写明还剩什么、哪些文件有没提交的改动、改到了哪一步；没有对应的条目就加一条。接着做时去掉标记；交付时换成 `(delivered <date>)`；验收或放弃照旧删条目。标记没有期限，不按日期清理：已经提交的半成品也可以是暂停的。

认法（`paused` 和 `delivered` 相同，后者是第一次由命令读）：计划的未完成部分里，一个段落或标题显示的文字以这个标记结尾，其后只许空白和一个句末标点。代码块、注释里的不算。“未完成部分”与现有检查用同一个判断；配置了 `openUntil` 却找不到那个标题时，写“没法确定哪些条目未完成”，不写成没有。

标记只帮助解释改动，**不改变提醒的级别**：它说明有一条暂停的事，说明不了眼前的改动都属于它。

## 3. `docaxioms start [--root <dir>] [--json]`

只读的开工简报：不启动、不恢复、不改任何东西。发现什么、有哪一项没法比较，都退出 0；简报本身出不来才退出 1。`docaxioms.json` 读不了（例如有合并冲突）时简报照出：改动、分支和 HEAD 照列，靠配置的各项写明原因；某个设置无效，只影响读它的那一项，不改用默认值。输出按次序：

1. **未提交的改动**。有，就总是第一项“先核对未提交的改动”：
   - 给总数和文件；冲突的排在最前，文字最多列 20 个，`--json` 给全部；每个带 Git 的状态码。未跟踪的逐个文件列；用户或仓库设置了隐藏未跟踪文件、忽略子模块的改动，也照样列。
   - 下一行说计划里有几条暂停的条目（见第 4 项），它们不一定说明了这些改动；一条没有，就说没有。
   - 末尾一句指向 GUIDE 的规矩（第 4 节）。
   - 核对过而没有，写“没有”；不是 Git 仓库或读不到，写“没法核对”和原因。没有首次提交的仓库照样核对。只读到一部分时，列出已知的改动并说明遗漏的地方。Git 成功退出但留下无法确认无害的诊断时，`changes.checked` 仍为假，`reason` 给出诊断。
2. **背景**：分支（或 detached）、HEAD 和它的标题、比较基线、基线之后的提交数。提交数只说明比较的范围，不说明合并或完成与否。
3. **阶段卡**：路径和全文，照原样，不解释标题。超过它自己的上限（`card.maxLines`、`maxChars`，没有设就用模板的 45 行、4000 字符）就截到上限，写明截断了。没有配置或读不到，写明原因。
4. **计划**：路径；暂停的条目，然后是等 owner 验收的条目，各给位置和那一段的文字。没有就写没有。
5. **影响**：直接用 `impact` 的结果，不另算。“先处理”和“现在复核”给总数和前 5 处位置；其余比较过的栏给条数，零不列；**没有比较的栏一律列出名称和原因**，原因相同的合并；不单独成栏的也一样带出来：标题改名没有核对、基线退化、映射和决策的 notes。目录读不全时，保留已知的结果，受影响的栏不报零。`impact.header.missed` 说明遗漏的地方。第 5 栏和简报共用映射比较给出的原因，即使只有某个映射文档的路径无法确认也要说明。仅缺基线时，`mappings.reason` 仍给出原因，文字按各映射的基线分别说明。末尾指向 `docaxioms impact`。整个 `impact` 失败时写明原因，前面几项照出。
6. 固定一行：只看了本项目目录内的当前工作树；没有看 stash、别的工作树和分支；没有运行 `docaxioms check`。

`--json` 的字段与上面六项对应：`changes`（`checked`、`reason`、`items` 各带 `path`、`status`、改名时的 `from`）、`background`、`card`（`file`、`text`、`truncated`、`reason`）、`plan`（`file`、`reason`、`paused`、`delivered`，各带 `line`、`text`）、`impact`（`impact` 命令的整份结果，或 `reason`）、`notLookedAt`。与 `impact` 一样，字段名有测试，1.0 之前不承诺不变。

未提交改动的读取做成一个函数，`impact` 报告头的“有没有未提交的改动”也改用它。两者都列出被设置隐藏的改动。

不进 `check`：会话当中工作树一直是脏的，提交前的钩子也会跑 `check`，放进去就是天天响的噪声（A7）。

## 4. 对账的规矩

先读改动，再从计划、阶段卡、日志和最近的提交里找它们属于哪件事。**只有两种情况可以接着改这些文件**：owner 让你接着做这些改动；或者这次的任务就是恢复某个暂停的条目，而眼前的改动全都能由它写下的交接解释（点了文件的名，改到的地步也对得上）。只有文件名对得上不够：条目暂停以后，别的会话可能又改了同一个文件。解释不了的部分一律原样留着，问 owner；另一个会话可能正在写这些文件，Git 看不出来，文件时间和锁也证明不了。不碰它们的工作可以照做。

不要把它们当成做完的行为写进文档。不要凭猜测丢弃、stash、提交或重跑命令；丢弃在三种模式下都由 owner 定。接手以后，先看描述、计划、阶段卡和日志是不是停在不同的进度，补齐；没有跑过的验证仍写没有跑过（A0、A1、A6、A7）。

## 5. 怎样让它真的被运行

| 场景 | 落点 |
|---|---|
| 新项目 | 模板入口的开头 |
| 已接入的项目 | `update` 之后，入口文件（`entries`）都没有提到 `docaxioms start` 时，打印一条说明和可以照抄的一行；有入口无法查看且其余入口都没提到时，只说明哪些入口读不了；不改入口，不影响退出码 |
| 能在会话开始时运行命令的 agent | 接入指南第 8 步：可以配成自动运行，并确认新会话真的收到了输出；不点名产品，不代装 |

缺失的入口跳过。指向项目外的链接、断链、目录和被拒绝读取的入口都算无法查看，不读取项目外的内容。任何一个入口提到命令就不提示。

较早的入口没有指向 GUIDE 的“Before work”（2026-12-12 之前的模板都没有），所以不能指望 GUIDE 自己传到。只在 `update` 时说一次：项目可能用别的命令或钩子包了它，放进日常 `check` 会误报。

## 6. 文字

1. GUIDE“Before work”加一段，放在第一段之后：

> At the start of a session, run `docaxioms start`, unless you were already given its report. It changes nothing. It prints uncommitted changes, the stage card, the paused and delivered items of the plan, and what `docaxioms impact` finds. Settle uncommitted changes before anything else: read them, and look in the plan, the stage card, the log and the latest commits for what they belong to. Go on with them only when the owner asks you to, or when your task is to resume a paused item and what that item says accounts for all of them; a file it names may have been changed again since. Leave what is not accounted for as it is and ask the owner: another session may still be writing it, and version control cannot show that. Work that does not touch them can go on. Do not describe them as finished behaviour. Never discard, stash or commit them, or run a command again, on a guess; discarding them is the owner's to decide in every mode. Once you take them over, bring the description, the plan, the stage card and the log to the same point, and leave what was not run as not run (A0, A1, A6, A7).

2. GUIDE“Which document owns what”的表，在“Something is to be done”之后加一行：

> | You stop before an item is done | The plan | End the item with `(paused <date>)`, the date as YYYY-MM-DD, and say in it what is left, which files hold changes not committed and how far they got; where there is no item, add one. Take the mark away when work on it goes on, and put `(delivered <date>)`, the date written the same way, in its place when it is delivered. | A1, A6 |

3. 模板入口第一段开头：“At the start of a session, run `npx --no-install docaxioms start`, unless you were already given its report: it shows uncommitted changes, the stage card and what to review.”后面接现有的“Read …”，`CURRENT.md` 一处改成“the stage card `CURRENT.md`, unless the report showed it whole”。
4. `update` 的说明：

> `No entry names docaxioms start, which shows uncommitted changes, the stage card and what to review when a session starts. Add this line near the top of AGENTS.md:`

   说明里的 `AGENTS.md` 换成项目的第一个入口；下一行照印第 3 条给入口的那一句。

5. 接入指南第 8 步，钩子一段之后：

> Where your agent can run a command when a session starts and read what it prints, set it to run `npx --no-install docaxioms start` in the project's folder, then open a new session and see that it was given the report. docaxioms does not set this up. The entry's line stays for agents that cannot.

6. README 命令表加一行：“| `start` | Shows uncommitted changes, the stage card, paused items and what to review. Read-only |”，`--json` 一句加上 `start`。README 现在 7978 字符，上限 8000，同时压缩别的句子。

## 7. 验收

- 有未提交的改动时总是第一项：有没有暂停的条目都一样；A 暂停并已提交、B 中断而没有标记时也一样。提交后写“没有”，暂停的和待验收的条目照列。
- 暂存的、未暂存的、未跟踪的、删除的、改名的、冲突的；整个新目录逐个文件列；`status.showUntrackedFiles=no` 时 `start` 和 `impact` 都照样看到；第 21 个以后的冲突文件仍在文字里；项目在仓库子目录里时只看自己的目录；没有首次提交。
- 标记：在 `openUntil` 之后、代码块里、句子中间不算；末尾有句号算；中文的标题和正文；`openUntil` 的标题找不到。
- 阶段卡：原样、超限截断、缺失。没有计划、没有 Git、没有基线、`impact` 失败，各自只影响自己那一项；没有比较的栏不显示成零。
- docaxioms 自身不改工作树、索引、引用或 `.git/` 里的其他文件，子模块的也一样；不启动 Git 的后台进程。判断文件有没有改动时，Git 和运行 `git status` 时一样要执行项目配置的过滤器。过滤器写入的任何内容（例如 Git LFS 写入的对象缓存）都不在保证之内。其他例外包括：中间层配置隐藏的嵌套子模块、标为 `assume-unchanged` 或 `skip-worktree` 的文件、文件时间、部分克隆自动取回的缺失对象、临时目录写不了时 `git diff` 更新真实索引里的时间信息；连跑两次逐字节相同；`--json` 的字段。
- 有目录读不了时，`start`、`impact`、`check`、`pin`、`garden`、`onboard` 都点名它，有没有基线都一样；没有读到的不写成没有。覆盖目录不能列出、不能进入，文件在索引中和不在索引中的组合。
- `check` 在开头提示一次，原本的 `ok` 显示为 `part`，其余标签和退出规则不变。清单不全时每条 JSON 结果都有 `missed`，读全时省略。日志、预算、章节、映射和源码的查找结论限于读到的文件，即使已读到一份日志也一样。`onboard` 的提示也涵盖建议，`garden` 先提示再列数量。
- 只影响一个目标的读取失败留在该目标。无法查看的 pin 目标记为 `unreadable`，链接检查报 `ERR`。指定的文档查过或确定不在范围内时保留 `no-match`，无法确定时说出原因。当前文档本身打不开时，`impact` 和 `pin` 报错，简报其余部分照出。
- `update`：入口没有这条命令时有说明，有时没有，无法核实时点名；入口文件不变。
- 冲突文档只计一次。锚点和指定范围的 pin 共用当前文档判断。已知排除的文件不因其他地方漏读而变成未知。当前配置忽略的目录不算清单遗漏，基线仍保护的目录在检查开始前另行遍历，连最早的预算提示也说明遍历遗漏。遍历出错只影响使用它的检查。
- 在 Dex 的临时副本上：改一半代码就停，另起一次运行，第一项是先核对；写上暂停标记再跑，仍是第一项；提交后再跑。不动现有副本。
- GUIDE 的新文字由测试守住命令名和标记的写法，与代码认的一致。

### 读取 Git 的规矩（2026-12-19，三方商定）

1. 只有 `src/git.mjs` 启动 git。读取只放行只读的命令和写法，不写仓库的设置在这里统一加，调用方盖不掉；要写的只有检查自己在项目之外建的临时仓库。
2. 读取要么读全，要么报错。能把“有一部分没有读到”说出来的调用方，才用会返回不完整结果的那个函数。
   - 读取工作树时，只放过整行可识别的换行转换、跳过改名检测和共享索引时间更新警告。启动前去掉 Git 跟踪输出设置。
   - 拒读文件只影响该文件，拒读目录或其中的 `.gitignore` 影响整个目录。路径统一按项目目录定位。全项目的排除文件、项目上层的忽略文件、项目外路径及无法定位的诊断可能影响任何文件。
3. 哪些没有提交、哪些相对基线改过，各只有一处回答。
4. 拿到无效配置而没有办法说明的函数（`impact`、`garden`），自己拒绝。
5. 测试按性质写：每个只读命令 × 每种仓库，比较项目和 `.git/` 里全部文件，并确认真的读到了东西。

## 8. 不做

- 不猜改动属于哪一条，不探测别的会话；不看 stash、别的工作树和分支；不跑 `check`。
- 不代写标记，不给标记设期限，不加 profile 键，不存状态，没有 `--fix`、`--resume`。
- 不给具体产品写会话钩子配置，不在 `onboard` 和 `check` 里查入口有没有这条命令。

### owner 已定的（2026-12-19，AD-32，四条都同意）

1. 暂停标记的写法（第 2 节）。
2. 新命令 `docaxioms start` 和它打印的内容（第 3 节）。
3. 对账的规矩：owner 让接着做，或任务就是恢复某个暂停的条目而它能解释全部改动，才接手；解释不了的原样留着问 owner；丢弃一律由 owner 定（第 4 节）。
4. `update` 多打印一条说明；GUIDE、模板入口、接入指南和 README 的文字（第 5、6 节）。

## 9. 评审意见的处理

第 1 轮（codex 3 条 P1，Pi 2 条，重叠 1 条）全部采纳：

- 暂停标记不再降低提醒级别；未提交的改动总是第一项（codex P1，Pi P2）。
- 认得出来也不能直接接手（两方 P1）。两方的改法不同：Pi 要 owner 每次确认，codex 允许有交接。先定为“暂停的条目点了名，或 owner 让接着做”，第 2 轮再收窄。
- 没有比较的栏列出名称和原因（Pi P1，codex P2）。
- 老项目由 `update` 提示（codex P1，Pi P2）。已核对：2026-12-12 之前的模板入口没有指向“Before work”。Pi 另提的 `onboard` 建议没有采纳：接入完成后一般不再跑它。
- 阶段卡是否打印，两方相反。采纳 codex：一条命令就把开工要读的给齐，会话开始自动注入时才有用；模板入口同时写明已经看到全文就不用再读，消掉 Pi 担心的重复。命令现场读同一个文件，不存在第二份。
- 其余 P2：写明没跑 `check`、没看 stash 和别的工作树；未跟踪的逐个列；“没法核对”与“没有”分开；句末标点；日期格式；接手后补齐文档的进度。

第 2 轮（Pi 同意；codex 1 条 P1）全部采纳：

- 暂停的条目点了文件的名，也不足以接手：之后别的会话可能又改了同一个文件（codex P1）。收窄为任务就是恢复该条目，而且它写下的交接能解释全部改动。
- 不单独成栏的 notes 也带出来；写明 `--json` 的字段；补齐 `update`、接入指南、README 的原文（Pi P2）。
- 模板入口也写“已经收到简报就不再运行”；交付标记的日期格式写明（codex P2）。

第 3 轮：两方同意，没有新的 P1；`update` 说明里换哪个文件名写清了（Pi）。
