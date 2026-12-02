读了 `mode-brief14.md`、`agy-mode14.md`、`pi-mode14.md`，并对照 `main` 源码与 `mode-agreed.md` 核对（只读，未改仓库）。下面只答第 15 轮并入的改动。

核对过的事实：`check.mjs:379` `const at = (file) => (dir ? \`${dir}/${file}\` : file)`，`check.mjs:403` 的 `extra` 同按 `dir` 前缀取键；`manage.mjs:78` 的 `coreRecord` 写的是裸文件名；`check.mjs:815` 是 `git show ${base}:./${file}`；`git.mjs:58` 已是 `check-ignore -q --`；`relaxations.mjs:18` `allowed()` 无 `template` 键、`:167-172` 返回 `{count, by}`；`check.mjs:834-837` codeToDocs 是 `level: "aid"`，`:855-858` 只把 `degraded` 汇进 notes；`templates/docs/decisions.md` 只有表头、无行。（本机无 shell 工具，git 行为按文档与本仓库既有断言，未实跑。）

## §0 同意
- 加 `core.dir: "core"` 而不换键，`at()` 拼成 `core/core/AXIOMS.lock.md` → `file-unreadable`；`extra` 那一行还会同时把它报成 `core-extra`。`update` 走 `coreRecord` 会自己重写裸键，所以这句是"改 profile 那一刻"的约束，写对。
- `core.version` 与 `package.json` 同提交同值：`check.mjs:380-381` 直接拿 `PACKAGE_VERSION` 比。表头 6 格 + 5 格行在 AST 里确为 `cells[5] === undefined`（本仓库多处 5 格追加的测试正是靠这条容差），成立。

## §2 有条件同意
后三条方向同意（"任一侧 delegated"统领、直管项目 5 格/空 By 不产生新发现、直管项目里 `By: agent` 的行读时 gate 照报）。四处具体输入：

1. **"基线已有的旧行不判" + "空 By 对基线行算 owner" 让基线行变成新的绕过口**（agy 那条只堵了新增行）：
   - 失败输入：委托项目基线有 `| D-3 | Caps | Card 45 | active | [card](NOW.md#card) |`（空 By）。本批 agent 不动 `docs/decisions.md` 一个字，只在 `NOW.md` 的 `## card` 节后加一行 `{"set":"autonomy","now":"delegated"}`、正文补 `(D-3)`。D-3 是基线行 → 不判；空 By 对基线行算 owner → **底线 1** 认它是 owner 的 autonomy 决定行，项目在自己给自己开的委托下运行。同一位置换 `{"set":"card.maxLines","template":45,"now":200}` 绕过底线 2，换 `{"set":"pathExempt","now":".*"}` 绕过底线 3。
   - 缓解不够：`differences(基线 profile, 当前 profile)` 会把它列进验收单第 5 行，owner 读得到；但 gate 不挡，而底线 1 的存在理由就是挡这个。
   - 修法一句：**新增的允许行只能由新增或改回、且显式写 `By: owner` 的行收下；基线行只收下它自己在基线树里已有的那几行**（读 `<base>:./<落点文档>` 同一块按 `canonical()` 比）。这条同时覆盖 agy 的新增行例，首次接入无基线时再落回"收下允许行的行必须写 `By: owner`"。
2. **"空 By 只对基线已有的行算 owner"与"直管项目 By 列可选"打架**：
   - 失败输入：直管项目（两侧 `direct`），有基线，5 列表格；owner 按 GUIDE 追加 `| D-2 | Card | Larger | active | [here](docs/README.md#card) |`，其落点节写 `{"set":"ignore","now":"vendor"}`。按全局读法，这条新行不是基线行 → 空 By 不算 owner → 行不 recorded → 每次 `check` 都列它为待确认，而列本身又"可选"，owner 无正确写法可写。
   - 修法：这句限定在委托项目（"委托项目里空 By 只对基线已有的行算 owner；直管项目空 By 一律算 owner"）。
