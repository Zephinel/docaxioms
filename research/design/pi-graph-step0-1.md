## 一、对现有代码断言的核对

- **“CRLF 文件当前 `passage` 节末留下单独 `\r`”**：属实。`src/markdown.mjs` 的 `parseMarkdown` 用 `text.slice(dropped(text)).split("\n")` 取得 `lines`，再在 `sections` 里用 `lines.slice(start, end).join("\n")` 拼回节文本；切段不会去掉行尾的 `\r`，节末自然留下一个 `\r`。`pins.mjs` 的 `splitSourceLines` 只做 `\r\n`→`\n`；markdown 解析和 `lines` 都不处理孤立 `\r`。
- **“旧 CLI 对 `路径#锚点` 已报语法错”**：属实。`parsePinComment` 在 `PIN_PATTERN` 匹配后还检查 `rawPath.includes("#")`，所以 `<!-- pin: docs/x.md#cache -->` 走到 `malformed`。`path#L10` 仍匹配行段正则，是合法的行号 pin。新写法 `#anchor@v1:hash` 也会因 `#`/冒号/非十六进制字符在旧正则下失配，旧 CLI 不会误读。
- **锚点切法、`8–64` 位前缀比较、12 位写出**：与 `anchorsOf`/`sections`/`pins.mjs` 现有实现一致：标题节到同级或更高级标题（同一容器）为止；独立 `<a>` 取下一有内容的块，块是标题则取整节；独立 `<a>` 若在标题内则取标题节。`PIN_PATTERN` 确实为 `[0-9a-fA-F]{8,64}`，比较用 `startsWith`，写前 12 位。
- 未发现其他与源码不符的断言。

## 二、逐点回答

### 1. 删除所有空行和行尾空白，而不是只删被移除清空的行

**同意。** 这是单一且可执行的不变式。它同时覆盖：独占一行的 pin 插在段落任意位置（甚至两条软换行之间——若只折叠连续空行为一行仍会误报）、标题或 `<a id>` 前插入并伴随空行、行末加 pin 后留下的行尾空格、CRLF。草案列出的代价（并段、硬换行、代码块空行）已写入第 9 节，属于可接受的已知边界。没有更好的单一规则；替代的“连续空行折为一行”会在段内插入独立 pin 时仍改变摘要，且仍不检测多个空行的增减。唯一应在实现时定义为“行尾空白”包括空格、制表符和行尾的 `\r`（先归一则自然消失）。

### 2. 标题段落含子节、子标题算内容，是否能支撑截断和节点归属

**反对（规则本身同意，但缺包含/等待规则，P1-2）。** 标题段落包含子节和子标题内容是对的：父节的断言依赖子节正文，子标题也是读者看见的内容。但这不自动支撑截断：

- 节点归属：pin 注释属于包含它的最近标题节；首个标题之前归文件根；标题 slug 与 `<a id>`/`<a name>` 命名的同一块是同一个节点。
- 包含传播：节点 P 的段落包含子节或命名块 Q 时，Q 的直接失配和“等待上游”必须传给 P。否则 C 钉父节 P，而子节 S 里有一个指向 U 的 pin 已失配（S 正文未变），P 的摘要不变，C 会被错误判为可截断；实际上 C 依赖的 P 正文里包含 S，S 正在等 U。
- 建议在第 3 节规则后补：“节点归属：pin 注释归最近的标题节，首个标题前归文件根；`<a id>`/`<a name>` 命名的块是所在节的子节点，同一块的名字同一节点。包含：若 P 的段落包含 Q，Q 的失配或等待上游也使 P 等待上游；C 钉 P 时，只有 P 及其范围内所有节点都通过、且 P 的正文摘要未变，才可截断。”

### 3. 哪些 `<a>` 标签、注释和链接目标计入

**对标签和注释的部分同意；对链接目标反对（P1-1）。**

