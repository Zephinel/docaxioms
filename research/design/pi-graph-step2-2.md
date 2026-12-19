已只读核对 `graph-step2.md`、第 1 轮两份报告、`graph-step0.md`、`src/pins.mjs`、`src/pin-cycles.mjs`、`src/passages.mjs`、`src/baseline.mjs`、`src/check.mjs`、`bin/docaxioms.mjs`、GUIDE/README/模板与相关测试；未修改文件、未运行测试或命令。无 P0。

## 一、第 1 轮 P1：是否解决

| 来源 | 第 1 轮 P1 | 判断 |
|---|---|---|
| codex F1：整份文件代码 pin 覆盖的文档含 pin，同批刷新后失配 | 降为第 9 节边界 | 同意不作为 P1，见第二节。只需要把“再刷一次即可”收窄，不要说成一次必定稳定。 |
| codex F2：`--relocate` 改名后仍按旧边判断等待 | 已解决。第 3.3 节明确按新锚点连边、重新判断等待，且 `--relocate` 不表示上游已处理。 | 是。 |
| codex F3：报告必须逐项说明各映射实际比较的基线 | 已解决。报告头逐项说明，`--base` 统一覆盖所有比较，缺失逐项降级。 | 是。但决策基线另漏了 `decisionNotes`，见 P1-2。 |
| codex F4：`check` 的 `--file` 提示会顺带刷新未复核 pin | 已解决。第 5 节对等待项提示先处理哪条，其余失配/无摘要都提示 `--pin`，结尾提示也只改不改待刷新逻辑。 | 是。 |
| Pi P1：不能用预标“范围内可写”代替实际写入后的定点计算 | 原则已采纳，但第 3.2 节的判据写成“上游全部是 `ok`”，把 `ok` 和“已处理（`ok` 且不等待）”混了。 | 否，见 P1-1。 |
| Pi P1：GUIDE 承诺了代码不成立的行为 | 部分修复；新的 GUIDE 段仍有两处无条件承诺不成立。 | 否，见 P1-3、P1-4。 |

## 二、降为边界与驳回的两条

### 1. 整份文件代码 pin 刷新后失配：同意降为已知边界

普通单向场景：C 整份钉住 B，B 里的 pin 被刷新，同批再写 C；命令退出后 C 的摘要是 B 写入前的，紧接着 `check` 会当场报 C 失配，不会静默放过。第二次刷新 C 即可。互相整份钉住时没有稳定解，但同样每次都由 gate 报出，不是一条“没人能发现”的假绿。它属于 AD-30 保留的旧代码 pin 语义，不属于本步新增的锚点图承诺。

第 9 节“再刷一次即可”建议收窄为“gate 会继续报，逐次刷新直到不再指向被改写的文档；互相整份钉住或自引用没有稳定解”。这是措辞收窄，不是新增机制。

### 2. `covered` 漏同文件代码 pin：同意驳回

现有 `covered()` 对 `<a id>` 块的例外条件是 `path !== file`；代码 pin 的记录没有 `path`，`undefined !== file` 为真，所以它会被照常计入，不会误落进“目标就在同一处直属文字里则排除”的分支。标题目标分支本来就按行收全部 pin。第 2 节“连到覆盖的全部 pin”已覆盖这点。

实现时不要给代码 pin 补一个等于宿主文件的 `path`，否则才会制造误排除；保留代码 pin 记录的 `path` 为空，并加测试分别在标题目标和 `<a id>` 块目标下确认真实包含同文件代码 pin。

## 三、新发现的 P1

### P1-1　第 3.2 节把“上游 `ok`”当成“上游已处理”

第 2 节明确区分：一条 pin 可以自身 `ok`、却仍在等待更上游未处理的 pin；这种 pin 不能截断下游。但第 3.2 节写成：

> 上游全部是 `ok`，或本次已确定要写，这条才写

普通反例：A 的代码 pin 失配；B 钉 A 的正文，摘要没变，所以 B 自身 `ok`，但因 A 里的 pin 失配而等待；C 钉 B 且自身失配。执行 `pin --write --pin C.md:<行>` 时，上游 B 是 `ok`，按这句话会写 C；但 B 其实还没处理完，按第 2 节 C 必须等待。

替换：

> 按上游到下游的次序逐个环判断：这条 pin 的所有环外上游都已处理（自身 `ok` 且不再等待），或本次已确定会写并在写入后算已处理，这条才写，并从此算已处理；否则不写，也不算。

### P1-2　第 4 节只写基线 `notes`，漏了 `decisionNotes`，第 2 栏可能把“没比较”说成“无变化”或“全是新增”

