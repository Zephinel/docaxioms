# 依赖图第 2 步设计评审（第 2 轮）

**总体判断：图和等待算法可以定下来，写入合同和面向读者的说明还需修订。** 本轮有 3 条 P1，其中两条来自 GUIDE 和实际写入范围不一致，一条来自 `impact --base` 与 `pin --relocate` 使用不同基线。

本次只读审阅，未修改文件、构建、运行测试或创建临时目录。以下判断依据第二稿和现有源码推演。

## 一、第一轮的 6 条 P1

| 来源 | 首轮问题 | 第二稿是否解决 |
|---|---|---|
| Codex F1 | 同批刷新可能使整文件代码 pin 立即再次失配 | 是，接受为已知边界，见第二节 |
| Codex F2 | 重定位后的依赖关系未参与等待判断 | 是，§3.3 明确按新锚点连边 |
| Codex F3 | 报告没有交代各映射实际使用的基线 | 是，§4 已逐项披露，独立降级 |
| Codex F4 | 单条提示会顺带刷新同文件未经复核的 pin | `check` 和 `pin` 提示已解决，GUIDE 仍有同一问题，见 P1-1 |
| Pi P1-1 | 同批预先标记可写项，绕过范围外未处理上游 | 是，§3.2 改为按拓扑顺序确认实际写入 |
| Pi P1-2 | GUIDE 对等待不写的承诺与同批写入例外冲突 | 同批例外已解决，退出码和 `--all` 的保证仍不成立，见 P1-2 |

Codex F3 的修订本身成立。下文关于 `--base` 的问题是新合同与实际执行命令之间的差异，不重复计算首轮的基线披露问题。

## 二、降级和驳回的两条

### 1. 整文件代码 pin 同批刷新后再次失配

**同意降为已知边界。**

`src/pins.mjs` 的 `hashSourceSlice()` 对原文归一换行后计算摘要，`src/passages.mjs` 则会去除合法 pin 注释。两者的依赖对象确实不同。

普通情况下，B 刷新了自己的 pin，C 用整文件代码 pin 钉住 B，C 的摘要可能立即过时。但下一次 `check` 会由代码 pin gate 报出，不能作为匹配状态通过。

我没有找到在这个边界内，普通输入使实际失配逃过 gate 的例子。为此引入写后重算，不值得扩大本步设计。

§9 的“再刷一次即可”建议收窄为“按依赖次序重新刷新”。三份以上的原文依赖链未必只需要再运行一次。互钉和自引用仍属于无法稳定刷新的旧写法。

### 2. `covered` 漏掉同文件代码 pin

**同意驳回。**

`src/pin-cycles.mjs:15–18` 的判断是：

```js
return path !== file || ownerAt(md.place(pin.anchor)) !== enclosing;
```

现有 `inspectPins()` 产生的代码 pin 记录没有 `path` 属性，因此 `path !== file` 成立，右侧短路，不会执行 `md.place(undefined)`。

即使代码 pin 指向的恰好是当前文档，结论也一样。它的 `rawPath` 和记录顶层的 `path` 是两回事。

第二稿保留回归测试即可。

## 三、本轮仍需解决的 3 条 P1

### P1-1 · §6 只替换 GUIDE 后半句，前面仍会引导读者误刷整份文档

`core/GUIDE.md:76` 的 Anchor pins 条目开头仍然写着：

> read both passages, and let `docaxioms pin --write --file <doc>` fill in the hash

第二稿只替换后面的 `Read the two, correct yours if needed…`，因此这条操作指令会原样留下。

普通场景如下。

1. B.md 已有一条失配的锚点 pin P，尚未复核。
2. 作者在另一节加入新 pin Q，阅读了 Q 对应的两段正文。
3. 按 GUIDE 开头的指令执行 `pin --write --file B.md`。
4. P 和 Q 都没有未处理上游，因此一起写入。
5. P 从 `check` 和 `impact` 的待复核项中消失。

这一过程完全遵循 GUIDE，等待机制、收紧后的 `--all` 和代码 pin gate 都不能发现 P 未经复核。

同样，`core/GUIDE.md:75` 的 Code pins 条目仍优先推荐 `--file`，也有相同的授权范围问题。

**替换 §6 的修改范围。**

Anchor pins 开头的填摘要指令改为：

> Read both passages, then let `docaxioms pin --write --pin <doc>:<line>` fill in the hash.

Code pins 的刷新指令改为：

> When pinned content itself changes, review the passage against the code and refresh the pin with `docaxioms pin --write --pin <doc>:<line>`. Use `--file <doc>` only after reviewing every pin it would refresh.

保留第二稿后半段对 `--file` 的限定。这样首次填写和后续刷新遵守同一条范围规则。

### P1-2 · §6 对等待退出码和 `--all` 的承诺仍超出 §3

第二稿 GUIDE 写道：

