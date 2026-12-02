已读 `mode-brief10.md`、`pi-mode10.md`、`agy-mode10.md` 与 `mode-brief11.md`，对照 `main` 分支源码复核完毕。§0、§2、§3、§4、§6 全部同意；唯独 **§5 把 `onboard` 的 `relaxations()` 对照物从“模板”改成“基线 profile”** 会在三个具体输入上直接打坏 §0/§2 刚定下的“撤回后放宽回 `pending`”和 AD-16，把“相对模板的全量状态”与“相对基线的本批增量”分传同一个 `differences()` 即可收口定稿。

---

## 逐节核对

- **§0**：**同意**。
- **§2**：**同意**。`{"set":"autonomy","now":"delegated"}` 定死无 `template` 字段、离开委托比较基线 profile 与工作树 profile 且 `degraded` 按 FAIL 处理、无旧委托行时只要求新 `By: owner` 行，全部严丝合缝。
- **§3**：**同意**。底线 4 角色锁保留、底线 6 的 `P`（`reachable` 取基线与当前并集、根 agent 文件、`log` 只对基线已有文件判 `P`）及两路分区枚举完全消除了 `.venv`/`target` 误报与 `docs/journal/*.md` 误杀。
- **§4**：**同意**。
- **§5**：**反对让 `onboard`（`relaxations`）直接用 `baseProfile` 替代 `templateProfile`；应共用 `differences(from, to)`，但 `onboard` 传模板、治理报告传 `baseProfile`（首次接入回退模板），验收单第 5 行写“本批相对基线的放宽 ＋ 当前全部 `pending`”**。会失败的 4 个具体输入：
  1. **失败输入 1（直接废掉 §0 和 §2 的“撤回委托后挂在 `agent` 名下的放宽回 `pending`”）**：
     - *输入*：委托期间 `By: agent` 记录了 `"ignore": ["vendor"]` 并已合入 `origin/main`（`baseProfile.ignore` 已是 `["vendor"]`）；随后新分支撤回委托切回 `direct`（未改 `ignore`）。
     - *结果*：`differences(baseProfile, nowProfile)` 见两边都是 `["vendor"]`，产出 **0 条差异** → `pending` 为空，历史 `agent` 放宽永远不会回到 `pending`！
  2. **失败输入 2（在 `main` 分支或无远端仓库上，未经确认的放宽一提交就从 `onboard` 隐身）**：
     - *输入*：无远端本地仓库（`resolveBase` 退回 `base = HEAD`）或在 `main` 分支上，有人把 `card.maxLines` 改成 `200` 并 `git commit`（未写任何决定），再跑 `onboard`。
     - *结果*：`baseProfile` 与工作树 profile 完全相等 → `onboard` 报 `0 pending`，未获批准的放宽彻底消失。
  3. **失败输入 3（破坏 AD-16 的 `template` 基准值）**：
     - *输入*：先前已确认 `{"set":"card.maxLines","template":45,"now":60}` 并合入 `main`；新分支再改到 `80`。
     - *结果*：`differences(baseProfile, nowProfile)` 会产出 `{"set":"card.maxLines","template":60,"now":80}`（把旧放宽值 `60` 写成了 `"template"`），合入 `main` 后该差异行本身又不再由 `differences(base, now)` 产出。
  4. **失败输入 4（`differences()` 补 `core.*` 若对模板跑会让所有新项目报错）**：
     - *输入*：`templates/docaxioms.json` 没有 `core` 键，刚 `init` 的新项目有 `core`（首次接入无基线，按 §5 回退与模板比）。
     - *结果*：若 `differences(template, now)` 比较 `core.*`，每个新 `init` 项目都会多出 `core` 的待确认项。
  - **精确修法（两全其美，零重复刷屏且不破 AD-16）**：
    - `onboard` 的 `relaxations()` 照旧比较 `(templateProfile, nowProfile)`（不比 `core.*` 和 `codeExtensions`，守住 AD-16、新项目零 `pending`、以及撤回委托后 `agent` 放宽回 `pending`）；
    - **治理报告**比较 `(baseProfile ?? templateProfile, nowProfile)`（仅在有 `baseProfile` 时额外比较 `codeExtensions` 缩小与 `core.*` 变化）；
    - **验收单第 5 行**抄“治理报告列出的**本批增量变化** ＋ `onboard` 当前未确认的 **`pending` 项**”——这样平时老的已确认放宽（如半年前的 `legacy/`）不会每次重复出现在验收单里，而撤回委托那一刻回到 `pending` 的历史项又会如实列出来请 owner 复核！`recordedLines` 字段照加，供 `onboard` 打印已记录明细。
- **§6**：**同意**。

结论：有条件一致（条件：仅需将 §5 改为“共用 `differences(from, to)`，但 `onboard` 仍与模板比（不比 `core.*`/`codeExtensions`）以保住 AD-16 和‘撤回后回 `pending`’，治理报告与 `baseProfile ?? templateProfile` 比（有 `baseProfile` 时含 `codeExtensions` 缩小与 `core.*`），验收单第 5 行取‘本批相对基线的放宽变化 ∪ 当前 `onboard` 的 `pending`’”，消除已合入放宽在撤回时无法回 `pending` 及新项目 `core` 误报问题）