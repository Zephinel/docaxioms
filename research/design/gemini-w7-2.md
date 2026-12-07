复审范围与限制

已复查（通过阅读代码与文档）：

- 重新通读了修复后的 src/floors.mjs、src/baseline.mjs、src/onboarding.md（§7）、research/design/modes-impl.md（W7 节）和 test/floors.test.mjs。
- 确认第 1 轮的全部 7 项发现（含唯一 P1 protected-logged 对 P 外基线文件的误报，以及 against() 多余键、baseline.files() 缓存与 checkout-index 批处理、SemVer 构建元数据、前缀/扩展名去重、show-prefix 保留空格、onboarding.md §7 措辞）均已修复，且 protectedRead 新增了 check-ignore 运行期失败的降级重判。
- 复核了循环依赖：src/floors.mjs 新增导入的 semver 与 semverOrder 在 src/check.mjs 中均为 export function（声明提升），不影响任意入口模块的初始化。

未检查：

- 按只读要求未执行命令、git、构建或测试，运行时行为仍基于代码静态推演。

发现

1. P2 — src/floors.mjs:93、src/floors.mjs:127

具体输入与错误结果： 基线 profile 未写 init.docs，但有 decisions: { file: "documentation/decisions.md", id: "D-" }（因此 docs(was) 推定为 "documentation"）；当前 profile 同样未写 init.docs，但把 decisions.file 写成了无效值（如 123），导致 usableProfile 丢弃 decisions。因为 coverageKept 在第 93 行只把 ["init", "docs"] 传给 against()，未在 now.init?.docs 缺席时把 templateOf 实际读取的 decisions.file 与 core.dir 计为未知，第 127 行 docs(now) 会把缺失的 decisions 当作默认 "docs"，从而在无效设置下误报 init-docs-changed（违反 A6）。

修复： 当 p.profile.init?.docs === undefined 时，将 ["decisions", "file"] 与 ["core", "dir"] 纳入 coverageKept 的无效设置检查（或仅在跳过 init-docs-changed 分支时出 note），这样在 init.docs 已写明时仍不被无关的无效 core.dir 挡住。

2. P2 — src/floors.mjs:304

具体输入与错误结果： 基线 profile 已将位于 reachable 之外的文件列为日志（例如根路径的 log: ["docs/log.md", "CHANGELOG.md"] 或非 .md 日志 log: ["docs/log.md", "CHANGES.txt"]），本批在 ignore 或 .gitignore 中将其隐藏。修复后第 304 行把 wasLog(file) 一并从 candidates 移除，导致隐藏基线已有日志时不再报 protected-ignored / protected-git-ignored（.md 仅落入 md-unread，非 .md 日志则完全不报）。byLog 本身已用 && !wasLog(file) 排除了基线已有日志，所以把 wasLog(file) 留在 candidates 不会重新引入第 1 轮的 protected-logged 误报。

修复： 在 src/floors.mjs:304 的 baseFiles.filter(...) 中保留 || wasLog(file)（不把 isLog(file) 放回 candidates 即可）。

P1 or worse: 0
