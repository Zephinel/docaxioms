# pi：缺陷 32 第 2 轮（带兼容处理的第 2 稿，后来精简）

核对结果：

- **(a) 没有调用者会传入版本号与所用规则不符的 profile。** `ignoredBy` 的调用方只传：当前 profile（`project`、`retire`），基线 profile（`floors`、`baseDocuments`、`relaxations`），或首次接入的当前模板（无 `core`，因此走新规则，而模板里没有 `ignore`）。使用旧版本时，例如当前 profile 仍是 alpha.2，而 `retire`、`impact`、`garden`、`hooks` 没有 `core-version` gate，用的仍是旧规则，这与“按 profile 自己的版本”一致。唯一需要收窄的是：`floors` 的 `reached` 硬编码新规则；当当前 profile 仍是旧版本时，它与 `ignoredBy(p.profile)` 不一致（此时 `check` 已在 `core-version` 上失败）。最好让 `reached` 与 `ignoredBy` 共用同一版本判断，或把第 3 点中“旧规则实际只用来读旧基线”明确成普通路径，并注明这一瞬态例外。`core` 无效被丢弃或旧基线无 `core.version` 时走新规则，属于已列的已知边界。
- **(b) 不会破坏检查、测试或发布工作流。** 测试都从 `package.json` 动态读版本（`modes.test`、`upkeep.test`、`docaxioms.test`），`package-lock.json` 的两处版本要同步。`release.yml` 只要求输入版本等于 `package.json`、且 main 上该 commit 的 check 通过。仓库自己的 profile 没有 `core.version`，改 `GUIDE.md` 也不触发它的 core 哈希门禁。注意：`reads.test` 中 `version:"0.0.0"` 的 update 既有断言（`undefined` 或 `^` 开头）会因第 7 点提示而变，需随测试更新；`retire.test` 的 `ignore:["cache"]` 夹具有 `docs/cache`，按新规则不再被忽略，也需改夹具。
- **(c) 文字与实现相符。** GUIDE 那一行只描述 `coreExtensions`/`ignore`，不涉及固定排除，说法成立；接入指南的“无首尾 `/`、无首 `!`”、`vendor`/`**/vendor` 作用范围、`app/[[]id[]]` 写法都与新规则和 `isPath` 一致（picomatch 对 `[id]` 确实会同时试字面与字符类，故 `app/[id]` 也会匹配自身和 `app/i`）。可补一句，`/`、`\`、`.`/`..` 段的其他拒绝条件仍受 `files` 条件约束，但现有写法不算假。

AGREE，无须改方案；仅按上面收窄 `reached`/说明第 3 句，并同步更新上述现有测试夹具与断言。
