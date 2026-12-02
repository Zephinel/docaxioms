调研：缺陷 33、34 修好后，对使用者可见的行为要不要写进 core/GUIDE.md（只读，不改仓库文件）。工作树 /Users/rexxin/Development/docaxioms-leftovers（分支 leftovers，修复都在这里；main 上还没有）。

背景：
- 缺陷 33、34 的修法见 research/迭代方案.md 第三节表格的 33、34 两行；代码在 src/markdown.mjs（withoutFences、BOM 偏移）、src/check.mjs（地址判断、链接检查）、src/onboard.mjs（导入检查）、src/manage.mjs（init 改链）。
- core/GUIDE.md 是消费项目的 agent 读的规则（按需读，二级标题是项目入口的锚点，AD-18）；它是钉住的副本，改它就是改 core，要 owner 的决定；core 里不能有汉字（test/check.test.mjs:758）；AD-15 允许 GUIDE 讲本工具自己的命令、profile 和格式。接入指南 src/onboarding.md 已经写了导入里“地址如 https: 不算导入”（:80）。
- 可见行为（候选）：
  33：文件以 BOM 开头时，首行的标题、`Status:` 行、无表头决策行照常认；文件中间行首的 U+FEFF 算正文。
  34：链接写成盘符（`C:/x`、`C:\x`）或反斜杠网络共享（`\\server`）报“出了仓库”；协议至少两个字母才算地址；`//` 开头算地址；导入先认文件再认地址（`a:b.md` 若是项目文件就算导入）。
- owner 的要求：你们讨论一下给个方案。

请回答：
1. 每条候选行为：写进 GUIDE / 写进接入指南或 README / 都不写（只靠错误消息与测试），各给理由。判据参考：一个照 GUIDE 写文档的 agent 不知道这条，会不会写出被判错、或以为被检查其实没被检查的东西；错误消息本身是否已经说清怎么改。
2. 若有要写进 GUIDE 的，给出英文原句（不含汉字）和放在哪一节，控制在最少字数。
中文。最后一行“结论：……”，写明你的方案。
