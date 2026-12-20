## 审查结论

发现 **2 条 P1、1 条 P2**。均为静态代码审查结果，未运行复现。

### P1 — Git 未能完整扫描工作树时，可能报告没有未提交改动

**位置**：`src/git.mjs:89–99`、`src/start.mjs:121`

`uncommitted()` 只取 Git 的标准输出，丢弃了 `git()` 已经返回的 `err`。Git 遇到无法遍历的目录时，可以打印 `could not open directory … Permission denied` 警告并以 0 退出。

**普通例子**：容器在项目中生成一个当前用户无权读取的目录，里面有未跟踪文件，其余工作树干净。此时 `start` 可能打印 `Uncommitted changes: none`，`impact` 也会报告 `dirty: false`。

**修复**：在 `uncommitted()` 中保留 Git 的 stderr，识别导致扫描不完整的警告，返回核对失败及原因。已经取得的改动仍应保留并优先展示。不要把所有 Git 警告一概视为失败。

### P1 — 无效映射被静默删除，未比较的栏目被当成已比较

**位置**：`bin/docaxioms.mjs:336、348`、`src/start.mjs:61`、`src/impact.mjs:130–141`

独立的 `impact` 使用严格配置校验，`start` 则把未经严格校验的配置传给 `impactWithChanges()`。后者通过 `project()` 使用 `usableProfile()`，会删除无效的映射条目。删除后，空数组的 `every()` 返回 `true`。

**普通例子**：项目刚添加一条映射，误把 `docs` 写成 `doc`。独立运行 `impact` 会明确报配置错误，`start --json` 却可能返回 `mappings.compared: true`、空的 findings 和 notes，文字简报也不会说明该映射没有比较。

这违反了第 3 节关于复用 `impact` 结果、未比较必须说明原因的要求。

**修复**：在 `start` 已有的 impact 局部容错边界内执行与独立 `impact` 相同的 `profileProblems()` 校验。失败时填写 `impact.reason`，保留未提交改动、背景、阶段卡和计划。

### P2 — 已判定不属于仓库的项目仍可能显示外层仓库的分支

**位置**：`src/start.mjs:41–47、64`、`src/git.mjs:58–65`

`inGitRepo()` 有意将外层仓库忽略的项目目录视为不属于该仓库，但 `background()` 无条件执行 `git symbolic-ref`。

**普通例子**：在仓库忽略的 `scratch/` 中放一个独立项目副本，没有自己的 `.git`。未提交栏会说不在 Git 工作树内，背景栏却可能显示外层仓库的 `main, HEAD not yet committed`。外层仓库甚至可能已有大量提交。

**修复**：背景读取沿用同一个仓库归属判断。不属于仓库时直接返回原因，不再查询外层分支。

## 已核对范围

- 阅读了锁定公理、README、设计第 2–7 节及 AD-32，检查了工作树差异和指定的两个未跟踪源码、测试文件。
- 核对了 Git 状态解析、冲突排序、20 项截断、改名、子目录范围、未跟踪文件及首次提交前的处理。
- 核对了暂停和交付标记、`openUntil`、阶段卡截断、各栏目失败隔离、JSON 字段及 impact 摘要。
- 核对了 `check` 共用逻辑抽取、独立 `impact` 的改动、`update` 提示及入口文件读取。
- 对照了 GUIDE、模板、接入指南及 README 的改动。**README 压缩未发现实质事实丢失。**
- 阅读了新增及修改的测试，现有断言没有直接覆盖上述三个场景。

未发现 `openItems()` 和 `projectFiles()` 的抽取改变原有 `check` 判断，也未发现本次新增代码直接写入工作树或索引。

## 验证边界

遵照只读要求，没有编辑文件、构建、运行测试或创建临时目录。未独立复验已提供的 62 项断言、真实项目副本结果、完整检查和变异测试结果。上述 Git 权限警告场景尤其需要在实际运行环境中确认。

交叉检索仅命中[依赖图第 0、1 步的历史记录](nowledgemem://memory/502e20d2-f187-4a28-9737-3d964066a6cb)，本轮结论以当前工作树和第 7 步设计为依据。

P1 or worse: 2