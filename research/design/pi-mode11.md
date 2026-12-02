已读 `mode-brief11.md`、`mode-brief10.md`、`pi-mode10.md`、`agy-mode10.md`，并在 `main` 只读核对了源码与测试。未改任何文件。

先记核过的事实（下面表态的依据）：

- `relaxations.mjs:16` `difference(set, template, now)` 生成 `{set, template, now}`（`template` 为 `undefined` 时 `JSON.stringify` 省掉）；`:97-100` `scope()` **只在 `before !== undefined` 时出项**；`:12` `canonical()` 排序键后再比。
- `profile.mjs:41-65` SCHEMA 无 `autonomy`；未知键 → `profile-invalid`，并被 `usableProfile` 丢掉。
- `decisionRows`（`check.mjs`）表格行读 `status = cells[3]`、`landing = cells[4]`，无表头管道行同样按位置读。
- `manage.mjs:409` init 写 `{ core: coreRecord(...), ...templateProfile(folder) }`；`templates/docaxioms.json` 无 `core`、无 `autonomy`。
- `check.mjs:139` `ignored` 含 `profile.ignore`；`:143` `walk()` 跳过它；`:154` `all` 用 `ls-files --cached --others --exclude-standard` 再过滤 `profile.ignore`。
- `bin/docaxioms.mjs:46-58` 无 `--require-base`；结果无 `base/degraded` 字段；tag 只按 `problems/notes/errors` 决定。
- 测试：`onboard.test.mjs:102`（GUIDE 二级节固定锚点清单）、`:236-240`（模板键表）、`:243-246`（新项目 `pending=[]`）、`:249-262`（`codeExtensions:[".js"]` 不出 pending）、`:355/:377/:547`（钉住 `recorded` 形状）、`:614-619`（从 `onboard --guide` 抠 `docaxioms-allow` 例子并与 pending 比）；`check.test.mjs:758`（core 禁词）、`:319-321`（log glob ALLOWED）。

## §0 — 同意，两条落笔条件

SCHEMA 在 `src/`、core 文字在同一 npm 包里，"同版"天然成立（`core.version` 就是 `packageVersion()`），这条不必额外机制。要钉的是：

1. **By 列只能追加在 Landing 之后。** `decisionRows` 读 `cells[3]`/`cells[4]`；插在 Status 前或中间，`docs/decisions.md` 现有 17 行的状态会被读成 `By` 的值 → `decision-status` 全红。追加在最后则旧代码仍能读（前向兼容）。
2. **GUIDE 的新句写进现有 `## The profile` / `## Accept a change`。** 新增一个二级节 → `test/onboard.test.mjs:102` 的固定锚点清单要改，`docaxioms.test.mjs:620-644` 还要求 `templates/AGENTS.md` 链接该节。
3. 提醒（不是新条件）：core 新句里出现 `git`、`AD-`、`https:`、`npm`、汉字任一 → `check.test.mjs:758` 红；撤回/基线这类话只能描述规则，不能提工具与历史。

## §2 — 有条件同意

方向对（删确认行 → agent 行与放宽失效、底线不受影响，与"每次重算、无状态文件"吻合）。五处会失败的具体输入：

1. **`scope()` 会把这条允许行吞掉。** `scope()` 要求对照 profile 侧有该键；模板没有 `autonomy` → 实现成 `scope("autonomy", template.autonomy, now.autonomy)` 就什么都不出。输入：`init` 后把 `"autonomy":"delegated"` 落盘 → `onboard` 不打印 `{"set":"autonomy","now":"delegated"}` → owner 无处抄 → 任何 `By: agent` 行都不 recorded → 委托模式整体不可用。必须走 `difference()`/`allowed()` 无条件出项。
2. **`{"set":"autonomy","now":"delegated"}` 本身成立**：`difference("autonomy", undefined, "delegated")` 的 `JSON.stringify` 正好是这一串，键序不影响 recorded（`canonical` 排序）。前提是模板不加该键 —— `test/onboard.test.mjs:236-240` 钉住模板键表，加键会先红。建议把"模板无 `autonomy`、行里无 `template`"写进 brief 的验收项。
3. **"degraded → FAIL"两端至少塌一边。** (a) 无远端、从未委托的 `direct` 项目，`resolveBase` 退 `HEAD` 且 `degraded` 非空 → 每次 `check` 红，与 A6"没有远端只出 note"相反；(b) 若改成"没对象就跳过"，agent 把 `direct` 提交进 `HEAD` 后 `base=HEAD`，gate 静默放行。建议：拿不到基线交给 §4 的 `--require-base`（CI 红），普通 `check` 只出 note。
4. **"委托决定行"按什么认。** 若 gate 用字符串比，owner 手写 `{"now":"delegated","set":"autonomy"}`（`recorded()` 认，canonical 排序）→ gate 不认 → 要求 supersede 一条它自己找不到的行。必须按 `canonical()` 认。
5. **空 `By` 必须是 owner。** 现有 17 行没有 By 列；空按 agent，则历史行全变 agent 行，gate 与底线一起翻。
6. **要写死用哪个 base。** `history.base` 是项目自选远端分支；gate 与底线 4/6 的"基线树"必须指同一 ref（默认 `origin/main`）。输入：`history.base: "origin/trunk"` 的项目被按 `origin/main` 比，比错树。
7. **§5 的对照物改动把这句变成假话。** AD-16 现文"Each difference **from the template** is one line"、`#confirmed`"相对模板"；对照物改成基线 profile 后两者都不成立 → 必须并入同一条 owner 决定（否则 §2 只改措辞、AD-16 仍是错规则）。AD-16 落地 `#confirmed` 改写后仍须提 `AD-16`，否则 `landing-unmentioned`。

