# W9：第 2 阶段的检查在 Dex 副本上各报出一次

Status: open (第 2 阶段末的验收；第 3 阶段分模式的结果另记)

2026-12-07，docaxioms 取 main 的 c104868（W8 合入后）。[modes-impl.md](modes-impl.md) 第 2 节 W9 要求每个新检查在真实项目上报出一次，自然出现不了的在副本上造出来并记下是造的。验收单位就是这一条：W2–W8 新加的 13 个检查行各报出一次，13 行都报出了。各行的每一种消息由单元测试按消息码守住（测试比的是码，不比文字），这里不穷举；下表另把造得出的大部分消息、W4 治理报告的各部分、W6 的旧行 note 与 W8 的 `--require-base` 各造了一次，是额外的数据。

## 副本

上次试跑的副本（Dex-trial2）已不在磁盘上，接入后的状态无从取回，所以重建了一份，没有再请 agent 接入：

1. Dex 259c2482（两次试跑的同一起点）克隆到 Development 下的 Dex-w9，本地裸仓库 Dex-w9-origin.git 作 origin，`history.base` 保持模板值 `origin/main`。
2. `init`（docs/ 缺省），提交 0fc91b0c。
3. **轻量接入，Claude 造的**，提交 abf69cc6，推到 origin 作比较基线：`codeExtensions` 设 .js 与 .mjs；`log` 加 CHANGELOG.md 与 docs/releases 下的版本说明（第二次试跑 owner 批准的同一条）；`codeToDocs` 把 src 映射到架构页；索引链上旧索引、架构页、设计页与 CHANGELOG；决策行 D-1 记下 CHANGELOG 与版本说明算记录、架构页跟着 src，落点是索引的 Settings 节。只有 `init` 的基线没有这些设置，与基线比的检查无物可比：同样回放真实提交，只有连线 aid 的计数变了（150 → 152，两份新版本说明；这一次的输出在 Dex-w9-probes 里，没有进摘录）。
4. **自然的一批**：把 Dex 在 259c2482 之后的 11 个真实提交（到 0.2.3 发版）原样 cherry-pick 到基线之上（w9-natural，e6ef6225），逐个提交跑 `check`，就是 CI 逐次推送看到的。
5. **造的**：每种消息从基线起一个分支，只改一处，提交后跑 `check` 或 `onboard`。脚本与每次的原始输出在 Development 下的 Dex-w9-probes 文件夹（不入库）。

副本 19,515 个受跟踪文件。基线本身 `check` 就失败（未接入：135 份文档不可达、37 处断链、1 处路径），所以退出码看不出新检查有没有改变它。改比失败的行（这两次比较的输出也只在 Dex-w9-probes 里）：W1 之前的代码（760a045）与现在的代码在基线和自然的一批上，`check` 的 FAIL 行与 `onboard` 待修的项只差一项，即旧代码报副本 pin 的 docaxioms 提交（c104868）与正在运行的检出（760a045）不同，与新检查无关；其余相同。所以新机制在这份存量项目上只多出 aid 与 note（[modes-impl.md](modes-impl.md) 第 0 节第 6 条末句）。在本分支提交之后跑的探针也报这一项（检出到了本分支的提交），同样与所测的检查无关。

## 结果

“自然”是 Dex 的真实提交报出的，其余都是造的。

