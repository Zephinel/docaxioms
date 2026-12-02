已读 `mode-brief18.md`、`mode-brief17.md`、`agy-mode17.md`、`pi-mode17.md`，并对照 main 源码核对：`src/git.mjs`（`options()`/`LOCAL`、`commitOf`）、`src/profile.mjs`（`SCHEMA`、`KINDS`、`usableProfile`）、`src/relaxations.mjs`（`baseline()`、`difference()/allowed()`、`looserCaps`、`differences`、`recorded`）。只读，未改任何文件。注意：仓库里没有 `research/design/mode-agreed.md`（`find` 无结果），底线 1–8 原句只能按 brief 转述判断。

## 有没有基线

- **`usableProfile()` 判可用（类型错也算不可用）：同意**。已核实：`SCHEMA.budgets` 是 `[{...}]`，`{"budgets":"docs"}` 在 `validate` 里走“must be a list”分支，drop 整个 `budgets` 键；`card.maxLines:"80"` 只 drop 该键。所以 `usableProfile` 之后 `differences` 的 `(now.budgets ?? []).filter` 不会再抛。
- **沿 `git log --format=%H <base> -- ./docaxioms.json` 回退：方向同意，但这样写会失败两点**：
  - 失败输入：某历史版本已删掉该文件（`git show <rev>:./docaxioms.json` 退出 1）。若循环按“非 0 即抛”（`git()` 默认 `expected=[0]`）→ 整次 `check` 崩，不是回退。必须写成 `commitOf` 那套（`expected=[0,1]`，stderr 非空才抛），并逐版本 `try` 跳过“路径不在树里”。
  - 失败输入：`{"core":{"dir":"docaxioms"}}` 或 `{"card":"80"}` 这种“只剩一个合法键”的坏基线，`usableProfile` 返回的不是 `undefined` → 不回退，于是“可用基线”里 §2/§5 要比较的键全缺（下一步见 §2、§5 的条件）。建议回退判据收成“`usableProfile` 非 undefined 且要比较的键存在”，或至少对缺失键定判法。
- **基线行集为空时按 id 字面出现判：方向同意，但要写清范围**。字面 id 只能恢复“这行算不算基线已有”，**落点节/允许块仍要从基线树取**；否则实现者会退化成“文件里出现过 `D-12` 就算”，把散文或旧链里的 `D-12` 也算基线行。
- **`rev-parse --verify --quiet` 退出 1 但 stderr 非空仍抛：同意**（与 `commitOf` 完全一致）。

## §2

- **两套作用域（底线按当前值、By 按“任一为 delegated”）：同意**。据此复核 agy 第 17 轮的死锁已解开：离开委托那批 current=direct → 底线不跑；下一批回 delegated 时基线已含新值 → 底线 2/3 不判为“进一步放宽”。
- **底线 2、3 有基线时对照基线：同意，但参照物缺失未定，两个方向都能错**：
  - 失败输入（静默放行）：基线 `docaxioms.json` 是 `{"card":"x"}`（card 被 drop），下一批 delegated 把 `card.maxLines` 改 5000。若“上限不高于基线”写成“基线无上限 → 放行”→ 绿，且不属任何 note。
  - 失败输入（永久红）：同一基线，若写成“基线缺 → 视为 0”→ 任何 `maxLines` 都 FAIL，该分支进不了委托。必须写明：基线该键缺失/被丢弃时按**模板值**判并出 note。
  - 失败输入（挡合法收紧）：基线 `pathExempt: "^legacy/(a|b)/"`，本批收窄为 `"^legacy/a/"` → “不改写”判 FAIL，比基线更严也被拒。不静默，但要写明是有意保守（等价改写无法判定），否则会被当缺陷反复报。
- **删掉“空 By 行标 superseded 不得是 `By: agent`”：同意（只罚诚实成立）**，但剩下一条不对称要写进“已知边界”：空 By 行“算 owner”用于收行，却不算“显式 `By: owner`”用于取代保护。
  - 具体输入：存量 `D-2` active、By 空、收着 owner 确认过的 `{"set":"budgets.exempt",...}`；agent 提 `D-9`（`By: agent`）并把 `D-2` 标 `superseded by D-9` → 全绿，豁免被静默继承。修法（不改“只罚诚实”）：写明“被 superseded 的行收下的允许行不再计 recorded”，或接受它并写进 A6 边界。
- **基线已有、本批未动的行只出 note：同意**。补一句：第 17 轮定的“按该行在基线决策表里的 Landing，从**基线树**取”在 18 稿里没再出现，别丢。

## §3

- **排除集＝基线 `profile.ignore` 展开 ∪ git 在基线上判忽略：方向同意；但 `info/exclude` 与 `core.excludesFile` 两条要删或钉死**。
  - 失败输入（静默放行，且机器相关）：审查机 `~/.config/git/ignore` 或 `.git/info/exclude` 里有 `docs/`（本地生成目录很常见）→ 基线判 `docs/**` 全忽略 → 底线 6“ignore 不得命中 P”在本机永远绿、CI 上红。这两处不在基线树里，属本机状态，违反“同一提交同一结果”。
  - 修法：只认基线树里的 `.gitignore`，加 `-c core.excludesFile=/dev/null`（或固定空文件）；`info/exclude` 无开关可关，须写明它仍生效，或改用临时 `GIT_DIR`+`GIT_ALTERNATE_OBJECT_DIRECTORIES` 规避。这一条比失败分支更重要：失败分支“P 变大只假红”，而多排除是“P 变小静默放行”，两者方向相反。
