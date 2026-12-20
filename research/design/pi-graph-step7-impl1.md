审阅范围：我读了以下文件中的相关代码和文字：`src/start.mjs`、`src/git.mjs` 中的 `uncommitted`、`src/impact.mjs`、`src/check.mjs` 中的 `openItems` 和 `projectFiles`、`src/manage.mjs` 中 `update` 的末尾部分、`bin/docaxioms.mjs`、`core/GUIDE.md` 中改动过的段落、`templates/AGENTS.md`、`src/onboarding.md`、`README.md`，以及 `test/start.test.mjs` 中与改动相关的测试。我只做了静态阅读，没有运行任何命令、测试或构建。

已核对：

- `start` 输出的六项顺序、`--json` 字段，以及整份 `impact` 与 `start` 共用 `uncommitted` 的情况。未提交改动确实排在第一位；冲突项放在前面，并优先占用文字输出的前 20 个名额；`--untracked-files=all` 未受 `status.showUntrackedFiles=no` 影响；在子目录项目中，路径会去掉前缀；没有首次提交时也能列出改动。
- `readCard`：默认 45 行、4000 字符；读取时按 LF 统计上限，输出时保留原文件的 CRLF；超出限制时标出截断；读取失败时给出原因。
- `readPlan`：复用 `openItems`；标记必须位于未完成部分的段落或标题末尾；忽略代码块和 HTML 注释；`openUntil` 指定标题缺失时，不把结果写成“没有”。
- `impactLines`：优先级栏取前五处位置；未比较的栏按相同原因合并；比较过程中产生的 notes（即 mapping、decision、基线和比较 notes）会被带出；`impact` 整体失败时不影响前面各项。
- `update` 末尾的提示：入口文件未提到命令时打印，提到时不打印；不写入口文件，也不改变退出码。模板、GUIDE、接入指南和 README 中指定的文字和命令名一致。
- 只读路径：`uncommitted` 使用的 `status` 带了 `--no-optional-locks`；其余操作只是只读读取，未发现新增写入。

发现：

- **P2** `src/start.mjs:96-97`：当 `codeToDocs` 中任一映射的基线不可用，而其他映射已产生 finding 时，`start` 会同时打印 `Mapped code changed: N` 和 `Mapped code changed not compared: ...`，使一个 `mappings.compared === false` 的栏看起来像有可靠条数。普通例子是：`codeToDocs` 有两项，一项正常且文档漏改，另一项设置了不存在的 `base`。改法：只在 `mappings.compared` 为真时计数；否则只按未比较栏列出名称和原因（必要时把具体缺失的映射基线原因合并）。

- **P3** `src/manage.mjs:468`：`/\bdocaxioms start\b/` 会把 `docaxioms start-json` 或 `docaxioms start@...` 也当成提到命令；边界只用 `\b` 时，连字符或 `@` 处也算词边界。普通例子是入口里写了 `docaxioms start-options`。改法：改为匹配完整命令名，例如 `/(^|[^A-Za-z0-9_-])docaxioms start($|[^A-Za-z0-9_-])/`，或按现有 token 边界写法处理。

- **P3** `src/start.mjs:45`：`impact` 失败时回退到 `findBase(root, profile.history?.base)`，其中 `profile` 是已经过 `usableProfile` 处理的配置；若 `history.base` 类型非法，它已被删除，于是背景会按默认 `origin/main` 比较并打印基线和提交数，而不是按非法设置报告无法比较。例子：`"history":{"base":7,...}` 且 `impact` 因损坏的索引或文档失败，背景仍可能打印 `Comparison base (origin/main)`。改法：回退前检查原始配置的 `history.base` 是否合法；若非法，背景只给原因，不落到默认值。

- **P3** `README.md:40`：当前的 `hooks` 命令行只剩 `Adds git hooks; [when](...)`，不再说明这些钩子会运行 `check`。较早记录（`research/design/pi-w18-3.md:80`）引用的旧行是 `Adds git hooks that run the check...`。若这是本轮为压缩到 8000 字符而删去的，读者无法从这一行知道钩子的作用。改法：在行内保留最短的事实说明，例如 `Adds git hooks that run the check; [when](...)`，并在别处等量压缩。我未能读取旧 blob，无法确认这句话是否确由本次删改。

未核对或未能核对：

- 我没有 shell，无法查看 `git diff HEAD`、重新计算 README 的精确认符数，也无法比较当前 README 与旧版本中所有被压缩的句子是否还丢了其他事实；上面的 README 判断结合了当前文字和 `research/design` 中的旧引用。
- 没有运行 `npm run check`、测试、构建，也没有实际验证 git 各只读子命令在旧索引上的副作用；只读结论来自对命令参数的静态检查。
- 未核对 Windows 路径、符号链接和权限系统上的行为，也未运行手册式验收脚本。

P1 or worse: 0
