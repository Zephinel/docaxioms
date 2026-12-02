调研第 17 轮：委托模式定稿确认（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief16.md（第 16 轮稿）、agy-mode16.md、pi-mode16.md（两方第 16 轮答复，都是有条件一致；§3 agy 同意）。下面只列并入两方第 16 轮条件的改动；两方交叉处写了怎样合。请只核对这些改动：同意，或给出会失败的具体输入。

## 有没有基线
- 判路径在不在基线树里：`git rev-parse --verify --quiet <base>:./<path>`，允许退出码 0、1（src/git.mjs:71-73 `commitOf` 的写法）；不用 `cat-file -e`（Pi：路径不在树里时退出码不是 1，会抛错）。
- 基线树里的 docaxioms.json 解析失败、而当前 profile 能解析：只出 note（“比较不了这一批的变化”），不计 degraded，不 FAIL；这一批按“没有基线 profile”处理，不退回模板。取 Pi 的写法、不取 agy 第 16 轮的“计 degraded”：坏 JSON 一旦进了 main，计 degraded 会让此后每个 PR、包括修复它的 PR 都在 `--require-base` 下 FAIL。当前 profile 也坏时已由 profile-invalid 报。
- 基线决策文件在、但解析不出行（表头缺、id 前缀不同）：按空集，不计 degraded（Pi）。

## §2
- 范围写明：基线与当前任一为 delegated，**含进入委托的那一批**（基线 direct、当前 delegated）（Pi）。
- 委托项目里再加一条允许行，要新增（或改回）一条显式写 By 的决定行来收下它；基线已有、本批没动的行只收下它在基线树里已有的那些行。GUIDE 写明这一做法（Pi B2：否则 owner 在旧行落点节里追加的行永久 pending）。读基线行的允许块时，按该行在基线决策表里的 Landing，从基线树取（agy）。
- 没有基线 profile 时：空 By 的存量行照旧算 owner、它们收下的允许行照旧 recorded；缺 By 只进报告（Pi B3 读法一）。必须显式写 `By: owner` 的只有两种：active 且收下 autonomy 允许行的行；把显式写了 `By: owner` 的行标 superseded 的行。把空 By 的行标 superseded 的行不得是 `By: agent`，空 By 放行（agy：存量 5 格表里 `D-2 superseded by D-4` 的旧链不误伤）。
- GUIDE 写明底线 2、3 的放宽在委托下的唯一出路：同一批由 owner 离开委托（`By: owner` 的行，旧委托行标 superseded）后再放宽，或在直管下按 AD-16 确认（Pi B4）。
- 写明 `By: owner` 是声明不是证明（A6）：本地挡不住有意冒充，靠远端审阅与验收单（Pi B5）。

## §3
- “基线已忽略”由 git 在基线检出上判：`git worktree add --detach <临时目录> <base>`，在其中跑 `git check-ignore -q -- <path>`，用完 `worktree remove`；这样基线树的 .gitignore、嵌套与父目录语义、共享的 info/exclude 与 core.excludesFile、基线里已跟踪的文件不算忽略，一次都对（Pi C2、C3：自己按文本匹配会把基线里已跟踪的 legacy/AGENTS.md 当成已忽略）。
- degraded 那一项与 `resolveBase` 已进 notes 的同一个 base 去重（Pi）。

## §5
- “这一批相对基线的放宽变化”改为：`differences(模板, 当前)` 中，canonical 不在 `differences(模板, 基线)` 里的行（agy）。每行的 `template` 恒为模板值，与 pending 同形状、可照抄；收紧到模板值的不出行，收紧但仍宽于模板的出一行新值（AD-16：值变了要重新确认），不会把收紧说成“放宽”（Pi D2）。不再用 `differences(基线, 当前)`（两方：它把基线值写进 template 键，双向比较）。
- `differences()` 补 `autonomy`：只在当前有效值为 delegated 时出 `{"set":"autonomy","now":"delegated"}`（Pi D3，与 §2 已定一致）。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
