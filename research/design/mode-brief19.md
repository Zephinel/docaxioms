调研第 19 轮：委托模式定稿确认（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief18.md（第 18 轮稿）、agy-mode18.md、pi-mode18.md（两方第 18 轮答复，都是有条件一致；agy 对 §3、§5 同意）。合并全文在 /Users/rexxin/Development/docaxioms-guide-links/research/design/mode-agreed.md（另一个工作树，Pi 第 18 轮在 main 里没找到它；本轮改动会写进去）。下面只列并入两方第 18 轮条件的改动。请只核对这些改动：同意，或给出会失败的具体输入。

## 有没有基线
- 某次提交的 docaxioms.json “可用”＝能解析、是对象、且 `profileProblems()` 为空（agy：`usableProfile()` 对坏键只删键、仍返回对象，`{"autonomy":"delegated","budgets":"docs"}` 会被当可用并丢掉 budgets 的底线锁；Pi：只剩一个合法键的坏基线同理）。
- 回退循环：沿 `git log --format=%H <base> -- ./docaxioms.json` 逐版本取，路径不在树里（某版本删过该文件）按 `commitOf` 的写法（退出码 0、1，stderr 空即跳过）跳过，不抛（Pi）。
- id 字面出现只用来认“这一行是基线已有的”，用 `\b<id>\b`；落点节与允许块仍按该行在基线决策表里的 Landing 从基线树取（两方；补回第 17 轮这句）。
- 基线 profile 里某个键缺失（未设或被删）时，底线 2、3 与 §5 对这个键按模板值判，并出 note（Pi：否则要么静默放行、要么永久红）。

## §2
- 取代基线已有的行：有基线 profile 时，基线里空 By 的旧行算 owner 行，本批把它标 superseded 的行必须显式写 `By: owner`（agy：否则 agent 能推翻直管期全部存量 owner 决定）；没有基线 profile 时，只有取代显式 `By: owner` 的行才要求显式 `By: owner`（第 18 轮删去的那半句只在这一支删）。
- 被标 superseded 的行收下的允许行不再计 recorded（AD-16 现行规则：superseded 的行不算），回到 pending；GUIDE 点明这一点（Pi：agent 推翻一条空 By 的存量行，那行收着的豁免不会被静默继承）。
- 底线 2、3 的“正则豁免不新设、不改写”是有意保守：把正则改窄也算改写，会 FAIL，要放宽或改写走 §2 的出路（同批离开委托，或直管下 AD-16）（Pi）。
- 离开委托那一批当前值是 direct，底线（含底线 1）不跑，也不去取委托对象（Pi）。
- 实现注：`recorded()` 在跳过 moving 文档、不在 currentDocs 的落点之前，先判“基线行丢下的新允许行”那条 note（src/relaxations.mjs:128-131）（Pi）。

## §3
- 换掉第 18 轮的排除集：只认**基线树里的** .gitignore 与基线 profile.ignore，不认本机的 `.git/info/exclude` 与 `core.excludesFile`（Pi：本机规则会让 P 变小、本地静默放行、同一提交不同机器结果不同；本地 exclude 里的目录要进排除集，就写进 .gitignore）。这一条推翻第 16 轮“认 info/exclude 与 core.excludesFile”。
- 判定的做法：在仓库外的临时目录建一个临时 GIT_DIR（借 alternates 读仓库的对象，`GIT_ALTERNATE_OBJECT_DIRECTORIES` 或 objects/info/alternates），每个 base 一个新 index，`read-tree <base>`，工作树只放基线树里的 .gitignore 文件，`-c core.excludesFile=/dev/null` 跑 `check-ignore -q`；路径用仓库根相对（show-prefix 前缀），目录末尾带 `/`。src/git.mjs 的 `LOCAL` 会删掉 `GIT_INDEX_FILE`、`GIT_DIR` 一类变量，这类内部只读调用要显式放行（两方）。不碰仓库的 `.git/index`、`.git/worktrees`。失败时照第 18 轮：不排除任何路径，出 note。

## §5
- “这一批相对基线的放宽变化”改称“这一批需要重新确认的变化”：收紧但仍宽于模板的值也出一行（AD-16：值变了要重新确认），不叫“放宽”（Pi）。验收单第 5 行标题相应写成“我放宽或改动了哪些检查”。
- `autonomy` 的前提再写一遍：同一批给 src/profile.mjs 的 SCHEMA（与 KINDS）加 `autonomy`，否则它被当未知键报 profile-invalid 并被删掉（Pi；§0 已定，这里是落地顺序）。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
