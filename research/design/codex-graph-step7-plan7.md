**结论：A 需要改两处，B、C、D 成立，E 可以保留为限制。**

### A — 原因正确，但现有结构不足以保证顺序

1. **子模块应按索引判断，不能直接复用 `submodules`。**
   `src/check.mjs:294–295` 只保留工作树中仍是目录且可访问的子模块。
   [Git 的实现](https://github.com/git/git/blob/master/submodule.c#L320-L342)按索引中的 gitlink 拒绝其子路径，不要求该目录存在。
   普通例子：开发者在工作树删除 `vendor/lib`，尚未暂存，再执行 `pin --file vendor/lib/README.md`。
   现在 `!isFile` 会得到 `no-match`，草案却会调用 `check-ignore`，得到 `unreadable`。这是回归。
   从已有 `list("--stage")` 提取一次完整的 gitlink 集合，现有 `submodules` 继续从它筛选。先按集合判断路径，再走磁盘前缀。

2. **锚点 pin 仍然绕过这套判断。**
   `src/pins.mjs:197–208` 在 `inspectAnchor` 调用 `documentStatus` 以前就执行 `inside`、`has`、`isFile`。
   例如 `README.md` 引用被忽略且不可进入的 `private/guide.md#setup`，仍会在 `:186–188` 返回 `unreadable`。
   让锚点与指定文件共享排除判断。保留普通缺失目标的 `missing`、越界目标的 `outside-root` 和行号 pin 的现有语义。

其余顺序合理。Git 拒绝穿过符号链接的路径，链接必须先判；不可进入不等于链接，仍应允许 Git 根据上层规则判定忽略。
`check-ignore` 已确定排除时，应在 `collect(ignored.places)` 前返回，避免查询本身污染全局遗漏。

### B — 同意

`src/check.mjs:592–594` 确实把变更集合中没有的文件当成未修改。
`gapOver` 应使用当前映射对应的 `places`，不能使用跨基线累计的 `gaps`。
同一映射中另一个文档若确有 finding，仍应计入 `reported`。
未发现其他直接把不完整的变更集合当成未修改的调用点。

### C — 同意

`src/impact.mjs:134,144,168` 丢失了状态查询的原因。单独保留 `dirtyReason` 正确。
`src/start.mjs:69–72` 已保留原始 `changes`，无需再建立一套判断。

### D — 同意，但有同类遗漏

3. `src/onboard.mjs:120–133` 也直接用 `there` 判断迁移文件及归档是否存在。
   例如项目将 `history/` 链到外部归档目录，目标文件不存在时，会报告 `gone`，要求从 Git 恢复并迁入该目录。
   对迁移目标和归档目标先检查 `inside`，越界归入不可核实，避免指导用户向外部目录迁移。

### E — 同意作为限制

没有证据表明普通用户承担了超出自身 `git status` 的额外损害，不列 P1。
文档应限定为 Git 配置的过滤器可能产生自身副作用，避免笼统保证所有过滤器只写缓存。无需增加 LFS 特判。

最简修法是复用索引读取、共享路径排除判断及 `gapOver`，不增加另一套遍历或 Git 查询机制。
以上为只读静态审查，未构建、运行测试或创建临时目录。

CHANGE: 1. 按完整索引判断子模块 2. 锚点 pin 共用排除判断并保留现有诊断 3. onboard 迁移路径先判越界