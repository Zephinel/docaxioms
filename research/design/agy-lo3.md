# `leftovers` 分支第 3 轮复审报告（agy）

复审对象：`/Users/rexxin/Development/docaxioms-leftovers`（分支 `leftovers`，`HEAD = 536a6d3`），审阅本轮增量 `git diff 0d2f98b HEAD` 及完整 `git diff main HEAD`，并在临时目录实跑探针与全量检查核验。仓库工作树保持只读未改动。

## 实跑与上轮问题核对

- **全量检查实跑**：`npm run check` 通过（417 项测试全部通过，0 失败；本仓 `check --report` 除预期的 1 条 `codeToDocs` aid 外全部 `ok`）。
- **第 2 轮问题核验**：
  - `withoutFences` 首行 BOM（上轮 agy P3-3）：已修并有单测锁住；
  - `project()` 早退保留 `gates`、去重 `could not run: not run:`、兜底用 `why(error)`（上轮 agy P3-1）：已修并有单测锁住；
  - 合并 `files replaced at init` 与 `moving`、下游 `after()` 显式报 `not run`、`replaced === null` 不被三元吞成 `undefined`、CLI 统一打印 `unknown (see the FAIL lines)`（上轮 agy P3-2、Pi P3-1/NIT）：已修，且 `replaced === null` 或 `pending === null` 的所有分支都保证至少有一条 `FAIL` 行；
  - 缺陷 35 测试改用排除 `check()` 检查名 + 正向 `agent-file-name` 断言 + `decisions.md` 不可读覆盖（上轮 agy P3-4、Pi P3-2/P3-3）：已到位；
  - `d840742` 快照检查数：已用 `git show d840742:src/check.mjs` 复核，当时确为 17 项，维持不改符合 A5；
  - 本轮新增的 `roleFailures` 跳过条件、`invalidKeys` 判定范围、`nameOnDisk` 字段及 `onboarding.md` 文案存在以下问题（2 条 P2、4 条 P3）。

---

## P0

无。

## P1

无。

## P2

### P2-1 `roleFailures` 新增的跳过条件未限定“profile 写的是标准名、磁盘上是错误大小写”，反而在磁盘已是 `AGENTS.md` / `CLAUDE.md` 而 `docaxioms.json` 写成小写时漏报 `profile-path` 并退出 0

- **位置**：`src/onboard.mjs:111-113`
  ```js
  // An agent file in other letters is renamed to its name, not written in the profile as it is: agent-file-name says so.
  if (real !== undefined && agentName(path) && real.toLowerCase() === path.toLowerCase() && dirname(real) === dirname(path)) return [];
  ```
- **复现**（macOS APFS 临时目录实跑，两类情形均返回 `failing: []`、退出码 **0**）：
  1. **反向情形（磁盘名字正确，`docaxioms.json` 写错大小写）**：
     ```bash
     node bin/docaxioms.mjs init . -d
     # 磁盘上是正常的 AGENTS.md、CLAUDE.md；把 docaxioms.json 里的 entries 改成 ["agents.md"]，或 log 改成 "claude.md"
     node bin/docaxioms.mjs onboard --root .
     ```
     - **实际**：`agentName("agents.md")` 为真、`real` 为 `"AGENTS.md"`，命中第 112 行直接跳过 `profile-path`；而磁盘文件本身就叫 `AGENTS.md` / `CLAUDE.md`，`budgetFailures` 的 `agent-file-name` 也不报。结果 `failing` 为 `[]`，CLI 打印 `mechanical acceptance passed`、退出码 **0**。但 `logFiles` 等角色匹配区分大小写（本地即失效），且推到大小写敏感的 Linux CI 后 `entries: ["agents.md"]` 会直接报 `entries-missing` / `unreachable`。
     - **期望**：报 `profile-path`，要求把 `docaxioms.json` 里的 `agents.md` / `claude.md` 写成 `AGENTS.md` / `CLAUDE.md`，退出码 **1**。
  2. **被忽略文件情形（`docaxioms.json` 写 `sub/AGENTS.md`，磁盘上是被 `.gitignore` 或 `ignore` 排除的 `sub/agents.md`）**：
     - **实际**：`sub/agents.md` 不在 `p.agentFiles` 中，`agent-file-name` 根本不会报；而 `actual(p, "sub/AGENTS.md")` 仍解析到 `"sub/agents.md"` 并触发第 112 行跳过 `profile-path`，同样导致 `failing` 为 `[]`、退出码 **0**。
     - **期望**：仅当 `path` 本身已写成标准名（`basename(path) === agentName(path)`）且该文件确实在 `p.agentFiles` 中（会由 `agent-file-name` 报错）时才跳过 `profile-path`。
