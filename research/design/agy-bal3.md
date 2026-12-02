已读 `bal-brief3.md`、`codex-bal2.md`、`agy-bal2.md`，逐节核对本轮并入后的定稿条文（只读，未改任何仓库文件）。

---

## 逐节核对

1. **已一致 6、7 的交界：有条件同意（1 处字面收束，补首次接入/无基线盲区）**
   - 前两句（只有 `D-x` 此刻 `active` 且是当前模式有效委托行的 `By: agent (D-x)` 才参与允许行归属；`D-x` 被 `superseded` 后历史 `agent` 行不计有效 `recorded`、不触发 FAIL、也不污染同节新增的 `By: owner` 确认）完全准确。
   - **会失败的具体输入**：第 3 句写“`balanced` 下 FAIL 的是：**本批新增或改动**的 `agent` 行收下允许行”。
     - 输入 A（首次接入）：首个接入 PR 设 `"autonomy": "balanced"`，写 `D-1`（`By: owner`）收下 `autonomy`，同时写 `D-2`（`By: agent (D-1)`）并在其落点节放 `{"now":"vendor","set":"ignore"}`。因为基线树没有 `docaxioms.json`（首次接入：按 `mode-agreed.md:23`“没有基线 profile：分不出新旧行”，且 D3 在首次接入只作报告），若第 6 条只判“本批新增或改动的 `agent` 行”，分不出新旧行就会漏判放行进 `main`。
     - 输入 B（既有 `balanced` 行事后塞块）：基线里已有 `D-2`（`By: agent (D-1)`，当时落点节无允许块）；本批不改 `decisions.md` 里的 `D-2` 行，只往其落点节塞入允许块（若 profile 未变或拿不到基线时 D3 不拦）。
   - **改法**：删掉对“本批新增或改动”的依赖，直接用前两句已建好的归属条件——写成 **`balanced` 下 FAIL 的是：存在 `active` 且其 `D-x` 为当前 `balanced` 有效委托行的 `By: agent (D-x)` 行，其落点节收下了允许行**。这一判据无需 Git 基线，首次接入与无基线本地 `check` 都能当场 FAIL，而旧 `delegated` 阶段留下的历史 `By: agent` 行因旧 `D-x` 已 `superseded` 仍 100% 豁免。

2. **D1 选择器：同意**
   - 锁 `@inquirer/select` 4.x（经 Node 22.0.0 实测）、`TERM=dumb` 前置分流、固定 `>` 光标、两问均显式处理 Ctrl-C（退出 `130`）与 EOF（非零退出且不进后续步骤）、第一问清理完再建第二问，验收矩阵完整无遗漏。

3. **D2 `init` 写什么：同意**
   - `init` 只写 profile 的 `autonomy`、底线 1 全程保持硬 gate 不降级、不改 `--require-base` 契约、非 `direct` 的 `init` 结束语改印待补 `By: owner` 决定行的提示、本次会话已明确选模式时 `onboard` 直接照记不再重问——完全消除了首次接入无授权合入 `main` 与空项目次轮炸红两类问题。

4. **D3 新增未登记差异：同意**
   - `N = differences(T, 当前) − differences(T, 基线)`（同一模板 `T`、`canonical` 比较）、按 §2 有效 `recorded` 判据认领、存量 `pending` 不追溯升 FAIL、底线 4 加锁基线已有的 `init.docs`、并作为修改 AD-16 退出行为的新决定交 owner 拍板，全部严密自洽。

5. **D4 底线 5 与新仓库：有条件同意（1 处正则边界，防单 PR 两提交绕过 CI）**
   - 无 git 直接 FAIL、不按解析后提交 SHA 等于 `HEAD` 判、缺省 `origin/main` 缺失或无 `merge-base` 时普通 `check` 出 `degraded` note 而 `--require-base` FAIL、显式改离缺省值必须可解析且有 `merge-base`，全部同意。
   - **会失败的具体输入**：第 2 点写“配置字面是 `HEAD`、`@` 或等价自指（如 `HEAD~0`、`@^0`）：FAIL”。
     - 输入：`delegated` 模式下，单次 PR 内提交 1 把 `history.base` 改成 `"HEAD~1"`（或 `"@{u}"`，当 PR 分支已推远端跟踪 `origin/feat` 时 `@{u}` 即分支顶端）并由 `By: agent (D-1)` 收下允许行，同提交篡改旧决策行或缩小覆盖；提交 2 改一处无害空行。CI 跑 `check --require-base` 时，`"HEAD~1"` 非自指、能解析且与 `HEAD` 有 `merge-base`（即提交 1），`degraded` 为空，提交 1 的违规被完全遮蔽而全绿通过。
   - **改法**：把第 2 点从“等价自指”扩为**一切以 `HEAD` 或 `@` 起头的引用表达式（如 `HEAD`、`HEAD~N`、`HEAD^N`、`HEAD@{…}`、`@`、`@~N`、`@{u}` 等，正则 `/^(?:refs\/)?HEAD(?=$|[~^@{])|^@/i`）一律 FAIL**。合法分支名不会叫 `HEAD` 或以 `@` 开头，零误伤且一次堵死所有随提交滑动的相对基线。

6. **D5 钩子：同意**
   - 列入 owner 拍板项（推荐扩至 `balanced`）；若不扩，`balanced` 不装钩子且验收单第 3 行不提钩子，零噪声、无其他条文耦合。

7. **owner 拍板项（1–5）：同意**
   - 5 项切分清晰、完备，可直接提交 owner 拍板。

结论：有条件一致（仅两处边界字面精确化，并入即可定稿，无需再开第 4 轮：①“已一致 6、7 的交界”里 `balanced` 的 FAIL 判据写成“引用当前有效 `balanced` 委托行的 `active` `By: agent` 行收下允许行”，不依赖基线判“本批新增或改动”，以同时堵住首次接入与无基线场景；② D4 底线 5 禁掉一切以 `HEAD` 或 `@` 起头的相对/上游引用表达式如 `HEAD~1`、`@{u}`，不只禁 `~0`/`^0` 自指，防单 PR 内两提交绕过 CI `--require-base`）
