## 第三轮答复（只读，未改任何文件）

已按仓库现文核对：`core/GUIDE.md`、`docs/decisions.md`（AD-6/7/9/11/15）、`src/pins.mjs`、`src/check.mjs`、`src/markdown.mjs`、`src/onboard.mjs`、`src/manage.mjs`、`src/onboarding.md`、`bin/docaxioms.mjs`、`research/迭代方案.md`。

### R1（A5 提前截断）同意
截断只看"B 上游全通过 + B 去注释正文摘要未变"，与 A2（C 依赖的是 B 的正文）和 A7（relocate、补 pin 不唤醒下游）都相符。一处措辞：那一栏按内容命名（"pin 增删/改指而正文未改"），否则"刷了哈希"和"没刷哈希"两种情形挤在同一个名字下，复审时会读错。

### R2（A5 换行）反对一处：不能"扩 AD-9"
理由两条，都可核实：
1. 决策行是日期快照。`core/GUIDE.md:30-31` 对决策行只放行状态演进与落点链接迁移，`docs/decisions.md` 的 AD-6 也按 A5 办事——改写 AD-9 的正文，正是本轮 R6 那道防改写门禁要拦的动作。同一条轮次里用一条被自己门禁禁止的手法落地，自相矛盾。
2. 事实不符先于扩写。`src/pins.mjs:57-58` 的 `splitSourceLines` 把 `\r\n` 读作 `\n`，`hashSourceSlice` 用归一化后的文本算哈希——代码 pin 的摘要今天就是按 LF 读的。AD-9 现文"history comparison, sizes and research status read CRLF as LF, and nothing else is normalised"与已发布行为已经不一致，不是"锚点要新开一个口子"，而是"文字漏记了已有的一个口子"。
改成：另立一条新决策（AD-9 原文不动，只可能改状态或落点），写明代码 pin 与锚点 pin 的摘要都按 LF 读；并在同一条里说明代码 pin 早已如此，AD-9 的"nothing else"是漏记。先决策，后代码，这个次序同意。

### R3（A11 `pin --write`）同意
`--all` 只填尚无 `@hash` 的新 pin、点名才刷已失配的、所有 `--write` 跳过"等待上游"的锚点 pin、不做 TTY 分支，四条都与 A6/A7 相符（终端里的人才最容易被 `--all` 一次刷绿）。附一句实现事实：现行 `--write` 在 scope 内也顺带位移 `moved` 的 pin（`src/pins.mjs:312`），收紧后这条路径没了，`pin --relocate` 已覆盖，无损。

### R4（A6、A8）同意
任务收尾只覆盖本任务内变化、任务外由钩子兜底、报告同输入同顺序，三者互补不重复，且与 GUIDE 的 note 机制一致。

### R5（B2 环）同意
核实：`codeToDocs` 是 `level: "aid"` 的提醒（`core/GUIDE.md:47` 明写 "codeToDocs reminders" 属 review aids），粗边进环检测只会造假环。

### R6（B3 决策行防改写）同意结论，反对"用现有 decisionRows"
理由：`decisionRows` 返回 `{ number, name, line, status, landing, landingTargets }`（`src/check.mjs:246-252`、`267-273`），第 2、3 格（问什么、决定什么）的正文根本不在返回值里——而防改写要拦的正是这两格被改写。照现文实现，谓词看不见它唯一该看的东西，等于恒真。
改成：`decisionRows` 多返回整行各格文本（或原行），比较仍按 ID 配对、去首尾空白与链接目标。其余同意，并补两条支持证据：状态格已有取值白名单（`src/check.mjs:724`），所以放行"状态演进"不会变成任意文本的出口；比较基准用 git base（照 history 那道门禁的写法，`src/check.mjs:800-812`），不是两次运行之间的缓存。本仓库按 AD-7 先只报告，同意。

