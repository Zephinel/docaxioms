## 1. 逐句判断

第三稿已解决第一轮的大部分问题。还可以删短，另有两处需要修正。

- **“work from its top”** 删。后面已经写明顺序。
- **“do what ‘Settle first’ lists”** 改。这里也可能只有 `Heading renames not compared`，没有可执行的动作。
- **“Decision changes”** 保留对归属表的引用，不重复规则。
- **“Read it against … refresh each reviewed pin”** 保留。前两条已说明命令用法，这里只需强调正文不变也要刷新。
- **“Run impact again”** 保留，明确在处理完上游后重跑，包括 `Settle first`。否则第一次报告里可能根本没有 `Review now` 项。
- **“only the passages it names”** 收紧到 `Review now`。报告也点名等待中的段落，以及只改过链接或摘要的段落。
- **“Put other faults in the plan”** 删。归属表已有规定，而且并非所有其他发现都属于计划。
- **“do not reformat”** 保留。
- **“accepted together”** 保留。`Accept a change` 已允许分次提交，但这里明确了整单验收。
- **“Keep no list”** 保留。后半句重复前面的复核要求，删。
- **“Ask the owner …”** 改为引用现有权限规则。当前列举不完整，例如 balanced 下的架构选择。

### 建议的 GUIDE 全文

> - **After a change**: run `docaxioms impact`. Fix moves and broken pins under “Settle first”. For “Decision changes”, follow [Which document owns what](#which-document-owns-what). Run `docaxioms impact` again after these fixes. Review each passage under “Review now” against what it depends on. Review a cycle together. Fix only what the change made untrue. Refresh each reviewed pin, even if the text stays the same. Run `docaxioms impact` again until no more passages need review. In this review, edit only passages under “Review now”. The table above still decides what else the change reaches and who decides. Do not reformat or keep a list of reviewed passages. Keep code, passages and pins in one change, accepted together (A0, A2, A6, A7, M3).

模板采用第三稿原文。GARDEN 第 6 步采用：

> `docaxioms pin --write --pin <doc>:<line>` for each reviewed pin

GUIDE 仍允许全部复核后用 `--file`，无需取消。

## 2. 普通使用会在哪里出错

- **旧报告失效。** 修好一个移动或损坏的 pin 后，原先等待的段落可能立即需要复核。不能照着第一次报告一路做到底。
- **环。** `src/impact.mjs` 明确输出 `Review cycle together`，其中可能包含状态为 `ok` 的成员。逐段独立处理会漏掉组内相互影响。
- **行号变化。** 修改正文后，原报告的 `<line>` 可能已经过期。建议在现有 Code pins 条目补一句：`Use the pin’s current line number.`
- **报告不完整。** `not compared` 不等于没有变化。第 6 栏只有数量，第 7 栏也可能只是正常维护。保留归属表的独立作用很重要。
- **旧项目入口。** 更新 GUIDE 能让旧项目获得规则，但旧模板未明确引导修改被引用段落的人打开该节。草案不应暗示旧项目同样容易发现规则。

## 3. 试验能证明什么

新旧各两次、交替进行，是合理的可行性试验，但不足以区分规则效果和 agent 本身的谨慎程度。

建议补三点：

1. 固定模型、任务措辞、初始副本和可用工具。任务只描述行为变化，不提示依赖图、复核顺序或预期结果。
2. 加一个同文件内、未被点名、明显值得顺手修正的段落，检验范围约束。明确 C 应刷新 pin、正文不变。
3. 预先写好评分标准，逐次比较新旧结果。保存按时间排列的编辑及命令记录，最终 diff 本身不能证明先后顺序。

若两组都通过，只能说明现有规则也足以完成这个案例。若新组稳定通过、旧组出现相同失误，才有初步证据表明新增文字有帮助。两种结果都不能证明实际阅读。

建议试验结论用：

> The trial shows what changed and in what order. It cannot show whether a passage was read.

DISAGREE：须明确处理上游后重跑报告、按组复核环、限定可编辑段落，并让试验区分规则效果与原有行为。