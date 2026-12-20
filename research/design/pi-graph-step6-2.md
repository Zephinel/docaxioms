**问题 1（每句要否、是否属实、是否与别处重复）**
- 基本属实。"Settle first"、"Decision changes"、"Review now"、"Waiting upstream" 都是 `impact` 输出的节名；`--pin <doc>:<line>` 是现有用法；刷新上游后再跑 `impact`，等待的段落会进 "Review now"，对。
- "work from its top" 不精确：第 2 节不能略过，草案下一句补了，但可改成点名各节。
- "the same part still decides" 的指代不清（指 Which document owns what）。
- "passages that waited are next" 读来拗口，改为 "waiting passages"。
- "Put other faults in the plan" 与表中 "Something is to be done" 一行略重复，但便宜且挡越界修复，留。
- "refresh each pin you reviewed" 与 "refresh no pin whose passage you did not read" 重复一遍正反，可合成一句。
- "pin 是记录"的说法已删，对。
- 提问条件已按模式改写，对；"what the owner wants" 略含糊，改成 "asked for" 更贴。
- 末尾 (A0, A2, A6, A7) 合适。

**问题 2（普通使用会不会走错）**
- "the same part" 指不清，读者可能以为指的是报告，把行为变化波及的文档挡住。
- 第 5–7 节（映射代码、未登记依赖、只改 pin/链接而正文未改）草案没说做什么；第 7 节只是让人看见，读者可能误以为要改。
- 等待中的 pin 若去 `--write --pin`，命令拒写并退出 1，并提示先处理上游，不坏，但句子先说"刷新每个已复核的 pin"再提等待，顺序略反，读者可能白跑一次。
- 同一文件里还有等待的 pin 时用 `--file` 会被旧条文允许，负句挡住了，对。
- 其余照做不会走错：不顺手格式化、不留清单、同一改动一起验收都清楚。

**问题 3（试验能否证明规则有效，而非只是 agent 小心）**
- 能看见：diff 只落在点名段落、真页正文不动但 pin 刷新、没格式化。当前入口对照能作比较。
- 不能证明 "upstream first"：一个提交的 diff 看不出先后，要看会话工具调用记录或分次提交。
- 不能看截断：真页下面没有下游页，刷了也看不出"没唤醒下游"；须在真页下游再加一页，看它的 pin 没被刷新。
- pin 刷新证明命令跑了，不证明读过；只能靠"未点名/不等待页面的 pin 未变"侧面看。
- 单次对照无法排除模型偶然小心：至少交换两次运行顺序或各跑两遍。

**建议英文措辞**
GUIDE：
> - **After a change**: run `docaxioms impact` and work from its top: do what "Settle first" lists, treat "Decision changes" as [Which document owns what](#which-document-owns-what) says, then take each passage under "Review now". Read it against what it depends on, fix only what the change made untrue, and refresh each reviewed pin with `docaxioms pin --write --pin <doc>:<line>`, also when the text stays. Run `impact` again to see which waiting passages come next. In this review change only the passages it names; what each document owns still decides what else the change reaches. Put other faults in the plan; do not reformat. Keep code, passages and pins in one change, accepted together. Keep no list of what you reviewed; refresh a pin only after you read its passage. Ask the owner before a fix that changes what the owner asked for or an axiom, or loosens a rule your mode does not let you loosen (A0, A2, A6, A7).

GARDEN 第 6 步：
> `docaxioms pin --write --pin <doc>:<line>` for each pin you reviewed

模板那一行维持草案，不改。

DISAGREE：须改 GUIDE 里 "the same part" 的指代与 "passages that waited" 的措辞，合并重复的刷新正反句；试验须加真页下游一页并留顺序证据。
