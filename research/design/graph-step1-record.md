# 依赖图第 1 步：锚点 pin 的实现记录

Status: done（2026-12-19；实现 codex，审查 Claude、codex 新会话、Pi）

规则见 [graph-step0.md](graph-step0.md)（AD-30），任务书见 [graph-step1-brief.md](graph-step1-brief.md)。

## 做了什么

- 摘要 v1：`src/passages.mjs`。锚点 pin 的解析、检查、写入和改名改指：`src/pins.mjs`。成环：`src/pin-cycles.mjs`。
- 原来的代码 pin 检查改名为“pins are valid and code pins match the current source”，仍是 gate；新增两项 aid：“anchor pins match their passages”“anchor pins form no cycles”。连线 aid 和 `garden` 把锚点 pin 也算上。
- GUIDE 的 Anchor pins 一条随代码合入。

## 评审

- 第 1 轮：[codex](codex-graph-step1-1.md) 一条 P1（pin 插在 `<a id>` 段落中间会断开段落），[Pi](pi-graph-step1-1.md) 无 P1。Claude 另发现同一节里互钉误报成环、三处小问题。[修复](graph-step1-fix1.md)只收窄规则和措辞，不加功能。
- 第 2 轮：[Pi](pi-graph-step1-2.md) 无 P1。[codex](codex-graph-step1-2.md) 报一条 P1（指向子节的环漏报），实跑不成立：标题行本来就归子节。没有改代码，例子留成测试。

## 验证

- 摘要与一份独立写的原型在本仓库全部受跟踪文档的 3130 个锚点上逐个相同；每块之前插 pin、全文换成 CRLF 加 BOM，无一改变。
- 逐处破坏摘要、改名和成环的代码，测试都能发现。
- Dex 的临时副本（W20 的 direct 副本，各场景另起一份）：架构页和设计页各写一遍“主题”规则，设计页钉架构页。

| 场景（都是造出来的改动） | 结果 |
|---|---|
| 新 pin 没有摘要 | gate 失败；`pin --write --file` 填上后通过 |
| 架构页的默认主题改一个词 | 摘要 aid 报设计页一条，gate 通过 |
| 架构页的标题改名 | gate 失败并提示；`pin --relocate` 改指后都通过 |
| 两页互钉 | 成环 aid 报一条，含两处 pin |
| 下一节前加 `<a id>`、全文换成 CRLF | 都不报 |
| 没有锚点 pin 的原样副本，新旧代码对比 | 只有检查名和连线 aid 的措辞不同 |

## 留给后面

- 第 2 步：`impact`、等待上游与截断（规则已定，graph-step0 第 5 节）、收紧 `pin --write --all`；GUIDE 届时加“上游还在等待的 pin 先不刷新，环内除外”。
- 摘要 aid 的信噪比还没有数据，按 AD-7 在试点上累计。