## §3 — 有条件同意

底线 4 角色键锁、底线 7 加 `core.source`、不变量 A 只出 note、`log` 允许 glob、`direct` 下作 aid、`log` 半改成"基线树已有才比 P"（`:319` 用例保住）—— **同意**。底线 6 四条要改：

1. **AGENTS.md/CLAUDE.md 只算根，与现有预算规则冲突。** 模板 `budgets` 就是 `**/AGENTS.md`、`**/CLAUDE.md`，`src/onboarding.md` 第 5 步写"也量子目录的"。输入：`services/api/AGENTS.md` 120 行超 100 行预算，agent 加 `ignore: ["services/api"]` → 底线 6 过、预算不再量它，静默逃逸。改成"根 ∪ **基线树里已有**的 AGENTS.md/CLAUDE.md"：`vendor/pkg/AGENTS.md` 是新文件，Pi 的误判仍被修掉。
2. **无 git 用现有 `walk()` 会空转。** `walk()` 跳过 `profile.ignore`（`check.mjs:139,143`）。输入：无 git 项目、`ignore: ["docs/old"]`、`docs/old/a.md` 命中 `reachable` → 该报的 profile.ignore 命中一条都报不出来。要一条只跳 `.git`/`node_modules`/`.DS_Store`/符号链接的 walk。
3. **`.gitignore` 那半要只判"检查读不到"的文件。** `all` 用 `ls-files --cached`，`.gitignore` 不会 untrack。输入：`.gitignore` 有 `*.local.md`，`docs/notes.local.md` 已入库且可达 → 被 `.gitignore` 半判红，但它明明被检查读了。判据加"且不在 `all` 里"。
4. **`reachable` 并集要带缺省值 `^docs/`。** 只在一侧存在时才算并集，Pi 那条洞就还在。输入：基线无 `reachable`（缺省 `^docs/`）、当前设 `"reachable":"^docs/x/"`、`ignore:["docs/new.md"]` → 并集漏掉默认覆盖，新文档脱离全部检查。

## §4 — 有条件同意

1. **字段要能装多个 base。** `history.base` 与每个 `codeToDocs[].base` 可不同。输入：`history.base: "origin/main"` 正常、`codeToDocs: [{ base: "v1.0" }]` 缺失 → 单值 `{base, degraded}` 丢掉一个退化 → `--require-base` 过。写成列表或"逐项回报、任一非空即 FAIL"。
2. **标签要一致。** `degraded` 不进 `notes` 时该行仍打 `ok`（`bin:52-57` 只看 `problems/notes/errors`），与 `--require-base` 红矛盾；至少让它打 `note`。

## §5 — 有条件同意（两处会直接失败）

共享一份对照 profile、`recordedLines` 另开字段（`:355/:377/:547` 钉住 `recorded` 形状）—— **同意**。但：

1. **`core.*` 进 `differences()` 会失败。** 输入：`docaxioms update`（`core.version` 0.9→0.10、4 个 hash 变）后 `onboard` 打出 `{"set":"core.version","template":"0.9.0","now":"0.10.0"}` 加一整行 `core.files` → 第 5 行每次升级都要列、要 "确认"，与计划原文"换规范副本只列出、不按基线规则判"直接冲突；无条件出项还会打红 `:243-246`（新项目 `pending=[]`，因为 init 写 `core` 而模板没有）与 `:614-619`（GUIDE 例子 = pending）。`core.*` 留在治理报告的"列出"一节，不进 `differences()`/pending。
2. **`codeExtensions` 要写方向。** 模板是 `[]`，加 `.js` 是收紧。输入：`:249-262` 现在断言 `codeExtensions: [".js"]` 只出 `entries` 一行；按"added / any change"入 `differences()` → 多出 `codeExtensions` 行，测试红，且违 AD-16"收紧设置不用确认"。只报"相对对照 profile 被删掉的扩展"。
3. **`src/onboarding.md:88,90` 仍写 "looser than the template"**，对照物一改就是假话；必须随同一次改动（与 §2.7 的 AD-16/`#confirmed` 同一决定）。

## §6 — 同意，一条条件

第 3 阶段只留清单文字 + 一句指向、第 5 阶段把 accept 步序搬进命令：同意。但**别把 `docaxioms-allow` 例子块搬走**：`test/onboard.test.mjs:614-619` 从 `onboard --guide` 抠 ```docaxioms-allow 下的那一行并与 `pending` 比；删掉 `src/onboarding.md:96` 的块 → `example` 为 `undefined` → 测试红。要么把块算作"清单文字"留在指南，要么让测试跟命令输出走。

结论：有条件一致（条件：① §2 用 `difference()`/`allowed()` 无条件出 `{"set":"autonomy","now":"delegated"}`，别走只在对照侧有键时才出项的 `scope()`；degraded 交给 `--require-base` 判、普通 `check` 只出 note；gate 按 `canonical()` 认委托行、空 `By` 算 owner、写死比较用的 ref。② §5 的 `core.*` 只进治理报告的"列出"一节，`codeExtensions` 只报"被删掉的"，并把 AD-16/`#confirmed`/`src/onboarding.md` 的"相对模板"并入同一条 owner 决定。③ §3 的 AGENTS.md/CLAUDE.md 改成"根 ∪ 基线树已有的"，无 git 时用不跳 `profile.ignore` 的 walk，`.gitignore` 半只判 `all` 里没有的文件，`reachable` 并集带 `^docs/` 缺省。④ §0 的 By 列追加在 Landing 之后、GUIDE 新句写进现有二级节。⑤ §4 的 `{base, degraded}` 能装多个 base、degraded 打 `note`。⑥ §6 保留指南里的 `docaxioms-allow` 例子块或同步搬测试）
