读了 `mode-brief17.md`、`mode-brief16.md`、`agy-mode16.md`、`pi-mode16.md`，并核对 `src/relaxations.mjs`、`src/git.mjs`、`src/check.mjs`、`research/design/mode-agreed.md`（底线原句）。只读。本机无 shell，git 退出码按 `commitOf` 既有写法与 git 文档推断，未实跑。

## 有没有基线

- **`git rev-parse --verify --quiet <base>:./<path>`、只认 0/1：同意**。核过 `src/git.mjs:70-75`：同一函数已这么判 ref，`./` 靠 `-C root` 落在项目根，正好是“项目根相对化”。这是全设计唯一的“在不在树里”探针，配一个 seeded fault 测试（路径不在树里返回 1、不抛）。
- **基线 JSON 坏了只 note、不计 degraded：同意方向，但留一个静默放行的窗口**。具体输入：main 的 `docaxioms.json` 被直推成 `{"card": {"maxLines": 45,}}`；下一批把 `card.maxLines` 改 200、`ignore` 加 `docs/legacy` → 基线 profile 不可用，底线 2/4/6/8 与同批规则全按“没有基线”只报告 → `--require-base` 绿，只剩一行“比较不了这一批的变化”。
  修法不改“不锁门”这条：基线不可用时按 `git log --format=%H <base> -- docaxioms.json` 回退到最近一份能解析的版本当对照基线（照旧出 note、不计 degraded）；一份都没有才退成 note-only。这样坏 JSON 既能被修，也放行不了放宽。
- **基线的“可用”必须按 `usableProfile()` 判，不是只 `JSON.parse`**。具体输入：main 里是 `"budgets": "docs"`（JSON 合法、类型错）→ `differences(模板, 基线)` 进 `looserBudgets`，`(now.budgets ?? []).filter` 对字符串抛 TypeError → `check` 报“error running check”，每个 PR 硬红——和上一轮要避免的锁同形。sanitize 后为 undefined 才走 note 支。
- **基线决策文件解析不出行按空集：判据同意，但和 §2 合起来会误杀**。具体输入：基线 `decisions.md` 的表被改过格式（行写成 `|D-1|` 无空格、或整表包在 HTML 注释里）→ 基线行集为空；本批把表规整成 GFM → 每行都被当“新增”，空 By 的存量行全 FAIL。“基线已有”要按基线文件里 id 字面出现（`\bD-12\b`）判，不按解析出的行判。

## §2

- **范围含“进入委托的那一批”：同意**。direct→delegated 那批正是自开委托发生处。补明两句作用域（见 §2 第四条）：底线看当前有效值，By 规则看“任一为 delegated”。
- **追加允许行→新增 By 行；基线未动行只收基线树已有行、按基线 Landing 取：同意**。agy 的“按基线 Landing 取”是必要的：本批搬了落点文档并改了链接目标时，按当前 Landing 会取到新节。补一条可用性缺陷：`recorded()` 现在把这行静默丢下，输出只有一行 JSON；owner 照旧在旧行落点节追加 → 永久 pending 且不知为何。要给 note：哪一行、被哪条基线行丢下、改成新增 By 行。
- **没有基线 profile 那一支（空 By 算 owner、缺 By 只报告）：同意；“把空 By 的行标 superseded 的行不得是 `By: agent`”要删**。具体输入：存量 5 格链 `D-2` active 空 By；agent 正当推翻，新行写 `By: agent (D-1)`、`D-2` 标 `superseded by D-9` → FAIL；同一改动把 By 留空 → 过。这半条只罚诚实、放过留空（空 By 的归属本来就不可知，A6 已承认）。只留“取代显式 `By: owner` 的行必须显式 `By: owner`”。
- **GUIDE 写底线 2/3 的出路：同意，但和 §2 的范围打架**。具体输入：出路是“同一批离开委托后再放宽”；若实现者按 §2 全文的范围（基线或当前任一 delegated）跑底线，这一批基线仍是 delegated → 底线 2/3 照跑 → 放宽 FAIL，GUIDE 写的唯一出路自身不通。要明写：底线（含底线 1）按当前有效值判，离开委托那一批不跑底线 1（那时连对象都没有）；只有 By 那套按“任一为 delegated”判。
- **`By` 是声明不是证明：同意**。

