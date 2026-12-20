**问题 1：逐句判断**

- 开头按报告三节点名是对的；"work from its top" 较空泛，改为 "work through its report in order"。"take each passage" 改为 "review each passage"，更直接。
- 第二句保留。"fix only what..." 与 "even when the text stays" 较清楚。
- "Run `impact` again..." 需要，但 "come next" 可误解为会产生新的工作；直接对应报告标题更准确。
- "In this review..." 需要，但 "it names" 的 "it" 指代不清，应说 "the report names"。
- "Put other faults in the plan; do not reformat." 需要，别处没有。
- "Keep code, passages and pins in one change" 需要；"accepted together" 可删：GUIDE 已把 "change" 定义成相对 base 的全部差异，可跨提交，不要求一次提交或单独验收。
- "Keep no list of what you reviewed" 需要；"refresh a pin only after you read its passage" 可删：同节 Code pins 与 Anchor pins 已说先读再刷新。
- 问 owner 的句子需要，但说 "before a fix that changes" 像事成之后；改成 "Ask the owner first if a fix would change..." 更准。"loosen" 也随 "would" 变为原形。

建议整条：

```
- **After a change**: run `docaxioms impact` and work through its report in order: do what "Settle first" lists, handle "Decision changes" as [Which document owns what](#which-document-owns-what) says, then review each passage under "Review now". Read it against what it depends on, fix only what the change made untrue, and refresh each reviewed pin at its current line with `docaxioms pin --write --pin <doc>:<line>`, even when the text stays. Run `impact` again to see which waiting passages are now under "Review now". For this review, change only the passages the report names; what each document owns still decides what else the change reaches. Add other faults to the plan; do not reformat. Keep code, passages and pins in one change. Keep no list of reviewed passages. Ask the owner first if a fix would change what the owner asked for or an axiom, or loosen a rule your mode does not let you loosen (A0, A2, A6, A7).
```

模板行只删一个 "on"，其余保留：

```
- Writing a passage that depends on code or another passage, changing code or a passage that a description pins, or a check that prints `aid` or `note`: [Code pins, review aids, and gardening](docaxioms/GUIDE.md#code-pins-review-aids-and-gardening).
```

GARDEN 第 6 步改为：

```
run `docaxioms pin --relocate` for unchanged shifts or `docaxioms pin --write --pin <doc>:<line>` for each reviewed pin, and finish with `docaxioms check`.
```

**问题 2：普通使用会不会走错**

- 会。最大风险是 `--pin <doc>:<line>` 用的是**当前文件里的 pin 注释行**。报告给出的是编辑前的行号；若你在段落前面增删文字，旧行号会失效。命令遇到不匹配的 `--pin` 会拒绝写入并报 `no-match`，不会写错，但需用当前行号或重跑 `impact`。建议措辞中的 "at its current line" 保留。
- "it names" 若不改，读者可能以为 "it" 指规则或 "本次复核"，而不是报告。
- 报告第 6 节只有数量，不是待办；不要为了它给所有改动代码补 pin。第 5 节按其提示复核映射文档。第 7 节是供人看的报告。规则不用重抄这些动作，但读者不该把空节或数量当成必须消掉的问题。
- 若 `impact` 说 "not compared" 或有 note，空白的 "Review now" 不等于无需复核；GUIDE 的 Notes 规则仍适用。
- "one change" 不等于 "one commit"；GUIDE 已定义 change 可跨提交，无需压缩历史。
- 一个段落可有多个 pin；"each reviewed pin" 正确，按报告逐行处理；不要在 GARDEN 或本条重新引入 `--file` 的捷径。

**问题 3：试验能否证明规则有效，而非只证明 agent 细心**

不能证明后者。两次新文本、两次旧文本，单一项目、单一任务、交替顺序，最多是可行性演示：它可显示新会话能照文本做出预期范围、顺序和截断（T 的 pin 刷新而正文不动，U 不动），不能排除 agent 本身细心、任务简单或顺序效应；也没有独立核验 B、C、T 的最终文本是否真实正确，只看改了哪些地方。

另外，"only named passages changed" 的判据与规则本身不完全一致：若归属表要求同一次改动再改一个未被报告点名的段落，那可能是正确行为，却会被试验记为失败。判据应写成 "only the passages the report names, plus any the ownership table requires"。

若只声称 "the rule can be followed"，现有记录已诚实限制，设计可作为可行性检查；若要声称 "the rule works"，需更多项目/链条/模型、随机或平衡顺序、盲评，并独立对照代码核验最终段落真假。仅凭 2+2 次不能说规则本身带来改进。

DISAGREE：须把 “it names” 改为 “the report names”，把重跑句改为 “which waiting passages are now under ‘Review now’”，删去重复的 “accepted together” 与 “refresh a pin only after you read its passage”，把询问句改为 “Ask the owner first if a fix would change…”，并收窄试验结论为“可遵循”，或补足对照与真伪核验。
