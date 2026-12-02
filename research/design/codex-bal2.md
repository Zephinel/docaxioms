已读两方首轮答复，并对照当前 `3b386de9` 的设计与源码完成只读核对。未改仓库文件。总体有条件同意，主要需要补齐首次接入的授权门禁、历史确认的兼容规则和新仓库的基线降级条件。

1. **已一致 1 至 11：基本同意，6、7 必须合起来精确化。**

   同意三值枚举、三层决定边界、文档家务归属、通用 core、两套作用域、六行验收单、交互与旗标规则，以及第 3 阶段同批发布。

   第 6 条若实现成“当前 balanced，全表任何 agent 行的落点带允许行就 FAIL”，会与第 7 条冲突。

   具体输入：delegated 下 D-2 合法确认了一条 ignore；owner 新增 D-3 切到 balanced，并 supersede 旧委托；D-2 和旧落点原样保留。预期应是历史决定合法、ignore 回 pending，不能因为保留历史而 FAIL。

   建议明确：**balanced 不承认 agent 的允许行确认；本批由 agent 新增或改动的确认 FAIL；未改动的历史记录只保留为证据，不计有效 recorded。** 不改写旧 By，也不要求删除旧允许块。往旧落点新增允许行，仍须按写时规则及 D3 拦住。

