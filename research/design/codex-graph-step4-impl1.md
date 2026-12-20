**结论：静态对照 HEAD，未发现现有命令的输出、返回值或退出码发生变化。** 有两处接口精简建议。

### 1. 逐函数对照

| 位置 | 对照结果 |
|---|---|
| `src/view.mjs:4–20` | `safeDecode`、`resolveTarget` 原样搬移，解码失败、越界及绝对路径处理顺序不变。 |
| `src/check.mjs:179–214` | `projectFiles` 拆出 `diskFiles`。边界检查、读取、类型查询、异常传播不变。返回字段及顺序相同。 |
| `src/view.mjs:22–29` | `markdownReader` 保留按文件惰性缓存。读取或解析失败均不写入缓存。 |
| `src/view.mjs:35–39` | `inHistory`、`inCore`、`currentName`、`currentDocs` 的条件、短路顺序及清单顺序不变。 |
| `src/check.mjs:301–333` | `documentStatus` 仍依次判断现行、明确排除、文件类型、搜索缺口。`leftOut` 的 Git 和磁盘调查、异常记录及错误文本不变。 |
| `src/view.mjs:43–64` | `locate`、`targetOf`、`sections`、`passage`、`place`、`links` 原样搬移，查询顺序和结果结构不变。 |
| `src/check.mjs:386–431` | `project()` 返回字段、顺序、`missed` getter 及磁盘版 `leftOut`、`documentStatus` 均保持。 |
| `src/pins.mjs:169–198` | `inspectPins` 的 Map 改由默认参数创建，生命周期不变。`inspectPin` 的异常捕获及排除判断不变。 |

可观察差异（确定）：
- `src/check.mjs:30` 的 `resolveTarget` 改为转导出，原导入方式仍有效。
- `src/view.mjs:12,22,32` 新增三个模块导出，`src/pins.mjs:173,187` 新增两个导出及默认参数。`src/index.mjs` 包入口未变。
- 直接查看异常堆栈会看到新的函数及文件位置。CLI 只打印 `error.message`（`bin/docaxioms.mjs:357`），不受影响。

### 2. 重复、闲置与边界

- **P2，确定，`src/pins.mjs:173`**：`inspect` 的新增导出目前只有新测试从外部使用。例：验收迁入 history 的文档时，遍历注释调用 `inspectPin` 已足够。批量接口有复用价值，但超出本次单条判定的最低需求。
- **P2，确定，`src/pins.mjs:187`**：导出的 `inspectPin` 允许调用者传入跨视图共用的 `documents`。例：前后两版 `b.md` 正文不同，共用 Map 会复用旧段落摘要。现有命令没有这样调用，建议后续把缓存归属固定到视图。
- `src/check.mjs:61–64` 的 `baseDocuments` 已有相似分类逻辑，属于 HEAD 既有重复。两种 `leftOut` 语义不同，磁盘版还要区分调查失败。
- 未发现遗留的无用导入或搬移后重复的函数体。视图只通过 `files` 查询内容、类型和边界，没有直接访问磁盘或 Git。

### 3. 后续接口缺口（不计本次缺陷）

- `src/view.mjs:32–41` 已支持两套独立缓存。仍需外层提供冻结快照、操作覆盖层、已筛选清单及统一的读取失败拒绝机制。
- `src/view.mjs:58–64`、`src/markdown.mjs:87–96` 的链接只有行号，缺使用偏移、定义偏移、可编辑区间及两者关联。例如同行两个链接无法按位置配对。还需覆盖 HTML 和编辑后的偏移映射。
- `src/pins.mjs:173–187` 已能检查非现行**来源**的 pin，锚点**目标**仍须现行。注释已有原文偏移。纯视图应保持 `relocate=false`，重命名追踪依赖 `baseline()`。
- `test/view.test.mjs:30–38` 验证了目标迁入 history，尚未直接覆盖来源迁入 history 后的出 pin。

按要求仅做只读审查，未构建、运行测试或执行逐字节输出比对。

P1 or worse: 0