- **改法**：把第 112 行收紧为：
  ```js
  if (real !== undefined && basename(path) === agentName(path) && dirname(real) === dirname(path)
    && p.agentFiles.some((one) => identity(p, one) === real)) return [];
  ```

### P2-2 `docaxioms.json` 中 `history`（或 `ignore`）无效被裁剪时，`files replaced at init` 仍照跑，把已退役到 `history/onboarding/` 的过渡文件误判为 `is gone` 并报 `docaxioms.json sets no history`（A6）

- **位置**：`src/onboard.mjs:119-132, 134-142, 382-388`
- **复现**（临时目录实跑）：
  1. 项目在 `init` 时将原有 `AGENTS.md` 改名为 `AGENTS.project.md`，随后已按规程退役到 `docs/history/onboarding/AGENTS.project.md`（此时 `onboard` 完全通过，`replaced` 状态为 `retired`）。
  2. 将 `docaxioms.json` 中的 `"history"` 改为非法值（如 `{"dir": "./docs/history", "banner": "Out of date", "erratum": "## Erratum "}`，或漏写 `banner`）。
  3. 运行 `node bin/docaxioms.mjs onboard --root .`：
     - **实际**：`usableProfile` 删掉整块 `history`（`p.profile.history === undefined`），但第 382 行只查 `invalid.has("init")`，`transitions(p)` 照常运行：
       - 首行打印 `replaced at init: AGENTS.md (AGENTS.project.md is gone)`（把已退役文件正面断言为丢失）；
       - 打印 `FAIL AGENTS.project.md: AGENTS.md was renamed to it at init, and it is neither there nor at the onboarding folder of history (docaxioms.json sets no history): restore it from git, then retire it there`（既把“history 配置无效”说成“未设置 history”，又给出 `restore it from git` 的错误修复动作）。
     - **期望**：`transitions(p)` 依赖 `init.replaced`、`history`（确定归档目录与 `inHistory`）及 `ignore`（确定 `held`）；当 `history` 或 `ignore` 在 `docaxioms.json` 中存在但校验失败被裁剪时，过渡文件是否已退役不可知，应同 `init` 无效一样令 `files replaced at init` 走 `skip`（`replaced = null`，首行打印 `unknown`）。
- **改法**：当 `invalid` 含 `"history"` 或 `"ignore"`（且项目有替换记录或 `init` 存在）时，同样跳过 `"files replaced at init"` 并写明被裁剪的无效键名（例如检查 `["init", "history", "ignore"].filter((key) => invalid.has(key))`，结合下方 P3-1 精确到子键更佳）。

---

## P3

### P3-1 `invalidKeys` 按顶层键一刀切：无关设置填错也隐藏 `owner to confirm`，`init.docs` 填错连带停掉 6 个步骤，且空键名 `""` 打印出空括号 `()`

- **位置**：`src/profile.mjs:116-118`、`src/onboard.mjs:381-391`
- **复现**（临时目录实跑）：
  1. **对模板比较判得过宽**：在 `card.maxLines: 60` 的项目中，按接入指南第 2 节配 `commands: [{ prefix: "npm run " }]`（漏写 `list`/`jsonFile`/`makefile`）或配错 `codeExtensions`、`sections`、`codeToDocs`、`evolutionary`、`projectChecks`、`core.files`：
     - **实际**：`relaxations()` 根本不读这些键，但 `invalid.size > 0` 直接跳过 `settings looser than the template`，`pending` 变为 `null`，原本已知可报的 `{"set":"card.maxLines","template":45,"now":60}` 被隐藏。
     - **期望**：只有被裁剪的设置会影响 `relaxations()`（模板对比涉及的键、`core.dir`、或可能拼错自模板键的未知顶层键）时才跳过模板比较。
  2. **对 `init` 子键判得过宽**：`docaxioms.json` 中 `init: { docs: "./docs", replaced: { "AGENTS.md": "AGENTS.project.md" } }`（`init.replaced` 完全合法，仅 `init.docs` 多写了 `./`）：
     - **实际**：`transitions(p)` 只读 `init.replaced`、不读 `init.docs`，但 `invalidKeys` 返回 `"init"`，导致 `files replaced at init` 及下游 5 个步骤全部 `not run`。
     - **期望**：`init.docs` 仅影响 `relaxations` 的 `baseline()`，不影响 `transitions(p)`。
  3. **空字符串键名 `""` 显示为空括号**：`docaxioms.json` 含 `{"": 1}` 时：
     - **实际**：`invalidKeys` 返回 `Set {""}`，打印 `FAIL settings looser than the template: not run: docaxioms.json has invalid settings (), so it cannot be compared with the template`（对比 `src/profile.mjs:81` 已用 `key || "\"\""` 处理空键名）。
     - **期望**：显示为 `("")` 而非 `()`。
