四个根因基本成立，但第 1、2 项之间还有一个会漏报的边界。

### 1. 根因与修复

- **Git 诊断**：同意改成默认不完整。`LC_ALL=C` 已有（`src/git.mjs:30`）。判断需限定命令，因为 `unreadPlaces` 目前由所有 Git 读取共用（`src/git.mjs:141`）。
- **清单归属**：同意去重和统一三态查询。必须区分**可定位的缺口与无法定位的缺口**。后者不能把整行当路径后继续断言 `no-match`。另外，单文件失败不能扩大到父目录，否则同级文件仍会误判（`src/git.mjs:94-96`、`src/check.mjs:266`）。已确定排除的路径优先返回非当前文档。
- **检查时序**：同意提前收集。复用已有 `hiddenIn` 缓存，保留无基线时的提前返回（`src/floors.mjs:393-405`）。当前 profile 的 `ignore` 可以排除普通清单缺口，但不能抹掉基线保护检查需要发现的缺口（`src/floors.mjs:409-417`）。
- **update**：同意三态。`isFile()` 已把越界链接折叠为 `false`，所以现有 `catch` 接不到。复用 `inside()` 区分即可，保留任一入口已命中时不提示的行为（`src/check.mjs:200-224`、`src/manage.mjs:471-475`）。

### 2. Git 无害警告

会误报。建议按完整消息匹配以下几类。

- LF ↔ CRLF 双向转换，包括旧版措辞和新版 `in the working copy ...`。[Git convert.c](https://github.com/git/git/blob/master/convert.c#L185-L212)
- `exhaustive rename detection was skipped due to too many files.` 及配套的 `you may want to set your ... renameLimit ...`。影响配对，不影响变更存在性。[Git diff.c](https://github.com/git/git/blob/master/diff.c#L6604-L6630)
- `could not freshen shared index '…'`，仅更新时间失败。[Git read-cache.c](https://github.com/git/git/blob/master/read-cache.c#L2210-L2217)

另需考虑继承的 `GIT_TRACE*` 会向 stderr 输出诊断，宜在启动边界隔离，不要宽泛放行 `trace:`。不能放行读取 ignore、attributes 或索引失败的警告。

### 3. 是否过度

不需要新增遍历或缓存机制。`impact --json` 补 `reason` 合理，但须同时检查 `start` 的文字去重，尤其多个映射基线不同的情况（`src/check.mjs:571-575`、`src/impact.mjs:148,211-212`、`src/start.mjs:109-114`）。GUIDE 留给 owner 决定，赞同。

测试按边界覆盖，尤其补上无法定位的警告、同级文件隔离、当前忽略与基线保护并存。符合 `research/design/graph-step7.md:90-93,100`。

**DISAGREE** — 修订第 1、2 项的缺口归属规则，明确无法定位时如何保守判断，以及普通清单与基线保护各自的忽略范围。其余同意。