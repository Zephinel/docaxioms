已读 `mode-brief16.md`、`mode-brief15.md`、`agy-mode15.md`、`pi-mode15.md`，并对照 `main` 源码（`src/check.mjs`、`src/relaxations.mjs`、`src/git.mjs`）与 `docaxioms-guide-links/research/design/mode-agreed.md` 核对。只读，未改仓库。本机无 shell 工具，git 行为按 `git.mjs` 既有断言与 git 实现推断，未实跑（下面 §有没有基线 第 1 条就卡在这上）。

## 有没有基线

**方向同意，两条要改。**

1. **退出码不是 1，这条按字面写会崩在首次接入 PR 上（具体输入）。** `git cat-file -e <rev>:<path>` 的 `rev:path` 解析失败走 `die()`（`fatal: Not a valid object name`），退出码是 128 一类、不是 1；`git()` 的 `expected=[0,1]` 不接受就抛错 → 存量项目首次接入、`origin/main` 上没有 `docaxioms.json` 时，`check` 直接报 `git cat-file -e ... failed`，正好打爆 agy 想修的那条。（据 cat-file 实现与 `git()` 写法推断，未实跑。）
   - 判据写死成仓库已有的写法：`git rev-parse --verify --quiet <base>:./<path>`，`expected=[0,1]`，静默退出 1（`src/git.mjs:71-73` 的 `commitOf` 就是这么判 ref 的）；或 `git ls-tree --name-only <base> -- ./<path>`，恒 0，空输出＝不在树里。
   - 别留"一类"这种话，实现者会挑到会抛错的那个。
2. **"基线 JSON 坏 → 计 degraded → `--require-base` FAIL"会锁死合并通道（具体输入）。** 某次直推或误合把 `docaxioms.json` 写成坏 JSON 进 main 之后：此后每个 PR 的 merge-base 都坏 → 一項 degraded → 恒 FAIL；**修复 PR 自己也 FAIL**，任何 PR 都合不进来，只剩绕过 required check 直推 main 一条路。
   - 修法：基线坏而**当前树能解析**时只作 note（不计 degraded、不 FAIL，写"比较不了本批变化"）；基线坏且当前也坏才 FAIL。这样"这一批改坏了"照红，"历史上已经坏了"不堵门，也不牺牲 15 轮两方要的"不退回模板"。
3. **其余两条同意**：基线树无 `docaxioms.json` → 首次接入、不计 degraded（agy 失败输入 A/B 收口）；基线树无决策文件 → 基线行集为空、不计 degraded、不抹基线 profile（agy 第 4）。补一句：基线 `decisions.file` 在但表解析不出行（表头缺、id 前缀不同）也按空集走，不退化成 degraded，否则同一支又分两种口径。

## §2

**前三条与实现注同意，四处要补。**

- 同意：scope 提到"基线或当前 autonomy 有效值为 delegated"（agy 失败输入 A、B 收口；`src/relaxations.mjs:119-155` 现在完全不看 By，direct 项目里 5 格行照旧 recorded，与 `check.test.mjs` 的 deepEqual 相容）。**"或"是载荷词**：direct→delegated 的那一批（基线 direct、当前 delegated）必须在 scope 内，否则自开委托正发生在这一批（改 profile 的 `autonomy` + 一条空 By 的 5 格行，direct 下算 owner → recorded → 下一批基线已是 delegated，看不出谁开的）。建议定稿明写"基线与当前任一为 delegated，含进入委托的那一批"。
- 同意：无基线时缺 By 只进报告 + 但 active 且收下 autonomy / 把 owner 行标 superseded 必须 `By: owner`（首存取存量 5 格表不 FAIL）。
- **失败输入 B2（合法操作被永久挂起）**：委托项目里，owner 在一条**基线已有且本批没动**的 active 行落点节里追加第二条允许行（不动行、不改 By —— AD-16 现行做法就是这个）。按"基线行只收下它在基线树里同一块中已有的允许行"，新行没有任何载体收下 → 永久 pending，每次 `check`/`onboard` 都列，验收单第 5 行常驻。修法（选一，建议前者）：GUIDE 改成"委托项目里再放一条允许行＝新增一条 `By: owner` 的决定行"，或允许基线行由当前树的 `By: owner` 收下本批新行 —— 但后者给空 By 基线行开口，和本条初衷相反。
- **模糊两读 B3（输出差别很大）**：无基线（首次接入）的委托项目，存量 5 格行**空 By**："缺 By 只进报告"没说这些行的允许行还算不算 recorded。读法一：空 By 照旧算 owner 名下 recorded，报告只降级；读法二：不算 → 全部条目灌进 pending，验收单第 5 行被存量放宽塞满，而同一项目在 direct 下不塞。必须一句话定死，建议读法一。
- **失败输入 B4（底线的合法需求无合法写法）**：委托项目，owner 说"阶段卡上限提到 80"。按"底线 2、3 覆盖的放宽在 delegated 下谁收下都 FAIL"，`By: owner` 写也 FAIL → agent 卡在永远红。唯一出路是同批离开委托（一条 `{"set":"autonomy","now":"direct"}` 的 `By: owner` 行 + 把基线委托行标 superseded，改宽、再进委托），或直管下按 AD-16 确认。不反对这条牙，但 GUIDE 必须写这条路径，否则实现者只能去改门禁。
- **提醒 B5**：`By: owner` 是声明不是证明（A6），新增行只要写 `By: owner` 就能收下任意允许行、含 `autonomy`。§2 对"新增"的防线实际只剩"必须是显式写出、且能在基线块里 canonical 比到的一行"，挡不住有意冒充 —— §3 已写"本地无法证明作者"，这里补一句承认就够，别让读者当硬锁。
- **实现注同意**：`decisionRows()` 现在只取 `cells[3]`/`cells[4]`（`check.mjs:249-255`），同批加 `cells[5]`（5 格行 `undefined`，容差现成），headerless fallback 分支同样加一格；`relaxations()` 需要的 id→By 与 `recorded:{count,by}` 同时改（`relaxations.mjs:149-150、161-175`），`recorded` 结构不变可做到。

