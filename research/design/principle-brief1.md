调研：三种模式的分界原则（只读，不改任何文件，不运行 git 或 shell 命令；需要的内容都在下列文件里）。

owner 2026-12-02 补充原则（原话）：“在三个模式中，都应该保证文档不过时、不腐化，并且会在合适的时候被更新，主要区别是 Agent 在各自模式中决策参与的比重会有相应的调整。”

材料（scratchpad 里的副本，按需读，不必通读历史轮次）：
- /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/mode-agreed-e6eaec6.md：direct / delegated 两种模式的定稿（§0–§8）
- /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/balanced-agreed-e6eaec6.md：balanced 与交互式 init 的增改
- /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/plan-order-e6eaec6.md：迭代方案“总次序”一节与第三节待决定的摘录

问题：按这条原则，把两份定稿里每一项机制分成两类：
A. 保证文档不过时、不腐化、按时更新的机制——三种模式都应有（级别可以不同，但不能只在某模式才有）；
B. 决定权分配的机制——随模式变（谁决定什么、agent 能不能确认放宽、By 列与委托授权、底线限制的是 agent 的权力还是人的、必问清单、谁装钩子等）。

请：
1. 逐项列出现在只在 delegated（或非 direct）下才有、但按原则属于 A 的机制（例如 garden 的阈值 aid、交付清单与开工核对、两段式交付验收、连线 aid、验收单、钩子的作用……逐一判断，别漏），各给：应否扩到三种模式、在 direct 下以什么级别（gate / aid / 规程文字）和什么形式出现、会不会给 direct 用户带来新的打扰或误报（给具体输入）、对现有项目（本仓库按 AD-7 只报告，direct 消费项目升级后）有什么影响。
2. 反过来，现在三种模式都有、但其实属于 B 的，有没有。
3. 底线 1–8：它们限制的是 agent 放宽检查的权力（B），但效果是防止文档被藏起来（A）。direct 下放宽由人按 AD-16 确认——这在原则下是否足够；有没有哪条底线应在 direct 下作 aid 提醒。
4. 对总次序（第 2 阶段保护层、第 3 阶段多模式首版）与待决定项的影响：哪些 A 类机制应挪到第 2 阶段或第 3 阶段对三模式同批发；是否要新增 owner 拍板项。
5. 用一张表收尾：机制 | 类别 A/B | direct | balanced | delegated。

中文，尽量一次列全、简短。最后一行“结论：……”。
