# `leftovers` 分支第 5 轮复审报告（agy 确认轮）

复审对象：`/Users/rexxin/Development/docaxioms-leftovers`（分支 `leftovers`，`HEAD = 464fe24`，含 `5e2383f`、`c735c99` 及补记 AD-18 的 `464fe24`），审阅 `git diff c541cd6 HEAD` 与完整 `git diff main HEAD`，并实跑全量测试与本仓检查核验。仓库工作树保持只读未改动。

## 实跑与第 4–5 轮修改核对

- **全量检查实跑**：`npm run check` 通过（419 项测试中 418 项通过、0 失败、1 项区分大小写双胞胎测试在当前大小写不敏感 APFS 上按设计 skip；本仓 `check --report` 除预期的 1 条 `codeToDocs` aid 外全部 `ok`，新增的 `AD-18` 落点与引用检查 `ok`）。
- **逐项核对结果**：
  1. **各步骤声明读取设置（`run(name, reads, work, { needsInit, unless })` + `notCompared`）**：每一步的读取清单与实际代码（含经 `p.currentDocs` / `p.agentFiles` / `oldRows` / `logFiles` 的间接依赖）核对一致；`research.openUntil` 因 `^` 校验失败丢弃整块 `research` 时模板比较仍为 `unknown` 符合实际语义；`roleFailures` 置 `[]` 理由充分且有注释说明；`given?.init == null` 统一了缺失与 `init: null` 的 `undefined`（`no record`）语义，不受其它无效设置干扰。
  2. **同名异大小写双胞胎过滤（`p.all` + `p.agentFiles`）**：被 Git 或 `ignore` 排除的文件、目录、悬空或越界符号链接均不再误计为双胞胎；区分大小写磁盘上 `own` 至少含 `file` 自身（`own.length >= 1`），不会误落回空数组；`namesOnDisk` 空列表返回 `undefined` 走 `check-not-run` 不猜名字。
  3. **测试与文档**：四个无效设置复现（含 `core-unpinned` 修正）、空键名 `""`、`init: null`、`0o111` 不可列目录测试、Git 索引异大小写测试、接入指南第 1/5/7 节与 `research/迭代方案.md` 第七节均已同步到位。

---

## P0

无。

## P1

无。

## P2

无。

## P3

### P3-1 新增的 `AD-18` 约束的是修改 `core/GUIDE.md` 时的日常破坏性变更规则，但未写进 `AGENTS.md` 的必读路径（A3）

- **位置**：`docs/decisions.md:23`、`AGENTS.md:3-15`
- **复现**：新会话中的 agent 按 `AGENTS.md:3` 只读 `core/AXIOMS.lock.md`、`README.md` 和 `core/GUIDE.md`（冷启动不读 `research/迭代方案.md` 或 `docs/decisions.md`）。若 agent 改了 `core/GUIDE.md` 的某个二级标题并顺手同步更新了 `templates/AGENTS.md`，`npm run check` 会全部通过，必读路径上没有地方告知它改二级标题属于破坏性变更（对比 AD-1..AD-12、AD-14、AD-15、AD-17 等日常开发规范均在 `AGENTS.md` 有一句话，`AGENTS.md` 当前约 1781/2000 字符、15/50 行，仍有预算余量）。
- **改法**：在 `AGENTS.md` 补一条简短说明（例如 `- The second-level titles of core/GUIDE.md are anchors that project entries link to, so renaming one is a breaking change (AD-18).`），必要时将 `AD-18` 的 landing 一并指向 `AGENTS.md`。

### P3-2 `init` 对象下若把 `"replaced"` 键名拼错（如 `"replace"`），`files replaced at init` 仍会按空替换清单运行

- **位置**：`src/onboard.mjs:417`
- **复现**：当 `docaxioms.json` 含手改拼错的 `{"init": {"docs": "docs", "replace": {"AGENTS.md": "AGENTS.project.md"}}}` 且磁盘有 `AGENTS.project.md` 时，`invalidSettings` 返回 `[["init", "replace"]]`，与 `["init", "replaced"]` 不互为前缀，`files replaced at init` 仍运行并返回 `replaced: []`（首行印 `replaced at init: nothing`，`coverage` 报 `AGENTS.project.md` 为 `uncovered`）。因 `init` 由命令生成且 `profile-invalid` 与模板比较步均已报错退出 1，实际触发极窄。
- **改法**：将 `"files replaced at init"` 的 `reads` 写为 `[["init"], ["ignore"], ["history", "dir"]]` 并加 `unless: (path) => path[0] === "init" && path[1] === "docs"`，使 `init` 下除 `docs` 外的未知/无效子键也令 `replaced` 为 `null`。

结论：无 P1 及以上（0 个 P0，0 个 P1，0 个 P2，2 个 P3，不阻断合并）。