3. **"收下作 owner 批准用的 `docaxioms-allow` 行（底线 2、3 等）"没有可判定义，"等"可被判成任意行**：
   - 失败输入：委托项目里 agent 行 `By: agent (D-1)` 收下 `{"set":"ignore","now":"vendor"}`（正当的 agent 放宽：撤回委托后回 pending、进第 5 行、受同批规则）。若工具按"任何 recorded 行"判 → 这条直接 FAIL，和已定的"agent 名下的放宽"矛盾。
   - 修法：把"等"换成名单，即底线 2、3 覆盖的 set：`card.maxLines`、`card.maxChars`、`budgets.*`（含 `budgets.exempt`）、`pathExempt`、`codeDocExempt`、`decisions.citeExempt`、`garden.exempt`；这些放宽只认 `By: owner` 的行，其余（`ignore`、`gonePaths`、`entries`、`pathPrefixes`、`reachable`、`log`、`autonomy`）仍可由 agent 行收下。
4. **无基线时"委托项目新增的行必须写 By"无法评，会把首次接入判红**：
   - 失败输入：委托项目首次接入（`origin/main` 上没有 `docaxioms.json`），表里 20 条存量 5 格行（无 `By`、无 `docaxioms-allow` 块）。没有基线就分不出"新增"→ 若按"全是新行"执行 → 20 条 FAIL，接入做不完。
   - 修法：写明无基线时"新增行缺 `By`"只进报告，只有收下允许行、及把 owner 行标 superseded 的行硬判。

## §3 有条件同意
同意的部分：`check-ignore` 不带 `--no-index`（`git.mjs:58` 已是此写法；文档上默认不看已跟踪文件，`ls-files -o -i --exclude-standard` 同理，两方一致）；walk 不进排除目录；不取 Pi 的"git 现在忽略且基线树没有跟踪文件"（`svc/` 在基线树里本来也没有跟踪文件，会被放过，判断对）；本批新规则不进排除集；首次接入豁免对两半同时生效（否则 `.gitignore` 里写 `AGENTS.md` 的首次接入必然 FAIL）。三处：

1. **degraded 不是首次接入，底线 6 在新口径下没定义**：
   - 失败输入：委托的 Rust 项目无远端（`resolveBase` 退 `HEAD`、`degraded` 非空）→ 按新口径是"拿不到基线"而不是"首次接入"，排除集为空。`target/` 只在 `.gitignore`，第三方 crate 里带 `AGENTS.md` → 进 P，`.gitignore` 命中且检查读不到 → 每跑必 FAIL，唯一解法是让 owner 去 `profile.ignore` 再放宽一次。反过来若整条底线 6 降为报告，则同一项目里"新建 `svc/AGENTS.md` + 把 `svc/` 写进 `.gitignore`"在无远端项目里静默放行。
   - 修法：一句写明 **degraded 时底线 6 两半都只作报告、并计一项 `degraded`**（与 round-13 "无 git 时这一半只作报告"一致）；顺手把底线 8、同批规则、不变量 A 在 degraded 下的处理也归到这句（现在只写了"首次接入"）。
2. **自己匹配基线 `.gitignore` 必须用 git 的语义，不能近似**：
   - 失败输入：基线 `.gitignore` 写 `vendor/` 与 `!vendor/AGENTS.md`。git 判 `vendor/AGENTS.md` 仍被忽略（父目录被排除后取反无效，git 不下潜）；picomatch 式"最后一条匹配的规则胜"会判成不忽略 → 该路径留在 P → `.gitignore` 半 `git check-ignore` 返回命中且检查读不到 → 误 FAIL。
   - 修法：写成"按 git 的 .gitignore 判定（父目录被排除时取反无效、嵌套 `.gitignore` 分层）"，实现上要么自带 git 语义匹配器，要么临时 worktree 检出基线再跑 `git check-ignore`；不能拿工作树上的 `.gitignore` 代替（否则本批新加的 `svc/` 规则进排除集，逃逸照旧）。