> `pin --write` leaves a waiting pin alone, names what to settle first and exits 1, unless the same command settles that too.

但 §3.5 规定只有**本来该写而未写**的 pin 才因此退出 1。

有两个普通反例。

| 情形 | 按 §3 应有的结果 | 按 GUIDE 读到的结果 |
|---|---|---|
| C 自身 `ok`，因 B 失配而等待，执行 `--write --file C.md` | 没有待写项，退出 0 | 等待，退出 1 |
| C 已有摘要且失配，因 B 失配而等待，只执行 `--write --all`，全仓没有新 pin 或结构错误 | 保留失配，退出 0 | 等待，退出 1 |

另一个承诺是：

> `pin --write --all` fills in pins that have no hash and refreshes none.

与 `--file` 或 `--pin` 混用时，点名的已有摘要仍会刷新。首轮 Pi 已经明确指出这一点，第二稿仍缺少 `used alone` 的限定。

**替换上述两处。**

> If an anchor pin would otherwise be written but still waits after the other writes in this command, `pin --write` skips it, names what to settle first and exits 1. It still writes the pins it can.

> Used alone, `pin --write --all` fills missing hashes only. With `--file` or `--pin`, it can also refresh existing pins in the named scope (A2, A6, A7).

这也保留了部分成功的语义，读者不会依据退出 1 推断命令没有写入任何文件。

### P1-3 · §4 `impact --base` 认定能自动修复的改名，`pin --relocate` 可能无法执行

这是本轮新增的问题。

第二稿 §4 同时规定：

- 给了 `--base`，所有比较都改用指定的合并基点。
- 第 1 栏将确认改名的锚点列为命令能改，提示 `pin --relocate`。

现有执行路径却是：

- `src/pins.mjs` 的 `renamed()` 读取 `p.baseline()`。
- `src/check.mjs:332–344` 的 `p.baseline()` 使用项目默认基线。
- `bin/docaxioms.mjs:79–104` 的 `pin` 命令没有 `--base` 参数。

普通开发分支就能出现以下情况。

1. `origin/main` 尚没有 `#old` 这一节。
2. 分支上一个已提交的改动新增了 `#old`，同时加入指向它的有效锚点 pin。
3. 工作树将标题改成 `#new`，正文没有变化。
4. 执行 `impact --base HEAD`。HEAD 中存在唯一的旧段，工作树中存在唯一的新段，满足 AD-30 的改名条件。
5. 第 1 栏提示执行 `pin --relocate`。
6. 实际执行时，默认合并基点中不存在 `#old`，`renamed()` 无法确认改名，命令留下 `missing-anchor`。

读者照报告执行，得到的是失败。此例不需要浅克隆、异常输入或特殊配置。

**建议收窄 §4 的基线覆盖范围，无需给 `pin` 增加参数。**

将“给了 `--base`，所有比较都改用它与 HEAD 的合并基点”替换为：

> 给了 `--base`，决策、映射、改动文件和逐节差异统一使用它与 HEAD 的合并基点，取不到就退出 1。第 1 栏的改名识别始终使用 `pin --relocate` 实际使用的项目默认基线，并在报告头单独注明。默认基线不可用时，不承诺命令能修复改名。

第 1 栏的机械动作由实际执行命令的能力决定，其他差异仍服从用户指定的比较范围。

## 四、其余设计判断

| 部分 | 判断 |
|---|---|
| §2 以 pin 为节点 | 同意。保留所有 pin 作为节点，只让可唯一解析的锚点产生上游边 |
| §2 空正文保留边 | 同意。保住已有成环结果，结构错误仍由 gate 处理 |
| §2 缩环、根因和截断 | 同意。缩点后继续穿过自身 `ok` 的节点，环外根因可以传递到整个环 |
| §3.1–3.2 同批写入 | 同意。只把已经确定能写的上游计入处理结果，未点名的失配不会被绕过 |
| §3.3 重定位 | 同意。改指后按真实目标重新连边，保留摘要的重定位本身不等待 |
| §3.4 上游读取 | 同意。上游闭包足以判断指定项的等待和所属环，无需读取无关文档 |
| §3.5 部分成功 | 同意。写入资格、等待、结构错误和选择器无匹配已经能够区分 |
| §4 第 2–5 栏 | 同意。决策只列变化，等待按根因归组，映射独立比较 |
| §4 第 6 栏 | 同意。文件级统计及仅显示总数的取舍符合 A6、A7 |
| §4 第 7 栏 | 同意。文件根、直属文字、全文引用解析和重复目标均已覆盖，接受文中列出的配对限制 |
| §5 `check` | 同意。维持已有级别和 finding 数量，单条提示改为 `--pin` |
| §6 GUIDE | 须按 P1-1、P1-2 修订 |

另有两处适合直接收窄措辞，不增加功能。

