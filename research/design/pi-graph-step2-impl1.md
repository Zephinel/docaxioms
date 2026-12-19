已读并核对：`src/pin-graph.mjs`（`covered`、Tarjan、`planned`、roots/waits）、`src/pins.mjs`（`inspectAnchor`/`renamed`/`pinMessage`/`syncPins`/`pinFindings`）、`src/impact.mjs`、`src/passages.mjs` 的 `direct`、`src/check.mjs` 的 `changedFiles`/`mappingOutcome`/`pinsOf`/`pinFindings`、`bin/docaxioms.mjs` 的 `pin`/`impact`、`core/GUIDE.md` 两段、`README.md`、`walkthrough/`、`core/GARDEN.md` 相关句、`test/pin-graph.test.mjs`、`test/impact.test.mjs`。无 shell，未执行 `git diff`、构建或测试，无法确认工作树改动边界；下列结论来自代码阅读和现有测试断言。

1. **P2 — `src/pins.mjs:159` 与 `src/impact.mjs:19`：改名后的锚点 pin 在 `impact` 里没有按新锚点连边。**
   例：默认基线里 `x.md` 是 `# Old\none`，现在改成 `# New\none`，且该节里有一条失配/无摘要的 pin；`y.md` 的 pin 钉 `x.md#old@v1:<匹配 one 的摘要>`；`z.md` 的 pin 钉 `y.md` 中该 pin 所在段落。`pin --relocate --write --file y.md` 会走 `pins.mjs:375-377` 给 `moved` 锚点补 `one.path`，但 `impact` 直接 `pinGraph(p, records)`，`inspectAnchor` 的 `moved` 分支没有 `path`。因此 `impact` 报 `z` 等 `y.md:3`，而改指后实际要等 `x.md` 新节里那条失配 pin；与 §2“同一张图”不符，多跑一轮报告才能看到真实上游根因。修法：在 `inspectAnchor` 的 `moved` 返回里带上目标 `path`（或 `pinReport` 前对 `moved` 锚点设置 `path`），保持 `syncPins` 对 `moved` 不等待的写入规则不变。

2. **P2 — `src/impact.mjs:23,33,35,169`：第 1 栏的 `ambiguous-move` 没有列出候选窗口位置。**
   例：`src/a.js` 里两处出现相同两行，pin 失配且全文件匹配到多个窗口。`impact` 第 1 栏只打出 `docs/a.md:3 src/a.js#L1-L2 ambiguous-move`，既没有各候选行号（`record.matches`）也没有摘要；`check` 的同一 pin 提示却会列出所有窗口。读者按报告无法直接手改行号。修法：`pinReport` 保留 `matches` 或在 `detail` 里写出各窗口，和 `pinMessage`/`check` 的提示一致。

3. **P2 — `walkthrough/flows.html:252,284,368`：示例仍显示旧的 `check` 提示并推荐 `--write --file <doc>`。**
   例：第 252/284 行仍是 `review the passage, then run docaxioms pin --write --file docs/architecture.md`，而新 `check` 输出已改为 `--write --pin docs/architecture.md:7`；第 368 行的速查表也仍写“复核段落，再 `pin --write --file`”。在只有一条 pin 的 walkthrough 场景照做能成功，但在有多条 pin 的文档里会一次刷新整份文档未复核的 pin，与新规则相反。修法：把示例输出和命令改为 `--pin docs/architecture.md:7`，并说明 `--file` 只在整个文件的 pin 都已复核时使用。

4. **P3 — `walkthrough/mechanisms.html:133,136`：修复命令写成裸 `pin --write`。**
   例：状态表写“复核后 `pin --write`”，而 CLI 对无范围 `--write` 直接拒绝 `pin --write requires an explicit scope`，照着做会得到错误退出。修法：改为 `pin --write --pin <doc>:<line>`（或注明 `--file`/`--all`）。这是旧文字，但同属本次受影响的用户文字。

5. **P3 — `core/GARDEN.md:31`：仍写 `docaxioms pin --write --file <doc>` 用于 reviewed changes，未加“每一处 pin 都已复核”的条件。**
   例：garden 审计后文档有多条 pin，只复核其中一处却执行 `--file`，会顺带刷新其余 pin。修法：改为 `--pin <doc>:<line>`，或补上“整个文件所有 pin 均已复核时才用 `--file`”。（该文件不在设计第 6 节列出的改动清单中，仅作一致性发现。）

6. **P3 — `src/pins.mjs:293-296`：`pinMessage` 的 `moved` 分支假设 `movedTo` 是行号数组，锚点改名时 `movedTo` 是字符串。**
   例：若以 `relocate: true` 得到锚点 pin 的 `moved` 记录并交给 `pinFindings`/`pinMessage`，解构字符串会得到首字符，输出 `#Lundefined moved to #Ln` 之类的错误提示。当前 `check` 走 `inspectPins(p)`（`relocate` 默认 false），所以普通路径到不了该分支，但这是潜在错误。修法：按 `Array.isArray(record.movedTo)` 区分代码行移动和锚点改名，锚点改名提示 `#old -> #new` 或交给 `pin --relocate`。

7. **P3 — `src/pins.mjs:324-325`：`syncPins` 顶部注释仍说 `write: true` 会“relocates shifted code pins in scope”。**
   例：`pin --write --all` 单独使用现在只填新 pin，移动的代码 pin 只打印 `shift`（`test/pin-graph.test.mjs:171` 附近也验证必须另行点名才移动）。修法：注释限定为“被 `files`/`pins` 点名，或在本次 `relocate` 范围时”。

8. **P3 — `src/impact.mjs:155,162`：报告头只写 `Default base (heading renames)`，缺少设计 §4 要求的“`pin --relocate` 用的就是它”的注明；无默认基线时“Heading renames not compared”放在第 1 栏正文而非报告头。**
   例：`--base HEAD` 时报告会推荐 `pin --relocate`，但头部的 `(heading renames)` 没有说明该命令使用默认基线而非比较基线；无默认基线时读者要先看到第 1 栏第一行才知道改名未核对。修法：在报告头默认基线行直接写出该用途，并把无基线时的改名未比较提示放在头部（或与头部合并）。

P1 or worse: 0
