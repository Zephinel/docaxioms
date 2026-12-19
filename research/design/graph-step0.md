# 依赖图第 0 步：锚点摘要的规则

Status: open（草案，待 codex、Pi 讨论和 owner 确认）

总次序第 4 阶段的第一步（[迭代方案](../迭代方案.md) 第二节、第六节；目标设计见 [graph-agreed.md](graph-agreed.md)）。本步只定规则，不加命令和检查；第 1 步照它实现。

## 1. 要解决什么

下游段落用 `<!-- pin: docs/x.md#锚点@摘要 -->` 钉住上游段落。摘要要满足两条：

- 上游的内容变了，摘要就变（A2）；
- 只做维护动作（刷新上游自己的 pin、改标题、加锚点、换行符不同），摘要不变。否则刷新中游会唤醒整串下游，提前截断永远不发生（A7）。

## 2. 对已定规则的一处修正

定稿写“去掉标题行、`<a id>` 标签和段内 pin 注释，去掉后只剩空白的行整行去掉”。按它写了原型实测，不满足第二条：

| 改动 | 只删被清空的行 | 删所有空白行（本案） |
|---|---|---|
| 加一条独占一行的 pin，后面空一行 | 变 | 不变 |
| 下一个标题前加 `<a id>`，后面空一行 | 变 | 不变 |
| LF 换成 CRLF | 变 | 不变 |
| 在行末加 pin | 变（剩一个空格） | 变；再去行尾空白后不变 |
| 正文、子标题、子节正文、围栏里的 pin 示例、普通注释改动 | 变 | 变 |
| 两段并成一段（只删中间的空行） | 变 | 不变（代价） |

CRLF 一行的原因：现在的 `passage` 按 `\n` 切行再拼回，CRLF 文件的节末尾会留下单独一个 `\r`。所以必须先换行归一，再切段。

## 3. 规则（v1）

输入是锚点指的段落，按 AD-11 现有的切法：标题指它的整节，含更低级的子节，到同级或更高级标题为止；`<a id>`、`<a name>` 指它命名的那一块，或那个标题的节。

1. 全文先把 CRLF 读作 LF（AD-17），再解析、切段。
2. 从段落里去掉：
   - 锚点所指的那个标题本身（Setext 标题连同下划线）。子标题是正文，保留。
   - 除 `id`、`name` 外没有别的属性的 `<a>` 的起止标签；标签之间的文字保留。带 `href` 等属性的原样保留。
   - 写法正确的 pin 注释。代码里的 pin 示例不是注释，保留；别的注释保留。
3. 每行去掉行尾空白，再去掉所有空行，用 LF 连接，末尾不加换行。
4. 对 UTF-8 字节算 SHA-256，写前 12 位，与代码 pin 一样；比较时接受 8–64 位前缀。

链接目标算正文：`policy-v1.md` 改成 `policy-v2.md`，指的是另一份规范（迭代方案第五节）。代价：上游里的链接因文件搬家而改，下游会被提醒一次；这一项是 aid。

结果为空的段落不能钉：没有内容可依赖，按锚点不存在一样报错。

## 4. 写法与版本

`<!-- pin: docs/x.md#cache@v1:4f2a9c01b7de -->`

- **版本写在 pin 里，不写在 profile 里**（推荐）。规则升级时，旧 pin 仍能按旧规则验证，逐条刷新；写在 profile 里，一改版本全仓的 pin 同时失配，分不清哪条的上游真的变了。
- 代码 pin 不带版本，写法和含义都不变。锚点 pin 必须带版本；没有版本的、版本不认识的，按语法错报。现在的 CLI 遇到 `路径#锚点` 已经报语法错，所以旧 CLI 不会误读新写法。
- 将来出 v2 时，v1 的含义不变；停止支持 v1 是破坏性变更，另立决定。
- `#L10`、`#L10-L30` 始终是行号。名字恰好是这个样子的 `<a id>` 不能钉，改个名字。锚点里的 `@` 写成 `%40`。
- 钉 `.md` 的行号或整份文件照旧可用，仍是原始字节、仍是 gate，也不参与截断。要依赖文档里的一段，用锚点。

## 5. 级别

| 情况 | 级别 | 理由 |
|---|---|---|
| 语法错、目标不存在、锚点不存在或重名、段落为空、没有摘要 | gate | 判的就是性质本身（M2） |
| 摘要不等 | aid，先计数 | 判的是“上游变了”，不是“下游过时”（A7） |

代码 pin 失配仍是 gate。

## 6. 写进 GUIDE 的条文（第 1 步合入时）

放在 “Code pins, review aids, and gardening” 的 Code pins 一条之后；二级标题不改（AD-18）：

> - **Anchor pins**: where a passage depends on what another passage says, pin that passage by its anchor: `<!-- pin: docs/x.md#anchor@v1:hash -->`. The hash covers what the passage says: its section with the subsections, or the block an `<a id>` names, without its own heading, bare `<a id>` and `<a name>` tags, pins and blank lines. So renaming the heading or refreshing a pin inside it changes nothing for those who pin it; a changed link target does. A pin that cannot be read, or that names no passage, more than one, or an empty one, fails the gate. A hash that no longer matches is a review aid: what the passage depends on changed, which does not say the passage is wrong. Read both, correct the passage if needed, then refresh the pin. Link instead of pinning when the passage only points to the other (A2, A6, A7, M3).

**GUIDE 不在第 0 步改**：CLI 还不认这个写法，先写进 GUIDE 就是一句不成立的描述（A2）。第 0 步合入的是决策行和本方案，条文随第 1 步的代码一起合入。

## 7. 决策行（owner 确认后写）

> AD-30 | What the digest of an anchor pin covers, and where its version is written | 第 3、4、5 节的摘要；Planned, not yet built | active | 迭代方案的“已定备忘” | owner

## 8. 第 1 步的验收样本

第 2 节表里每一行各一条测试，另加：固定输入对应固定摘要（防解析库升级悄悄改变结果）；引用和列表项里的段落；Setext 标题；BOM 开头的文件；同一块的两个名字摘要相同；带 `href` 的 `<a id>`；`#L10` 仍按行号读；现有代码 pin 的摘要一条不变。

## 9. 已知边界

- 只改空行或行尾空白（并段、硬换行）看不出来，代码块里的也一样。
- pin 写在一行的中间会留下多余空格，摘要会变；写在行末或独占一行。
- 引用块里独占一行的 pin 去掉后剩一个 `>`，摘要会变。

## 10. 请 owner 定的

1. 摘要规则（第 3 节），含对定稿的修正：删所有空行。
2. 版本写在 pin 里（第 4 节）。
3. GUIDE 条文的措辞，随第 1 步合入（第 6 节）。
