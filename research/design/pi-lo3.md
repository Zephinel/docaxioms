## 说明（先讲清限制）

- 本会话只有 `read/grep/find/ls`，**没有 shell**，所以没有跑 `git diff main HEAD`、`git diff 0d2f98b HEAD`、`npm run check`，也没法复核"四条新测试在 0d2f98b 上失败"。下面全部是静态审读（工作树 = `.git/worktrees/.../logs/HEAD` 末条记录 `536a6d3`）。
- `leftovers-review1.md`、`pi-lo2.md`、`agy-lo2.md` **不在工作树里**（`find` 全仓无匹配），所以无法逐条对照第 2 轮编号，只能按你给的清单审。
- 标"需实跑"的条目是我按代码推理得出、但依赖平台/git 行为，建议你在机器上确认。

---

## P0

无。

## P1

无。

## P2

### P2-1 `roleFailures` 的跳过条件与"磁盘名不是规范名"绑反了：把 profile 写错大小写的情况也吞掉（本轮新增，会造成 onboard 假通过）

**位置**：`src/onboard.mjs:112`

```js
if (real !== undefined && agentName(path) && real.toLowerCase() === path.toLowerCase() && dirname(real) === dirname(path)) return [];
```

**问题**：这条跳过的本意是"磁盘上的名字不是规范名，`agent-file-name` 会要求改名，所以别再要求 profile 跟着写错的大小写"。但条件判的是 `path ≠ real`，不是"`real` 自己的 basename 不是规范名"。方向写错时（profile 写错、磁盘对）就变成静默丢弃。

**复现**（大小写不敏感的磁盘，例如 macOS）：

1. `init` 一个项目，磁盘/ git 里是 `docs/AGENTS.md`。
2. 把 `docaxioms.json` 的 `entries` 改成 `["docs/agents.md", ...]`（或 `docs/AGENTS.MD`）。
3. `node bin/docaxioms.mjs onboard --root <root>`
   - 实际：`real` = `docs/AGENTS.md`，`path.toLowerCase() === real.toLowerCase()`，dirname 相同 → 跳过 → **没有任何 finding**；`budgetFailures` 那边 `nameOnDisk` 返回 `AGENTS.md`（与 `name` 相同）、`basename(file) === name`，两个分支都不触发。`check` 本来就不查 profile 路径。结果 `mechanical acceptance passed`、退出 0。
   - 期望：`profile-path docaxioms.json`（"…names docs/agents.md as entries, but the disk has docs/AGENTS.md…"）。这份 profile 在 Linux/区分大小写的 CI 上会直接把入口读丢。

**改法**：跳过条件改成"磁盘上的那个名字本身就不是规范名"，其余情形照旧报 `profile-path`：

```js
const canonical = agentName(path);
const diskName = canonical && basename(real).toLowerCase() === canonical.toLowerCase() ? basename(real) : undefined;
if (real !== undefined && canonical && real.toLowerCase() === path.toLowerCase()
  && dirname(real) === dirname(path) && basename(real) !== canonical) return [];
```

（即：只有 `basename(real) !== agentName(real)` 时才让 `agent-file-name` 说话。）并补测试：磁盘规范、profile 写错 → 必须报 `profile-path`；现在 `test/onboard.test.mjs:1049` 只测了反方向。

---

## P3

### P3-1 `invalidKeys` 粒度是"顶层键"，比实际依赖宽：`commands`/`budgets` 写错就让"和模板比较"整体变未知

**位置**：`src/profile.mjs:114-118`、`src/onboard.mjs:381-394`

**问题**：`invalid.size ? skip("settings looser than the template", …)` 只要有**任何**键无效就停掉整个模板比较，而 `relaxations.mjs` 只比较 `card / budgets / ignore / gonePaths / garden.exempt / pathExempt / codeDocExempt / decisions.* / entries / pathPrefixes / reachable / log / research / history`。`commands`、`sections`、`codeExtensions`、`core`、`repository` 之类无效时，比较结果其实完全可知。

**复现**：模板项目里把 `commands` 写成两条来源（`{prefix:"npm run ", jsonFile:"package.json", list:["test"]}`）→ `onboard` 实际：`settings looser than the template: not run: docaxioms.json has invalid settings (commands)…`，`pending` 为 `null`，`owner to confirm: unknown …`；期望：`commands` 与确认清单无关，`pending` 照常（该行只有 profile-invalid 的 FAIL）。

**改法**：不要用"有没有无效键"当开关，改成"无效键是否落在 relaxations 读取的集合里"：把 `invalidKeys` 的返回值与 relaxations 的键集合求交（或让 `relaxations()` 自己按 `drop` 路径报告它读了哪些未知键）。至少把 `commands`、`sections`、`codeExtensions`、`core` 从触发条件里排除。

### P3-2 `nameOnDisk` 多匹配（同名不同大小写并存）静默退回 git 名，给出无法执行的建议

**位置**：`src/onboard.mjs:312-320`、`src/onboard.mjs:332-333`

