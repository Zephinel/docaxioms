# W9：第 2 阶段的检查在 Dex 副本上各报出一次

Status: open (第 2 阶段末的验收；第 3 阶段分模式的结果另记)

2026-12-07，docaxioms 取 main 的 c104868（W8 合入后）。[modes-impl.md](modes-impl.md) 第 2 节 W9 要求每个新检查在真实项目上报出一次，自然出现不了的在副本上造出来并记下是造的。

## 副本

上次试跑的副本（Dex-trial2）已不在磁盘上，接入后的状态无从取回，所以重建了一份，没有再请 agent 接入：

1. Dex 259c2482（两次试跑的同一起点）克隆到 Development 下的 Dex-w9，本地裸仓库 Dex-w9-origin.git 作 origin，`history.base` 保持模板值 `origin/main`。
2. `init`（docs/ 缺省），提交 0fc91b0c。
3. **轻量接入，Claude 造的**，提交 abf69cc6，推到 origin 作比较基线：`codeExtensions` 设 .js 与 .mjs；`log` 加 CHANGELOG.md 与 docs/releases 下的版本说明（第二次试跑 owner 批准的同一条）；`codeToDocs` 把 src 映射到架构页；索引链上旧索引、架构页、设计页与 CHANGELOG；决策行 D-1 记下后两项，落点是索引的 Settings 节。只有 `init` 的基线没有这些设置，与基线比的检查无物可比：同样回放真实提交，只有连线 aid 的计数变了（150 → 152，两份新版本说明）。
4. **自然的一批**：把 Dex 在 259c2482 之后的 11 个真实提交（到 0.2.3 发版）原样 cherry-pick 到基线之上（w9-natural，e6ef6225），逐个提交跑 `check`，就是 CI 逐次推送看到的。
5. **造的**：每条检查从基线起一个分支，只改一处，提交后跑 `check`。脚本与每次的原始输出在 Development 下的 Dex-w9-probes 文件夹（不入库）。

副本 19,515 个受跟踪文件。基线本身 `check` 就失败（未接入：135 份文档不可达、37 处断链、1 处路径），所以退出码看不出新检查有没有改变它。改比失败的行：W1 之前的代码（760a045）与现在的代码在基线和自然的一批上，`check` 的 FAIL 行与 `onboard` 待修的项只差一项，即旧代码报核心文件与 pin 不符（副本 pin 的是新版的核心），其余相同。所以新机制在这份存量项目上只多出 aid 与 note（第 0 节第 6 条末句）。

## 结果

