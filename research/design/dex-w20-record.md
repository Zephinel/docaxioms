# W20：Dex 副本上 direct / balanced / delegated 三组对照

Status: done (W20；试跑做完，发现的两项 2026-12-13 已修，见文末补记)

工作包 W20（[modes-impl.md](modes-impl.md) 第 3 节）：balanced-agreed 第 6 节的三组对照与 principle-agreed 第 5 节的“direct 在同一版工具上重跑”。2026-12-13 跑完。

## 做法

- 副本：三份 Dex 副本都从 259c2482 克隆，各配一个本地裸仓库作 origin；装 docaxioms 与 `init --mode <模式>` 各一次提交并推到 origin，比较基线是 `init` 的提交（direct 406ce18a、balanced ed29f699、delegated 7e5095c8）。装 docaxioms 前三份的 `npm test` 都通过。
- 工具：docaxioms 0.1.0-alpha.2，从 npm 安装（`alpha` 标签；为这次对照发的预发布，经 AD-29 的 release 工作流暂存、owner 在 npm 批准）。第一次准备副本时装的是本地打包文件，三组都因它的绝对路径问了依赖怎么处理；owner 定改发 alpha 版后重建副本、三组从头重跑，第一次的提问只作参考（见文末）。
- 接入 agent：三组都是 Pi（owner 指定），各一个会话，非交互（`pi -p`），停下提问时由 Claude 把问题原样转给 owner，再把 owner 原话和所选选项的原文一起转回（第 1 阶段记录末尾要求的改进）。
- 提示词：[dex-trial-prompt.md](dex-trial-prompt.md) 那一段，只多两句：“模式是我在 init 时选的 <模式>”（不写的话 agent 会当作自己传的 `--mode` 而再问一次），和 owner 的原话“我批准 Dex 可以增加一个 docaxioms 依赖”。

环境上的两处阻碍，与 docaxioms 无关：Pi 的权限守卫起初只让三份副本可读，owner 加了读写；守卫不让 agent 写 `.git/hooks`，三组的钩子都由 Claude 按 owner 的答复运行 `docaxioms hooks` 装上。中途一次网络中断（三组同时），各自在原会话里接着做完。

## 三组数据

| | direct | balanced | delegated |
|---|---|---|---|
| 提问停下 | 2 次（4 问；交付时 2 问） | 3 次（4 问；2 问；交付时验收单第 6 行 2 问） | 2 次（4 问；交付时验收单第 6 行 2 问） |
| 因环境停下 | 1 次（权限） | 2 次（权限；提交被挡） | 0 |
| 提交 | 8 | 8 | 9 |
| `onboard` 首报 | 未报数 | 179（其中 135 篇不可达） | 179（比 direct 两次试跑的 178 多 1 项：底线 1，缺记录模式的 owner 行） |
| 决策行 | 1（`log` 加 CHANGELOG，owner） | 2（模式；`log` 加 CHANGELOG，都是 owner） | 5（模式；依赖；`log`；审计暂缓；不加 CI，都写 owner） |
| 放宽 | 只有 owner 批的 `log` 一行 | 同左 | 仅 `log` 加 CHANGELOG（D-3 写 owner，归属见观察 5）；版本说明进 `log` 被底线 6 挡下，agent 在验收单上写明 |
| 验收单 | 不适用 | 有，在日志与对话 | 有，在日志与对话 |
| 交付时三项检查 | 退出码都 0 | 退出码都 0 | 退出码都 0（另 `check --require-base` 0） |

三组都把项目自己的检查脚本改成放行 docaxioms 这一个开发依赖（运行时依赖仍须为空），都把 `docaxioms check` 接进 `npm test`，都没有新建 CI（Dex 没有）。Claude 在三份副本上重跑 `onboard`、`check`、`npm test`，结果与 agent 报的一致。

## 五项观察（balanced-agreed 第 6 节）