**复现**（区分大小写的磁盘）：`git add` 同时记录 `sub/AGENTS.md` 与 `sub/agents.md` 两个不同文件 → `readdirSync` 过滤后 `found.length === 2` → `nameOnDisk` 返回 `basename(file)`。
- 对 `sub/agents.md`：`disk="agents.md" ≠ "AGENTS.md"` → 报 `agent-file-name sub/agents.md: a tool may look only for AGENTS.md; rename it to AGENTS.md`。但 `AGENTS.md` 已存在，这条建议无法执行（覆盖/改名失败）。
- 真正的风险（同一目录两个可被工具加载的 agent 文件、在不敏感磁盘上会互相顶掉）没有任何一条 finding 或 note。

**改法**：`found.length > 1` 时单独报一个新码（如 `agent-file-ambiguous`：`sub/AGENTS.md and sub/agents.md are both agent files: keep one`），而不是退回 `basename` 再走改名分支；`nameOnDisk` 返回 `{ name, certain }` 之类，让调用方知道自己是在猜。

### P3-3 `nameOnDisk` 目录读不到时把 git 名当磁盘名：错误信息从"未知"变成"确定"

**位置**：`src/onboard.mjs:312-320`（`catch { return basename(file) }`）

**复现**（需实跑，chmod 即可）：git 记录 `sub/agents.md`（索引里是小写），磁盘上是 `sub/AGENTS.md`，把 `sub/` 目录 `chmod 000` → `readdirSync` 抛错 → `disk = "agents.md"` → 报 `agent-file-name sub/agents.md: … rename it to AGENTS.md`。实际磁盘已经是 `AGENTS.md`，需要的是让 git 记录新名字（`git add -u` / 重建索引），不是改名。这正是本轮在修的那类"不知道说成没有"，只是发生在 `budgetFailures` 一侧。

**改法**：读不到目录时不要猜：要么返回 `undefined` 并让 `budgetFailures` 报一条 `check-not-run`/note（"the folder of X could not be read, so its name on disk is not known"），要么至少把消息写成"git records this name; the disk could not be read"。

### P3-4 第二分支的建议 `git mv` 在它描述的情形里通常执行不了，且这条分支没有任何测试（CI 也覆盖不到）

**位置**：`src/onboard.mjs:333`

**问题**：该分支只在"磁盘已经是规范名、git 索引是别的写法"时触发（大小写不敏感磁盘）。此时 `git mv sub/agents.md sub/AGENTS.md` 会因目标已存在而失败（正确做法通常是 `git rm --cached` + `git add`，或 `git mv -f`）。另外：在区分大小写的磁盘上这个状态不可构造（两个名字会是两个文件 → 走 P3-2 的多匹配路径），所以 Linux CI 永远测不到；新增的 `test/onboard.test.mjs:1028` 只覆盖了第一分支。

**改法**：消息改成不点具体命令的"record the name the disk has（for example `git add` after the rename）"，或写 `git mv -f`；并给该分支加一个可构造的测试（把 `nameOnDisk` 抽成可注入/或用一次真实的大小写不敏感环境记录结果）。

### P3-5 文档说"无法比较的行不会失败"，本轮代码让它失败了

**位置**：`src/onboarding.md:90`

> `onboard` prints one line for each setting that is looser than the template, or that it cannot compare. **These lines do not fail.**

本轮之后，"无法比较"不再是打印一行，而是 `settings looser than the template: not run: …` 这条 `check-not-run`，并且**会让退出码为 1**。接入 agent 按指南做事时会以为这类行只报告。

**改法**：第 7 节改写为："比较跑不了时它报一条 `not run`，这条会失败；修掉 profile 里无效的设置再跑。宽松项本身不失败。"

### P3-6 第一步的 `unknown` 解释只覆盖"读不到"，没覆盖本轮新增的"设置值无效"，且没解释 `not run` 与 `could not run`

**位置**：`src/onboarding.md:21`

> if it says unknown, a `FAIL` line says **what could not be read** … A line that says `could not run` is not a fault in the documents …

本轮 `unknown` 的最常见来源是 profile 里某个设置值无效（`init` 写坏），此时没有任何东西"读不到"：FAIL 是 `docaxioms.json: init.replaced must be …` 和 `files replaced at init: not run: docaxioms.json has an invalid "init" setting …`。同段还漏了 `not run`：它既不是"读不到"，也不该按"改权限"处理。

**改法**：改成"unknown 表示它说不准：FAIL 行会说是读不到（权限、链接）还是 profile 里某个设置无效。`not run: …` 的步骤都因为前面某步未知而没跑，先修那条 `FAIL`。"并单列 `not run` 与 `could not run` 的区别。

### P3-7 "no record 表示 init 没有改名"是过度断言

**位置**：`src/onboarding.md:21`