- **改法**：导出基于 `problemsOf(profile)` 中 `drop` 路径的辅助判断（格式化顶层键名时用 `key || "\"\""`）：
  - `files replaced at init` 仅在 `drop` 落在 `init`（排除 `["init", "docs"]`）、`history`（排除 `["history", "base"]`）或 `ignore` 时跳过；
  - `settings looser than the template` 排除与模板对比及 `currentDocs` 完全无关的 `commands`、`codeExtensions`、`sections`、`codeToDocs`、`evolutionary`、`projectChecks` 以及 `core` 下除 `dir` 外的子键。

### P3-2 接入指南把首行 `no record` 的含义写成了 `nothing` 的含义，且漏提 `: not run:` 行

- **位置**：`src/onboarding.md:21`
  > `Its first line names the files init renamed; if it says unknown, a FAIL line says what could not be read, and if it says no record, init recorded nothing to rename here. Each FAIL line is work to do. A line that says could not run is not a fault in the documents: fix what stopped it, such as a file's permission, and run it again.`
- **复现**：
  1. 当 `init` 没有需要改名的文件时，`init` 仍写入 `{"docs": "docs"}`，`onboard` 首行输出的是 **`replaced at init: nothing`**；只有 `docaxioms.json` 里根本没有 `"init"` 键（如手写配置或 `"init"` 被删，无法确认当年是否改名过文件）时才输出 **`replaced at init: no record`**（见 `src/onboard.mjs:341` 与 `test/onboard.test.mjs:472`）。指南写成“`init` recorded nothing to rename here”把 `no record` 说成了 `nothing`；
  2. 本轮新增的 `skip()` 输出的是 `FAIL <step>: not run: ...`（不含 `could not run`），例如上游未知时下游 5 步报 `not run: it needs what init replaced, which is not known`，它们同样不是该步所查文档本身的错误，修好上游原因重跑即可。
- **改法**：将前半句改为 `and if it says no record, docaxioms.json has no record of init`；后一句改为 `A line that says could not run or not run is not a fault in that step's documents: fix what stopped it, such as a file's permission or an invalid setting, and run it again.`

### P3-3 Git 索引与磁盘大小写不一致时，`budgetFailures` 返回的 `finding.file` 与消息主语及相邻 `agent-file-unbudgeted` 拼写不一致

- **位置**：`src/onboard.mjs:329-336`
- **复现**（临时目录实跑）：Git 索引为 `CLAUDE.md`、磁盘为 `claude.md`，且 `budgets` 未覆盖它时，`onboard` 返回：
  - `{ code: "agent-file-name", message: "claude.md: a tool may look only for CLAUDE.md; rename it to CLAUDE.md", file: "CLAUDE.md" }`（`message` 写 `claude.md`，`file` 字段却是 `"CLAUDE.md"`）；
  - `{ code: "agent-file-unbudgeted", message: "CLAUDE.md: is loaded into every session there, ...", file: "CLAUDE.md" }`（相邻两条 `FAIL` 把同一个文件分别称作 `claude.md` 和 `CLAUDE.md`）。
- **改法**：令 `const onDisk = `${where}${disk}``；在 `disk !== name` 分支和 `agent-file-unbudgeted` 分支中统一使用 `onDisk` 作为消息前缀和 `failure(...)` 的 `file` 参数（`git mv` 分支磁盘已是 `name`，保持现有写法即可）。

### P3-4 新增测试 `an invalid setting in the profile...` 在 `init` 之后才写 `AGENTS.md`，未产生过渡文件，导致 `!uncovered` 断言空转

- **位置**：`test/onboard.test.mjs:315-329`
  ```js
  init(root, null);
  write("AGENTS.md", `${read("AGENTS.md")}`);
  ...
  assert.ok(!out.failing.some((one) => one.code === "uncovered"));
  ```
- **复现**：`init(root, null)` 在空目录上运行，没有生成 `AGENTS.project.md`（下一行把刚生成的 `AGENTS.md` 原样读出写回是空操作）；即便 `coverage` 步被错误执行，工作树里也本来就没有会触发 `uncovered` 的文件，第 328 行恒为真。
- **改法**：在 `init(root, null)` **之前**先 `write("AGENTS.md", "# Ours\n")`，使 `init` 生成真实的 `AGENTS.project.md`；并可顺带断言 `assert.equal(out.recorded, null)`。

结论：无 P1 及以上（0 个 P0，0 个 P1，2 个 P2，4 个 P3）。
