1. **与 HEAD 的对外差异**
- `src/view.mjs` 新增 3 个导出：`resolveTarget`、`markdownReader`、`documentView`。`check.mjs:30` 现在只是重新导出 `resolveTarget`，因此外部仍可以 `import { resolveTarget } from "./check.mjs"`，行为没有变化（确定）。
- `src/pins.mjs:173,187` 新增导出 `inspect`、`inspectPin`，并把参数改为带默认值。现有内部调用都会传入参数，`inspectPins` 省略 `new Map()` 时每次仍会新建一个 Map，同样没有变化（确定）。外部现在可以省略参数直接调用新导出。
- `projectFiles(root)` 返回对象的属性集合和顺序不变（`at, inside, read, bytes, has, isFile, isFolder, markdown`）。`project()` 返回对象的属性不变；`markdown` 的缓存只是从 `projectFiles` 内的缓存移到 `documentView` 独立创建的 `markdownReader`，每次调用 `project` 仍会新建缓存（确定）。
- 查询磁盘的顺序没有变化：先调用 `usableProfile`，再调用 `diskFiles`（`realpathSync(root)`），之后才创建 `documentView`。`documentView` 创建时只对已在内存中的 `all` 做过滤，不读磁盘，也不访问 Git（确定）。
- 文件读不了时，`read` 的抛错点、`markdownReader` 延迟解析和 `documentStatus` 的 catch/gapOver 分支都与 HEAD 一致；未发现命令输出、返回值或退出码的差异（确定）。唯一的新差异是 `view.leftOut/documentStatus` 与 `project` 自身的同名函数语义不同，见第 3 节。

2. **重复、未使用、多余导出、是否绕开 files**
- `view.mjs` 只使用 `files` 的 `all/read/inside/has/isFile/isFolder`，不接触 `at/bytes`、磁盘或 Git；它没有绕开 `files`。返回的 `has/isFile/isFolder` 在 `documentView` 内部没有调用，但供 pin 判定使用，不算无用。
- `safeDecode` 在 `view.mjs:4`、`markdown.mjs:21`、`manage.mjs:227` 出现三份，属于 P3 重复（确定）。
- `pins.mjs:173` 导出 `inspect` 并非本步必需（“单条 pin”只需要 `inspectPin`），不过测试和 `syncPins` 会用到，属于 P3（确定）。

3. **后续 2–5 节所缺（非本部分错误）**
- `view.mjs:39-41`：视图的 `currentDocs/leftOut/documentStatus` 只按 `all` 过滤，不含 profile 的 `ignore`、gitignore、子模块和符号链接前缀规则。例：快照 `all` 若含被 profile ignore 的 `draft.md`，视图会视为现行文档；前半段 `project` 靠自己的 `leftOut` 修正，快照视图没有（确定，影响后续计划，疑似 P2）。
- `view.mjs:58` 与 `markdown.mjs:87-105`：`links()` 只有 `line`，没有原文偏移和可编辑区间；`linkSitesIn` 不返回位置；`htmlLinkSites`（HTML 的 `href/src`）和 `definitions` 未暴露。第 4 节按使用处分类和改写、第 5 节按偏移做映射都缺基础（确定，疑似 P2）。
- `pins.mjs:146`：对锚点 pin，`inspectAnchor` 对目标文档调用 `documentStatus(path)`；目标落在 history 或非现行文档时直接返回 `not-current`。例：history 记录里 `<!-- pin: old/b.md#h@v1:... -->` 无法判定 `ok/changed/missing-anchor`。行号 pin 不受影响（确定，疑似 P2）。
- `view.mjs:33,66-69`：`files` 接口只有 `has/isFile/isFolder`，不提供链接或符号链接类型查询；快照第 3 节“各层必须是真目录，不是链接”无法只经此接口判断。视图也不携带目录缺口或不可读原因，`documentStatus` 只有 current/not-current 两态（确定，疑似 P2）。
- `documentView` 固定绑定一份 `all/read`，操作后的视图必须重建（`test/view.test.mjs:31-38` 即如此）；第 4、5 节所需的“偏移经编辑区间映射”和操作叠加层尚未提供（确定，疑似 P2）。另：pin 目标为 history 中的锚点时需另设判定入口，不能复用现行 `inspectAnchor`（疑似）。

P1 or worse: 0