| 行（W） | 改了什么 | 结果 |
|---|---|---|
| 日志保留开头与旧记录（W3，aid） | **自然**：真实提交往 CHANGELOG 开头的 `## [Unreleased]` 节里加条目 | aid，CHANGELOG.md；11 个提交里第 4 个起每次都报（见下面第 1 条） |
| 同上 | 在带日期的 `[0.1.0] - 2026-01-16` 节里加一条 | aid，同一句消息 |
| 同上 | 删掉一份版本说明 | aid，说这份基线日志不在了 |
| 决策行不变（W3，gate） | 改 D-1 的“决定什么” | FAIL，D-1 改了 |
| 同上 | `decisions.landedSection` 指向表后新加的标题 | FAIL，D-1 不在落点节里了 |
| 同上 | 删掉 D-1 这一行 | FAIL，基线的行不在了 |
| 同上 | 把 D-1 挪到同一文件新加的第二张表 | ok：行按 id 配对，挪动不算改 |
| 同上 | `decisions.id` 改成 DEC- | FAIL，按新前缀找不到 D-1，要把所有行连同 id 一起挪 |
| 同上 | 删掉决策文件 | FAIL，基线的决策文件连同 1 行不在了 |
| 同上 | profile 去掉 `decisions` | FAIL，不再指名决策文件而基线有 1 行 |
| 同上 | 决策文件换成指向别处的链接 | FAIL，决策文件现在是链接 |
| 基线的现行文档仍被读或退役（W5，aid） | 删设计页及其索引链接 | aid，点名路径 |
| 同上 | `ignore` 写设计页 | aid，文件还在而检查不读 |
| 基线的核心版本不删不降（W5，aid） | `core.version` 改 0.0.9；另一次删掉 | aid，分别说降了与删了 |
| 连线（W6，aid） | **自然**：未接入的 Dex 本来如此 | 基线上 140 项，都是没有代码 pin 也不在 `codeToDocs` 里的描述文档；只有 `init` 时 150 项，即 149 份文档加一行“`codeExtensions` 为空而有 469 个源码文件”（149 − 140 = 9：CHANGELOG、架构页与 7 份版本说明） |
| N（W6，aid） | `card.maxLines` 改 60，不记决定 | aid，`{"set":"card.maxLines","template":45,"now":60}` |
| 旧行不认领新允许行（W6，note） | 同上，再把这一行写进 D-1 落点节的 `docaxioms-allow` 块 | N 照报，另一条 note 点名 D-1、落点与这一行 |
| 底线 2（W7，aid） | AGENTS/CLAUDE 预算 100 行改 150 | aid 2 项（两个 glob 各一） |
| 底线 4（W7，aid） | `log` 去掉版本说明；`reachable` 缩成 `docs/[a-q]`；`entries` 去掉 AGENTS.md；`pathPrefixes` 换成 src/；`init.docs` 改名 | 各一次 aid；`log` 那次按文件出 7 行，其余合成一行 |
| 底线 5（W7，aid） | `history.base` 改 HEAD~3；另一次改成解析不了的 origin/nope | 两次都是 aid |
| 底线 6（W7，aid） | `ignore` 写架构页；`ignore` 写 chrome-web-store 文件夹；设计页写进 .gitignore 并取消跟踪；`log` 加设计页；根目录新加一份 .md 并 `ignore` 它 | 前四次是受保护文档被藏（6 份那次合成一行），最后一次是 `md-unread` |
| 底线 7（W7，aid） | 改 `core.dir`；改 `core.source`；给公理文件加一个换行并改 pin；给 GUIDE 加一个换行并改 pin，版本不变 | 各一次 aid；公理那条要求核对有没有记下 owner 原话的决定行 |
| 底线 8（W7，aid） | `codeExtensions` 去掉 .mjs；`ignore` 写 src | 两次都是 aid，后一次 106 个代码文件 |
| 代码改了而映射的文档没改（W8 改了它的基线，不是新行） | **自然**：0.2.2 发版提交只改 src 下的 release-info.js | aid 1 项；下一个改了架构页的提交起不再报 |
| `--require-base`（W8，gate） | `history.base` 改 origin/nope，`codeToDocs[0].base` 写 origin/release | FAIL 2 项，按 ref 各一行并写出设置名 |
| 同上 | `codeToDocs` 写成无效的 | FAIL，它的基线未知 |
| 同上，浅克隆 | depth 1 克隆自然的一批，再取 origin/main 的 depth 1 | 两边没有共同的提交，git 找不到合并基：基线类检查全是 note，本行 FAIL；`--deepen 20` 后找到基线，本行转为 note（abf69cc6f243），日志 aid 照报 |
| 同上，没有 origin | 克隆后删掉远端，带 `--require-base` | 本行 FAIL，基线找不到 |
| 不带参数，没有 origin（W8 改了基线的两项） | 同一份克隆，不带参数 | history 文件检查与 `codeToDocs` 只出 note，不再拿 HEAD 比 |
| 治理报告（W4，`onboard`） | **自然**的一批 | “nothing changed”（没有设置变化，不列文件） |
| 同上 | 改预算、`card.maxLines`、`ignore`，改设计页、删一份版本说明 | 三条 changed，前两条带 `from`，`ignore` 是基线之后新设的、不带；同批交集列出这两份基线文件 |
| 同上 | 改 `core.source`、改 GUIDE 的 pin、改 D-1 的“决定什么” | “core, listed and not judged”两条，“decision row changed”一条带 `from` |
| 同上 | `ignore` 写成无效的 docs/repairs/（末尾有 /） | 一条 note：设置无效，看不出这一批改没改它 |
| 同上，首次接入 | 在一份克隆里把 origin/main 指向 `init` 之前的 259c2482，HEAD 取 `init` 的提交，另一次再把 `card.maxLines` 改 60 | 对照模板；改了的那次列一条 “looser than the template”；两次都有首次接入的 note，同批交集都列出 docs/README.md（见下面第 6 条） |

表里没有、值得一提的（不是穷举）：W3 的状态往回走（`decision-status-moved`）。基线只有一行 D-1，是 active，没有可以退回的状态。它的另一句“状态没了”任何输入都报不出：W3 只比读得懂的状态，状态格清空或缺格时读不懂，交给旧有的落点检查，那里报状态无效（gate，造过一次）。W2 浅克隆里“合并基可能在边界之外”那一支在副本上没有造出来（各种深度下不是找不到合并基，就是证明了它），由 test/require-base.test.mjs 守住。W1 没有自己的检查行，它的解析由上面读 D-1 的各行用到。