### R7（B4 第 3 步）同意
核实：`bin/docaxioms.mjs` 只有 `check`、`pin`、`garden`、`onboard`、`init`/`update` 六个分支；`garden` 只打印清单或 JSON，不写文件（`bin/docaxioms.mjs:143-166`）；`docs/` 只有 `decisions.md`。本仓库确实没有可"重算并比对"的生成物，点名之前不开工是对的。

### R8（C 次序 3b）同意
`core/GUIDE.md:65` 已写 "Give it its own seeded fault: a check that was never seen to fail proves nothing"，R8 只是把它落成合入条件。附一句边界：本仓库要让它挡合并，还得过 AD-7 的十个相关变化、三次发现。

### R9（D1）反对两处细则，其余同意
1. (a) 的"同目录的入口文件"会错杀合法的子目录桥接。`src/onboarding.md:80` 明说预算也量子目录的 `AGENTS.md` / `CLAUDE.md`，而子目录桥接的写法是 `@../AGENTS.md`，同目录没有入口文件；现行门禁也只对根桥接要求导入入口（`src/onboard.mjs:184-188`）。照字面，(a) 会把这类桥接一律判 FAIL，属 A7 的误报。改成：一行按磁盘大小写解析到项目的入口文件（根桥接必须解析到根入口），其余行只能是过渡文件；子目录桥接仍按 (c) 判四种错。
2. (c) 说"用已有的 Markdown 解析跳过代码块和行内代码"——现成的 `md.withoutCode` 只清围栏块与行内代码（`src/markdown.mjs:113-133`，`fencedRanges` 要求切片以 ``` / ~~~ 开头），缩进代码块会整段留下，里面的 `@path` 例子会被报成错。改成：清空所有 `code` 节点（含缩进代码）与行内代码。
(b)、符号链接分支、"产品按别的规则解析"的边界一句，同意；边界写进 `core/` 时按 AD-15 保持不点名具体产品。

### R10（D3 保留 relinked）同意
核实：`src/manage.mjs:385-400` 先 move 再 rewrite，模板随后建在原路径，所以不改链时旧链接不会断，只会静默指到新模板，链接检查事后分辨不出。`relinked` 的边界是已知的 `replaced` 集合，封闭，不是雪球。

### R11（D4 保留前缀模式）同意
核实：现文 `new RegExp(\`\\b${id}(\\d{1,4})\\b\`, "g")`（`src/check.mjs:489`），在 `foo-AD-1` 上 `\b` 命中，正是缺陷 6。改成 `(?<![\w-])` 后 `foo-D-1` 不再误配，悬空的 `AD-99` 照抓，"被引用的决策必须存在"不退化为恒真式。

### R12（E 前提句）同意
核实：`research/迭代方案.md:27` 现文为三句，第三句起"凡要改 GUIDE、模板契约或本仓库决策的，都由 owner 决定（第十二节），并按 AD-7 的节奏推进。"保留原文，只替换前两句，与 R12 一致。

结论：R1、R3、R4、R5、R7、R8、R10、R11、R12 同意；R2 反对"扩 AD-9"——决策行是快照，只能另立新决策，且代码 pin 摘要今天已按 LF 读（`src/pins.mjs:57-58`），AD-9 的"nothing else is normalised"与已发布行为本就不符，需一条新决策同时记清这两件事；R6 反对"用现有 decisionRows"——它不返回第 2、3 格正文，而防改写要拦的正是那两格，须扩返回值（并按 ID 配对、去空白与链接目标、以 git base 为基准）；R9 反对两处细则——(a) 的"同目录的入口文件"会错杀 `@../AGENTS.md` 的子目录桥接（`src/onboarding.md:80` 允许其存在），应改为"解析到项目入口文件，根桥接须是根入口"；(c) 说用现成 Markdown 解析跳代码，但 `md.withoutCode` 不清缩进代码块（`src/markdown.mjs:113-133`），须清空所有 `code` 节点与行内代码，否则误报。
