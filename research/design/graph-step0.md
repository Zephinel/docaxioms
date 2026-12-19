# 依赖图第 0 步：锚点摘要的规则

Status: done（定稿，Claude、codex、Pi 一致；owner 2026-12-19 同意，AD-30；第 1 步照此实现）

总次序第 4 阶段的第一步（[迭代方案](../迭代方案.md) 第二节、第六节；目标设计见 [graph-agreed.md](graph-agreed.md)）。本步只定规则，不加命令和检查；第 1 步照它实现。讨论记录：[codex 第 1 轮](codex-graph-step0-1.md)、[Pi 第 1 轮](pi-graph-step0-1.md)；[codex 第 2 轮](codex-graph-step0-2.md)、[Pi 第 2 轮](pi-graph-step0-2.md)；[codex 第 3 轮](codex-graph-step0-3.md)、[Pi 第 3 轮](pi-graph-step0-3.md)。Pi 第 3 轮的一条 P1（GUIDE 里标题改名一句）改好后，Pi 复核同意。

## 1. 要解决什么

下游段落用 `<!-- pin: docs/x.md#锚点@v1:摘要 -->` 钉住上游段落。摘要要满足两条：

- 上游写的内容变了，摘要就变（A2）；
- 只做维护动作（增删或刷新上游自己的 pin、改本节标题、加锚点、链接随文件搬家改目标、换行符不同），摘要不变。否则刷新中游会唤醒整串下游，提前截断永远不发生（A7）。

## 2. 摘要规则（v1）

**段落**照 AD-11 现有的切法：标题指它的整节，含更低级的子节，到同一容器里同级或更高级的标题、或容器结束为止；`<a id>`、`<a name>` 指它命名的那一块，或那个标题的节。同一位置的几个名字是同一段，摘要相同。

**计算**用上游全文的一份副本：去掉开头的 BOM，CRLF 读作 LF（AD-17），再解析、切段。不先归一就切，CRLF 文件的节末会剩一个单独的 `\r`。这份副本只用来算摘要；写回文件仍用原文和原文的偏移。

1. **去掉**：段落自己的标题（子标题是正文，保留）；只用来命名的 `<a>`（有 `id` 或 `name`，没有别的属性）的起止标签，中间的文字保留；写法正确的 pin 注释（代码里的示例不是注释，保留；普通注释保留）；链接定义行。
2. **链接和图片**照 `withoutLinkTargets` 读：文字、标题、“这是一个链接”算，目标不算。行内写法和引用式写法因此一致。例外：自动链接 `<https://…>` 的地址就是读者看到的文字，保留原文。
3. **空白**，代码块之外：因第 1 条而只剩空白或引用符 `>` 的行整行去掉；行末因第 1 条剩下的空格去掉；连续的空行（含只有 `>` 的行）算一个空行；首尾的空行去掉。代码块一字不动。
4. 各行用 LF 连接，末尾不加换行，对 UTF-8 字节算 SHA-256，写前 12 位；比较时接受 8–64 位前缀，与代码 pin 一样。

结果为空的段落不能钉。

**为什么这样处理空白。** 定稿的“只删被清空的行”会让“加一条独占一行的 pin，后面空一行”改变摘要；第 1 稿的“删所有空行”又会漏掉并段和代码块里的空行。合并连续空行同时避开两者。

**为什么目标不算。** 搬家、退役、标题改名都会成批改写链接目标，算进去就唤醒所有下游；下游依赖的是上游写的话，那些话没变。把链接改指另一份规范确实可能有意义，所以 `impact` 把“链接改指、正文没改”和已定的“pin 增删或改指、正文没改”列在同一栏，给人看，不传播。

**原型实测**（不入库）：26 个构造用例（第 6 节的摘要部分）全部符合；在本仓库全部受跟踪文档的 3052 个锚点上，每块之前插一条独占一行的 pin 并沿用原有的空行，或把全文换成 CRLF，摘要无一改变；每个段落末尾加 pin，只有一处解析被正文里的特殊写法打断而改变（影响 2 个锚点）。本仓库历史里 1083 次段落改动，只改链接目标的是 0 次，所以目标算不算是按上面的理由定的，不是数据定的。

## 3. 写法与版本

| 写法 | 状态 |
|---|---|
| `docs/x.md#cache` | 新锚点 pin，还没有摘要：`unpinned`，gate；`pin --write` 填 |
| `docs/x.md#cache@v1:4f2a9c01b7de` | 按 v1 校验 |
| `docs/x.md#cache@4f2a9c01b7de`、`@v1:`、不认识的版本 | 语法错，gate |
| `#L10`、`#L10-L30`、`#L10-30` | 始终是行号，现有代码 pin，写法和含义都不变 |

- **版本写在 pin 里，不写在 profile 里**：写在 profile 里，规则一升级全仓同时失配，分不清哪条的上游真的变了。
- 填写和点名刷新都写当前最新版本，因为刷新就是重新核对；`--relocate` 保留原版本和摘要。v1 的含义以后不变；停止支持 v1 是破坏性变更，另立决定。
- 现在的 CLI 遇到 `路径#锚点` 一律报语法错，旧 CLI 不会误读新写法。
- 名字恰好像行号的 `<a id>` 不能钉；锚点里的 `@` 写成 `%40`。
- 目标必须是现行文档（不含 history 和 core）；锚点是否重名按 AD-11 判。
- 钉 `.md` 的行号或整份文件照旧可用：沿用代码 pin 的规则，失配是 gate，不参与截断。

## 4. 级别

