调研第 18 轮：委托模式定稿确认（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief17.md（第 17 轮稿）、agy-mode17.md、pi-mode17.md（两方第 17 轮答复，都是有条件一致；agy 对“有没有基线”与 §5 同意，Pi 对 §5 方向同意）。下面只列并入两方第 17 轮条件的改动。请只核对这些改动：同意，或给出会失败的具体输入。

## 有没有基线
- 基线 profile 是否可用按 `usableProfile()` 判（类型错也算不可用），不只看 JSON 能否解析（Pi：`"budgets": "docs"` 会让 differences 抛错）。
- 基线 profile 不可用、而当前 profile 可用：沿 `git log --format=%H <base> -- ./docaxioms.json` 往回找最近一份可用的版本当对照基线，出 note、不计 degraded；一份都没有才只出 note、按没有基线 profile 处理（Pi：否则坏 JSON 进了 main，下一批的放宽被底线 2/4/6/8 全部静默放过）。
- 基线决策文件解析出的行集为空时，“基线已有的行”按 id 在基线文件里字面出现判（Pi：整表规整格式会把全部存量行判成新增）。
- 实现注：`rev-parse --verify --quiet` 退出 1 但 stderr 非空时仍抛错，区分“路径不存在”与对象损坏（agy，src/git.mjs:72 的写法）。

## §2
- 作用域分两套写明：底线（含底线 1）按**当前**有效值判，当前是 delegated 才跑；By 的那套规则按“基线或当前任一为 delegated”判（Pi：否则离开委托那一批底线 2/3 照跑，GUIDE 写的出路自身 FAIL）。
- 底线 2、3 有基线 profile 时对照基线 profile 判“是否进一步放宽”（上限不高于基线、不删；exempt 不新增条目；正则豁免不新设、不改写），没有基线 profile 时对照模板（agy：直管下按 AD-16 放宽过的项目否则进不了委托）。
- 删去第 17 轮“把空 By 的行标 superseded 的行不得是 `By: agent`”（Pi：只罚诚实、放过留空）。只留：取代显式 `By: owner` 的行必须显式写 `By: owner`。
- 基线已有、本批没动的行，在落点节里新出现的允许行不收下时，出一条 note：哪一行、被哪条基线行丢下、改成新增一条写 By 的决定行（Pi）。

## §3
- 排除集＝基线 profile.ignore 的展开 ∪ git 在基线上判为忽略的路径（基线树的 .gitignore、info/exclude、core.excludesFile）（Pi：基线 ignore 了 vendor 的项目否则误报）。
- git 的判定用只读做法，不写 `.git/worktrees`、不检出业务文件（agy：只读沙盒与并发下 worktree add 失败，还会触发 LFS 与钩子）：在仓库外的临时目录里，`GIT_INDEX_FILE=<tmp>/index git read-tree <base>` 载入基线索引（基线已跟踪的不算忽略），只把基线树里的 `.gitignore` 文件写到 `<tmp>/tree`，再 `GIT_INDEX_FILE=<tmp>/index git --work-tree=<tmp>/tree check-ignore -q -- <path>`；路径用仓库根相对（`rev-parse --show-prefix` 拼前缀），目录末尾带 `/`（两方：monorepo 子目录项目）。
- 这一步失败（只读、partial clone 取不到对象等）时按“不排除任何路径”跑并出 note：P 只会变大，只会假红，不静默放行，也不报“error running check”（Pi）。

## §5
- 两侧共用同一个模板对象（`baseline(p).template`），不对基线 profile 再推一次模板（Pi：本批把 decisions.file 搬目录，推出的文档夹变了，两侧 template 键不同）。
- 模板将来若带上 `autonomy` 键，autonomy 的特判不再出（Pi）。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
