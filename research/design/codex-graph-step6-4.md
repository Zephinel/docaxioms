### 1. GUIDE 仍有三处需要改

- **结束条件不充分。** `Review now` 为空时，仍可能有损坏的 pin 挡住下游。复核过程中改标题、删段落也可能产生新的损坏。`src/impact.mjs` 将这两类情况分栏报告。建议改为：

  > Run `docaxioms impact` again. Repeat until there are no moved or broken pins and no passages under “Review now”.

- **刷新规则与前两条重复。** `Code pins` 和 `Anchor pins` 已给出命令，也允许全部复核后使用 `--file`。新条目只需补充正文不变和行号变化两点：

  > Refresh each reviewed pin even if the text stays the same. For `--pin`, use its current line number.

- **“the part named above” 指代仍不够明确。** 前文同时出现报告栏目和 GUIDE 章节。把归属与权限一次说完，删掉后面的回指：

  > Follow [Which document owns what](#which-document-owns-what) for decision changes, other documents to update and who decides.

  后面只留：

  > In this review, edit only passages under “Review now”.

### 2. 普通使用仍有一处风险

`src/pins.mjs` 按文件和行号选择 pin。同一行有多个代码 pin 时，`--pin` 会选中全部符合刷新条件的 pin。GARDEN 第 6 步改用 `--pin` 仍不能保证只刷新读过的那个。建议在 GUIDE 的 `Code pins` 条目补一句：

> If several pins share a line, review them all before you refresh that line.

### 3. 试验仍缺两项判据

- **C 的预期结果没有写全。** B 正文改变后，C 即使仍然正确，也必须刷新 pin。否则漏掉 C 也可能被判为通过。
- **命令记录未必包含编辑顺序。** 编辑工具可以直接改文件。最终 diff 和命令记录无法单独证明先改了哪一段。

建议补：

> C’s pin is refreshed and its text stays the same. Record edits and commands in order, including the output of each `impact` run.

两组各两次足以试验可行性。若旧组反复犯同一个错误、新组没有，才有初步证据说明新文字有帮助。草稿对结论范围的限制应保留。

DISAGREE：须补全结束条件、明确同一行多个 pin 的刷新范围，并补齐 C 的判据和编辑顺序证据。