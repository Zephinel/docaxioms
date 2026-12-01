# `leftovers` 分支第 2 轮复审报告（agy）

复审对象：`/Users/rexxin/Development/docaxioms-leftovers`（分支 `leftovers`，`HEAD = 0d2f98b`），完整审阅 `git diff main HEAD`（`40dca46..0d2f98b`）及第 2 轮增量 `git diff a9b4fac HEAD`，并结合临时目录只读探针与全量测试实跑核验。仓库工作树保持只读未改动。

## 实跑与重点交叉项核对

- **全量检查实跑**：`npm run check` 通过（414 项测试全部通过，0 失败；本仓 `check --report` 除预期的 2 条 `codeToDocs` aid 外全部 `ok`）。
- **合并交叉项（`defect-fixes` × `main` 的 `#22`、`#23`）**：
  - 测试与计划合并无丢项；
  - 入口或 GUIDE 以 UTF-8 BOM 开头：`treeOf` / `tokensOf` 统一把偏移加回 1 位，`p.place()` 与 `sections[].node.position.start.offset` 同源对齐，`entry-guide-parts`、行首无表头决策行、研究文件 `Status:` 行、pin 原地写回、history 去链接目标比较均正常（仅独立导出的 `withoutFences` 漏了首行 BOM，见 P3-3）；
  - 入口或普通文档链接写成盘符（`C:/...`）、反斜杠网络共享（`\\\\server\\...`）或百分号编码的 `%2f%2fhost`：`isAddress` 要求协议至少两个字母，`resolveTarget` 统一判 `outside: true`，`entryFailures` 过滤 `!link.outside` 后报 `entry-specification`，链接检查报 `link-outside`；导入先认仓库内文件再认地址（`@notes:draft.md` 正常识别为文件）；
  - 根入口为符号链接：`isRead(p, AGENTS)` 为假，只报 `entry-unread`，不进 `entry-guide-parts`，同时 `measuredAgentFiles` 将其纳入预算检查；
  - 磁盘不报文件号（`ino === 0n`）兜底：`lstatSync(..., { bigint: true })` 在 `ino` 为 `0n` 时返回 `undefined`，符号链接退回按自身名字计量，宁多不漏。
- **第 2 轮 8 项修改核验**：
  - 文件不可读（`0o000`）场景下的三态返回（`null` / `unknown`）及 `after` 短路工作正常，但 `docaxioms.json` 字段校验失败被 `usableProfile` 裁剪时仍存在同源的“未知变确定”缺口（见 P2-1）；
  - `core/GUIDE.md` 二级标题锚点测试 `one.anchor !== slug(one.title)` 准确（既能拦住 `## The profile.` 生成 `#the-profile-1`，又不会误伤合法以数字结尾的标题）；
  - `walkthrough` 横幅测试与样式、`projectChecks` 的 `fileFault` `try/catch`、`src/onboarding.md` 与 `research/迭代方案.md` 同步均到位（owner 待决的 GUIDE 边界说明与 AD-18 维持未改合理）。

---

## P0

无。

## P1

无。

## P2

### P2-1 `docaxioms.json` 中 `init` 或参与模板比较的键存在但格式非法时，`usableProfile` 裁剪后 `onboard` 仍把“无法读取”印成 `nothing` / `no record` / `"now": null`，并继续跑依赖 `replaced` 的下游步骤（A6）

- **位置**：
  - `src/onboard.mjs:354-372`（`transitions(p)` 读取裁剪后的 `p.profile.init?.replaced`，返回 `replaced: p.profile.init ? replaced : undefined`）
  - `src/relaxations.mjs:20-29, 119-124, 161-176`（`baseline(p)`、`recorded(p, ...)`、`differences(template, p.profile)` 均基于裁剪后的 `p.profile` 而非原始 `given`）
  - `src/profile.mjs:44`（`init: { docs: "dir", replaced: "renames" }` 未标 `^`，`replaced` 非法时只删子键而保留 `p.profile.init`）