| 行（W） | 怎样报出 | 自然/造的 | 结果 |
|---|---|---|---|
| 日志保留开头与旧记录（W3，aid） | 真实提交往 CHANGELOG 的 `## [Unreleased]` 节里加条目 | 自然 | aid，CHANGELOG.md；11 个提交里第 4 个起每次都报 |
| 连线（W6，aid） | 未接入的 Dex 本来如此 | 自然 | 基线上 aid 140 项，都是没有代码 pin 也不在 `codeToDocs` 里的描述文档；只有 `init` 时 150 项，另有一行说 `codeExtensions` 为空而有 469 个源码文件 |
| 代码改了而映射的文档没改（W8 改了它的基线） | 真实的 0.2.2 发版提交只改 src 下的 release-info.js | 自然 | aid 1 项；下一个改了架构页的提交起不再报 |
| 决策行的“问什么”“决定什么”不变（W3，gate） | 改 D-1 的“决定什么” | 造的 | FAIL，D-1 |
| 基线的现行文档仍被读或退役（W5，aid） | 删设计页及其索引链接 | 造的 | aid，点名设计页的路径 |
| 基线的核心版本不删不降（W5，aid） | `core.version` 改成 0.0.9 | 造的 | aid，0.1.0-alpha.0 降到 0.0.9 |
| N：相对模板的新差异有决定行（W6，aid） | `card.maxLines` 改 60，不记决定 | 造的 | aid，`{"set":"card.maxLines","template":45,"now":60}` |
| 旧行不认领新允许行（W6，note） | 同上，再把这一行写进 D-1 落点节的 `docaxioms-allow` 块 | 造的 | N 的 aid 照报，另一条 note 点名 D-1、落点与这一行 |
| 底线 2：预算不升（W7，aid） | AGENTS/CLAUDE 预算 100 行改 150 | 造的 | aid 2 项（两个 glob 各一） |
| 底线 4：覆盖不缩（W7，aid） | `log` 去掉版本说明那一条 | 造的 | aid 7 项，每份版本说明一行 |
| 底线 5：`history.base` 能解析、不从 HEAD 数（W7，aid） | `history.base` 改 HEAD~3；另一次改成解析不了的 origin/nope | 造的 | 两次都是 aid |
| 底线 6：受保护文档不被藏（W7，aid） | `ignore` 写架构页；另一次把设计页写进 .gitignore 并取消跟踪 | 造的 | 两次都是 aid，分别说 ignore 与 git |
| 底线 7：核心的文件夹、来源与公理（W7，aid） | `core.source` 改成别的地址；另一次给公理文件加一个换行并改 pin 的哈希 | 造的 | 两次都是 aid；公理那条要求核对有没有记下 owner 原话的决定行 |
| 底线 8：基线读的代码仍被读（W7，aid） | `codeExtensions` 去掉 .mjs | 造的 | aid |
| `--require-base`（W8，gate） | `history.base` 改 origin/nope，`codeToDocs[0].base` 写 origin/release | 造的 | FAIL 2 项，按 ref 各一行并写出设置名 |
| 同上，浅克隆（W2 的证明规则） | depth 1 克隆自然的一批，再取 origin/main 的 depth 1 | 造的 | 证明不了合并基：基线类检查全是 note，本行 FAIL；`--deepen 20` 后找到基线，本行转为 note（abf69cc6f243），日志 aid 照报 |
| 同上，没有 origin | 克隆后删掉远端 | 造的 | history 文件检查与 `codeToDocs` 只出 note，不再拿 HEAD 比 |
| 治理报告（W4，`onboard`） | 自然的一批 | 自然 | “nothing changed”（没有设置变化，不列文件） |
| 同上 | 改预算、`card.maxLines`、`ignore`，改设计页、删一份版本说明 | 造的 | 三条 changed 各带 `from`，同批交集列出这两份基线文件 |

W1 没有自己的检查行：它的解析由 W3 与 W6 读 D-1 的几行用到。W3 的“状态只往前走”没有造：D-1 是 active，没有可以退回的状态。

耗时：自然的一批上 `check --require-base` 约 3.5 秒，W1 之前的代码约 2.4 秒。

## 要 owner 看的

按 AD-7 这些是报告数据，不是待修的缺陷。第 1、2 条是检查在真实提交上的行为，第 3、4 条是分组与措辞。

1. **CHANGELOG 的 `[Unreleased]` 节。** Dex 照 Keep a Changelog 写：新条目加进已有的 `## [Unreleased]` 节，发版时把这一节改名成版本号。日志检查把整节看作一条旧记录，所以项目每次照惯例记一笔都出 aid（11 个提交里 8 次）。这是 A5“日志只追加”和这种写法之间真实的冲突，不是解析错误。接入指南第 2 节 `log` 一行要求把 CHANGELOG、版本说明当作记录写进 `log`，但没说这种原地编辑的节。可选：照旧报，由项目改写法；在指南那一行写明，留有原地编辑的“未发布”节的变更清单不是只追加的，不写进 `log`（它照现行文档受检）；让检查认一个可变的开头节（要从内容推断哪一节是“未发布”，这正是我们定下不做的那类推断）。我建议第二种：只改指南的一句话，检查不变。
2. **只改版本号的发版提交出 `codeToDocs` aid。** 0.2.2 发版只改了 release-info.js 里的版本字符串。这条 aid 只看有没有改，不看改的是什么，属于第 3 步依赖图的噪声数据：记 1 次相关变更、0 条值得改文档的发现。
3. **底线 4 的日志一条去掉一个 glob，按文件出 7 行。** 一条设置的改动可以合成一行，再把文件列在里面（底线 6 已经这样写）。
4. **底线 7 改 `core.source` 的消息结尾是通用的提示**（“if it is meant (a folder moved, source retired)”），与来源改动不贴切。底线 2、4、6、8 共用这句，在那几处是贴切的。
