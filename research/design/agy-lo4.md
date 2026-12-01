# `leftovers` 分支第 4 轮复审报告（agy）

复审对象：`/Users/rexxin/Development/docaxioms-leftovers`（分支 `leftovers`，`HEAD = c541cd6`），审阅本轮增量 `git diff 536a6d3 HEAD` 及完整 `git diff main HEAD`，并在临时目录实跑探针与全量检查核验。仓库工作树保持只读未改动。

## 实跑与第 3 轮问题核对

- **全量检查实跑**：`npm run check` 通过（418 项测试中 417 项通过、1 项区分大小写双胞胎测试在当前大小写不敏感 APFS 上按设计 skip，0 失败；本仓 `check --report` 除预期的 1 条 `codeToDocs` aid 外全部 `ok`）。
- **第 3 轮两方 P2 全部修妥**：
  - `roleFailures` 跳过条件（上轮两方 P2）：现改为 `basename(real) !== agentName(real)` 且在 `p.agentFiles` 中才跳过 `profile-path`；磁盘规范而 profile 写错大小写、或磁盘小写文件被 Git/`ignore` 排除时，均照常报 `profile-path`，不再假通过；
  - `invalidSettings` 与 `covers`（上轮 agy P2-2、两方 P3-1）：`init.replaced`、`history`（含必填子键被拒整块丢弃）、`ignore` 无效时 `files replaced at init` 均停并标 `replaced = null`；`init.docs`、`history.base` 仅让模板比较变未知；`commands` 等只收紧检查的键不影响 `replaced` 与 `pending`；空键名已格式化为 `""`。
- **其余上轮 P3 核对**：
  - `namesOnDisk` + `budgetFailures`：`agent-file-ambiguous` 去重、`disk` 作为 `finding.file`、`git rm --cached <旧>` + `git add <新>` 流程均在 macOS 临时仓库实跑验证通过；
  - `src/onboarding.md` 第 1 步（`unknown`、`no record`、`could not run`、`not run`）与第 7 节说明、`research/迭代方案.md` 第七节例外说明、新增测试的前置过渡文件均已修妥。

---

## P0

无。

## P1

无。

## P2

无。

## P3

### P3-1 `onboard` 其余步骤未接入 `unread(...)`，当它们读取的设置无效被裁剪时会产出误导性的级联 `FAIL`；且 `init` 内未知子键未视作可能拼错的 `replaced`

- **位置**：`src/onboard.mjs:395-426`
- **复现**（临时目录实跑）：
  1. 代码注释写明 `Each step names what it reads`，但目前只有 `files replaced at init` 和 `settings looser than the template` 调用了 `unread(...)`，其余步骤仍直接读裁剪后的 `p.profile`，导致（退出码已因 `profile-invalid` 为 1，但附加了反向修复指引）：
     - `log: 123`（`log` 被丢弃）且 `docs/log.md` 含合法的归档来源链接时，`archives` 报 `FAIL docs/log.md: leads to docs/history/onboarding/AGENTS.project.md, which is out of date: link the current document instead; only the log says where things came from`（把日志本身当非日志报错，要求改写 K1 记录；`decisions` 无效时对 `withdrawn` 决策行同理）；
     - `core.dir: "./docaxioms"`（整块 `core` 被丢弃）时，`the entry` 按根目录找规范文件，误报 `FAIL AGENTS.md: does not link to AXIOMS.lock.md or GUIDE.md: link both`；
     - `entries: "AGENTS.md"`（`entries` 被丢弃）时，`coverage` 误报 `FAIL README.md: ... list it under "ignore"`；
     - `budgets: [{ files: ["**/AGENTS.md", "**/CLAUDE.md"], maxLines: "100" }]`（规则被丢弃）时，`budgets` 误报 `no budget measures it; add it to "budgets"`。
  2. `unknownInit` 写的是 `unread([["init", "replaced"], ["history", "dir"], ["ignore"]])`：若 `docaxioms.json` 中 `"replaced"` 键名拼错（如 `"init": { "docs": "docs", "replace": { "AGENTS.md": "AGENTS.project.md" } }`），`invalidSettings` 返回 `["init", "replace"]`，不与 `["init", "replaced"]` 互为前缀，`unknownInit` 为空，首行仍印 `replaced at init: nothing`（对比 `unknownTemplate` 对顶层未知键已按“可能是拼错的模板键”拦截）。
