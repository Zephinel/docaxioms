🥷 复审固定在 `df1cb4d`，覆盖本轮差异及接入指南全页。**规范轴、需求轴均未发现 P1/P2，未新增 P3。** 全程只读，工作区保持干净。

第 2 轮问题的处理可以关闭：

1. **可达性**：[第 49 行](/Users/rexxin/Development/docaxioms/src/onboarding.md:49) 按 `reachable` 的实际范围表述，已覆盖嵌套及自定义文档目录。
2. **退役前移交事实**：[第 78 行](/Users/rexxin/Development/docaxioms/src/onboarding.md:78) 明确先把仍成立的事实交给所有者，再退役，符合 GUIDE。
3. **退役落点分工**：指南限定接入期间使用 `onboarding/<原路径>`；[缺陷 27](/Users/rexxin/Development/docaxioms/research/迭代方案.md:169) 已区分未来 `retire` 的扁平落点，与 AD-13 不冲突。
4. **第 6 步分流**：[第 95 行](/Users/rexxin/Development/docaxioms/src/onboarding.md:95) 明确变更清单进 `log`、旧文档进 history，与前文一致。
5. **变更清单角色**：[第 37 行](/Users/rexxin/Development/docaxioms/src/onboarding.md:37) 说明它记录“改了什么”，并保留初始日志、并列配置，与当前代码相容。

简报明确保留的旧 P3 继续按试跑观察、3b 或本仓配置处理，没有新证据需要升级。

验证：只读自检 **1/1 通过**；内存探针通过；`check --report` 退出 **0**，仅有 GUIDE、README 两条映射 aid；`diff --check` 通过。未跑全量 `npm run check`，因为其测试需要写临时夹具，当前沙箱只读。

结论：没有 P1。