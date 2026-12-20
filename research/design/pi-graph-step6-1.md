**1. 逐句判断**
- 开头需要，但“follow the graph”是空词；“从顶部开始”会漏掉第 2 节 Decision changes。改为点名报告各节。
- 第二句是核心，保留；但“by name”含糊，直接给命令；“nothing needed correcting”可与下一句合并。
- 第三句“再次运行 impact”需要；后半句“只在上游文字改变时出现”过强：段落本来就有自己的失配，或上游标题改了锚点，也会出现。只保留“再运行，看等待的段落”。
- “只改点名的段落”需要边界，但绝对说法会挡住映射代码及行为变化所及的其他描述。加一句归属表仍然决定其他影响；其余错误进计划。归属表本身已说明去处，不必重复。
- “不要顺手格式化”需要，GUIDE 别处没有。
- “同一改动、一起验收”需要，可缩短。
- “刷新后的 pin 是唯一记录”不真：pin 摘要不证明有人读过，`--file` 可机械刷新未读的 pin。删前半句，保留“不留清单、只刷新读过的 pin”。
- 停止询问需要，但“要放宽规则就问”在 delegated 模式下不真；该模式内可放宽规则。改为按模式判断。

**2. 报告其余几节**
- 变更的决策行：归属表已经有规则；图规则只说按表处理，不另造流程。
- 映射代码：`codeToDocs` 的提示已说“对照代码复核这份文档”，不必在规则里重说。但它不是“点名的段落”，所以必须去掉“只改点名段落”的绝对限制。
- 未登记依赖的代码：报告只有数量，没有动作；它没有登记关系，不进入图复核。若行为变化使某描述失真，仍由归属表决定改哪里。
- 因此加一句即可：“the table of what each document owns still decides what else the change reaches.”

**3. 模板行**
保持路由，不抄规则。改用：

> - Writing a passage that depends on code or on another passage, changing code or a passage that a description pins, or a check that prints `aid` or `note`: [Code pins, review aids, and gardening](docaxioms/GUIDE.md#code-pins-review-aids-and-gardening).

原草案的“changing what a description pins”还有歧义：也可读成改 pin 声明本身，不一定是改被钉的代码或段落。

**4. 普通使用中的其他问题**
- GARDEN 用 `--pin` 是好的，但“GUIDE 自 AD-31 起只这样做”不准确：GUIDE 仍允许在读过全部 pin 后用 `--file`。理由应只是“每个已复核的 pin 点名刷新”。
- 一个段落可有多个 pin，单数“its pin”不周。用“each reviewed pin”。
- “accepted as a whole”可缩短为“accepted together”；GUIDE 的“change”本就允许跨多个提交。

**建议的 GUIDE 条目**

> - **After a change**: run `docaxioms impact` and work from its top: do what "Settle first" lists, handle "Decision changes" as the table says, then review each passage under "Review now". Read it against what it depends on, correct only what the change made untrue, and refresh each reviewed pin with `docaxioms pin --write --pin <doc>:<line>`, even if the text stays the same. Run `impact` again after settling a passage, to see those that waited. For this review, change only the passages it names; the table of what each document owns still decides what else the change reaches. Put other faults in the plan, and do not reformat. Keep code, passages and pins in one change, to be accepted together. Keep no list of reviewed passages; refresh a pin only after you review its passage. Stop if the fix would change what the owner wants or an axiom, or loosen a rule the mode does not let you loosen; ask the owner (A0, A2, A6, A7).

**GARDEN 第 6 步改为**

> `docaxioms pin --write --pin <doc>:<line>` for each reviewed pin

DISAGREE：须删“唯一记录”和“只在上游文字改变时出现”，去掉“只改点名段落”的绝对限制，并按模式改写询问条件。
