调研第 15 轮：委托模式定稿确认（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief14.md（第 14 轮稿）、agy-mode14.md、pi-mode14.md（两方第 14 轮答复，都是有条件一致，§0、§4 都同意）。下面只列并入两方第 14 轮条件的改动；两方交叉处写了怎样合。请只核对这些改动：同意，或给出会失败的具体输入。

## 有没有基线（§2、§3、§5 共用一个口径，合两方）
- 拿不到基线（degraded）：`resolveBase` 的 `degraded` 非空，含无 git、零提交、缺远端或浅克隆而退回 HEAD 的情况——退回的 HEAD 不当基线用（agy）；基线 profile 解析失败、或 `git show` 取不到基线决策文件，也按“没有基线 profile”退化并计一项 degraded，不抛错（Pi）。
- 有基线且基线树里有 docaxioms.json：基线 profile。
- 有基线但基线树里没有 docaxioms.json：首次接入，对照模板。

## §0
- 补一句：本仓库日后若加 `core.dir: "core"`，`core.files` 的键同时去掉 `core/` 前缀（Pi）。

## §2
- 换掉第 14 轮的“任何时候都必须显式写 `By: owner`”：**新增或改回的**决定行里，凡收下 autonomy 允许行、收下作 owner 批准用的 `docaxioms-allow` 行（底线 2、3 等）、或把 owner 决定标 superseded 的，必须显式写 `By: owner`；在委托项目里（任一侧有效值为 delegated），这条在首次接入、无基线时同样生效（agy：首次接入用空 By 的新行收下底线 2–3 的放宽）。基线已有的旧行不判（Pi：历史行 `superseded by D-5` 的 autonomy 行）。
- By 列在直管项目里可选；委托项目新增的行必须写；空 By 只对基线已有的行算 owner（Pi）。
- “不产生任何新发现”只指 5 格或空 By 的行；直管项目里出现 By 为 agent 的行，读时 gate 照样报（Pi）。

## §3
- `.gitignore` 那半用不带 `--no-index` 的 `git check-ignore -q -- <path>`（只对磁盘上现存的候选路径调，src/git.mjs:58 的写法）或 `git ls-files -o -i --exclude-standard`；两者都不报已跟踪的文件（两方）。
- 入口文件枚举的排除集：基线 profile.ignore 已排除的路径 ∪ 按**基线树里的** `.gitignore` 规则已忽略的路径（agy：`.venv/`、`target/` 只写在 .gitignore 里的项目）。本批改了 .gitignore 的，新加的规则不进排除集（新建 svc/AGENTS.md 再把 svc/ 写进 .gitignore 仍被挡）。walk 不进被排除的目录（Pi：target/ 十万文件的开销）。不取 Pi 的“git 现在忽略且基线树没有跟踪文件”：新目录 svc/ 在基线树里也没有跟踪文件，会被放过。
- 首次接入的豁免对底线 6 的两半同时生效：入口文件一半与“ignore（含 .gitignore）不得命中 P”一半，都只作报告（Pi：.gitignore 里写着 AGENTS.md 的首次接入）。

## §4
- `--require-base` 只看能不能核对，不看检查是 gate 还是 aid：aid（如 codeToDocs）的 degraded 也计入（Pi）。

## §5
- 验收单第 5 行的过滤改为：与 `relaxations().pending` 同形状的行（`difference()`、`allowed()` 产出的行，能照抄进确认块），不用“带 template 键”（两方：`allowed()` 的 ignore、autonomy 等行本来没有 template 键）。
- 无基线时那一支要知道“行 → 收下它的决定 id 与该行的 By”：`relaxations()` 的新输出（与 `recordedLines` 同一次新增）带上这层对应；`recorded` 结构不变（Pi）。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
