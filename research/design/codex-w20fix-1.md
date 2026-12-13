# W20 fixes review — Round 1

**结论：需要修复。共发现 1 个 P1、1 个 P2、1 个 P3。** Garden 修复未发现问题。`onboard` 在仓库子目录项目中存在已复现的路径解析错误。

## Findings

### P1 — 子目录项目的 `hash-object` 从错误的目录读取文件

**位置：** `src/onboard.mjs:400–405`，`src/git.mjs:31–35`

`ls-files` 和 `ls-tree` 返回相对于项目目录的路径，但 `git hash-object --stdin-paths` 从 Git 仓库根目录解析标准输入中的路径。`git -C` 不能消除这个差异。

我在当前仓库用已有文件进行了只读复现，Git 版本为 `2.54.0 (Apple Git-157)`。

```sh
git -C src ls-files --stage check.mjs
```

返回：

```text
100644 c81dd5158d73938196b7d5e4e959ee9b7215ecd1 0	check.mjs
```

```sh
printf 'check.mjs\n' | git -C src hash-object --stdin-paths
```

返回：

```text
fatal: could not open 'check.mjs' for reading: No such file or directory
```

加上仓库根目录下的项目路径后：

```sh
printf 'src/check.mjs\n' | git -C src hash-object --stdin-paths
```

返回正确的 blob：

```text
c81dd5158d73938196b7d5e4e959ee9b7215ecd1
```

**影响：**

- 根目录没有对应文件时，整个批次的哈希计算失败。`step()` 捕获异常并产生 `check-not-run`，CLI 退出 1，但丢失了本应逐个列出的 `untracked` 结果。
- 根目录恰好存在对应文件时，计算的是另一个文件的哈希，可能漏报真实损失，也可能误报。
- 即使候选文件最终本应因内容不同而被排除，也可能在比较前就触发失败。

这是普通 monorepo 子目录项目可以遇到的问题，符合本轮 P1 标准。

**建议修复：** 通过 `git rev-parse --show-prefix` 获取项目相对于仓库根目录的前缀，仅在传给 `hash-object --stdin-paths` 时加上它。保留现有项目相对路径用于匹配和报告。

补充子目录回归测试，覆盖仓库根目录不存在对应路径、存在同路径不同内容文件，以及暂存后和提交后两种状态。

### P2 — 接入指南承诺的检测范围超过实际实现

**位置：** `src/onboarding.md:12`，`src/onboard.mjs:385–405`

指南写道：

> A file git tracked can stop being tracked when you move it where `.gitignore` matches it; `onboard` fails on each one.

实际检测要求同时满足：

- 基线存在且原路径是普通文件。
- 原路径已经从索引消失。
- 目标文件被 Git 忽略且未跟踪。
- 文件名和 blob 均与基线一致。

例如，移动后尚未暂存删除，或者按照指南第 4 步为历史文档添加 banner，都会使这项检查无法识别该文件。

这些限制符合本轮给定的设计前提，但当前文案容易让读者高估检查的覆盖范围。

**建议修复：** 明确比较时机和匹配条件，例如：

> After staging the move, run `onboard`. It reports each ignored, untracked file with the same name and content as a regular file the base tracked at a path now absent from the index. It cannot detect a renamed or edited copy this way.

### P3 — 函数注释错误描述了按内容判断的范围

**位置：** `src/onboard.mjs:376–379`，`test/onboard.test.mjs:1210–1211`

注释写道：

> Files the base tracked whose content git no longer tracks anywhere

实现只要求基线中的原路径不再被索引跟踪。同样的内容仍然可以在其他路径被跟踪。

新增测试中 `kept.log` 和 `copy.log` 正好验证了这一点，测试意图与实现一致。

**建议修复：** 将注释改为描述原路径从索引消失，以及磁盘上存在同名同内容的被忽略文件，删除 `no longer tracks anywhere`。

## 其余检查结果

| 检查项 | 结果 |
|---|---|
| Garden 检查名称 | `src/check.mjs:1370` 与 `core/GARDEN.md:9` 的两个触发条件一致 |
| Garden CLI | `bin/docaxioms.mjs:66–70` 的 `ok`、`note`、`aid` 均可搭配新名称 |
| Garden 测试 | `test/upkeep.test.mjs:15`、`test/findings.test.mjs:139` 已同步，未发现遗留旧名称 |
| Git 输出解析 | `ls-files --stage` 的路径及 `ls-tree` 的 blob 字段解析正确，普通文件模式过滤正确 |
| 根目录项目 | 暂存删除后与提交后，在比较基线不变的情况下，索引判断逻辑一致 |
| `git mv` 与直接删除 | 正常跟踪的新路径不会进入 ignored 列表，直接删除且磁盘无匹配副本不会命中 |
| 重复内容 | 同一 blob 对应多个路径时仍按文件名匹配，符合本轮设计 |
| 异常处理 | `src/onboard.mjs:600–625,698` 将异常纳入失败结果，其他步骤继续 |
| Onboard CLI | `bin/docaxioms.mjs:185,236–239` 输出失败详情，并根据失败数量设置退出码 |
| README、core、接入指南 | 除上述 P2 外，未发现需要随本轮同步的行为描述 |
| 研究记录 | `research/迭代方案.md` 已记录两项修改 |

## 验证范围与证据限制

审查基线为 `main` 的 `1c05799`，分支 HEAD 为 `f120568`。实际差异包含两个修复提交 `20d2a4c`、`c47b2c2`，以及新增本轮审查 brief 的文档提交 `f120568`。当前已跟踪文件与分支 HEAD 无差异。

我还使用只读 Git 命令独立比较了三份 Dex 副本的基线、索引、忽略文件和原始 blob。

| 副本 | 同名候选 | 同名且同内容 |
|---|---:|---:|
| Dex-w20-balanced | 146 | 123 |
| Dex-w20-direct | 23 | 0 |
| Dex-w20-delegated | 23 | 0 |

结果与 brief 中的数量一致。这是独立的只读文件匹配核验，未执行 `onboard`。

遵守只读要求，未修改文件、创建目录、执行写入性 Git 命令、构建或运行测试。CLI 完整运行、自动化测试通过情况及大规模性能未动态验证。

P1 or worse: 1