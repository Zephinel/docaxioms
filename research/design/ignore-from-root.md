# 缺陷 32：`ignore` 从仓库根算起；以后怎样管兼容（Claude、codex、Pi 三轮一致，owner 2026-12-20 同意，AD-38、AD-39）

## 1. 规则（AD-38）
1. 一个路径，或它上面的任一层目录，从仓库根起匹配 `ignore` 的某一条 glob，就不读。`build` 只指根目录的 `build`（含其下全部），任意层级写 `**/build`。`.git`、`node_modules` 仍在任意层级排除。与 `budgets` 同一种 glob。
2. 一处判定：`ignoredBy(profile)`。`project()` 的 `walk` 删掉自己那套集合，也问它，进目录前剪枝；floors 的 `reached` 用同一个匹配器只看一条。
3. 取值：条件同 `files`，另禁止开头 `!`（会反过来排除其余全部）；在治理报告里仍按集合比较。有 glob 字符的照 glob 读：实测 `app/[id]` 匹配它自己，也匹配 `app/i`；只要前者写 `app/[[]id[]]`。
4. `retire` 给 Git 的排除路径里，两个固定名任意层级，不含 glob 字符的条目用从根算的 `:(exclude,literal)`；含 glob 字符的由已有的结果过滤处理。代价：这类条目下的大目录会先被列出，记为已知边界。
5. 只有一套规则，不照顾旧写法：目前没有项目在用。三份 Dex 副本的 `ignore` 都是空的，本仓库的 `templates` 只匹配到根目录。

## 2. 版本号
`package.json` 升到 `0.1.0-alpha.3`，不发布。实测：main 与已发布的版本同为 alpha.2 时，项目装了 main 而没有 `update`，检查照样通过；`update` 之后 balanced 因规范文件变了而版本没变失败，没有办法放行。只把版本号升到 alpha.3，前者报版本不符，后者正常。

## 3. 以后怎样管兼容（AD-39）
1. 以 owner 第一次在真实项目里用为界，那时在决策表记一行：项目、版本。代码判断不出“有人在用”，发布过也不等于有人用。
2. 之前：直接改，不写兼容代码。已发布的版本号不再代表别的含义：改了行为，版本号先升。
3. 之后：改变设置含义或检查结果的改动，先在那个项目的临时副本上真的升级一次；卡住就在同一个改动里处理，发布说明写清楚要改什么。
4. 记下第一个项目时，加升级测试：用仍在使用的旧版本建样例（配置里有非默认的设置），升级后再检查。放进 `npm run check`，发布流程要求它通过。现在不加。
5. 项目不升级就不受影响：它钉住版本和规范文件的哈希。

### 试过、留着备用的做法
卡住的根因是新程序用今天的规则读基线的旧配置。原型实测：旧基线写 `build`，升级后改成同义的 `**/build`，direct 和 balanced 都因基线的文档“不再被读”失败，记决定也解除不了。让 `ignoredBy` 按那份配置自己的 `core.version` 选规则（低于分界的照旧规则），就不再卡住：direct 通过，balanced 只剩记一条决定；旧规则下不起作用、升级后突然隐藏文档的条目照样拦下。需要时按这个办法加，只管那一次改动；用旧版程序读基线、或做通用的兼容层，都不划算。

讨论记录：[codex 1](codex-ignore-from-root-1.md)、[pi 1](pi-ignore-from-root-1.md)、[codex 2](codex-ignore-from-root-2.md)、[pi 2](pi-ignore-from-root-2.md)、[codex 3](codex-ignore-from-root-3.md)、[pi 3](pi-ignore-from-root-3.md)；[实现复审](ignore-from-root-review1.md)。
