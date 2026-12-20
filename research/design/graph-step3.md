# 依赖图第 3 步：一个真实生成物（三方同意，owner 2026-12-20 同意，AD-35）

## 1. 事实

迭代方案要：一个真实生成物和相等检查，对象在 Dex 副本里选、经 owner 确认，不建空框架；连跑两次第二次不写文件，手改产物后失败并点名命令。

Dex 副本里没有找到由命令生成、需要持续重算的文档或表格。由命令生成的是代码和资产：商店截图（依赖真实 Chrome 和 ffmpeg，重算不保证字节相同）、`src/shared/runtime/release-info.js`（发布命令改写的元数据），以及唯一适合做相等检查的 `src/content/content-runtime-modules.js`，由 `scripts/build-content-runtime-modules.mjs` 生成。它自己已做到上面每一条：
- `buildContentRuntimeModules`：字节相同就不写；
- `--check`（`npm run check:content-module-bundle`）：磁盘字节不等于重新生成的结果就失败，消息写明文件和要跑的命令；
- `npm test` 会跑到它。

守住它的是 Dex 自己的 `npm test`，不是 `docaxioms check`：Dex 没有配 `projectChecks`。`docs/evidence`、`docs/repairs` 是一次性的运行记录，不该重算。

docaxioms 已有 `projectChecks`：项目可以登记只有自己能做的检查，gate 或 aid 都行。

## 2. 建议

第 3 步不写新代码，也不加 profile 字段：
1. 迭代方案把第 3 步记为“推迟”，不记为完成：Dex 的脚本守住了它自己的生成物，docaxioms 的登记、失败和接入收尾都还没有兑现。再做一份是重复（M3）。项目想让 `check` 也跑它，用 `projectChecks` 调用现有的 `--check` 即可。
2. 第一个真正需要它的是第 8 步生成的决策索引。它是首个内建实例，届时一起落实字节比较、相同不写、结构检查保留和散文审计排除；第二个生成物出现时再做环检测。
3. 第 6.6 节的登记规则保留，等出现第一个真实的文档生成物再实现。

## 3. 如果仍要做

最小形式是 profile 登记“命令、输出”，`check` 执行命令再比较。代价：`check` 现在没有执行外部生成命令的通用机制（`projectChecks` 只加载项目自己的模块）；执行命令要处理超时、缺依赖、写盘副作用，而且每次检查都变慢。没有真实对象需要它。


讨论记录：[codex-graph-step3-1.md](codex-graph-step3-1.md)、[pi-graph-step3-1.md](pi-graph-step3-1.md)。
