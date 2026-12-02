## 复审前置说明（能力限制，请先看）

- **这个会话没有 shell**：不能跑 `git diff a9b4fac HEAD`、`git diff main HEAD`，也不能跑 `npm run check`。以下结论全部来自读代码：main 的检出 `/Users/rexxin/Development/docaxioms`（`.git/refs/heads/main` = `40dca46`，经 `logs/refs/heads/main` 确认为最新）与工作树 `/Users/rexxin/Development/docaxioms-leftovers`（`0d2f98b`，经 `.git/worktrees/docaxioms-leftovers/HEAD` 确认）逐处对读；`logs/refs/heads/leftovers` 显示本轮只有 1 个提交（`a9b4fac→0d2f98b`）。
- 自测结论（414 测试通过、旧代码上抛 EACCES 等）**未实跑**。断言与代码是否对得上，我逐条核对了。
- 同轮 Pi 报告 `pi-lo1.md` / 简报 `leftovers-review1.md` 已读（在 `/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946…/scratchpad/`，不在仓库里）。

## 六项修改的核对结果

| 本轮声称 | 结果 |
|---|---|
| P2 三态 `replaced`/`pending`/`recorded` | **已落地**（`src/onboard.mjs:344-373`、`bin/docaxioms.mjs:180,187`）。`after()` 依赖、`null` 传播、CLI 两处 unknown 都对 |
| P3-1 精确断言 | 部分落地（见 P3-2、P3-3） |
| P3-2 锚点 = 标题自身 slug | 落地且对（`test/docaxioms.test.mjs:628`，`slug` 由 `github-slugger` 导出，与 `markdown.mjs:62-74` 的 `slugger.slug(title)` 同算法；GUIDE 现无 h3/h4，无跨级撞名） |
| P3-3 横幅不绑 HTML 细节 | 落地（`:768` 顺序无关、class 含 `snapshot`、紧接 `</h1>`；6 页都有） |
| P3-4 `fileFault` 进 try | 落地（`src/check.mjs:1019-1024`）；`check()` 现在整条不抛，`onboard` 的 `await check(...)` 在 try 外也不再是风险 |
| P3-5/6 接入指南第 1、5 节 + 计划缺陷 28 行 | 落地（`src/onboarding.md:21,82`；`research/迭代方案.md:152`） |
| P3-8 计划自洽 | 落地：#22 只剩一行（`:38`）、快照 `40dca46`（`:3`）、汇总含 35（`:74`）、缺陷 35 改"在读它的那一步"（`:159`） |
| NIT | 遮蔽 `why` 已改名 `reasons`（`:347`）；`resolveTarget` 注释已加（`check.mjs:74-76`）；`.lead.snapshot` 样式已加；横幅措辞统一 |

## P0

无。

## P1

无。

## P2

无。

## P3

### P3-1 `after()` 跳过的六步一句话都不说，与 `check()` 的 "not run: …" 不对称

- 位置：`src/onboard.mjs:353`（`const after = (needed, name, run) => (needed === null ? null : step(name, run));`）。
- 复现（今天需注入才可达：`transitions` 只用 `lstatSync`/`realpathSync` 且都已 catch，所以 `replaced` 实际不会为 `null`；这是防线而非当前故障）：令 `replaced===null` → 实际 `failing` 里只有 `files replaced at init: could not run: …` 一条，`the entry`/`imports`/`archives`/`coverage`/`files still to retire` 六步既不跑也不报，人读到的是"其余都过了"。期望（A6，且与 `check()` 的 `not run: …` 一致）：每个被跳过的步骤各报一条 "not run: it needs <前一步>"。
- 改法：`after` 在 `needed === null` 时 `stopped.push(failure("check-not-run", `${name}: not run: it needs ${dependency}`))`，把依赖名传进来（`replaced` 那两步名字也要分开，见 NIT-1）。

### P3-2 三态里真正可达的那一半没有测试

- 位置：`test/onboard.test.mjs:264-271`。
- 复现：`writeFileSync(docaxioms.json,"[]")` 触发的是 `onboard()` 最前面的整项目早退（`replaced: null, pending: null, recorded: null` 是那次 return 里写死的），**不经过 `after()`**。把 `relaxations` 那步的 `step` 换成直接调用（或删掉 try），现有测试依旧全绿：`pending===null` 的可达路径（`relaxations` 抛错，例如决策表读不到）无人覆盖；反过来 `replaced===null` 那条路径今天的测试也证明不了，因为那条分支不可达。
- 期望：一条用例让 `relaxations` 单独失败，断言 `replaced` 仍是数组、`pending`/`recorded` 是 `null`、CLI 打印 `owner to confirm: unknown`。
- 改法：在现有 chmod 测试里加一段
  ```js
  chmodSync(join(root, "docs/decisions.md"), 0o000);
  const out2 = await onboard(root, JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")));
  chmodSync(join(root, "docs/decisions.md"), 0o644);
  assert.ok(Array.isArray(out2.replaced));
  assert.deepEqual([out2.pending, out2.recorded], [null, null]);
  ```
  并补 `spawnSync` 断言 `owner to confirm: unknown`。（决策表读不到时 `imports`/`archives` 也会报 could-not-run，正好一并锁住。）