- **复现**（临时目录实跑）：
  1. **情形 A（`init.replaced` 非法）**：在 `init` 后留有过渡文件 `AGENTS.project.md` 的项目里，将 `docaxioms.json` 的 `"init"` 改为 `{"docs": "docs", "replaced": "bad"}`，运行 `node bin/docaxioms.mjs onboard --root .`：
     - **实际**：`usableProfile` 仅删掉 `init.replaced`，`p.profile.init` 仍为真值，`transitions(p)` 返回 `[]`。CLI 首行打印 `replaced at init: nothing`（正面断言未替换任何文件）；且因 `replaced` 非 `null`，下游 `coverage` 照跑并报 `FAIL AGENTS.project.md: no check of what is reachable covers it: link it from a document an entry leads to, or list it under "ignore"`（给出与退役相反的错误指引；若过渡文件含 `docaxioms-allow` 也会因 `moving` 为空被当作现行确认读入）。
     - **期望**：`given.init` 存在但校验失败时，替换记录属于“读不到”（`replaced === null`），CLI 打印 `replaced at init: unknown (a step could not run)`，依赖 `replaced` 的下游步骤不跑。
  2. **情形 B（`init` 整体非法）**：将 `"init"` 改为 `"bad"`：
     - **实际**：`p.profile.init` 被裁成 `undefined`，CLI 打印 `replaced at init: no record` 及 `note the documents folder was not recorded...`，同样继续跑 `coverage` 报 `AGENTS.project.md` 为 `uncovered`。
     - **期望**：同上，`given.init != null` 时不应报 `no record`。
  3. **情形 C（参与模板对比的键非法，如 `decisions: { file: "./docs/decisions.md", id: "D-" }`，同时 `card.maxLines: 60`）**：
     - **实际**：`usableProfile` 删掉 `decisions` 后，`onboard` 在报 `profile-invalid` 的同时，在 `owner to confirm` 中输出 `{"set":"decisions","template":{"file":"docs/decisions.md","id":"D-"},"now":null}`（把校验失败被忽略的配置说成已被删成 `null`，并提示抄进 `docaxioms-allow`），且原有的确认记录因 `!p.profile.decisions` 全部变为未记录。
     - **期望**：当 `profileProblems(given)` 非空（或至少涉及 `init` 及 `relaxations` 读取的键）时，不把被 `usableProfile` 裁剪掉的非法键当作 `"now": null` 比较，而令 `pending` / `recorded` 为 `null`（CLI 打印 `owner to confirm: unknown (a step could not run)`）。
- **改法**：
  1. `src/profile.mjs:44` 将 `init` 标为 `{ docs: "dir^", replaced: "renames^" }`，子键非法时整块 `init` 一并失效；
  2. `src/onboard.mjs` 中若 `given?.init != null && !p.profile.init`，令 `replaced = null` 并补一条 `files replaced at init: could not run: docaxioms.json has an invalid "init" setting`；若 `profileProblems(given).length > 0`，跳过 `relaxations`（令 `pending`、`recorded` 为 `null`）。

### P2-2 大小写不敏感文件系统上 Git 索引与磁盘文件名大小写不一致时，`budgetFailures` 漏报磁盘上的小写 agent 文件，且根 `agents.md` 会触发 `roleFailures` 给出反向修复指令

- **位置**：
  - `src/onboard.mjs:310-317`（`budgetFailures` 仅用 `p.agentFiles` 中的路径判断 `basename(file) === name`）
  - `src/check.mjs:180-195`（Git 仓库下 `p.all` / `p.linked` 来自 `git ls-files`，在 `core.ignorecase=true` 下保留 Git 索引的大小写）
  - `src/onboard.mjs:100-112`（`roleFailures` 对 `entries` 中的 `AGENTS.md` 报 `profile-path`）
  - `test/onboard.test.mjs:943-953`（该测试恰好构造了 Git 为 `CLAUDE.md`、磁盘为 `claude.md`，但用 `.filter((one) => one.startsWith("import"))` 过滤，掩盖了 `agent-file-name` 未报出的事实）
