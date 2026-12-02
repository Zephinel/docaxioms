调研第 12 轮：委托模式定稿确认（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief11.md（第 11 轮稿）、pi-mode11.md、agy-mode11.md（两方第 11 轮答复）。agy 对 §0、§2、§3、§4、§6 同意，只反对 §5；Pi 对各节给了条件。下面并入两方全部条件，只列相对第 11 轮稿的改动。请只核对这些改动：同意，或给出会失败的具体输入。

## §0
- By 列追加在 Landing 之后（`decisionRows` 按位置读 cells[3]/cells[4]，追加在后旧代码仍能读）（Pi）。
- GUIDE 的新句写进现有二级节（`## The profile`、`## Accept a change` 等），不新增二级节（AD-18、test/onboard.test.mjs:102 的锚点清单）（Pi）。

## §2
- 委托的允许行由 `difference()` 无条件出项（对照侧没有 `autonomy` 键也出），不走只在对照侧有键时出项的 `scope()`；模板不加 `autonomy` 键，行里不带 `template`——这两点写进验收项（Pi）。
- gate 认委托决定行、比允许行时都按 `canonical()`（键序不论）（Pi）。
- 没有 By 列或 By 为空的决定行算 owner（现有行不变成 agent 行）（Pi）。
- 基线 ref 写死为 `history.base`（缺省 `origin/main`）；离开委托的 gate、底线 4、底线 6 的“基线树”都用这一个 ref（Pi）。
- 改第 11 轮“degraded 时按 FAIL”：普通 `check` 拿不到基线时出 note（A6：没有远端只出 note）；`--require-base` 下 FAIL。委托模式的项目在 CI 里用 `--require-base`，这一句写进 GUIDE 的 profile 一节（Pi）。
- 第 11 轮 Pi 的 §2.7（AD-16 “相对模板”变假）随下面 §5 的改法不再成立：`onboard` 仍与模板比，AD-16、#confirmed、src/onboarding.md:88,90 的“相对模板”保持为真，不改。

## §3 底线 6
- AGENTS.md / CLAUDE.md：仓库根的 ∪ 基线树里已有的（任何目录）；新增的子目录入口不进 P（Pi：services/api/AGENTS.md 已有且有预算，不能被 ignore 掉；vendor/pkg/AGENTS.md 是新文件，不误判）。
- 无 git 时的枚举用一条只跳 `.git`、`node_modules`、`.DS_Store` 与符号链接的 walk，不跳 profile.ignore（现有 walk() 跳 ignore，会空转）（Pi）。
- `.gitignore` 那半只判检查读不到的文件：被 `.gitignore` 命中且不在 `all`（`ls-files --cached --others --exclude-standard`）里的；已入库仍被检查读的不算（Pi）。
- reachable 并集取两侧的有效值（缺省 `^docs/` 也算一侧）（Pi）。

## §4
- `{ base, degraded }` 改为逐项回报：`degraded` 是列表，每项写出是哪个 base（`history.base`、各 `codeToDocs[].base`）与原因；任一项非空 → `--require-base` FAIL。退化同时进 notes，该行打 `note` 不打 `ok`（Pi）。

## §5（换掉第 11 轮的写法，取 agy 的改法加 Pi 的条件）
- `onboard` 的 `relaxations()` 仍与模板比（AD-16 不变）：撤回委托后，agent 名下已合入的放宽回到 pending；没有远端时，未确认的放宽提交后也仍在 pending（agy 第 11 轮两个失败输入）。
- 治理报告与 `baseProfile ?? templateProfile` 比，列出这一批的放宽变化。
- `codeExtensions` 只在有基线时、只报相对基线被删掉的扩展（加扩展是收紧，不报）；不进 `differences()`/pending（Pi：test/onboard.test.mjs:249-262）。
- `core.*` 不进 `differences()`/pending，只在治理报告的“列出、不按基线判”一节（换规范副本）；`update` 不让新项目或升级后的项目多出 pending（Pi：:243-246、:614-619）。
- 验收单第 5 行＝这一批相对基线的放宽变化 ∪ 当前 `onboard` 的 pending（agy）。
- `onboard` 返回加 `recordedLines`，保留 `recorded` 原结构（agy）。

## §6
- 第 3 阶段保留 src/onboarding.md 里的 `docaxioms-allow` 例子块（test/onboard.test.mjs:614-619 从 `onboard --guide` 抠它与 pending 比）；搬走的只是 accept 的步序（Pi）。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
