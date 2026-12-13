# W20 Record — Round 2 Review

**结论：首轮两份报告的 11 项发现均已处理，未发现新增 P1。**

审查范围仅限 `w20-trials` 分支提交 `2866a1e` 对 `research/design/dex-w20-record.md` 的修改。

## 逐项复核

| 行号 | 修改项 | 复核结果 |
|---|---|---|
| 3 | Status | 符合。试跑已完成，两项待修与迭代方案第 91 行一致。 |
| 9 | 比较基线 | 符合。三份副本的 `origin/main` 均指向对应的 `init` 提交。 |
| 23 | onboard 多出的 1 项 | 符合。留存输出确认 179 项，包含底线 1 的模式决策行缺失。此前两次 direct 试跑均记录 178 项。 |
| 25 | D-3 归属 | 符合。表格准确描述实际记录的 `owner`，并指向观察 5 说明归属争议。 |
| 27 | 退出码都 0 | 已消除与零 finding 的歧义。balanced 的证据缺口见下。 |
| 35 | direct 决策行 | **首轮 P1 已修正。** direct 只有放宽行，balanced 有模式与放宽两行，符合 `src/check.mjs:1027`。 |
| 41 | CHANGELOG 修改 | 符合。direct 的日志明确记录了移入 0.2.1 更新说明。 |
| 43 | delegated 相对链接 | 符合。证据目录内的 63 处相对链接目标存在。目录外确认 3 处商店截图、5 处源码链接因迁移失效。 |
| 47 | garden 提示 | 符合。`src/check.mjs:1370` 与 `src/garden.mjs:143` 支持收窄后的描述。 |
| 48 | 接入指南 | 符合。移除了不准确的步骤编号，`src/onboarding.md:12` 支持“不要丢文字”。 |
| 49 | 验收单语言 | 符合。`core/GUIDE.md:91` 要求白话及 owner 理解的词汇，没有指定语言。 |

## 证据限制

- balanced 的 `CURRENT.md:15` 确认 `check` 和 `npm test` 通过，日志记录运行了 `onboard`，但未独立记录其退出码。没有反证，不计 P1。
- direct 对话交付报告是否遗漏 CHANGELOG 修改，以及 delegated 的实际授权经过，无法仅凭副本独立还原。

本轮仅做只读检查，未修改文件，未重新运行试验或测试。

P1 or worse: 0