- **复现**（macOS APFS 临时目录实跑）：
  1. **漏报并退出 0**：
     ```bash
     node bin/docaxioms.mjs init . -d && git init -q && git add -A
     mv CLAUDE.md moving.md && mv moving.md claude.md   # 或对 sub/AGENTS.md 改为 sub/agents.md
     node bin/docaxioms.mjs onboard --root .
     ```
     - **实际**：`failing` 为 `[]`，打印 `mechanical acceptance passed`，退出码 **0**。
     - **期望**：报 `agent-file-name`（磁盘上文件名为 `claude.md` / `sub/agents.md`），退出码 **1**。
  2. **根 `AGENTS.md` 在磁盘上改为 `agents.md` 时的反向指引**：
     - 在 Git 仓库下执行 `mv AGENTS.md moving.md && mv moving.md agents.md` 后跑 `onboard`：
     - **实际**：`agent-file-name` 不报，**唯一**的 `FAIL` 是 `profile-path`：`docaxioms.json: names AGENTS.md as entries, but the disk has agents.md, so the check does not see it in that role: write the path as the disk has it`——指示把 `docaxioms.json` 里的 `entries` 改成 `"agents.md"`；一旦照改，`onboard` 的 `failing` 即变为空（退出 0）。在无 Git 仓库下，`profile-path`（叫改 `docaxioms.json` 为 `agents.md`）与 `agent-file-name`（叫把文件改回 `AGENTS.md`）两条相反指令会同时打印。
     - **期望**：报 `agent-file-name` 要求把文件（及必要时用 `git mv` 把索引）改名为 `AGENTS.md`，`roleFailures` 不应要求把 `docaxioms.json` 改成小写的 `agents.md`。
  3. **反向提示可读性（Git 索引为 `sub/agents.md`，磁盘已普通 `mv` 为 `sub/AGENTS.md` 但未 `git mv`）**：
     - **实际**：报 `sub/agents.md: a tool may look only for AGENTS.md; rename it to AGENTS.md`，未提 Git 索引仍为旧大小写。
     - **期望**：提示用 `git mv` 更新 Git 记录的文件名。
- **改法**：
  1. 在 `budgetFailures` 中通过 `readdirSync(dirname(p.at(file)))` 取该条目在磁盘目录中的真实名字 `onDisk`（注意不要对符号链接本身调 `realpathSync` 以免跟到目标文件）：当 `basename(file) !== name || onDisk !== name` 时均报 `agent-file-name`（若 `onDisk === name` 而 `basename(file) !== name`，在消息里写明 Git 仍记录为旧名字，提示 `git mv`）。
  2. 在 `roleFailures` 中，若 `path` 与 `actual(p, path)` 的差异仅在于目标文件自身是大小写不对的 agent 文件（如 `AGENTS.md` 对 `agents.md`），跳过这条 `profile-path`，交由 `agent-file-name` 统一要求改文件名。

## P3

### P3-1 `onboard()` 在 `project()` 抛错提前返回时丢掉了 `check()` 已产出的 `gates` 发现，且错误消息出现重复前缀 `could not run: not run:`

- **位置**：`src/onboard.mjs:328, 338`、`src/check.mjs:1002, 1010`
- **复现**（临时目录实跑）：
  ```bash
  printf '[]' > docaxioms.json
  node bin/docaxioms.mjs onboard --root .
  ```
  - **实际**：
    1. `check()` 第 1 项门禁已跑出根因发现 `the profile has only known keys and valid values: docaxioms.json: the profile must be a JSON object`（已在 `gates` 中），但 `src/onboard.mjs:338` 返回 `{ failing: errors.length ? errors : [failure("check-not-run", error.message)], ... }` 时漏掉了 `...gates`，导致指向 `docaxioms.json` 的门禁发现丢失；
    2. 其余 16 项全部打印为 `FAIL <name>: could not run: not run: docaxioms.json is not a JSON object`（重复套了 `could not run: not run:`）；
    3. 当 `errors.length === 0` 走到兜底分支 `failure("check-not-run", error.message)` 时，既未用 `why(error)` 处理非 `Error` 抛值，消息里也不含 `could not run` 字样（与 `src/onboarding.md:21` 按 `could not run` 识别运行故障的说明不一致）。
  - **期望**：保留 `...gates`；去掉重复的 `not run:`；兜底分支使用 `why(error)` 并带 `could not run` 前缀。
- **改法**：
  - `src/onboard.mjs:328`：`reasons.map((one) => failure("check-not-run", `${name}: could not run: ${one.replace(/^not run:\s*/, "")}`))`；
  - `src/onboard.mjs:338`：`return { failing: [...gates, ...(errors.length ? errors : [failure("check-not-run", `onboard: could not run: ${why(error)}`)])], replaced: null, pending: null, recorded: null, notes };`。

### P3-2 `onboard()` 中仍有两个步骤同名 `"files replaced at init"`，第 2 个抛错时 `replaced` 仍非 `null` 且下游照跑