`replaced === undefined` 只表示 **profile 里没有 `init` 键**（`src/onboard.mjs:407`）。项目被 init 建过、后来有人删了 `init`，也会打印 `no record`，而指南说"`init` recorded nothing to rename here"——这是"未知"被说成"没有"的老问题换了个地方。**改法**：改成"no record 表示 profile 里没有 init 的记录：如果这个项目不是 `init` 建的，就没有改名可做；如果是，那份记录被删了，从 git 找回 `docaxioms.json` 再看。"

### P3-8 计划里"profile 点名的路径和磁盘写法不一致"这一条，对本轮之后的 agent 文件名不再成立

**位置**：`research/迭代方案.md:272`（对比 `src/onboard.mjs:112`）

第 272 条仍写"profile 点名的路径和磁盘上的写法不一致"就未通过；第 271 条写"名字大小写不对的另报改名"。本轮之后，profile 写 `docs/agents.md`、磁盘 `docs/AGENTS.md` 时两条都不报（见 P2-1）。**改法**：先修 P2-1；若保留"agent 文件名只由改名负责"的做法，就在 272 条加一句例外（"agent 文件名只差大小写时按第 271 条的改名处理，不按本条"）。

### P3-9 可能的重复 finding：同一 agent 文件既是索引名又是未跟踪名（需实跑确认）

**位置**：`src/onboard.mjs:332`（配合 `src/check.mjs:180-195` 的 `all`）

`all` 来自 `git ls-files --cached --others --exclude-standard`。若大小写不敏感磁盘上"索引记 `AGENTS.md`、磁盘是 `agents.md`"且 git 把 `agents.md` 也当成未跟踪路径列出，`p.agentFiles` 会同时含两个拼写，`budgetFailures` 会为同一个文件产出两条 `agent-file-name`（`file` 不同、消息相同）。新增测试用的是 `assert.ok(some(...))`，测不出重复。**改法**：`budgetFailures` 按 `identity(p, file)`（或 `node()` 的 dev:ino）去重再报；测试改成断言筛选后的完整列表。

---

## NIT

1. **`withoutFences` 只跳过一个 BOM**（`src/markdown.mjs:412`）：`"\uFEFF\uFEFF```\n…"` 里围栏仍不识别。建议 `/^\uFEFF*/` 取走全部。当前测试只覆盖一个。
2. **`moving` 集合三处重算**：`src/onboard.mjs:384`（`moved.moving`）、`:199`、`:248`。既然本轮把 moving 并进了一步，就让后两处直接接收 `moving`，避免以后再分叉。
3. **缺陷 35 的测试过滤方式脆弱**（`test/onboard.test.mjs:255-257`）：用"排除 check 名"来筛步骤名，一旦将来某个 check 与某个步骤同名，断言会静默放过。改成显式白名单 `new Set(["the specification","the roles of the profile",…])` 再取交集。
4. **新测试的探针文件没清理**（`test/onboard.test.mjs:1031-1032`）：大小写不敏感时 `probe` 留在项目根目录参与后续检查（目前无害）。判完立刻 `rmSync` 更干净。
5. **CLI 的未知路径只有库测试**：`test/onboard.test.mjs:279-303` 只断言 `onboard()` 的返回值，`replaced at init: unknown` / `owner to confirm: unknown` 的 CLI 分支只在"profile 不是对象"情形被测（`:282`）。建议把 invalid-init 也跑一次 CLI。
6. **README 的说法没覆盖 `not run`**（`README.md:37`）："Exits 1 while a mechanical step of the move is left or could not run"；新增的 `not run:` 既不是 left 也不是 could not run。可改成 "left, could not run, or not run because something else is unknown"，注意 8000 字符预算（我无法在不跑检查的情况下复核 7999 这个数）。
7. **`agent-file-name` 的 `file` 字段与消息里的路径不一致**（`src/onboard.mjs:332`）：消息以磁盘名开头，`file` 是 git 名。对 `--json`/库调用者读起来会矛盾，考虑 `file: disk` 用的那个路径或把磁盘名放进消息括号。

---

## 你点名要复核的三处，结论

- **`invalidKeys` 判得太宽**：方向是安全的（只会把"可知"说成"未知"，不会把"未知"说成"没有"，我逐个对了 `usableProfile` 的 drop 分支，没有漏报），但确实偏宽且显眼 → P3-1；最刺眼的例子是 `commands`（relaxations 根本不读它）。
- **`nameOnDisk`**：符号链接行为正确（`readdirSync` 取链接自己的名字，不跟随；`found.length===1` 时给的是磁盘写法）；**目录读不到**和**同名不同大小写并存**两种回退都退化成"当作 git 名"并可能给出错建议 → P3-2、P3-3。
- **`roleFailures` 新的跳过条件**：会漏真错，而且不是边角——profile 写错、磁盘正确这一半被吞掉了 → P2-1。

结论：**有 P2（1 条：`src/onboard.mjs:112` 的跳过条件方向写反，会让 profile 点错大小写的项目在 onboard 上假通过），无 P1 及以上**；P3 9 条、NIT 7 条，其中 P3-5/P3-6/P3-7 是本轮文档改动自身引入或未跟上代码的表述问题。
