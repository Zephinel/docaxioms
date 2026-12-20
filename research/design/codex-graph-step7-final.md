# Graph Step 7 最终审查

**结论：建议修复后再合并。发现 2 条 P1、1 条 P2。**

审查对象为 `2d4ffcc..f3609f5`，已核实当前 HEAD 为 `f3609f50af338c9db054405b1e2e9f60cd86d768`，指定范围内的工作树与该提交一致。

## P1

### 1. 子模块的未提交改动仍可能被报告为没有

**位置**　`src/git.mjs:124`、`src/impact.mjs:129`  
**判断**　已知，依据代码和 Git 的选项语义，未实跑。

`uncommitted()` 显式指定了 `--untracked-files=all`，但没有覆盖子模块的忽略设置。

例如，项目在 `.gitmodules` 中为某个子模块设置了 `ignore = dirty`。上一个会话修改了该子模块内的源码，没有提交，主仓库没有其他改动。此时 `start` 可以输出 `Uncommitted changes: none`，`impact` 也会得到 `dirty: false`。

这与设计第 3、7 节要求的开工核对相冲突。[Git status 文档](https://git-scm.com/docs/git-status)明确说明 `--ignore-submodules=none` 可以覆盖这些设置。

**最小修复**　在这一处 `status` 调用增加 `--ignore-submodules=none`。补一个配置了 `ignore = dirty`、只有子模块内容发生变化的测试，同时断言 `start` 和 `impact`。

### 2. 配置文件发生合并冲突时，整个开工简报消失

**位置**　`bin/docaxioms.mjs:38–41,336,351–354`、`src/start.mjs:56–61`  
**判断**　已知，调用顺序可以直接确定，未实跑。

CLI 在进入 `start()` 之前就解析了 `docaxioms.json`。普通分支合并中，如果双方都修改了配置文件，Git 留下冲突标记，`JSON.parse` 会抛错，CLI 直接退出 1。

此时即使 Git 完全可以列出冲突文件和其他遗留改动，用户也只能看到 JSON 解析错误。最需要优先核对冲突的时候，简报恰好无法显示。

现有测试覆盖了合法 JSON 中的错误配置、损坏的 Git 索引和普通文件冲突，没有覆盖配置文件自身的冲突。

**最小修复**　仅调整 `start` 的配置读取边界。配置读取失败时仍生成未提交改动和可取得的 Git 背景信息，依赖配置的部分明确给出失败原因。保留其他命令现有的配置校验行为。补一个 `docaxioms.json` 含合并冲突标记的 CLI 测试。

## P2

### 3. 子模块及 fsmonitor 回归测试可能在实际读取失败时通过

**位置**　`test/start.test.mjs:102–112`  
**判断**　已知，测试断言存在缺口。

`look()` 调用 `api.start(root, profile)` 后直接丢弃返回值，只比较 Git 目录的文件名和两个索引的内容。

例如，将来某个 Git 环境配置导致 `status` 和 `diff` 失败，`start()` 会按设计捕获这些错误并返回降级报告。由于没有产生写入，这个测试仍然可能通过。

这削弱了最后一轮修复最需要证明的性质，即只读保护生效的同时，原有读取功能仍然正常。

**最小修复**　保留现有快照断言，接住 `start()` 的返回值，再断言 `changes.checked === true`、包含已修改的 `b`，以及 `impact.header` 存在且 `dirty === true`。

## Git 公共层及调用者

最终的 `options()`、`indexCopy()` 和 `git()` 与三方商定的方案一致。逐处检查了 `src/` 和 `bin/` 中的 `git(` 调用。

| 范围 | 审查结果 |
|---|---|
| `options()` | 清除仓库局部环境变量后统一注入三项设置，原有输入、编码和缓冲区处理保留。 |
| `indexCopy()` | 通过 `rev-parse --git-path index` 定位索引，副本时间向下取整，保留同时间、同大小文件的内容比较机会。未发现新的确定性回归。 |
| `git()` | 当前所有实际 `diff` 调用都以 `diff` 为首参数，均经过副本路径。`diff-tree` 保持原有行为。 |
| `check`、`impact`、`baseline`、`governance` | 比较参数、基线选择和差异范围保留。共享的改动读取存在 P1-1。 |
| `hooks` | 注入的配置同时出现在安装前后，比较仍然成立，`core.hooksPath` 查询不受影响。 |
| `floors` | 临时仓库的 `init`、`read-tree`、`checkout-index` 和 `check-ignore` 未见被新设置阻断的路径。 |
| `init`、`update`、`garden`、`onboard` | 未发现公共 Git 设置导致原有命令失败或改变既有判断的其他确定性问题。 |

按要求没有继续搜索更罕见的 Git 写入行为，也没有把第 7 节明确排除的情况列为缺陷。

## 其余实现及记录核对

- `openItems` 保留了原有未完成区域的边界和缺失标题时的检查行为。`projectFiles` 的抽取使阶段卡和计划可以独立于 Git 索引读取。
- 暂停和交付标记、冲突优先、文本数量限制、阶段卡截断、比较缺失原因及映射说明，与设计主体一致。
- `update` 的提示、CLI 分发、公开导出、GUIDE、模板入口、接入指南、README 和 AD-32 相互一致。未发现会引导读者丢弃或擅自接管遗留工作的文字。
- `graph-step7-record.md` 对四轮修复及最终 Git 方案的描述与代码相符。其关于未提交改动核对的结论仍需受上述两条 P1 限定。

## 验证边界

已阅读指定完整 diff、设计第 2 至 7 节、实现记录、索引方案、相关调用者和全部新增及修改的测试。

严格按只读要求，未编辑文件、构建、运行测试或创建临时目录。因此无法独立确认记录中的 62 项验收、33 处变异验证、Dex 临时副本结果及 `npm run check` 通过情况，也没有实测最终实现的跨平台 Git 写入行为。

P1 or worse: 2