3. **只读树里的 `.gitignore` 漏了 `.git/info/exclude` 与 `core.excludesFile`**：
   - 失败输入：`.venv/` 只写在本机 `.git/info/exclude`（不入库）；第三方包自带 `site-packages/x/AGENTS.md` → 排除集不含 `.venv` → 底线 6 在委托项目里每跑必 FAIL，而仓库里没有任何地方可改。
   - 二选一写清：(a) 排除集＝"git 在基线提交上会忽略的路径（树里的规则 + 该克隆的 info/exclude）"；(b) 只认树里的规则，并在 GUIDE 写明本机 exclude 不算、项目把目录写进 `.gitignore`（确定、CI 与本地一致，但必须写明，否则就是每跑必红）。

## §4 同意
- `codeToDocs` 是 `aid`，它的 `degraded` 现在只进 notes（`check.mjs:855-858`），不算 gate 也不是 findings；只要 `--require-base` 按"能不能核对"收，这个委托项目（没配 history、没配 codeToDocs 时各自也解析一次基线，前轮已定）才有项可报。加上 `history` 在 `:802` 的另一处 `resolveBase`，口径一致，无失败输入。

## §5 有条件同意
同意的部分：过滤改成"与 `relaxations().pending` 同形状"是对的——`allowed()`（`relaxations.mjs:18`）本来没有 `template` 键，`ignore`、`gonePaths`、`budgets.exempt`、`pathExempt`、`codeDocExempt`、`citeExempt`、`landedSection`、`autonomy` 全是这种行，用"带 template 键"会把最要紧的放宽滤掉；`recorded` 结构（`{count, by}`）不变、新加一层"行 → id 与该行 `By`"可行（**注意 `decisionRows()` 现在不返回第 6 格**，`check.mjs:243-256` 只取 `cells[3]`/`cells[4]`，要同批加）。两处：

1. **"基线 profile 不可解析 / `git show` 取不到基线决策文件 → 按没有基线 profile 退化"没说是哪一支**：
   - 失败输入：base 提交里 `docaxioms.json` 是 `{bad json`（本仓库 `research/fact-check/codex-lab/reproduce.mjs:109` 有同形用例）。按"没有基线 profile"既像"首次接入（对照模板）"，又像"拿不到基线（不列本批变化）"。两者输出完全不同：前者把项目所有存量模板差异都当"这一批放宽的"列进第 5 行并把它们变回 pending，后者写"没有基线，看不出这一批改了什么"。
   - 修法：写死进 **degraded 一支**（不退回模板），并说明 `--require-base` 因此 FAIL；"计一项 degraded"与"不抛错"已写，只差这句归属。
2. **一行被多条行收下时 `By` 的取法未定**：
   - 失败输入：同一条 `{"set":"ignore","now":"vendor"}` 同时出现在一条 `By: owner` 的 owner 行落点和一条 `By: agent (D-1)` 的 agent 行落点下（`recorded()` 的 `lines` 是 `Set(ids)`）。无基线那一支按"`By: agent` 名下生效的 recordedLines"收，含或不含这条都讲得通，第 5 行结果不同。
   - 修法：一句"任一收下它的行 `By` 为 agent 即列入"，或"全部收下它的行都是 owner 才排除"。
- 小注（不构成失败输入）：第 5 行"这一批相对基线的放宽变化"不必另造比较器，直接用 `differences(基线 profile, 当前 profile)` 就是同一谓词，与 `pending` 同一形状、同一去重键。

结论：有条件一致（条件：① §2 新增的允许行只能由新增或改回、写 `By: owner` 的行收下，基线行只收下基线树里已有的行，否则委托项目可用"基线行 + 新 `autonomy`/`card.maxLines`/`pathExempt` 行"自开委托并绕过底线 1–3；② §2 "空 By 只对基线已有的行算 owner"限定在委托项目，且无基线时"新增行缺 By"只进报告，否则直管项目新增 5 格确认行永不 recorded、首次接入的存量表整批 FAIL；③ §2 把"底线 2、3 等"换成确切 set 名单；④ §3 写明 degraded（非首次接入）时底线 6 两半只作报告并计一项 degraded，否则无远端项目的 `target/`、`.venv/` 每跑必红或逃逸静默放行；⑤ §3 基线 `.gitignore` 按 git 语义（父目录被排除时取反无效）并写明是否认 `.git/info/exclude`；⑥ §5 基线 profile 不可解析归入"拿不到基线"一支，并定"多条行收下同一行时 `By` 的取法"）
