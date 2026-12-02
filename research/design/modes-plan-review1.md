复审第 1 轮（只读，不要改仓库文件）。工作树 /Users/rexxin/Development/docaxioms-guide-links，分支 modes-plan（基于 guide-links），本轮改动：`git diff 328b86d HEAD -- research/迭代方案.md`（另有 research/design/ 下新增的调研记录与 mode-agreed.md，后者是两方第 21 轮确认过的全文，不用再审设计）。

内容：把三方一致的委托模式方案插进路线：结论加“两种模式”一条；接入链收尾第 3 项写入 Dex 直管首轮数据；新增“总次序”一节（基线 → 保护层 → 委托首版 → 依赖图两段）；其他小项里治理报告、--require-base、钩子示例标出阶段与 owner 的钩子决定；待决定第 6 项注明待验收标记的时限，新增第 10 项（GUIDE 与模板的一批）、第 11 项（模板升级后确认行转回待确认的旧问题）；已定备忘加“两种模式”。本仓 check 无 FAIL，420 个测试 419 过、1 跳过。

请核对：次序是否与 mode-agreed.md §7 一致、与依赖图一节原有的次序与理由有无矛盾；Dex 数据的说法是否与事实相符（数据来源：/Users/rexxin/Development/Dex-trial 的 git log 与本会话的试跑记录，同目录 trial-pause1.txt、trial-pause2.txt、trial-answers1.md）；有没有说错、漏掉或与本文其它节冲突的地方。按 P0–P3 分级，每条给位置、复现、改法。中文。最后一行“结论：……”，写明有没有 P1 及以上。