| 情况 | 级别 | 理由 |
|---|---|---|
| 语法错、目标不存在或不是现行文档、锚点不存在或重名、段落为空、没有摘要 | gate | 判的就是性质本身（M2） |
| 摘要不等 | aid，先计数 | 判的是“上游变了”，不是“下游过时”（A7） |

## 5. 第 1、2 步照做的约束

摘要的范围定了，下面几条才跟着成立，所以在这里一起定：

1. **段落的状态看它摘要覆盖的全部范围。** 标题段范围内（含子节）任何一条 pin 失配或在等待上游，这一段就算没处理完，钉它的下游不能截断。`<a id>` 块除了块内的 pin，还看它所在标题直属文字里的 pin，因为注释往往写在块外；宁可多等。直属文字里的 pin，目标也在同一处直属文字里的不算：同一节里一段钉另一段是正常写法，不是环（第 1 步评审时收窄）。首个标题之前归文件根；它没有锚点，不能被钉。
2. **环里的成员互不等待**，环外没处理完的上游照样要等。 子节钉父节、两段互钉都会成环；环按定稿报 aid、整组一起复核，`--write` 点名时可以刷新，否则谁也刷新不了。
3. **先看全图，再限写入范围。** `--file`、`--pin` 只限制写哪些 pin，判断“在等待上游”要读全部上游。
4. **改名后的 relocate**：旧锚点不存在；基线的同一文件里，只有旧锚点那一段是这个摘要；现在的同一文件里，也只有一段是这个摘要，而且它的名字在基线里不存在。三条都满足才改指，否则只报告；没有基线也只报告。段按位置数，同一段的几个名字算一段。这样，两节正文相同、删掉一节又给另一节改名时，不会指错。

## 6. 第 1 步的验收样本

摘要不变：CRLF；BOM；改本节标题；同一段的两个名字；pin 独占一行（后面空一行、不空行、在引用里、在列表项里；钉标题时还有夹在两行软换行之间）；pin 在行末及其刷新；下一个标题前加 `<a id>`；`<a id>` 包住文字；一个空行变三个；行内链接、段外的引用定义改目标；节末加一条定义。

摘要改变：改字；改链接文字；改自动链接的地址；链接变成普通文字；并段；代码块里的空行、行尾空格、pin 示例；改子标题；改子节正文；改普通注释。

另加：固定输入对应固定摘要，覆盖上面每一类，防解析库升级悄悄改变结果；第 3 节表里每种写法；第 5 节每条一个正例一个反例；现有代码 pin 的摘要一条不变。

## 7. 写进 GUIDE 的条文（随第 1 步的代码合入）

第 0 步不改 GUIDE：CLI 还不认这个写法，先写就是一句不成立的描述（A2）。放在 “Code pins, review aids, and gardening” 的 Code pins 之后，二级标题不改（AD-18）：

> - **Anchor pins**: where a passage restates or depends on what another passage says, pin that other passage, in a current document, by its anchor. Write `<!-- pin: docs/x.md#anchor -->` on a line of its own between paragraphs, read both passages, and let `docaxioms pin --write --file <doc>` fill in the hash: `<!-- pin: docs/x.md#anchor@v1:hash -->`. A heading's anchor covers its section with the subsections; an `<a id>` or `<a name>` covers what it names. The hash is of the text written there. The section's own heading, tags that only name a place, pins, and where links lead are left out, so changing only those leaves the hash as it is; an address shown as text counts. When renaming a heading changes its own anchor, a pin that uses that anchor needs the new one. A pin that cannot be read or has no hash, whose document or anchor is missing, whose anchor names two places, or whose passage is empty, fails the gate. A hash that no longer matches is a review aid: the pinned passage changed, which does not say that yours is wrong. Read the two, correct yours if needed, then refresh the pin by name with `--file` or `--pin`. `#L10` is always a line. Where a link is enough, link and do not pin (A2, A6, A7, M3).

“上游还在等待的 pin 先不刷新，环内除外”这一句随第 2 步的实现再加进 GUIDE：第 1 步还没有这个机制。

## 8. 决策行（已写，2026-12-19）

`AD-30`，问：锚点 pin 的摘要覆盖什么，版本写在哪。定：第 2–4 节的摘要，注明 Planned, not yet built。落点是迭代方案“已定备忘”里带锚点、提到 AD-30 的一条，By 写 owner。同一批把迭代方案第六节“摘要只算正文”一条改成指向这里，graph-agreed 那一句注明被 AD-30 修订，不留两份规则（A4）。

## 9. 已知边界

- 在原本紧挨着、没有空行的两块之间插 pin 又多留一个空行，摘要会变；不加空行就不变。
- 独占一行的注释会把一个段落断成两个。`<a id>` 只命名其中一块，所以 pin 插在它命名的段落中间时，后半段不再属于它，改了也看不出来。pin 写在段落之间或行末；钉标题不受影响。
- 列表项里只有一条链接定义时，去掉定义后剩下列表标记，摘要会变。
- pin 写在一行中间会留下多余空格，摘要会变；独占一行或写在行末。
- HTML 标签里的 `href`、`src` 原样算正文；docaxioms 的改链也不碰它们。
- 引用里空一行与两段引用之间空一行，摘要相同。

## 10. owner 已定的（2026-12-19，AD-30）

1. 摘要规则（第 2 节），含对定稿的两处修正：连续空行合并、链接目标不算。
2. 版本写在 pin 里（第 3 节）。
3. GUIDE 条文随第 1 步合入（第 7 节）。
