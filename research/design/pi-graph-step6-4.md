**仍错或会误导**

1. **GUIDE「Fix the moved and broken pins」**：移动的 pin 应用 `docaxioms pin --relocate`，不能手改行号或摘要；"Fix" 会引向手改。"Settle first" 的 "By hand" 还包括缺失锚点、缺文件等。建议改：
   > Under "Settle first", run `docaxioms pin --relocate` for moved pins and fix the rest by hand.

2. **「by its present line」指代不明**：`--pin <doc>:<line>` 的 `<line>` 是 pin 注释所在行，不是被钉段落或代码行；编辑段落后报告里的旧行号会失效。建议改：
   > Refresh each reviewed pin at the line where the pin now sits with `docaxioms pin --write --pin <doc>:<line>`, also when the text stays.

3. **「edit only the passages under "Review now"」与第 1 项冲突**：修复 pin 注释、移动 pin 可能编辑不在 "Review now" 内的行。须把这类修复排除在限制外。另「the part named above」指代弱。建议改：
   > Apart from fixes under "Settle first", edit only passages listed under "Review now"; Which document owns what still decides what else the change reaches, and who decides.

4. **「until no passage is left to review」**：报告若有环会列 `Review cycle together`，不是段名。建议改为：
   > Run `docaxioms impact` again, until nothing is listed under "Review now".

5. **GARDEN 第 6 步**：`for each pin you reviewed` 正确；补上当前行位置避免误用报告旧行号：
   > run `docaxioms pin --relocate` for unchanged shifts or `docaxioms pin --write --pin <doc>:<line>` for each pin you reviewed at the line where it now sits, and finish with `docaxioms check`.

6. **试验「starting copy 相同」不成立**：被测规则文字本身就不同。建议改：
   > The model, the task's wording, the project state apart from the rule text, and the tools are the same in all four.

7. **试验中 T 的条件不完整**：「T stays true」没说明其 pin 受变更影响；否则「T's pin refreshed」不是预期结果，也测不出截断到 U。建议改：
   > a page T whose pin is affected but whose text stays true, with a page U that pins T
   "unnamed passage" 也易读成无锚点段落，改为：
   > a passage the report does not list that invites tidying

8. **顺序证据**：diff 不能证明先后，只记 shell 命令也看不到编辑顺序。建议改：
   > from the diff and a time-ordered record of edits and commands

9. **问题 3**：交替各两次不能把规则作用与模型本身小心分开；草案已把结论限为「规则可遵循」和「本案例可行性」，这足够，不要写成「规则证明有效」。

DISAGREE：须把移动 pin 指向 `--relocate`、明确行号是 pin 当前所在行、给「只改 Review now 段落」加上 Settle first 例外，并修正试验中「相同起始副本」、T 的 pin 受影响和顺序证据的表述。