- **只读做法（`read-tree` + 临时 index + 只写 `.gitignore` 到 `<tmp>/tree` + `check-ignore` + `show-prefix` 前缀 + 目录带 `/`）：同意，但两个具体失败输入**：
  - **`src/git.mjs:5-12` 的 `LOCAL` 里有 `GIT_INDEX_FILE`，`options()` 里 `delete env[name]`**。用现有 `git()` 助手跑 `GIT_INDEX_FILE=<tmp>/index git read-tree <base>` 时该变量被静默丢掉 → `read-tree` 写进**仓库真正的 `.git/index`**（只读检查破坏用户暂存区），随后 `check-ignore` 也按真实索引判（暂存了 `vendor/x` 就判“已跟踪不算忽略”）。第 17 轮提过“`src/git.mjs:18` 放行 `GIT_INDEX_FILE`”，18 稿没带，必须写回。
  - **同一个 `<tmp>/index` 复用给多个 base**：第二次 `read-tree` 与残留条目冲突/合并 → 结果取决于上一个 base。每个 base 新建独立 index 文件。
- **该步失败按“不排除任何路径”+note：同意**（P 变大，只假红，不静默放行）。

## §5

- **两侧共用同一个模板对象（`baseline(p).template`）：同意**（`baseline()` 只返回 `template`，别再对基线跑一次 `templateProfile`）。
- **`differences(模板,当前)` 减掉 `canonical` 已在 `differences(模板,基线)` 的行：同意，但两个具体输入**：
  - **文案不符**：基线 120 → 本批 90（收紧，仍宽于模板 45）→ 出新行 `{45,90}`，却落在“这一批相对基线的**放宽**变化”里，被写成放宽。AD-16 要重确认成立，但称呼要改成“相对基线需重新确认的变化行”，或对 `now < base` 的行换文案。
  - **基线该 set 被 drop 时**：基线侧出 `{45, null}`，当前侧 `{45,120}`，canonical 不同 → 每批都出“放宽”行（红，不静默）。与 §2 的参照物缺失同源，一并修。
- **`differences()` 补 `autonomy`（仅当前 delegated 出 `{"set":"autonomy","now":"delegated"}`）：同意，但缺前置项，今天实现会直接红**。
  - 具体输入：`docaxioms.json` 写 `"autonomy":"delegated"` → `SCHEMA` 里没有该键 → `profileProblems` 报 `autonomy is not a key docaxioms knows`，`usableProfile` 把它删掉 → `differences` 看不到 delegated，`check` 退出 1。必须在同批给 `SCHEMA`（和 `KINDS`）加 `autonomy`，18 稿只写了“模板将来若带上 autonomy 键”。
  - 另需写明 `onboard` 能打印这一行（`recorded()` 只按 `typeof line?.set === "string"` 认，形状没问题；但 `pending` 只打印 `JSON.stringify`，要确认模板里的行能原样抄）。

## 其它（不影响逐节表态，但实现时会被踩）

- 底线 1 按当前有效值、离开委托那批不跑底线 1：无异议，但要在正文点明“那批连对象都没有”，否则实现者会去申请一个不存在的基线对象。
- `recorded()` 现在把 `moving` 文档与不在 `currentDocs` 的落点直接 `continue`（`src/relaxations.mjs:128-131`），§2 的“改成新增一条写 `By` 的决定行”note 必须在 `continue` 之前判断，否则同样静默丢下。

结论：有条件一致（条件：① §1 的历史回退循环必须容忍 `<rev>:./docaxioms.json` 路径不存在（`expected=[0,1]`、stderr 空即跳过），且“可用”判据要排除只剩合法键的坏基线；② §2/§5 要定“基线对应键缺失或被 `usableProfile` 丢弃”时的判法（按模板值 + note），否则要么静默放行要么永久红；③ §2 正文写明“被 superseded 的行收下的允许行不再计 recorded”或把它列为 A6 已知边界，补回“按基线 Landing 从基线树取”；④ §3 排除集不得含本机 `~/.config/git/ignore` 与 `.git/info/exclude`（只认基线树 `.gitignore`，加 `-c core.excludesFile=/dev/null`），并写回“`src/git.mjs` 的 `LOCAL` 会删掉 `GIT_INDEX_FILE`、须为内部只读调用放行”，每个 base 用独立临时 index；⑤ §5 把“本批放宽变化”改称“需重新确认的变化行”（收紧但仍宽于模板的会被误称放宽）；⑥ `autonomy` 必须先加进 `src/profile.mjs` 的 `SCHEMA`，否则该键被 drop 且报 profile-invalid）
