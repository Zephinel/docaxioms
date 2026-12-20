核对结果：

1. 归属表与 “Apart from fixes under "Settle first", edit in this review only passages under "Review now"” 冲突：归属表要求的 decisions、log、stage card 等更新不在 `Review now` 内，且试验判据自己也写了 “plus any that the ownership table requires”。建议改为：
   - `Apart from fixes under "Settle first" and edits that [Which document owns what](#which-document-owns-what) requires, edit in this review only passages under "Review now".`

2. `--pin <doc>:<line>` 的 `<line>` 是 pin 注释当前所在行（`pins.mjs` 按 `pin.line` 匹配），不是被钉正文或代码段的行。原文 “the line where the pin is now” 在段落上方有增删时易被读成报告里的旧行号或目标行。建议 GUIDE 改为：
   - `With --pin, give the line where the pin comment now is; if several pins share that line, review them all first.`
   GARDEN 第 6 步相应改为：
   - ``run `docaxioms pin --relocate` for unchanged shifts or `docaxioms pin --write --pin <doc>:<line>` for each pin you reviewed, with the line where the pin comment now is, and finish with `docaxioms check`.``

3. 结束条件 “no passage under "Review now" is left” 漏了 `Review cycle together`：环在报告中不是段落名，其下只有 pin 行；若只剩一个环，按字面没有 “passage” 留下。建议改为：
   - `Run docaxioms impact again, until no moved or broken pin and nothing under "Review now" is left.`

其余此前各点已落实：moved pin 走 `--relocate`、人工项在 `Settle first` 中说明、同一行多 pin 须先全读、C 的 pin 刷新且正文不变、T/U 判据、编辑与命令时序记录、两组的公平性和结论限度。命令与 `src/impact.mjs`、`src/pins.mjs` 一致。

DISAGREE：须补上归属表要求的编辑例外、明确 `<line>` 是 pin 注释当前所在行，并把结束条件改为 “nothing under "Review now"”。
