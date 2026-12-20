# Graph Step 7 成品复审

发现 **1 条 P1、3 条 P2**。本次为静态审查，核对了 `final.diff`、`repair.diff`、最终源码、调用方、测试及设计契约。没有修改文件、构建、运行测试或创建临时目录。

## P1

### 1. Git 的只读边界没有覆盖 Git LFS 的写入

**位置**　`src/git.mjs:19,29–37,154–172,269,287`  
**判定**　疑似。上游源码支持这条执行路径，未在本仓库实跑。

**普通例子**　项目用 Git LFS 管理图片。设计人员修改了一张已跟踪的图片，新内容尚未暂存，本地 LFS 对象库也没有对应的新对象。下一会话按照模板运行 `docaxioms start`。

Git 在需要比较工作树文件内容时可以调用 clean filter。Git LFS 的 filter-process 将 clean 请求交给 `clean()`，后者发现对象不存在时，会将临时文件移入本地对象库。默认位置在 `.git/lfs/objects/`。

当前实现保护了索引、拆分索引和文件监视器，但没有隔离过滤器的写入。复制索引也无法隔离 LFS 对象库。这条路径还涉及使用相同 Git 读取边界的其他命令。

上游依据见 [Git 的文件内容比较](https://github.com/git/git/blob/master/read-cache.c)、[Git 的内容转换](https://github.com/git/git/blob/master/object-file.c)、[LFS filter-process](https://github.com/git-lfs/git-lfs/blob/main/commands/command_filter_process.go) 和 [LFS clean 的对象写入](https://github.com/git-lfs/git-lfs/blob/main/commands/command_clean.go#L49-L65)。

**根因修复**　在 Git 执行边界处理外部过滤器的副作用。对 LFS 隔离其可写存储，并保留实际的内容转换语义。无法保证只读的过滤器应明确报告比较受限。补充真实 LFS 仓库的只读性质测试，比较运行前后整个 `.git/` 的内容。

## P2

### 2. 其他目录漏读时，子模块中的文档会被误判为无法读取

**位置**　`src/check.mjs:319–336`  
**判定**　已确认。

**普通例子**　项目有一个已初始化的子模块 `vendor/lib`，其中的 `README.md` 可以正常打开。另有一个无关的 `private/` 无法列出。运行 `pin --file vendor/lib/README.md`。

`documentStatus()` 发现该文件不在 `currentDocs` 中，并因 `places.size` 非零而调用 `git check-ignore`。Git 对位于子模块内部的路径会拒绝查询。异常被捕获后，该文件变成 `unreadable`，还会被加入项目的遗漏清单。

这个文件本来就不属于父仓库的当前文档。无关目录的读取失败改变了已经可以确定的范围结论。锚点 pin 也走同一条路径。

**根因修复**　在 `documentStatus()` 的确定排除阶段识别已知子模块及其下属路径，再决定是否需要查询 Git 忽略规则。复用项目已经收集的子模块清单。

### 3. `impact` 丢失仅由工作树状态查询发现的漏读原因

**位置**　`src/impact.mjs:122–145`、`src/git.mjs:266–280`  
**判定**　已确认。

**普通例子**　子模块内部有一个无法列出的目录。父仓库查询状态时，Git 进入子模块并发出访问警告。父仓库自己的 `ls-files` 不进入该子模块，同时本地缺少比较基线。

`uncommitted()` 正确保留了 `checked: false` 和 `reason`。但是 `impactWithChanges()` 只从这份结果取出 `dirty`，随后完全使用 `p.changedSince(base)` 产生的 `missed`。

因此独立运行 `impact` 可能只看到 `uncommitted changes: unknown`，没有任何地方说明哪个目录无法读取。如果还有其他已知改动，甚至只显示 `yes`，状态查询遗漏的原因完全消失。

`start` 的第一项保留了原因，两条命令对同一次读取的披露不一致。

**根因修复**　让 `impact.header` 保留未提交状态查询的不完整原因，并由文字输出展示。状态查询与基线比较各自记录实际遗漏，避免把只影响状态查询的问题误算到所有比较栏。

### 4. 映射比较仍会从不完整的改动清单推断文档没有变化

**位置**　`src/check.mjs:568–598`  
**判定**　已确认。

**普通例子**　`src/x.js` 已修改，映射到 `docs/new.md`。该文档也是本次新写的未跟踪文件。`docs/` 可以进入、可以按准确路径读取文件，但不能列出目录内容。

Git 能列出源码改动，却没有枚举到 `docs/new.md`。`p.has(doc)` 返回真，`changed.has(doc)` 返回假，于是 `mappingOutcome()` 生成 `mapped-doc-unchanged`。

虽然该函数同时返回了遗漏原因，具体 finding 仍断言文档没有变化，还会增加 `reported`，影响 gardening 的三条映射阈值。

**根因修复**　在改动清单边界提供针对单个路径的三态判断，区分已改变、确定未改变和无法确认。对于落在遗漏范围内的映射文档，只报告无法确认，保留其他能够成立的 finding，不把未知项计入 `reported`。

## 上轮修复核对

| 修复项 | 复审结论 |
|---|---|
| Git 未知诊断默认视为不完整 | 已在 Git 读取边界落实 |
| 冲突文档重复计数 | 已在文件清单生成处去重 |
| 锚点与指定 pin 范围结论不一致 | 已共用 `documentStatus()`，仍有第 2 条边界遗漏 |
| 无关遗漏影响 Git 明确排除的文档 | 普通 `.gitignore` 场景已修复 |
| 过晚发现遗漏导致早期结论无限定 | 已提前执行并缓存隐藏文件遍历、日志探测和 pin 检查 |
| 隐藏文件遍历失败拖累其他检查 | 已将错误保留给依赖该遍历的检查 |
| `update` 无法核实入口却断言没有命令 | 已区分缺失、可读和不可核实 |
| 仅缺基线时丢失 `mappings.reason` | 已修复，文字保留逐映射说明 |

`start` 的主要输出顺序、冲突优先、配置损坏时保留改动、暂停标记不降低提醒级别、阶段卡截断及接手规则，静态审查均符合主要契约。README、GUIDE、模板及提示中未发现新的、足以导致读者丢失工作的操作指引。已明确留给 owner 的标记位置问题不重复列报。

P1 or worse: 1