- **位置**：`src/onboard.mjs:354-365, 372`
  ```js
  const replaced = step("files replaced at init", () => transitions(p));
  const moving = after(replaced, "files replaced at init", () => replaced.filter((one) => one.state === "here").map((one) => identity(p, one.to)));
  ```
- **复现**：若第 354 行 `transitions(p)` 返回数组，而第 355 行计算 `moving` 时抛错（如 `p.root` 瞬时不可达使 `actual()` 内 `relative(undefined, real)` 抛 `TypeError`）：
  - **实际**：`stopped` 记录 `files replaced at init: could not run: ...`，但 `onboard()` 返回的 `replaced` 仍是非 `null` 数组（CLI 首行仍印替换清单或 `nothing`，与 `FAIL files replaced at init: could not run` 矛盾），且第 360–364 行的 5 个步骤只看 `after(replaced, ...)` 仍继续运行，并在 `entryFailures:196`、`importFailures:245` 再重复算两遍 `moving`。
  - **期望**：步骤名不重；`transitions` 与 `moving` 合并在同一 `step("files replaced at init", ...)` 中，失败时 `replaced` 一并为 `null`，算出的 `moving` 直接传给 `relaxations`、`entryFailures`、`importFailures` 复用。
- **改法**：在一个 `step("files replaced at init", ...)` 里同时算出 `{ replaced, moving }`，返回 `null` 时令下游 `after` 全部跳过。

### P3-3 独立导出的 `withoutFences(text)` 未跳过文件开头的 BOM（缺陷 33 在代码文件及导出 API 上的遗漏）

- **位置**：`src/markdown.mjs:412-414`（由 `src/check.mjs:18`、`src/index.mjs:1` 导出，并在 `src/check.mjs:545` 对 `p.code` 调用）
- **复现**（实跑验证）：
  - 输入：`withoutFences("\uFEFF\`\`\`\nD-99\n\`\`\`\n")`（或以 UTF-8 BOM 开头、首行即为围栏的非 `.md` 文件内含 `D-99`）。
  - **实际**：`/^(```|~~~)[\s\S]*?^\1[^\n]*$/gm` 因首行行首是 `\uFEFF` 匹配失败，返回原串 `"﻿\`\`\`\nD-99\n\`\`\`\n"`，围栏内的 `D-99` 未被清空（`.md` 文件走 `parseMarkdown` 的 `fencedRanges` 则会清空，两者不一致）。
  - **期望**：返回 `"\uFEFF\n\n\n"`，首行 BOM 不妨碍首行围栏识别，且保持行号不变。
- **改法**：
  ```js
  export function withoutFences(text) {
    const bom = text.startsWith("\uFEFF") ? "\uFEFF" : "";
    return bom + text.slice(bom.length).replace(/^(```|~~~)[\s\S]*?^\1[^\n]*$/gm, (block) => block.replace(/[^\n]/g, ""));
  }
  ```

### P3-4 缺陷 35 的测试按白名单 `steps.includes(...)` 过滤错误，且未断言其余步骤的业务发现仍保留

- **位置**：`test/onboard.test.mjs:245-263`
- **复现**：
  1. 测试写的是 `named.filter((one) => steps.includes(one))`（白名单过滤）。若将来 `src/onboard.mjs` 新增一个步骤（忘同步进测试的 `steps` 常量）并在读不到 `docs/notes.md` 时也抛错，该过滤会静默吞掉多出来的失败步骤，违背测试标题 `"and no others"`；
  2. 测试工作树中没有布置任何由其余步骤产出的正向业务发现（如 `budgets` 步的 `agent-file-name`），未直接从 `out.failing` 证明排在后面的步骤确实照常产出发现。
- **改法**：
  1. 改为按黑名单排除 `check()` 自身的检查名（`const checkNames = new Set((await check(root, profile)).map((one) => one.name))`），断言 `named.filter((one) => !checkNames.has(one))` 等于 `stopped`；
  2. 在临时项目中放一个 `sub/agents.md`，在每次 `chmod 0o000` 循环中同时断言 `out.failing` 仍包含 `agent-file-name`（`sub/agents.md`）。

结论：无 P1 及以上（0 个 P0，0 个 P1，2 个 P2，4 个 P3）。