- `<a>`：同意。除 `id`、`name` 外没有其他属性的 `<a>` 起止标签去掉，标签间文字保留；带 `href` 等属性的标签原样保留；`<a name>` 同样处理。
- 注释：同意。写法正确的 pin 注释去掉；代码块/行内代码里的 pin 示例不是 HTML 注释，保留；普通注释保留。为避免修正一个写坏的 pin 注释就改变上游摘要（见 P3-1），建议改为去掉所有能被 `PIN_ATTEMPT` 认作 pin 尝试的注释，至少把“只删写法正确的”写成已知边界并测试。
- 链接目标：**反对。** 目标地址计入摘要会让确定性维护动作——文件改名、迁移、退役改链（`rewriteDestinations`）——改变上游摘要并唤醒所有钉住该段的下游；这正是 P1 定义里的“普通维护动作唤醒下游”。而且引用式链接的定义在段落外时目标变化看不见、定义在段落内时看得见，规则不一致。《迭代方案》第五节那句 `policy-v1`→`policy-v2` 是论证“自动改链只能限同一对象”，不是在论证 pin 摘要必须包含目标；它反而说明比较正文时目标不可靠。
  - 替换规则：**链接和图片的目标地址不算正文**。按 `withoutLinkTargets` 的口径归一后再算摘要：链接的显示文字、标题和是否为链接/图片保留；引用式目标、定义目标、引用标签按已解析目标归一；自动链接的地址是读者看见的文字，应按原文保留（若沿用现有 `withoutLinkTargets` 把自动链接整体当目标，则列入已知边界并测试）；HTML 的 `href`/`src` 若保留原标签，其值也应同样归一，不能一手忽略 Markdown 目标、一手把 HTML 目标算正文。目标变化归链接/锚点检查、退役改链和 M3“只指向时用链接”处理，不让摘要传播。

### 4. 版本写在 pin 里还是 profile，语法本身，无版本锚点 pin 报错

- **版本写在 pin 里：同意。** 写在 profile 会让规则升级时全仓 pin 同时失配、分不清哪些上游真的变了（A7）；写在 pin 里可逐条按旧规则验证、逐条刷新。需要同时明确旧版本算法在停止支持前必须保留，“版本不认识”是 gate。
- **无版本锚点 pin 报语法错：同意。** 这与旧 CLI 已达成的行为一致：`#anchor` 今天就会 malformed。
- **语法本身：反对（缺未钉形式，P1-3）。** 草案只给了 `@v1:hash`，又把无版本和无摘要都归入错误；但 `pin --write --all` 只给“没有 `@hash` 的新 pin”填摘要，这样无法按规则新建一条锚点 pin。需补：
  - 已钉：`<!-- pin: docs/x.md#anchor@v1:hash -->`
  - 未钉：`<!-- pin: docs/x.md#anchor@v1 -->`（有版本、无哈希，由 `pin --write --all` 填成已钉形式）
  - `#anchor`（无版本）、`#anchor@v1:`（空哈希）、`#anchor@v9:...`（未知版本）均为语法错 gate。
  - `@` 在锚点名中写 `%40`：同意，现有 `named()` 的 percent-decode 能读回。
  - 刷新已有 pin 时保留其版本，新写用当前支持的最高版本；v2 出现前把这一点定死，免得以后改行为。
  - `#L10`、`#L10-L30` 始终是行号，名字恰好为 `L\d+` 或 `L\d+-L\d+` 的 `<a id>` 不能钉，改名的限制：同意；同时明确解析优先级，名字如 `L10foo` 不按行号处理。

### 5. 空段落不能钉，`#L10` 仍是行号

**同意。** 补充三点定义：

- “空”指按第 3 节移除标题、裸锚点标签、pin 注释、空行和行尾空白后无剩余行，不是原始源码为空。
- 删除被钉段落最后一行正文会让下游从“摘要失配（aid）”变成“段落为空（gate）”；这是结构错误，消息应直接说清移除或改指 pin。
- “没有摘要”是 gate，但 `pin --write --all` 可填新 pin；这与现有代码 pin 的 `unpinned` 行为一致，措辞应避免让读者以为永远无解。

### 6. GUIDE 条文是否真实、清楚、适合随第 1 步合入

**时机同意；措辞反对（P2-4）。** 不在第 0 步把尚未实现的 CLI 写进 GUIDE，随第 1 步合入是对的（A2；“放在 Code pins 之后、不改二级标题”满足 AD-18）。但现条文对冷读者缺关键规则：完全没提版本必填、未知版本失败、未钉形式；只说“blank lines”没提去行尾空白；没说明子标题保留、只有被注入标题去掉；`<a name>` 在块描述中漏掉；“both”和“the passage”指代不清；刷新命令没与上一条代码 pin 的 `--write` 挂钩；`%40` 和 `#L10` 优先级没有说。另“a changed link target does”随第 3 点替换为“链接目标不算内容”。替换条文：