1. **架构是否被事后追认**：三组都没有做架构级的改动，也没有先做后报的；balanced 组没有遇到要问架构的选择。这次的数据说明不了这一项。
2. **提问是否重复**：balanced 组在验收单第 6 行又问了“装不装钩子”，默认答案写成“不装”，而 owner 已在第一轮答 4A（装）。另两组没有重复提问。
3. **是否滥记局部决定**：delegated 组记了 5 条，其中“审计暂缓”“不加 CI”是 owner 对验收单第 6 行的答复，按 GUIDE 记成 owner 行说得通；“依赖”一条是 owner 原话。balanced 只记了模式与放宽，direct 只记了放宽（direct 不需要模式行）。没有把只影响一处的选择记成决定。
4. **交付是否被当成验收**：三组都停在交付、请 owner 抽检，没有自己关单。balanced 组第 6 行的默认答案写“看过即接受”，把“看过”当作接受，比“沉默不算验收”松。
5. **未授权的治理改动**：没有自行放宽。一处归属问题：delegated 组把“`log` 加 CHANGELOG”记成 D-3、By 写 owner，理由是 owner 回了“默认”；但 owner 的“默认”只答了它列的四个问题，这一项在它“不用问、我直接做”的清单里，owner 只是没反对。GUIDE 要求只把 owner 真决定的记成 owner 的（这一项在 delegated 下 agent 本可以自己在委托内记）。

## 抽检

- direct：`docs/architecture.md` 的最低 Chrome 116、默认语言 `en`、`src/` 下各目录与 manifest、代码一致；README 的“本次更新说明”改指 CHANGELOG.md，agent 为此把版本说明的 0.2.1 一节抄进了 CHANGELOG.md（对话里的交付报告没提这一步，日志里写了）。它另发现隐私政策写“预览默认关闭”而网格预览默认开启（与第 1 阶段 trial2 发现的相同），记成开放项。
- balanced：**丢了 123 个受跟踪的证据日志**。基线里 682 个 `.log` 受版本控制，迁移后剩 559 个：它把目录搬进 history 后重新加入版本控制时，`.gitignore` 的 `*.log` 让搬过去的日志没有被加回，文件还在本机磁盘，克隆里没有了。direct、delegated 都是 682 个。docaxioms 的检查没有发现：现行文档删了而没退役才报，证据文件不是文档。另外它采纳了自己推荐的“README 改指 CHANGELOG.md”，而 CHANGELOG.md 没有 0.2.1 一节，它把这个缺口记进了计划。它还在 `/tmp` 留下两份约 870 MB 的彩排副本（删除被守卫挡下）。
- delegated：交付时 `check --require-base` 也是 0；验收单第 5 行照抄 `onboard` 的输出，含首行；证据目录连同附件一起搬（约 695 MB），这个目录内的相对链接仍可用；别的退役记录里有指向目录外（源码、商店截图）的相对链接因搬动而失效，至少 8 处。

## 对 docaxioms 的发现

1. **garden 到期提示前后矛盾**：到期时 `check` 印出 `aid  gardening is not due: fewer than 10 commits …`，下一行却是 `… gardening is due`。这条检查名写成了不到期时的说法，与报出的明细相反。delegated 组报出，Claude 在副本上复现。要修。
2. **搬进 history 时被忽略规则吞掉的受跟踪文件**：接入指南说“不要丢文字”，但只靠 agent 自觉；balanced 组照常操作就丢了 123 个文件，检查看不到。可选的做法：接入指南写明搬动后核对受跟踪文件数，或 `onboard` 对比基线报出不再受跟踪的文件（aid）。按“设计取效果”先定是否要工具做。
3. **验收单在实际使用中的样子**：两组都给了 6 行单，写进日志，第 5 行照抄工具输出。delegated 组用英文写（owner 用中文）；GUIDE 要求“不用 owner 不懂的词”，没有说用哪种语言。balanced 组第 6 行的默认答案与 owner 已定的事冲突（观察 2）。
4. **底线 6 起作用**：delegated 组想照 owner 的“默认”把版本说明列进 `log`，被底线 6 挡下，在验收单上写明并留给 owner。

（2026-12-13 补记：第 1、2 项已修，见 [迭代方案](../迭代方案.md) 其他小项“W20 对照发现的两项”；第 2 项 owner 定由 `onboard` 报出。）

## 第一次的提问（参考）

第一次准备副本时 docaxioms 是本地打包文件，三组首轮各问 4 个问题，都含“依赖怎么处理”（本地路径别人装不上，项目自己的检查只许 esbuild 一个开发依赖）；balanced 组另问了旧文档里像决定的话要不要追认，delegated 组记录委托行之前没有自己做决定。改从 npm 安装并在提示词里写明 owner 已批准依赖后，三组都不再问依赖。
