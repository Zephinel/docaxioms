## 审查结论

发现 **3 条 P1、2 条 P2**。建议修复 P1 后再合并。

审查以 `2d4ffcc` 到最终代码的完整差异为准，逐一核对了指定函数的调用点，以及设计第 2 至 7 节。按要求只做静态审查，未修改文件、构建、运行测试或创建临时目录。

## P1

### 1. 子模块内的未跟踪文件仍可能被隐藏

**位置**：`src/git.mjs:18,75,172,190`  
**判断**：已知，依据 Git 源码，未实跑。

普通场景：用户全局设置 `status.showUntrackedFiles=no`，或者只在子模块中设置了这一项。上一个会话在子模块里新建了一个文件，尚未 `git add`，其余地方干净。

`--untracked-files=all` 只传给了外层 `status`。Git 检查子模块时会另起 `git status --porcelain=2`，没有向它传递外层的 `--untracked-files=all`。子模块仍会读取自己的配置，因而可能返回干净。外层 `--ignore-submodules=none` 也不能补回子模块没有报告的文件。

依据见 Git 的 [子模块状态读取实现](https://github.com/git/git/blob/v2.49.0/submodule.c#L1772-L1805) 和 [未跟踪文件选项处理](https://github.com/git/git/blob/v2.49.0/builtin/commit.c#L1113-L1124)。

结果是 `start` 可能打印 `Uncommitted changes: none`，`impact` 也可能报告干净。

**根因修复**：将 `status.showUntrackedFiles=all` 加入统一的 `SETTINGS`，使 Git 启动的子进程也继承该设置。补一组只有子模块未跟踪文件的用例，分别覆盖子模块本地配置和全局配置，同时检查 `uncommitted`、`changedFiles` 和 `source`。

### 2. 没有基线时，映射仍会把未读到的文件说成不存在匹配

**位置**：`src/check.mjs:508–513`、`src/git.mjs:188–189`  
**判断**：已知，代码路径确定。

普通场景：本地刚初始化的项目没有 `origin/main`，映射为 `src/private/**`，该目录因权限问题无法读取，里面确实有源文件。

`project()` 已经通过 `p.missed` 保存了目录读取失败的信息。但没有基线时，`changedFiles()` 直接返回 `missed: null`。`mappingOutcome()` 只判断后者，于是仍然输出：

```text
codeToDocs code "src/private/**" matches no file, so no change can be noticed
```

其他位置即使打印了权限警告，也不能使这条否定结论成立。`check`、`impact` 和 `start` 都会受到影响。

**根因修复**：在映射判断处统一合并项目清单和基线差异两种读取结果。只有两者所需的证据完整时，才允许输出 `matches no file` 或 `does not exist`。测试应交叉覆盖有无基线与目录可否读取。

### 3. 文档目录没有读全时，pin 相关栏目仍会报告没有发现

**位置**：`src/check.mjs:259–264,289`、`src/impact.mjs:137–149,179–210`、`src/start.mjs:90–105`  
**判断**：已知，代码路径确定。

普通场景：`docs/private/` 无权读取，里面有一篇文档，持有已经过期的代码 pin。其余文档没有问题，比较基线正常。

目录里的文档没有进入 `p.currentDocs`，因而 `inspectPins()` 得到的只是部分记录。`impactWithChanges()` 已经知道 `missed`，但只把不完整状态传给了部分栏目。

结果是 `impact` 仍然可以显示：

```text
1. Settle first
none

3. Review now
none

4. Waiting upstream
none
```

`start` 则会显示 `Settle first: 0` 和 `Review now: 0`。未读到的文档甚至可能改变已读 pin 的上下游关系。

**根因修复**：让 pin 报告携带文档清单的完整性及原因，并由 `impact` 和 `start` 共同消费。保留已发现的记录，对依赖不完整清单的栏目明确标示未完整检查，避免输出确定的零或 `none`。测试应把唯一过期的 pin 放在不可读目录中，同时断言文本和 JSON。

## P2

### 4. `update` 对无法查看的入口仍可能给出确定结论

**位置**：`src/manage.mjs:469–478`、`src/check.mjs:213–217`  
**判断**：已知，代码路径确定。

普通场景：项目有两个入口，其中一个位于当前用户无法进入的目录中，并且已经写有 `docaxioms start`；另一个没有写。

`mentionsStart()` 依靠 `catch` 记录无法读取的入口，但 `files.isFile()` 内部已经把部分权限错误转成了 `false`。短路之后不会执行 `files.read()`，也不会进入 `catch`。最终仍可能打印 `No entry names docaxioms start`。

**根因修复**：入口检查使用能区分不存在、无法查看和可读取的文件查询。只有所有入口都已确定不包含命令时才打印添加建议。保持 `update` 的退出码和入口文件不变。

### 5. 临时仓库写入权限仍由调用方保证

**位置**：`src/git.mjs:111–115`、`src/floors.mjs:326–345`、`test/reads.test.mjs:123–132`  
**判断**：已知，结构性缺口；当前调用点未发现实际误写。

普通维护场景：以后修改基线忽略规则检查时，将项目根目录误传给 `gitScratch`，命令仍然是合法的 `read-tree`。当前边界只检查命令名，无法拒绝对真实项目索引的写入。

现有 `floors.mjs` 调用确实使用自己创建的临时仓库，因此不列为 P1。现有测试也只证明了禁止的命令名会被拒绝。

**根因修复**：由 Git 模块负责创建并持有临时仓库，向调用方提供绑定该目录的写入函数，取消接受任意 `root` 的临时仓库写入口。这样第 7 节规定的写入范围就由代码直接保证。

## 其余审查结果

- 所有现有 `git`、`gitPartly`、`gitScratch` 调用形式均能通过当前参数检查。未发现已有正常命令因新增参数限制而直接失败。
- `there`、`changedSince`、`refuseInvalid` 的调用迁移未发现其他独立回归。`impact` 第 6 栏保留已取得的计数，符合要求。
- `start` 的改动优先、冲突排序、20 条文字上限、暂停及交付标记、阶段卡截断、配置冲突时继续输出、各部分失败隔离，以及 GUIDE 的接手条件，均未发现上述问题之外的重大偏差。
- 测试已经覆盖多命令与多种仓库的组合，但仍缺少前三条所列的交叉条件。已接受的重复 Git 查询、文件名换行及第 7 节明确排除的限制均未计入发现。

P1 or worse: 3