- **改法**：
  1. `unknownInit` 对 `init` 改为像 `core` 那样排除不影响它的已知子键（即匹配 `["init"]` 但排除 `["init", "docs"]`），使 `init` 下的未知键名也令 `replaced` 为 `null`；
  2. 按需给 `the specification`（读 `core`）、`the entry`（读 `core.dir`）、`imports` 与 `archives`（读 `log`、`decisions`、`core.dir`）、`coverage`（读 `reachable`、`entries`、`card.file`、`decisions.file`、`research.items`、`log`、`core.dir`）、`budgets`（读 `budgets`、`core.dir`、`history.dir`、`ignore`）接入同一个 `unread(...)` 跳过逻辑。（顺带：第 401 行 `has an invalid setting (...)` 在命中多个路径时可按数量切换单复数。）

### P3-2 区分大小写的磁盘上，`namesOnDisk` 未排除被忽略项或非文件项，会把 `.gitignore` / `ignore` 里的同名异大小写文件或目录也报成 `agent-file-ambiguous`

- **位置**：`src/onboard.mjs:316-322, 339-342`
- **复现**（区分大小写的文件系统，如 Linux）：
  - 项目中有合法受管的 `sub/AGENTS.md`，同时存在一个被 `.gitignore` 或 `docaxioms.json` `"ignore"` 排除的 `sub/agents.md`（或名为 `sub/agents.md` 的目录 / 悬空符号链接）。
  - **实际**：`p.agentFiles` 只有 `["sub/AGENTS.md"]`，但 `namesOnDisk` 直接用 `readdirSync` 按不区分大小写过滤出 `["AGENTS.md", "agents.md"]`（`names.length === 2`），报 `FAIL sub/AGENTS.md and sub/agents.md: agent files whose names differ only in case ...; keep one`（与接入指南第 5 节“被 git 或 `ignore` 忽略的、目录或悬空链接不计入”的边界不完全一致）。
  - **期望**：区分大小写磁盘上只有两个条目都是受检的 agent 文件（同在 `p.agentFiles` 中，或至少同为未忽略的文件/有效链接）时才报“两个都是 agent 文件”。
- **改法**：在 `names.length > 1` 分支中先按同目录的 `p.agentFiles` 过滤（例如同目录在 `p.agentFiles` 中确实多于一个条目时报 `agent-file-ambiguous`，若只有一个在 `p.agentFiles` 中则取它在磁盘上的名字）。

### P3-3 缺陷 35 测试改回纯白名单 `.filter((one) => names.has(one))` 后，若将来新增或改名步骤会静默漏检；另 `namesOnDisk === undefined` 分支在 POSIX Git 仓库下其实可测

- **位置**：`test/onboard.test.mjs:255-268`
- **复现**：
  1. `steps(out)` 用 `.filter((one) => names.has(one))` 取交集：若将来在 `src/onboard.mjs` 新增一个步骤或改动步骤名而忘同步测试里的 `names`，该步骤多报出的 `check-not-run` 会被 `.filter` 静默丢弃，不会让 `assert.deepEqual(steps(out), stopped)` 失败。
  2. 顺记一笔探针结论：在 Git 仓库下对已入库 `sub/AGENTS.md` 的父目录执行 `chmodSync(join(root, "sub"), 0o111)`（仅保留遍历位、去掉读目录位），`project()`（走 `git ls-files` + `statSync`）完全正常，而 `namesOnDisk` 的 `readdirSync` 抛 `EACCES` 返回 `undefined`，能真实触发第 338 行的 `budgets: could not run: the folder of sub/AGENTS.md could not be read...`。
- **改法**：在测试中先取 `const checks = new Set((await check(root, read())).map((one) => one.name))`，加一条 `assert.equal([...names].some((one) => checks.has(one)), false)` 保证步骤名与检查名不相交，并断言每条 `check-not-run` 的前缀都属于 `names` 或 `checks`，这样既不怕同名遮蔽，也不会漏掉未登记的新步骤名；若想给第 338 行补覆盖，可在同一测试里加 4 行 `chmod 0o111 sub`（Git 仓库下）。

结论：无 P1 及以上（0 个 P0，0 个 P1，0 个 P2，3 个 P3）。
