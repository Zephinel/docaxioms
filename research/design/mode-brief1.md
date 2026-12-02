调研第 1 轮：docaxioms 的“严格 / 宽松”模式（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

## owner 的需求（原话大意）

给工具加一个“模式”，在“严格”和“宽松”之间切换：
1. 严格：像现在这样，凡不确定的部分都交给 owner 决定。适合有软件工程背景、明白需求怎么实现的人，他们要更多决策权。
2. 宽松：由 agent 自主决定。适合没有工程或技术背景、用 agent 做自己东西的人（vibe coding）。

背景：刚在一个真实项目（Dex 的副本）上让 agy 按 `onboard --guide` 接入，它停下来一次问了 owner 6 组问题（旧过程文档退役还是加 ignore、根目录文档去留、CHANGELOG 算不算 log、比较基线、AGENTS.md 写哪些规则、计划和决策表补录什么）。对有工程背景的 owner 这是对的；对不懂这些的人，这些问题他答不了，也不该被问。

## 现有约束（必须读）

- `core/AXIOMS.lock.md`：锁定，只有 owner 明说才改。A0：软件应该做什么是 owner 决定的；A6、A7、M1、M2、M3、M4。
- `core/GUIDE.md`：决策表只记 owner 的决定（“Record only what the owner decided”）；“No check holds that ... a decision was really the owner's”。core 是钉住的副本，改 core 要走本仓库的决策。
- `src/onboarding.md`：Rules 里“不要为了通过而放宽设置”“只记录 owner 决定的；不确定就问”；第 7 步放宽差异由 owner 批准、记成带 `docaxioms-allow` 的决策（AD-16）；第 8 步向 owner 报告。
- `templates/AGENTS.md`、`templates/docs/decisions.md`：同样写着只记 owner 的决定。
- `docs/decisions.md`（本仓库的决策，AD-1 到 AD-17）。
- `research/迭代方案.md`：第一节结论、第二节 roadmap（接入链收尾、依赖图 0–8 步、其他小项）、第三节待决定（第 6 项“两档的结构”：minimal / full）、第五节本地边界（本地机制能被同一用户绕过，要挡住靠远端必需检查和 owner 审批）、第八节档位。

## 请回答（一次写全，列出所有你认为该定的点，不要只给结论）

1. **它和 A0 怎么相容**：公理不改的前提下，宽松模式能不能成立？例如：owner 做一次“委托”决定（我把某类决定交给 agent），agent 之后的决定在这个委托之下记录。agent 做的决定和 owner 做的决定怎样区分、能否事后由 owner 追认或推翻？还是你认为应该换一种说法、或根本不该做？
2. **模式到底切换什么**：逐项列出现在需要 owner 的地方（接入时的问题、放宽设置的批准、决策表、退役、计划与阶段卡、`update --accept-axioms`、改 core……），每一项在宽松模式下怎么变、哪些即使宽松也必须保留给 owner（以及理由）。检查（gate / aid）本身是否随模式变？
3. **放在哪、谁能切换**：profile 键、入口模板里的一句话、还是别的？切换本身是不是 owner 的决定、怎样记录？默认是哪个？新项目 `init` 时怎么选？从宽松切回严格时，之前 agent 的决定怎么办？
4. **怎样防止被滥用**：AD-16 已知“没有远端时 agent 能自己写一条确认”；宽松模式会不会让放宽设置不再可见？要不要在宽松模式下也保留“列出 agent 替你定了什么”的报告（给非技术 owner 看得懂的版本）？
5. **和现有档位（minimal / full）的关系**：是同一个维度还是正交的？会不会和“两档的结构”这项待决定合并？
6. **命名**：“严格 / 宽松”是否合适（宽松容易被读成“检查放松”）？给出建议的名字和理由。
7. **最小可交付的第一步**：做什么、改哪些文件（core / 模板 / onboarding / onboard / check）、怎样测试（在旧代码上失败的测试）、在真实项目（Dex 副本）上怎样验证。
8. **在 roadmap 里排在哪**：放在接入链收尾第 3 项（Dex 试跑）之前、之中还是之后？和依赖图各步、其他小项的依赖关系。
9. 你看到的风险和反对意见。

参考外部做法可以联网（有就给出处），但以本仓库的约束为准。中文。最后一行“结论：……”概括你的推荐方案。
