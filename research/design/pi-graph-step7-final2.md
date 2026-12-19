只读审查完成（未改文件、未构建、未跑测试）；以下依据代码与契约静态核对。

1. **P1**　`src/check.mjs:508-512,525-531`
   - 普通例子：新仓库还没有提交（或某个 `codeToDocs` 的 `base` 解析不到），`docaxioms.json` 配了 `codeToDocs: [{ code: "src/new/**", docs: "a.md" }]`，`src/new/` 无权限且其中有唯一匹配文件。`changedFiles` 因无基线返回 `missed: null`，`mappingOutcome` 只看这个 `missed`，仍输出 “matches no file”；有变化的文档分支也可能继续断言不存在/未修改，而 `p.missed` 已说明项目有部分没读到。
   - 已知（静态）。
   - 修法：在 `mappingOutcome` 把 `p.missed` 与 `getChanged` 的 `missed` 合并为未读原因，用于抑制 `matches no file`、`mapped-doc-missing` 以及未证明的 `mapped-doc-unchanged`，并把该原因加入 notes。

2. **P2**　`src/start.mjs:105-110`；`src/impact.mjs:147,210`
   - 普通例子：配置了 `codeToDocs` 且目录未读完时，`impact` 把 `mappings.compared` 设为 `false`，但 `formatImpact` 第 5 栏不按 `compared` 输出，仍印 `none`；`start` 的 `impactLines` 不打印 `header.missed`，也不为 “Mapped code changed” 记 not-compared，且相同原因的 skipped 键会让 `mappings.notes` 被 `!skipped.has(note)` 吞掉。结果该栏可能只给部分计数或完全不列未比较。
   - 已知（静态）。
   - 修法：`start` 输出 `header.missed`，并在 `!mappings.compared` 时把 “Mapped code changed” 加到 skipped；`formatImpact` 用 `mappings.compared` 输出 `notCompared`（有已发现项时保留计数）；映射 note 不要仅因其它栏同原因而被吞。

3. **P2**　`src/impact.mjs:137`
   - 普通例子：同时存在不可读的未跟踪目录（`p.missed`）和不可读的已跟踪文件（`unseen`）时，`p.missed ?? unseen` 只保留前者，后者的 Permission denied 原因从 `header.missed` 和按 missed 标未知的栏中丢失。
   - 已知（静态）。
   - 修法：合并所有不重复原因，如 `[p.missed, unseen].filter(Boolean).join("; ") || null`。

4. **P2**　`src/manage.mjs:469-475`
   - 普通例子：旧项目 `entries: ["agents/AGENTS.md"]`，`agents/` 目录无访问权限且入口里本来有 `docaxioms start`。`files.isFile` 通过 `existsSync` 吞掉 EACCES 后返回 `false`，不会进入 `catch` 的 `unread`，`update` 仍打印 “No entry names docaxioms start” 而不是“无法读取入口”。
   - 已知（静态）。
   - 修法：`mentionsStart` 不要先用吞错的 `isFile` 判定；直接区分 `ENOENT/ENOTDIR` 与权限错误，权限错误记录入口并报告未知，且只在确实不存在或无权限时区分。

5. **P2**　`src/git.mjs:75`
   - 普通例子：用户或仓库配置 `status.renames=false` 后执行 `git mv old new`，再运行 `docaxioms start`；`WHOLE.status` 只补了 `--ignore-submodules=none --untracked-files=all`，没有 `--renames`，于是改名显示成删除加新增，`from` 丢失，状态码不再是 `R`。
   - 已知（静态；测试只配置了该设置但未断言改名）。
   - 修法：`status` 的完成选项加 `--renames`，并补一个在 `status.renames=false` 下改名仍为 `R` 且带 `from` 的测试。

6. **P2**　`src/impact.mjs:45`；`src/check.mjs:999-1005`；`src/pins.mjs:190-192`
   - 普通例子：`docs/` 目录无访问权限，决策文件为 `docs/decisions.md`，或 pin 目标在无权限目录中。`p.isFile/p.has` 把权限错误当成不存在：`impact`/`start` 写 “no current decisions file”，`check` 的决策门禁写 “the decisions file ... is gone”，pin 写 “pin target ... does not exist”。
   - 已知（静态）。
   - 修法：为“文件存在性/是否文件”保留权限错误为未知（类似 `onboard` 的 `there`，只把 `ENOENT/ENOTDIR` 当不存在），这些栏在 `p.missed` 或读取 EACCES 时输出未比较/未知，不写不存在或已删除。

P1 or worse: 1