## §3

**两条同意，一条必须换实现路线。**

- 同意：degraded（非首次接入）时底线 6 两半、底线 8、同批规则、不变量 A 只作报告并计一项 degraded（Pi ④ 的无远端 `target/` 每跑必红 与 Pi ⑤ 的 `.venv/` 无处可改同时收口）。补：这一项与 `resolveBase` 已经进 notes 的那条是同一个 base 字符串，按 base 去重（`mode-agreed §4`），别在报告里计两次。
- **失败输入 C2（只按基线 `.gitignore` 文本重实现规则，会静默削弱 P）**：基线 `.gitignore` 写 `legacy/`，而 `legacy/AGENTS.md` 在基线树里**已跟踪**（规则后加、文件仍在库）。git 的判定（`check-ignore` 不带 `--no-index`）不报已跟踪文件；纯规则匹配会把它算成"基线已忽略" → 从 P 里剔除 → 这个活着的入口文件不再受底线 6 保护，agent 只要把父路径放进 `ignore` 就过。所以"按 git 的语义判（父目录取反无效、嵌套分层）"不够，还得带上"已跟踪的不算忽略"。
- **实现路线 C3（这是本条唯一的稳妥做法）**：`git worktree add --detach <mkdtemp> <base>`，然后 `git -C <tmp> check-ignore -q -- <path>`，一次同时满足基线树的 `.gitignore` + 嵌套/父目录语义 + 共享的 `.git/info/exclude` 与 `core.excludesFile` + 不误报已跟踪文件；`finally` 里 `worktree remove`。不想动 `.git` 就用 `git -C root --work-tree=<tmp> check-ignore`（`git()` 只前置 `-C`，`--work-tree` 是可加的全局选项）。改成自己写匹配器，C2 必现，且这里是唯一的 gate 入口。
- 同意"不拿工作树 `.gitignore` 代替"与"本批新增规则不进排除集"，以及本机 exclude 造成本地绿 / CI 红的偏差是设计而非缺陷（CI 仍是硬门禁）—— 这两点我核过没有反例。

## §5

**第 1、2 条同意，第 3 条要加过滤，另有一条漏项。**

- 同意：基线 profile 解析失败归"拿不到基线"一支（与 §有没有基线 第 2 条一并按上面改：基线坏、当前好时只 note）。
- 同意：一行被多条行收下时"任一 agent 即 agent 名下"。`recorded()` 已是 `canonical → Set(ids)`（`relaxations.mjs:149-150`），加一层 By 后"任一"是免费的最严默认，不会与"agent 名下"其它规则打架。
- **失败输入 D2（验收单会对 owner 说反话）**：`differences(基线, 当前)`（`relaxations.mjs:69`）是**双向**比较，不是"放宽"比较。输入：基线 profile `card.maxLines: 200`，本批收紧到 45 → 出 `{"set":"card.maxLines","template":200,"now":45}`；`entries`/`pathPrefixes` 删一项、`reachable` 收窄、`log` 改名、`decisions.file` 搬目录，同样出行。这些行会进验收单第 5 行"我放宽了哪些检查"，说的正好相反。修法：基线部分只取**同时是相对模板的放宽**的行（键用 `(set, files, now)`、忽略 `template`，与 `differences(模板, 当前)` 求交；收紧行必不在后者里），或者干脆取"本批新增/改回的、生效中的 recordedLines ∩ differences(基线, 当前)"。
- **漏项 D3**：`differences()` 目前**没有 `autonomy` 这个 set**（`relaxations.mjs:69-108` 列全了各族，没有它），而 `mode-agreed §2` 与本章第 2、3 条都靠它把 `{"set":"autonomy","now":"delegated"}` 当 pending / 本批变化列出来。不补，进委托与离开委托都不会出现在 pending 和第 5 行。

结论：有条件一致（条件：① 基线存在性用 `git rev-parse --verify --quiet <base>:./<path>`（`expected=[0,1]`）或 `git ls-tree`，不写 `cat-file -e … 允许退出码 1`，那写法在"路径不在树里"时抛错；② 基线 profile 坏、当前树能解析时只作 note 不计 degraded，否则坏 JSON 进 main 后所有 PR（含修复 PR）永久红；③ §2 允许基线行只收基线树已有行时，必须另写清"追加第二条允许行＝新增一条 `By: owner` 决定行"，否则 owner 的合法操作永久挂 pending；④ 无基线时空 By 的存量行仍算 owner 名下 recorded，"分不出新旧"只降级为报告，避免第 5 行被存量条目灌满；⑤ GUIDE 写明 delegated 下底线 2/3 的放宽唯一出路（同批离开委托再放宽，或直管下 AD-16 确认）；⑥ §3 的"基线已忽略"必须在基线检出上由 git 判定（`worktree add` + `check-ignore`，或 `--work-tree`），不能按 `.gitignore` 文本自算，否则基线里已跟踪的 `legacy/AGENTS.md` 会被当成已忽略而移出 P；⑦ 验收单第 5 行的基线部分只收同时相对模板为放宽的行，`differences(基线, 当前)` 单独用会把收紧写成放宽；⑧ `differences()` 补 `autonomy` 这一 set，否则进出委托不进 pending 与第 5 行）