### P3-3 "其余步骤照常"这条核心仍未被证明

- 位置：`test/onboard.test.mjs:262`（`assert.ok(Array.isArray(out.replaced) && Array.isArray(out.pending), file)`）。
- 复现：夹具是干净项目，其余步骤本来就没有发现；把 `after(replaced, "imports", …)` 改成恒返回 `null`（即永不检查导入），测试仍通过——`Array.isArray` 只证明 `replaced`/`relaxations` 跑了，不证明那六步跑了。
- 期望：同一用例里既有"某步跑不了"，也有"某步跑得了并有已知发现"。
- 改法：夹具里留一个未退役的过渡文件（`init` 后不动 `AGENTS.project.md`），断言 `docs/notes.md` 读不到时 `codes(out)` 仍含 `transition-left AGENTS.project.md`；或断言某条 `uncovered` 仍在。

### P3-4 README 的 `onboard` 一行仍只承认"没做完"，不承认"跑不了"

- 位置：`README.md:37`：`Exits 1 while a mechanical step of a move to docaxioms is left, not for looser settings…`。
- 复现：`chmod 000 docs/notes.md; npx docaxioms onboard` → 退出 1、有 `FAIL imports: could not run` → 与"while a step is left"的说法不符（这一步不是"没做完"，是"没跑"）。Pi P3-6 的后半未处理。
- 改法：改为 `Exits 1 while a mechanical step of the move is left or could not run, not for looser settings it lists for the owner`；README 现在 7993/8000 字符，需在同段删掉等量字符（例如 `of a move to docaxioms` 缩成 `of the move`）。

### P3-5 接入指南没说首行可能不是清单

- 位置：`src/onboarding.md:21`（"Its first line names the files `init` renamed."）与 `:48`（"Take each file that the first line of `onboard` names."）。
- 复现：profile 不是 JSON 对象（或项目读不起来）→ 首行 `replaced at init: unknown (a step could not run)` → 第 3 步"取首行点名的每个文件"无所指，指南没给这条路。`no record` 同样没解释（旧问题，本轮新增 `unknown` 使其更常见）。
- 改法：`:21` 末补一句 `If it says unknown, a step could not run: the FAIL line above names it. If it says no record, init did not record what it renamed here.`

### P3-6 计划第三节的 `onboard` 输出清单漏了这一类失败

- 位置：`research/迭代方案.md:264-272`（"未通过（有一条就退出 1）"的项目列表：check 的 gate 发现与运行出错、core 钉住、过渡文件……）。
- 复现：读该列表 → 找不到"`onboard` 自己某一步跑不了"；而同一文档 `:159` 已写缺陷 35 的 `check-not-run`。两份描述不一致。
- 改法：在 `:265` 后加一条 `- 某一步跑不了（如读不到一份现行文档）：报 check-not-run，其余步骤照常；需要它结果的步骤不跑并说明`。

### P3-7 walkthrough 快照页的检查数现在是错的（17 vs 18）

- 位置：`walkthrough/checks.html:30`（`<h1>17 项检查</h1>`）与其 17 行表、`walkthrough/index.html:71,104`、`mechanisms.html:37`、以及全站导航"17 项检查"。
- 复现（读得到，跑不了 diff）：`grep -c '^    name: "' src/check.mjs` → **18**；表里没有 `anchors are unique in a document`（AD-11 的独立 gate，计划 `:32` 记在 #14 落地）。若该 gate 在 `d840742` 已存在，则快照页本身漏列，不只是"之后的改动"。
- 先验证：`git show d840742:src/check.mjs | grep -c 'name: "'`。若是 18，改法：表里补该行（判定：一个文档内同名锚点只算一个地方，`check.mjs:488`），各页 17→18。若当时确为 17，则不改，但建议在横幅里加半句"本页只列当时的检查，方法未变"。

### P3-8 遗留的两条 owner 事项（本轮未动，仍成立）