耗时：自然的一批上 `check --require-base` 约 3.5 秒，W1 之前的代码约 2.4 秒。

## 要 owner 看的

按 AD-7 这些是报告数据，本包不改代码。第 1、2 条是检查在真实提交上的行为，第 3、4 条是分组与措辞，第 5 条是 W 之前就有的，第 6 条是治理报告在首次接入时的行为。

1. **CHANGELOG 开头的 `[Unreleased]` 节：AD-22 预见的后果，这是第一份真实数据。** AD-22（owner，2026-12-03；迭代方案的 [log-records](../迭代方案.md#log-records)）已定：在第一个标题带 YYYY-MM-DD 日期的地方切一刀：之前是开头，要原样不动；之后是记录，只能在前后加。Dex 的 CHANGELOG 第 8 行是 `## [Unreleased]`，第一个带日期的标题在第 364 行（`[0.1.0] - 2026-01-16`），之后的版本都记在 `[Unreleased]` 下，版本说明另放 docs/releases。所以每个记一笔的提交都改了开头，出 aid（11 个提交里 8 次）。AD-22 写明 Keep a Changelog 的 `[Unreleased]` 落在开头、改它会报出，并把日志检查升 gate 留到模板与 GUIDE 写定日志格式之后；Dex 上 11 个提交里 8 次，就是那时要看的数据。
   可选的做法（前两项的后果在副本上量过）：
   - 照旧报：AD-22 定下的就是这样。现在是 aid，不挡合并。
   - 项目自己把 CHANGELOG 移出 `log`（项目 profile 的选择，不改 docaxioms）。在 Dex 上：多出底线 4 的 aid（基线的日志移出了 `log`，W12 之后在 balanced 与 delegated 下是 gate），N 的 aid（`log` 与模板的差异是新的），连线 aid 多一项；它从此当描述文档受检，路径与命令两个 gate 会读它（Dex 这次两个都没有多出失败：路径一项与基线相同），落在 `reachable` 里还要从入口链到；日期节也不再受 A5 守护。接入指南第 6 节还说变更清单进 `log`，要一起改。
   - 让检查认一个可变的开头节：这会推翻 AD-22，也要从内容推断哪一节是“未发布”，是我们定下不做的那类推断。

   我建议照旧报，本包不改指南也不改检查，这一条数据留给日志检查升 gate 的决定；接入指南第 2 节 `log` 一行可以补一句，说留有原地编辑的“未发布”节的变更清单每次记一笔都会出这条 aid，由 owner 定是否要改。
2. **只改版本号的发版提交出 `codeToDocs` aid。** 0.2.2 发版只改了 release-info.js 里的版本字符串。这条 aid 只看有没有改，不看改的是什么：记 1 次相关变更、0 条值得改文档的发现。
3. **底线 4 去掉 `log` 里的一个 glob，按文件出 7 行。** 同一条的 `reachable`、`entries`、`pathPrefixes` 与底线 6 都把文件合进一行；可以照样合。
4. **共用的提示句不都贴切。** 底线 2、4、6、7、8 的消息，除了 `md-unread` 与公理哈希那两条各有自己的结尾，都以“if it is meant (a folder moved, source retired), show it to the owner with the reason”结尾。括号里的例子贴切的是底线 4、底线 8 和底线 7 的 `core.dir`；对底线 2（预算提高）、底线 6（文档被藏）、底线 7 的 `core.source` 与同版本的 pin 变化不贴切，只有后半句贴切。
5. **`ignore` 写成 glob 时什么都不匹配，也不说。** `ignore` 只收路径（接入指南第 2 节），而 `docs/repairs/**`、`docs/chrome-web-store/*.md` 都是有效的路径写法，所以 profile 检查通过，文件照样被读，也没有一条消息说这个 glob 什么都没匹配（`ignore` 这项设置本身仍由 N 与 `onboard` 报出）。W 之前就如此。
6. **同批交集列出这一批改过的所有基线文件。** 除只改了 `gonePaths` 的一批（它豁免）之外，只要有一项设置变了（或无效），治理报告的同批交集就列出这一批改、删的每一份基线文件，不按设置收窄：这是 W4 定下的（[modes-impl.md](modes-impl.md) W4 的同批交集一条：逐项推算三轮都有漏）。首次接入时，`init` 自己写的 `core.dir` 与 pin 也算变了的设置（src/governance.mjs 第 195 行的注释），所以只跑 `init`、什么都没放宽，也列出 `init` 改名的 docs/README.md；不过在 Dex 上 `log` 与模板不同，单这一项就会让它列出。真实的接入里这一行会列出搬动的每一份文件（第二次试跑搬了 19,120 份），owner 从中看不出放宽碰到了什么。按设置收窄是 W4 放弃的做法，不再提；可选的是照旧，或给这一行设上限、只印前若干个与总数。