2. **D1：同意用 `@inquirer/select` 4.x，目录继续用 readline。**

   官方 4.3.4 文档确认 description 会随光标显示在列表下方；本轮另外查到 4.4.2 的 engines 为 `>=18`，依赖与合并稿所列同类。可以选择兼容的 4.x 发行版，保留本包 Node `>=22.0.0` 的承诺。[选择器文档](https://raw.githubusercontent.com/SBoudrias/Inquirer.js/@inquirer/select@4.3.4/packages/select/README.md)、[4.4.2 清单](https://raw.githubusercontent.com/SBoudrias/Inquirer.js/@inquirer/select@4.4.2/packages/select/package.json)。

   我没有已证实的“4.x 与第二问不能共用 stdin”的反例。但目录问答不能原封不动保留：按[现有代码](/Users/rexxin/Development/docaxioms-guide-links/bin/docaxioms.mjs:233)构造的注入 TTY 子进程探针，在 Node 24.22.3 收到 Ctrl-C 后退出 **13**，未满足约定的 **130**。两问都需要明确的取消处理。

   实现验收应覆盖：

   - 第一问清理完成后再创建第二问。
   - `\r\n` 同块及分块输入，不误答第二问。
   - 两问分别 Ctrl-C、EOF，均不进入写入流程。
   - 注入流、窄窗口、resize、NO_COLOR、TERM=dumb。
   - Node 22.0.0 和真实 Windows 终端。

   顶层 engines 不能替代实际依赖树和运行验证。

3. **D2：同意 profile-only；不同意无条件把“没有基线 profile”作为底线 1 的豁免。**

   会失败的具体输入：

   - main 已有普通提交，但没有 profile。
   - 首个接入 PR 带 `autonomy: delegated`，没有 owner 委托行。
   - 比较 ref、merge-base 都正常，只有基线树里没有 profile。
   - 按合并稿，缺授权仅报告；`--require-base` 也没有 degraded 可拦，因此可能合入。

   下一批才发现缺授权已经太晚。既定设计明确“基线树没有 profile 不计 degraded”，不能靠现成的严格基线检查自动补洞。[基线分类](/Users/rexxin/Development/docaxioms-guide-links/research/design/mode-agreed.md:30)

   为兼顾 init 后普通 check 不因这一项立即变红，推荐明确规定：

   | 情况 | 缺少当前模式的有效 owner 授权 |
   |---|---|
   | 真正首次接入，普通 check | note，autonomy 进 pending |
   | 首次接入，check --require-base | FAIL |
   | 已有可用基线 profile | FAIL |

   例外只针对尚缺授权行；已有行的模式不匹配、重复或格式错误，照常 FAIL。

   这是底线 1 的明确规则调整，§4“require-base 只看能否核对”的措辞需要同步说明。若坚持完全保留该旗标的旧契约，就保留底线 1 始终为 gate，接受授权补齐前 check 失败。

   **报告状态不授予委托权限**：缺少有效授权时，agent 不能据此新增委托决定、确认放宽或安装钩子。init 应打印“模式请求已写入，授权记录待补”；已有人的明确选择就直接记录，不重复询问。阻止合入仍依赖 CI 实际要求严格检查。

4. **D3：同意新增差异 gate，但必须限定其保证范围。**

   集合按 canonical 比较：

   ```text
   N = differences(T, current) − differences(T, baseline)
   ```

   两侧使用同一个模板 T。有可用基线、当前为 balanced 或 delegated 时，N 中每行都须有当前有效确认：balanced 由 owner；delegated 由 owner 或当前授权下的 agent。确认后仍须通过底线和同批规则。

   与其他条文这样衔接：

   - **沿用 §2 的有效 recorded 判据。** 不能只看当前有 active 行，就让未改的旧决定认领本批新塞入落点的允许行。
   - **不把全部 pending 升成 FAIL。** 原有 pending、撤回授权后回到 pending 的旧行，仍按既定兼容规则报告，否则会推翻第 7 条。
   - **验收单第 5 行保持 pending ∪ N。** 本批已经确认的变化也要展示。
   - **拿不到基线时不伪造空集合。** 明报无法计算 N；ref 退化沿用普通 note、严格 FAIL。真正首次接入及坏基线无可用旧版本的分支，按明确例外报告。
   - **人的口头批准可由 agent 记 By: owner。** 工具检查记录结构，不证明说话者身份。

   本轮以内存加载现有 differences 做了探针：

   | 输入 | N 的结果 |
   |---|---|
   | 新增 ignore | 包含新行 |
   | 预算 60 收紧到 55，模板为 45 | 包含 55，仍需重新确认 |
   | 配置不变，但确认失效 | 空集 |

   因此它保证的是：**有基线时，新增的模板差异不能不登记就通过。** 它不保证所有存量未确认设置都被阻止；首次接入带入的其他 pending 也不会被追溯拦住。

   AD-16 的确认格式和值变化后重新确认原则不变，但“特定模式下新增未确认差异会失败”改变了现行退出行为，需要 owner 新决定明确收紧适用范围，并同步接入指南，不能继续笼统写“这些行不失败”。

5. **D4：同意允许新仓库降级，原提议的条件还不够。**

   具体漏例：仓库已有首个提交，也配置了 origin，但远端是空的，尚无 origin/main。它既不是“零提交”，也不是“没有 origin”，仍会首跑 FAIL。配置远端但尚未 fetch 也一样。

   推荐按实际解析结果处理：

   - 无 Git 仓库仍不满足非 direct 的 Git 前提。
   - 默认 origin/main 缺失或无法求 merge-base：普通 check 出 degraded note，严格检查 FAIL，包括空远端、尚未 fetch 和浅克隆。
   - 显式选择其他 base 时，要求 ref、merge-base 都可用。
   - Git 执行本身出错仍报错，不能冒充正常降级。
   - 拒绝 HEAD、@ 及等价自指选择；**不能仅因正常比较分支与 HEAD 暂时同一提交就拒绝**，否则 main 同步后会误报。固定提交仍允许，空比较如实说明。

   这与[现有 resolveBase](/Users/rexxin/Development/docaxioms-guide-links/src/check.mjs:89) 的解析分类直接衔接。普通 check 的降级不能证明仓库从未有过远端，防绕过仍依赖严格 CI。

6. **D5：同意列为 owner 拍板项；balanced 不装钩子，没有其他规则依赖会断。**

   钩子负责触发检查；By、底线、治理报告、garden 阈值和两段式验收都不应以“钩子已安装”为成立前提。既定设计本来就允许遇到已有钩子时不安装。[钩子规则](/Users/rexxin/Development/docaxioms-guide-links/research/design/mode-agreed.md:53)

   未获扩展授权时，balanced 不自动装；验收单第 3 行写“钩子未装：尚未授权”，由项目 verify 命令和必需的 CI 检查触发。推荐扩展授权，仅在委托确认生效后安装，仍不覆盖已有配置。

本轮完成了两方答复阅读、条文与源码核对、内存差异集合及注入输入探针。当前源码尚不支持 autonomy，以上属于设计核对结果。未运行完整测试套件，未验证真实 PTY、Windows 或最低 Node 版本。

owner 需要拍板的五项：

| 问题 | 推荐答案 |
|---|---|
| D1：是否增加选择器依赖？ | 是，采用经过兼容验证的 Inquirer 4.x。 |
| D2：是否采用 profile-only 与首次接入例外？ | 是；普通首次缺授权可报告，严格入口仍要求授权，待确认不授予权限。 |
| D3：是否收紧新增未确认差异的退出行为？ | 是，两种非 direct 模式均开启，保留存量 pending 边界，并记录新决定。 |
| D4：默认基线解析失败是否允许本地降级？ | 是，按解析结果判；严格 CI 仍失败，无 Git 不豁免。 |
| D5：是否扩展 balanced 的钩子安装授权？ | 是，委托生效后安装，不覆盖已有钩子。 |

结论：有条件一致（条件：明确历史允许行兼容；堵住首次接入缺授权的严格入口；按有效确认执行 D3 并说明存量边界；补齐默认基线降级与取消处理；五项由 owner 拍板）。