> - **Anchor pins**: where a passage depends on what another passage says, pin that passage by its anchor: `<!-- pin: docs/x.md#anchor@v1:hash -->` (write `<!-- pin: docs/x.md#anchor@v1 -->` without a hash and `docaxioms pin --write --all` fills it; a version is required, and one this tool does not support fails the gate). The hash reads the passage with CRLF as LF: its section with its subsections (subheadings are content; only the anchored heading is removed), or the block an `<a id>` or `<a name>` names, after removing bare `<a id>` and `<a name>` tags, pin comments, trailing whitespace and all blank lines. Link and image targets are not content, so renaming the heading, refreshing a pin inside it or rewriting a link target changes nothing for those who pin it. Write `@` in an anchor as `%40`; `#L10` and `#L10-L30` are always line ranges. A pin that cannot be read, or whose target or anchor is missing or names more than one place, whose passage is empty after these removals, or that has no hash, fails the gate. A hash that no longer matches is a review aid, counted first: what the passage depends on changed, which does not say the pinning passage is wrong. Read the pinned passage and the pinning one, correct the pinning passage if needed, then refresh the pin with `docaxioms pin --write --file <doc>` (or `--pin <doc:line>`). Link instead of pinning when the passage only points to the other (A2, A6, A7, M3).

### 7. 第 1/2 步会迫使 v1 以后改动而此刻缺的内容

**反对（有缺项，见下方 P1-3、P2/P3）。** 除上面第 2、3、4 点外，至少缺：

- 文件根节点/无标题文档/首个标题前段落的摘要定义：节点设计包含“首个标题之前归文件根”，第 2 步的“pin 增删或改指、正文未改”报告与截断需要它的正文摘要；现在没有定义它的段落边界。
- BOM 是否属于段落正文：第 8 节有 BOM 测试但没写预期；应与 `parseMarkdown` 一致，首 BOM 不属于段落正文，根段落也要明确去掉它。
- 锚点 pin 目标范围：哪些 `.md` 能作为锚点源（仅现行文档？研究？日志？history？ignore？符号链接？）；目标不在日常锚点检查范围内时，重名判定是否复用 AD-11 的 `clash` 并独立报 gate。
- 摘要计算的输入只应归一用于计算的文本，不应要求重写全文再解析：现有 `parseMarkdown` 按原文给偏移；若按草案“先 CRLF 读作 LF，再解析、切段”实现，pin 写入时的偏移和 CRLF 文件原有行尾可能被改写。
- 段落内图片目标、引用式定义目标、自动链接、脚注、HTML `href`/`src` 的处理，需随第 3 点一并写定并测试。
- `pin --write` 刷新旧版本 pin 时写哪个版本的行为；以及各版本算法并存时的支持列表。
- 普通 HTML 注释、尖括号属性、硬换行、代码块空行等已知边界中缺“普通注释改动会改变摘要”一项，补进第 9 节或测试固定。
- 第 8 节验收样本还应加：父节/子节 pin 的包含等待（P1-2）、移动/改链不改变摘要（按第 3 点新规则）、未钉 `@v1` 形式与未知/无版本、根段落、引用式定义、修复写坏的 pin 注释、孤立 CR。

## 三、全部发现与级别（单次汇总）

**P0：** 无。

**P1（3 条）**

1. **P1-1（第 3 点）链接目标计入摘要**：确定性改名、迁移、退役改链会改变上游摘要并唤醒下游，违反“维护动作不唤醒下游”；且引用式定义在段落内外表现不一致。替换为按 `withoutLinkTargets` 口径排除链接/图片目标（显示文字、标题、链接结构保留），HTML `href`/`src` 与自动链接处理同步定清。
2. **P1-2（第 2、7 点）缺节点包含与等待传播规则**：C 钉父节 P、子节 S 中已有 pin 失配或等待 U 时，P 正文摘要不变会让 C 被错误截断；须补 pin 归属最近标题节、命名块作为子节点、子节点状态向父节传播、任一内部节点未通过则 C 等待上游的规则。
3. **P1-3（第 4、7 点）新锚点 pin 的未钉形式未定义**：版本必填、语法只给 `@v1:hash`，但 `pin --write --all` 只填没有 `@hash` 的新 pin；须定义 `<!-- pin: docs/x.md#anchor@v1 -->` 为未钉形式，并明确空哈希、无版本、未知版本均为语法错。

