调研第 16 轮：委托模式定稿确认（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief15.md（第 15 轮稿）、agy-mode15.md、pi-mode15.md（两方第 15 轮答复，都是有条件一致；§0、§4 两方同意，§3、§5 agy 同意）。下面只列并入两方第 15 轮条件的改动；两方交叉处写了怎样合。请只核对这些改动：同意，或给出会失败的具体输入。

## 有没有基线（换掉第 15 轮第 1 条）
先查路径在基线树里存不存在（`git cat-file -e <base>:./<path>` 一类、允许退出码 1），不裸调 `git show`（agy）：
- `resolveBase` 的 `degraded` 非空（含退回 HEAD）→ 拿不到基线。
- 基线树里没有 docaxioms.json → 首次接入，对照模板，不计 degraded。
- 基线树里有 docaxioms.json 但解析失败或不是对象 → 归入“拿不到基线”一支（不退回模板），计一项 degraded，`--require-base` 因此 FAIL（两方）。
- 基线树里没有决策文件 → 基线的决定行集为空，不计 degraded，不影响已读出的基线 profile（agy）。

## §2（换掉第 15 轮第 1、2 条）
- 全条只在委托项目里判（基线或当前 autonomy 有效值为 delegated）；两侧都是 direct 的项目，5 格行与空 By 一律算 owner，新增的 5 格确认行照常 recorded（两方）。
- 委托项目、有基线 profile 时：
  - 新增或改回的行必须写 By。
  - 基线已有、本批没动的行，只收下它在基线树里同一块中已有的允许行（按 `canonical()` 比）；新出现的允许行只能由新增或改回、显式写了 By 的行收下（Pi：在基线行的落点节里加一行 autonomy / 放宽，就能自开委托）。
  - autonomy 允许行、把 By 为 owner 的行标 superseded，只认显式 `By: owner` 的行。
- 委托项目、没有基线 profile（首次接入或拿不到基线）时：分不出新旧行，缺 By 只进报告；但 active 且收下 autonomy 允许行、或把 owner 行标 superseded 的行，必须显式写 `By: owner`（两方）。
- 第 15 轮“底线 2、3 等”删去：底线 2、3 覆盖的放宽在 delegated 下谁收下都 FAIL（底线本身），不需要再按 By 分；其余放宽（ignore、gonePaths、entries、pathPrefixes、reachable、log）可由 agent 行收下（Pi ③）。
- 实现注：`decisionRows()` 同批返回第 6 格（Pi）。

## §3
- 拿不到基线（degraded，非首次接入）时，底线 6 的两半、底线 8、同批规则、不变量 A 都只作报告，并计一项 degraded；`--require-base` 因此 FAIL（Pi ④）。
- 排除集里的“基线已忽略”按 git 的语义判（父目录被排除时取反无效、嵌套 .gitignore 分层），规则来源＝基线树里的 .gitignore 文件 ∪ 本克隆的 `.git/info/exclude` 与 `core.excludesFile`；不拿工作树的 .gitignore 代替（Pi ⑤⑥）。理由：本机 exclude 里的目录在 CI 的克隆里根本不存在，CI 仍是硬门禁；只认树里规则会让本机 `.venv/` 每跑必红。

## §5
- 基线 profile 解析失败归“拿不到基线”一支（见上）。
- 一行被多条决定行收下时：任一收下它的行 By 为 agent，就算 agent 名下（无基线那一支列入第 5 行）（Pi）。
- “这一批相对基线的放宽变化”直接用 `differences(基线 profile, 当前 profile)`，与 pending 同形状、同去重键（Pi）。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
