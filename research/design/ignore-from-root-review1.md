# 缺陷 32 实现复审第 1 轮（新的 codex 会话与 Pi，都是 0 个 P0/P1）

处理：两处测试的 P2 已改（“无 Git”的 6 个用例单独跑过，确实全部失败）；Pi 的 P3（接入指南说 `{`、`(` 按模式读，说得偏宽）不改，照文字写不会出错。

## codex

发现 **2 个 P2**，均在测试中。静态审查未发现生产代码中的 P0 或 P1。

### 1. P2 — 无 Git 用例会在进入目录遍历前失败

`test/check.test.mjs:1204`，`src/git.mjs:217,245`

- **输入**：`git === false` 时，测试仍创建根目录下的 `.git/x.md`。
- **错误结果**：`git rev-parse` 找不到有效仓库，但 `gitAbove(root)` 因 `.git` 存在而返回 `true`，导致 `inGitRepo()` 抛错。六个无 Git 用例都无法验证新的目录遍历逻辑。
- **最小修复**：仅在 `git === true` 时创建 `.git/x.md`。保留 `pkg/.git/x.md`，验证嵌套目录的固定排除规则。

### 2. P2 — 现有日志测试失去原来的回归保护

`test/rewrite.test.mjs:457–460`，`src/check.mjs:1319–1321`

- **输入**：`log` 和 `ignore` 都写 `docs/log[1].md`，删除该文件并修改 `docs/log1.md`。
- **错误结果**：新 glob 规则同时排除这两个文件。即使日志检查错误地将已删除的字面文件名重新解释为 glob，`docs/log1.md` 也已经被过滤，断言仍会通过。
- **最小修复**：只将 `ignore` 改为 `["docs/log[[]1[]].md"]`，保留原来的 `log` 和断言。

### 审查范围

已核对批准的方案、补丁及工作区源码，包括：

- `ignoredBy`、`ignoreMatcher`、父目录缓存、无 Git 遍历剪枝及 Git 文件列表过滤。
- 基线文档、floors、同批次放宽、governance、onboard、impact 和 garden。
- `retire` 的 Git pathspec、结果过滤、目标路径及相关测试。
- 配置校验、版本号、GUIDE 和 onboarding 文案。

未发现仍按旧语义匹配用户 `ignore` 条目的调用点，也未发现普通路径下 `retire` 的排除范围扩大。缓存按完整相对路径区分，空间成本随不同路径数量增长。

按要求未修改文件、构建、运行测试或创建临时目录。以上结论来自静态阅读，未实测 Git 行为及大型仓库的耗时和内存占用。已批准的限制未计入缺陷。

**P0：0，P1：0**

## Pi

发现：

- **P2 — `test/rewrite.test.mjs:456-461`：这条测试不再检查它本来要验证的行为。**
  输入：profile `log: "docs/log[1].md"`、`ignore: ["docs/log[1].md"]`，两个文件 `docs/log[1].md` 和 `docs/log1.md`。按新规则，`[1]` 是字符类，且 picomatch 先按输入与 glob 字符串相等判命中，因此 `ignore` 同时命中 `docs/log[1].md` 和 `docs/log1.md`。`docs/log1.md` 在进入 `logFiles` 之前就被 `p.ignoredPath` 去掉。即使 `logFiles` 退化成把 `log` 当 glob，也仍会得到 `log.codes == []`，测试照样通过，原来的区分力消失。
  最小修法：把 `ignore` 改成转义后的字面量 `docs/log[[]1[]].md`（或换不含 glob 字符的文件名），让 `docs/log1.md` 留在项目里，这样回归时才会报 `log-rewritten`。

- **P3 — `src/onboarding.md:47`：对 `{`、`(` 的说法过宽。**
  输入：目录 `app/{id}`，`ignore: ["app/{id}"]`。picomatch 4.0.7 中无逗号、无范围的 `{id}` 会按字面量匹配，不会作为花括号展开；未闭合的 `[` 或 `(` 也按字面量处理。句子写成这些字符都“按 pattern 读”，并只给了 `[[]` 的写法；对字面 `(` 也没有给出 `[(]` 之类写法。最小修法：收窄为“含 `*`、`?`、成对 `[...]`、`{a,b}` 或 `(...)` 的条目按 glob 读”，保留 `app/[[]id[]]` 例子。

已检查：diff 全文与 `research/design/ignore-from-root.md`；`check.mjs` 的 `ignoredFolders`、`ignoredBy`、`ignoreMatcher`、`project()` 的 `walk` 与 git 列表路径；`floors.mjs` 的 `reached`、`hidden`、`codeKept`、`coverageKept`；`retire.mjs` 的 `skip`、`exclude` 路径、结果过滤与目标拒绝；`governance.mjs` 的 `NAMES`/`normal`；`onboard.mjs`、`relaxations.mjs`、`garden.mjs`、`impact.mjs`、`view.mjs`、`profile.mjs`、`git.mjs`、`manage.mjs` 中所有 `ignore`/`ignoredPath` 读取点；picomatch 4.0.7 源码中括号、花括号、括号组和精确相等匹配的行为；新增与修改的测试；`GUIDE.md`、`decisions.md`、`迭代方案.md`、`onboarding.md` 措辞。未发现第二套规则、漏读或误读路径、floors 或基线比较分歧，或 `retire` pathspec 多排除；缓存按路径正确，glob 项的大目录遍历成本与设计记录一致。

无法验证：按只读要求未运行 git、测试或构建；未核对三份 Dex 外部副本的 `ignore` 实际值。

P0: 0，P1: 0