- §2 的“环外的、没处理完的 pin”可改为“所在强连通分量之外、没处理完的 pin”，避免被理解成其他环里的 pin 不算。
- §4 报告头的“基线自己的 notes”宜明确指 `degraded`、`notes` 和 `decisionNotes`。`src/baseline.mjs` 将三者分开返回，已有比较提交也可能存在基线 profile 降级。

没有发现 P0。

## 五、§8 给 owner 的四项是否准确、完整

### 1. 收紧 `pin --write --all`

**建议收紧。现有说明方向正确，兼容性影响没有说全。**

现状需要区分四件事。

- 当前 `--write --all` 会填写新 pin、刷新失配的代码和锚点 pin，也会自动调整唯一匹配的移动代码行。
- 它不会修复全部结构错误，锚点改名仍需 `--relocate`。因此“全仓所有 pin 一次刷新”范围过宽。
- 收紧后，即使保留了失配和移动项，命令仍可能退出 0。依赖成功退出码判断刷新完成的脚本会静默改变行为。
- `src/index.mjs:7` 公开导出了 `syncPins()`，所以若按设计直接修改共享写入逻辑，兼容性影响也包括调用 `{ write: true, all: true }` 的程序。

我核对了当前 GUIDE、README、接入指南和仓库中的调用。三份指定文档确实没有推荐 `--all` 批量刷新，仓库内能找到的实际调用是测试。但 `walkthrough/index.html:90`、`walkthrough/mechanisms.html:142` 和 `walkthrough/flows.html:265` 也把 `--all` 列为写入范围。建议将“只有测试用到”限定为实际调用，避免读成仓库其他材料没有提及。

另外，`research/迭代方案.md` 第六节第 5 条已经写明只允许 `--all` 填新摘要。此次交给 owner 的重点应是确认已有方向的兼容性代价和具体退出语义。

**建议直接用以下文字替换 §8.1。**

> **确认收紧 `pin --write --all` 的兼容性变化。** 现有命令会填写新 pin、刷新全仓可写的失配 pin，并调整能唯一定位的移动代码行。以后单独使用时只填写没有摘要且允许写入的 pin。已有失配和移动项只打印 `stale`、`shift`，单凭这些遗留项仍退出 0。待填的新 pin 因等待被跳过，或存在结构错误时，退出 1，其他可写项照写。
>
> 与 `--file`、`--pin` 混用时，点名的范围仍可刷新已有摘要，其余只填新摘要。批量刷新已复核的内容可重复指定 `--file` 或 `--pin`，纯位置移动用 `--relocate`。
>
> 这会影响依赖旧批量刷新行为或成功退出码的脚本，以及直接调用公开 `syncPins()` 并传入 `write: true, all: true` 的程序。GUIDE、README、接入指南没有推荐这种批量刷新方式，仓库内已查到的实际调用在测试中，外部使用情况未知。
>
> 建议确认收紧。保留显式点名刷新，同时取消一次无差别刷新全仓已有摘要的入口。

原文“不收紧，等待和截断都能被一条命令抹掉”也可以删掉。新规则仍允许一次显式点名多个文件，真正收紧的是默认批量授权范围。

### 2. 点名刷新跳过等待项并退出 1

**方向正确，范围不完整。**

`--all` 遇到本应填写的新 pin 等待上游时，同样应退出 1。另一方面，自身已经匹配的等待项不应单独导致失败。

建议替换为：

> **应写的 pin 因等待未写时退出 1。** 包括点名刷新和 `--all` 填新摘要。能写的照写，已匹配的等待项和 `--all` 主动保留的旧摘要不单独导致失败。同批能解决的上游按已处理计算。

### 3. `check` 提示从 `--file` 改为 `--pin`

**属实。** 范围还应包含 §5 已经决定同步修改的 `pin` 命令末尾提示。

可收窄为一句：

> `check` 和 `pin` 的单条复核提示默认使用 `--pin`，等待项先提示处理上游。`--file` 继续可用。

### 4. GUIDE 的一段

**当前版本不宜直接交 owner 确认。**

按 P1-1、P1-2 修订后，应明确此次涉及 Code pins 和 Anchor pins 两个条目的操作指令，包括首次填写、后续刷新、等待退出码及 `--all` 的适用范围。

## 六、最终判断

第二稿已经解决首轮最主要的传播算法问题。整文件代码 pin 降为边界合理，`covered` 的驳回有源码依据。无需更改 AD-30、检查级别、无状态方案或环内互不等待的原则。

进入实现前剩下三处必须修订的合同。

1. GUIDE 首次填写和代码 pin 刷新仍可能误刷未经复核的其他 pin。
2. GUIDE 对等待退出码和混用 `--all` 的保证超过实际写入规则。
3. `impact --base` 可能推荐当前 `pin --relocate` 无法完成的机械动作。

结论：不同意，P1 有 3 条