**P2**

4. **P2-1（第 1、7 点）CRLF 归一的层次写得太靠前**：“全文先归一再解析、切段”会丢失原文偏移并诱导写入时改写行尾；应改为“定位和写入用原文偏移，只对算摘要的段落文本按 LF 读取”；源码中“节末孤立 `\r`”的断言本身已核实属实。
5. **P2-2（第 7 点）文件根节点段落与 BOM 规则缺失**：首个标题前/无标题文档的摘要未定义，BOM 是否剔除只出现在测试名里；补“根段落为第一个标题前全部文本（无标题为整份），首 BOM 不算正文”，否则第 2 步报告/截断要临时发明规则。
6. **P2-3（第 7 点）锚点目标范围和重名判定未定义**：未说哪些 `.md` 可作为锚点源（现行文档/研究/日志/history/忽略/符号链接），未说目标文档不在日常锚点检查内时重名如何判；需明确可钉目标集合及 pin 检查自行用 AD-11 `clash` 规则判重名。
7. **P2-4（第 6 点）GUIDE 条文不完整**：缺版本必填/未知版本/未钉形式、去行尾空白、子标题保留、`<a name>` 块描述、`%40`、`#L10` 优先级、刷新命令对应；“both/the passage”指代不清；按第 3 点改掉“a changed link target does”。用上面完整替换条文。
8. **P2-5（第 3、7 点）链接目标相关对象未分类型定义**：图片目标、引用式定义、引用标签、自动链接、脚注、HTML `href`/`src` 在“链接目标算正文”句下都未说明；与 P1-1 替换方案一起写定并加测试，避免出现 Markdown 目标改了不算、HTML 目标改了算的口径分歧。
9. **P2-6（第 8 节）决策行 AD-30 的 Landing 不是链接且落点未提 AD-30**：本仓 `check` 要求 active 决策有仓库内链接落点且落点段落出现该 ID，当前写法只写“迭代方案的‘已定备忘’”会报 `landing-none`/`landing-unmentioned`；落点须改成真实链接并在该节写入 AD-30，同时决策内容格最好摘要规则而非只写“第 3、4、5 节的摘要”。

**P3**

10. **P3-1（第 3、7 点）只去掉写法正确的 pin 注释**：修正写坏的 pin（补版本/改语法/改目标）会改变所在段落摘要并唤醒下游；建议去掉所有 `PIN_ATTEMPT` 认出的 pin 尝试注释，或列为已知边界并测试。
11. **P3-2（第 3、9 点）普通 HTML 注释计入摘要且未列已知边界**：改一条隐藏注释会唤醒下游；补进第 9 节或明确只去 pin 注释并接受。
12. **P3-3（第 5、7 点）孤立 CR 与行尾定义**：AD-17 只认 CRLF，现有 `splitSourceLines`/`lines` 对孤立 `\r` 不归一，`remark` 却按换行处理；列为已知边界或加测试，并定义行尾空白字符集。
13. **P3-4（第 4、5 点）行号与锚点名的解析优先级**：除 `L10`、`L10-L30` 外，`#L10foo` 等名字、`#L10@v1:hash` 的拒绝方式应明确按版本标记/右侧语法判别；现有合法行段形式还包括 `#L10-30`，测试覆盖。
14. **P3-5（第 5 点）删除被钉段落最后正文的升级语义**：会从 aid 失配变为 gate 空段落；消息需给“移除或改指 pin”的指引，且“空”按移除后定义测试。
15. **P3-6（第 4、7 点）刷新 pin 时的版本写入策略未定**：v2 出现后 `pin --write --file` 对 v1 pin 保留 v1 还是写 v2，需先定，否则以后要改行为。
16. **P3-7（第 8 节）验收样本覆盖面**：缺父/子节包含等待、改名/搬迁改链不唤醒、未钉 `@v1`/未知/无版本、根段落、引用式定义、修复写坏 pin 注释、孤立 CR、HTML `href` 等样本；固定输入防解析库漂移的测试思路正确。

结论：不同意，P1 有 3 条