- `core/GUIDE.md` 未写缺陷 33/34 的消费者可见边界（首行 BOM 不算正文、中间行首 U+FEFF 是正文；`C:`/`\\server` 报"出了仓库"）；README 也无一字。需 owner 点头改 core（AD-1、AD-2）。
- #23 的契约（GUIDE 每个二级节 = 入口锚点，改二级标题按破坏性变更）仍只在 `research/迭代方案.md:44` 与两个测试里，`docs/decisions.md` 停在 AD-17。
- 两条都要 owner 决定，不算本轮返工。

## NIT

1. **同名步骤只改了一半**：`src/onboard.mjs:354` 与 `:355` 仍都叫 `"files replaced at init"`（Pi NIT-2 指的是这一对，本轮改的是 `:360` 那一对）。第二个永远不可能报错，但名字重复会误导。建议 `:355` 改 `"files still at the old name"`。
2. **`step("the specification", () => coreFailures(p))` 仍是死包装**（`src/onboard.mjs:358`）：`coreFailures` 不读盘、不会抛。可去掉 `step`，或加注释说明留着是为了步骤表整齐。
3. **`replaced: p.profile.init ? replaced : undefined` 的优先级会把未知降级成"没有"**（`src/onboard.mjs:372`）：如果哪天 `transitions` 真的抛错而项目没有 `init` 记录，`null` 会被三元吞掉印成 `no record`——正是本轮要消灭的方向。今天不可达。改法：`replaced: replaced === null ? null : p.profile.init ? replaced : undefined`。
4. **`replaced===null` 的文案套给了整项目失败**：`bin/docaxioms.mjs:180` 写 `unknown (a step could not run)`，但该分支也用于"profile 不是 JSON 对象"，那时项目根本没建起来，说"某一步没跑"不准。建议 `unknown (the move could not be read)`。
5. **`recorded` 为 null 时 CLI 一字不打印**（`bin/docaxioms.mjs:194`）：`pending` 有 unknown 行，`recorded` 没有，读者无法知道"已记录的放宽项"未知。建议在同一行补 `, recorded: unknown`。
6. **"too" 语义反了**：`src/onboarding.md:82` `(on a disk that gives no file numbers, it is measured under its own name too)` —— 那时它是"改按自己的名字量"，不是"也按那个文件量"。改 `instead`。
7. **注释只写了 `replaced` 三态**（`src/onboard.mjs:319-325`）：`pending`/`recorded` 同样可能是 `null`，导出契约（`src/index.mjs` 公开 `onboard`）里没写。
8. **`walkthrough/index.html:36` 与横幅同义重复**（"本导读基于提交 d840742" 紧跟新横幅）；`flows.html:43` "实跑于 d840742" 与横幅"描述…的代码"措辞仍不同源。Pi NIT-5 只统一了横幅。

## 已核对、不必返工（省一轮）

- `step` 的粒度、`why` 复用 `check.mjs`、`stopped` 进 `failing` 后退出码为 1（`bin:200`）——语义与 `runCheck` 一致。
- `--json`：`onboard` 根本没有此参数（`bin:170`），三态只经 API 与文本暴露；`check --json` 不受影响。无从错。
- 缺陷 35 的覆盖面现在完整：`onboard` 里唯一在 `step` 之外的 fs 调用只剩 `realpathSync(root)`（在 try 内），`check()` 内唯一在 `runCheck` 之外的 `fileFault` 已包。
- 缺陷 33/34 的偏移与地址判断在 `#23` 的 `place()`/`entry-guide-parts` 上无冲突：`sections[].node.position.start.offset` 与 `place()` 都取自同一份 `mdCache`；入口是符号链接时 `entry-guide-parts` 不参与；盘符链接走 `outside`。
- 缺陷 28 的 `measuredAgentFiles` 与 `agentFiles` 分工正确，`node()` 用 bigint `ino` 且 `ino===0` 时不认链接（宁多不漏），文档与计划行都写了这条边界。
- `test/docaxioms.test.mjs:621-662` 把"每个二级节都被入口链路、链接文字等于节标题、GUIDE 整体只链一次"都锁住了，不是过度锁死。
- 仓库里没有残留的评审产物（`leftovers-review1.md`、`pi-lo1.md` 都在 `/tmp`），`research/design/` 只留 read-on-demand 的各轮记录。

结论：无 P1 及以上（也无 P0、P2）；有 8 条 P3 与 8 条 NIT，其中 P3-1/P3-2/P3-3 是这轮 P2 修复的收尾（一处静默跳过、一条可达分支无测试、一条核心断言证明不了），P3-7 需先用 `git show d840742:src/check.mjs | grep -c 'name: "'` 复核快照页的检查数，其余不阻断合并。