## §3

- **在基线检出上让 git 判“基线已忽略”：同意路线**（纯文本自算会把基线里已跟踪的 `legacy/AGENTS.md` 当成已忽略，移出 P）。四条实现条件，各有具体输入：
  1. **排除集漏了基线 `profile.ignore`**。mode-agreed 底线 6 原句是“不含基线 profile 已经 ignore 的路径下的”，这条把判据换成了 git 语义。输入：基线 `"ignore": ["vendor"]`（owner 早先确认的放宽）、`vendor/AGENTS.md` 在树里但没进 `.gitignore` → P 收它 → 本批 ignore 仍含 vendor → “ignore 不得命中 P” FAIL。排除集＝基线 profile.ignore 的展开 ∪ 基线 `.gitignore` ∪ `info/exclude` ∪ `core.excludesFile`。
  2. **临时检出必须在仓库外**。`worktree add` 到仓库根下，会被底线 6 的 `ls-files --cached --others --exclude-standard` 当成几千个未跟踪文件收进枚举、还可能命中 reachable。
  3. **失败方向要保守**。`worktree add`/checkout 失败（`.git` 只读、partial clone 取不到 blob、base 只有 tree）时别静默当“没被忽略”，也别硬报错（那是“error running check”，另一个锁）：按“不排除任何路径”跑（P 变大，只会假红）加 note。
  4. **路径是仓库根相对不是项目根相对**。`git()` 只前置 `-C`；项目在子目录时 `-C <tmp> check-ignore -- docs/x` 查的是仓库根的 `docs/x`。用 `--show-prefix` 拼成仓库根相对路径。
- **与 `resolveBase` 已进 notes 的那一项按同一 base 去重：同意**。

## §5

- **`differences(模板,当前)` 减掉 `canonical` 已在 `differences(模板,基线)` 的行：同意**。核过 `relaxations.mjs:16` 的 `difference(set, template, now)` 把第一个参数写进 `template` 键，`allowed()` 那几族本就没有 `template` 键，两侧同形；`entries` 的 `{template:null}` 与 `budgets` 聚合行也照此，可照抄进确认块。两条实现约束：
  1. **两侧共用同一个模板对象**（取 `baseline(p).template`，不要对基线 profile 再跑 `baseline()`）。输入：本批把 `decisions.file` 搬到 `guides/`，推断出的文档夹从 `docs` 变 `guides`，`templateProfile` 把模板里所有 `docs/...` 与 reachable 都换掉 → 同一行两侧 `template` 键不同、canonical 不同 → 根本没变的预算行全进“本批放宽”。
  2. 收紧的行：90→80 出 `{45,80}` 新行、80→80 被滤掉、80→45 不出行，我核过 `looserCaps`/`scope` 都这么走，与 AD-16 一致。
- **`differences()` 补 `autonomy`（仅当当前有效值 delegated 出 `{"set":"autonomy","now":"delegated"}`）：同意**。形状核过：`allowed()` 无 `template` 键，`recorded()` 按 `canonical()` 认块里同一行，pending 可照抄。补两条：模板将来若带上 `autonomy` 键，这条特判不得再出；同一版 profile schema 要接受该键（mode-agreed §0 已写）。

结论：有条件一致（条件：① 基线 profile 按 `usableProfile()` 判可用，不可用时回退到最近一份可解析的历史版本当对照基线，别只在“解析失败”时退成 note-only，否则坏 JSON 进 main 后底线 2/4/6/8 全静默放行、类型错的基线还会直接抛错；② 基线行集为空时按基线文件里 id 字面出现判“已有”，否则整表规整会被判成全部新增；③ 删“把空 By 的行标 superseded 的行不得是 `By: agent`”，它只罚诚实、放过留空；④ 明写底线按当前有效值判、By 规则按“任一为 delegated”判，否则 GUIDE 写的离开委托出路自身 FAIL；⑤ §3 排除集并上基线 `profile.ignore`，临时检出放仓库外，检出失败按不排除任何路径降级，`check-ignore` 用仓库根相对路径；⑥ §5 两侧共用同一个模板对象）