`readBaseline()` 把普通 notes 和决策 notes 分开放：基线 profile 说有一个决策文件但基线树里没有时，`decisionRows()` 返回空数组，真正的信息在 `decisionNotes`。报告头只说“基线自己的 `notes`”，第 2 栏又要求按 ID 配对。结果：

- 基线决策行实际不可读/不存在时，报告会把空基线当成“基线没有行”；
- 当前有行时把它们全列成“新增”；
- 当前也没有行时显示成“没有决策变化”。

这正属于“报告声称比较了它没有看到的内容”。

替换：

> 报告头写明 `baseline.notes` 和 `baseline.decisionNotes`。第 2 栏在基线没有可用决策行、基线 profile 没有 `decisions`，或 `decisionNotes` 非空时，写明该栏没有比较（或只比较了哪些部分）及原因；不得把无从得知的决策行列成“全是新增”或“无变化”。

### P1-3　第 6 节 GUIDE 对 `--all` 的“不刷新任何”在混用点名时不成立

GUIDE 新句仍写：

> `pin --write --all` fills in pins that have no hash and refreshes none

第 3 节明确说 `--all` 与 `--file`/`--pin` 同用时，点名项照点名刷新。读者若按 GUIDE 以为组合运行也不会刷新已有摘要，可能把点名范围内的旧失配一起刷新，正好绕过本步的复核约束。

替换：

> Used alone, `pin --write --all` fills in only pins that have no hash yet and are not waiting, and refreshes none; with `--file` or `--pin`, the named pins are refreshed as named.

### P1-4　第 6 节 GUIDE 对“任何等待 pin 都会指出原因并退出 1”的承诺过宽

GUIDE 新句：

> `pin --write` leaves a waiting pin alone, names what to settle first and exits 1, unless the same command settles that too.

一条自身 `ok`、只是等待上游的 pin 不需要写；第 3.1 节只把“新 pin 和失配的等待 pin”列为跳过并列出根因，第 3.5 节只在“命令本该写却没写”时退出 1。用户对一份只有 `ok` 等待 pin 的文档执行 `pin --write --file` 时，不会指出上游，也不会退出 1，反而可能打印“无需更新”。这与 GUIDE 的绝对承诺不符，容易让人把“没有写入”读成“等待已消失”。

替换：

> A waiting pin that the command would otherwise refresh is left alone; the command names what to settle first and exits 1, unless the same command also settles that upstream pin.

## 四、第 8 节是否真实、完整

第 8 节整体方向真实，但不够完整，尤其是 `--all` 一条：

1. **第 1 条 `--all` 不完整。** 现在 `--write --all` 不只刷新 `unpinned`/`changed`，还会把 `moved` 代码 pin 的行号一起改写（`src/pins.mjs` 对 `moved` 的 `shouldWrite = relocate ... || write && inScope`）。以后不收紧的含义应明确写成：
   - 单独 `--all` 只给未等待的新 pin 填摘要；已有摘要的失配打印 `stale`、代码移动打印 `shift`，都不改写，移动交给 `--relocate`；
   - `--all` 与 `--file`/`--pin` 混用时，点名项仍按现有方式刷新；
   - 因此受影响的不仅是“批量刷新摘要”的人，也包括依赖 `--all` 顺带修正代码行号的人。
2. **第 1 条关于文档现状的核对成立。** 当前 `core/GUIDE.md`、`README.md`、`src/onboarding.md`、模板均未写用 `--all` 刷新；CLI 用法和测试确有使用。不过生成物 `walkthrough/*.html` 也把 `--all` 列为可选范围，更新时需一起注意，不能只说“仅测试和 CLI 用法”。
3. **第 2 条不完整。** “点名刷新时跳过等待上游的 pin，并退出 1”应限定为：所有 `--write`（含 `--all` 填新 pin）都跳过等待者；只有本次本应写而被等待或结构错误挡住时才退出 1，点名但自身 `ok` 的等待 pin 不触发退出 1。
4. **第 3 条不完整。** 第 5 节不只改 `check` 的提示，还改 `pin` 命令末尾指向 `--file <doc>` 的提示；两者都应改为 `--pin`，`--file` 保留用于已复核整份文档的场景。
5. **第 4 条不能直接交 owner 定稿。** 第 6 节 GUIDE 段还含 P1-3、P1-4 两处不成立的承诺，必须先改；第 6 节还包含 README 和 CLI 用法的修改，第 8 节没有单独列出这些用户可见文字的批准范围。

结论：不同意，P1 有 4 条
