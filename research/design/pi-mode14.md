读了 `mode-brief14.md`、`mode-brief13.md`、`agy-mode13.md`、`pi-mode13.md`、`mode-agreed.md`，并逐条对 `main` 源码与测试核过（只读，未改任何文件）。§0、§4 同意；§2、§3、§5 各有会让具体输入出错或自相矛盾的地方，需收一句。

## §0 同意（附两处精度）

- **成立**：`update` 走 `putCore` → `coreRecord`，一次重算 `dir`/`version`/`files`（`src/manage.mjs:73-79`、`:100-108`）；`check` 用 `PACKAGE_VERSION` 比 pinned `version`（`src/check.mjs:380-381`），落在 BLOCKING 项 “core files are the pinned version”（`test/self.test.mjs:8-25`）。本仓库 `docaxioms.json:1-6` 确无 `core.dir`/`core.version`，只 pin `core/AXIOMS.lock.md`；因 `at()` 在无 `dir` 时按仓库相对路径取（`check.mjs:378-379`），改 GUIDE/GARDEN 不动此文件确实不红。“日后加 `core.version` 与 `package.json` 同提交同值”正是必需条件。
- **补一句**：若日后加 `core.dir: "core"`，`core.files` 的键须同时去掉 `core/` 前缀（否则 `at()` 拼成 `core/core/AXIOMS.lock.md` → `file-unreadable`）。加 `core.version` 不加 `dir` 则不受影响。
- **表头补第 6 格、少一格＝By 空：成立**，且是必需容差。按源码：`mdast-util-gfm-table` 的 from-markdown 只 push 实际单元格（`node_modules/mdast-util-gfm-table/lib/index.js` 的 `enterRow`/`enterCell`），不补空格；micromark 只校验表头与分隔行格数相等（`micromark-extension-gfm-table/.../syntax.js:492`），不截断数据行。所以 6 格表头 + 5 格行 → `cells[5] === undefined` → By 空；反过来 5 格表头 + 6 格行也能在 AST 看到（`cells.length` 与表头格数比），不必退回原始行。`test/onboard.test.mjs:341,503,541,592,622,650,652,795,798` 与 `test/check.test.mjs:135-137` 都是往表头后追加 5 格行，此容差保住它们。（源码核对，未实跑。）

## §2 有条件同意

同意三条主体（作用域＝基线或当前 `autonomy` 有效值 `delegated` 且有基线 profile；离开委托按有效值比；`git show <base>:./<path>`）。四处要改字或加护栏：

1. **“任何时候都必须显式写 `By: owner`”会误判基线旧行**。失败输入：两侧都是 direct、决策表 5 格，表里留着一条历史行 `| D-3 | Mode | Delegated | superseded by D-5 | [x](y.md#h) |` —— 它当年收过 autonomy 允许行，按“任何时候”被要求显式写 By → 一个什么都没改的项目 FAIL。须写成“**新增或改回的**决定行里，收下 autonomy 允许行的、与把旧委托标 superseded 的，必须写 `By: owner`”。
2. **“5 格行与空 By 一律算 owner，不产生任何新发现”与“By 为 agent 的行的读时 gate 两种模式都跑”互斥**。失败输入：直管项目（从未设 `autonomy`）、6 格表头、某行 `| D-1 | … | active | [here](x.md#h) | agent (D-9) |` 且 D-9 不存在 —— 读时 gate 该 FAIL，“不产生任何新发现”说不该出。须把前半限定为“对 5 格或空 By 的行”。
3. **基线 profile 解析失败必须退化，不能抛错**。失败输入：base 那一个提交里 `docaxioms.json` 是 `{bad json`（本仓库自己对这个情形测过当前 profile，见 `research/fact-check/codex-lab/reproduce.mjs:109`）→ 新 gate 里 `JSON.parse(git show…)` 抛出 → 整个 `check` 报错（AD-7 下“跑出错”也失败）。写死“基线 profile 不可读＝当没有基线 profile，进报告；`--require-base` 计一项 `degraded`”。同理 `git show` 取不到基线决策文件（base 树里没有该路径）只能当“无基线”或一条 finding，`src/git.mjs:37` 的 `git()` 默认非 0 即抛。
4. **“可选第 6 列”与“新行必须显式写 By”在委托项目里冲突**。失败输入：delegated 项目里 owner 照 GUIDE 的习惯追加 `| D-7 | … | active | [here](x.md#h) |`（5 格）→ FAIL“新行要写 By”，而旁处仍写“可选第 6 列”。须写明：列本身可选（直管项目）；委托项目新增行必填；空 By 只对基线行算 owner。
5. 行号：`git show <base>:./<path>` 现在是 `src/check.mjs:815`（不是 830）；`-C root` 下 `./` 即项目根，monorepo 子目录也对（`src/git.mjs:37`）。

## §3 有条件同意

方向全对（`.gitignore` 用 git 自己的判定；入口枚举两种模式都用不跳 ignore 的 walk；首次接入只报告；过渡文件取并集、`init` 不进底线 4）。三处：

1. **`--no-index` 与“命中且检查读不到”自相矛盾，会误报**。失败输入：`docs/decisions.md`（在 P 里、被跟踪），`.gitignore` 写 `docs/*.md`（对已跟踪文件无实际效果，`git ls-files` 照列）→ `git check-ignore --no-index` 报命中 → delegated 下底线 6 FAIL，而实际什么都没被隐藏。按 git 文档，`check-ignore` 默认不报已跟踪路径，`--no-index` 才报（本机未实跑）。既然判据是“读不到的文件”，就写 `git check-ignore -q -- <path>`（`src/git.mjs:58`、`src/manage.mjs:214` 已是此写法）或 `git ls-files -o -i --exclude-standard`，删掉 `--no-index`。
2. **入口枚举只排除“基线 profile 已 ignore 的路径”，漏了只被 `.gitignore` 忽略的第三方目录**。失败输入：基线 profile 只 `ignore: ["templates"]`，`.venv/` 只在 `.gitignore` 里（基线已如此），磁盘有 `.venv/lib/pkg/AGENTS.md` → 不在“基线 profile 已 ignore”集内 → 进 P → delegated 底线 6 每跑必 FAIL，唯一解法是把 `.venv` 写进 `profile.ignore`（一次需要 owner 确认的放宽）。这正是 Pi 那条逃逸的“入册之后”版本：首次接入豁免不覆盖它。修法：排除集加上“git 现在忽略、且基线树里没有跟踪文件的路径”（顺带解决 `target/`、`dist/` 全树 walk 的开销：`target/` 十万文件每次 CI 都过一遍）。
3. **首次接入的豁免只写了“入口文件一半”，另一半会把同一个文件再判一次**。失败输入：首次接入（base 树无 `docaxioms.json`）、delegated、`.gitignore` 里有 `AGENTS.md`、根 AGENTS.md 存在 → 入口一半按新规只报告，但“`ignore`（含 `.gitignore`）不得命中 P”这一半仍对同一个文件出 gate FAIL。须写明这条豁免对两半同时生效（或指明哪一半算数）。其余同意；“基线树按项目根相对化”与 `resolveBase` 的 merge-base 一致，`init.replaced` 取并集妥当。

## §4 同意

核对成立：`codeToDocs` 是 `level: "aid"`（`check.mjs:834-837`），它的 `degraded` 现在只进 notes（`:856-859`）；`history` 检查另有一处 `resolveBase`（`:802`）。delegated 项目既无 `history` 又无 `codeToDocs` 时确实没人解析基线，`--require-base` 无项可报 → PASS。补一句让实现不跑偏：`--require-base` 只看“能不能核对”，不看该检查是 gate 还是 aid，所以 aid 的 `degraded` 也计入（否则上面那个项目仍绿）。

## §5 有条件同意

`from` 只在报告层、治理报告不写 `docaxioms-allow`、三分法与 `codeToDocs[].base` 退化计入、第 5 行只印可抄的行——方向都对。三处：

1. **“带 `template` 键”是错的过滤条件，会漏掉最要紧的放宽**。`allowed()` 生成的行根本没有 `template` 键（`src/relaxations.mjs:18`：`allowed = (set, now, files) => ({ set, …, now })`），而 `ignore`、`gonePaths`、`garden.exempt`、`budgets.exempt`、`pathExempt`、`codeDocExempt`、`citeExempt`、`landedSection`、`autonomy` 全都是这种行。失败输入：delegated 下 agent 以 `By: agent (D-1)` 加 `"ignore": ["vendor"]`，owner 确认 → recorded 行是 `{"set":"ignore","now":"vendor"}` → 被“带 template 键”滤掉 → 验收单第 5 行印“没有”，而 vendor/ 已不再被检查。改成“与 `relaxations().pending` 同形状（`difference()`/`allowed()` 产出的行），能照抄进确认块”。
2. **三分法的“不看 git 能不能用”留下一个未定的失败输入**。失败输入：`git init` 后一个提交都没有 → `docaxioms init` → `autonomy: delegated` → `resolveBase` 返回 `{base:null, degraded}`（`check.mjs:69-72`），但“基线树里没有 `docaxioms.json`”字面也成立。按 §3“首次接入只作报告”，这个项目 `check --require-base` 可以 PASS；按 §4“degraded 非空即 FAIL”，必须 FAIL。写死三分：①有 base 树且树里有 `docaxioms.json` → 基线 profile；②有 base 树但没有 → 模板；③**没有 base 树**（无 git、无提交、merge-base 或 base 解析失败）→ degraded。“不看 git 能不能用”只保留“别因为 git 能用就当成已接入”这层意思。
3. 验收单第 5 行在无基线时取“当前 `By: agent` 名下生效的 recordedLines ∪ 当前 pending”成立；注意它要求 `relaxations()` 的新输出带上“行 → 引用它的决定 id”，且该 id 的行 By 为 `agent`（现在只回 `recorded: {count, by}`，`relaxations.mjs:167-172`），这是新增字段而非改 `recorded` 结构，符合已定的“`recorded` 结构不变”。

结论：有条件一致（条件：① §2“任何时候都必须显式写 `By: owner`”限于新增或改回的行，“不产生任何新发现”只指 5 格或空 By 的行，读时 gate 在直管项目有 agent 行时仍会出；② §2 基线 profile 不可解析或取不到基线决策文件时按“没有基线 profile”退化并计 `degraded`，不得抛错；③ §3 去掉 `check-ignore --no-index`，按“命中且检查读不到”用默认 `check-ignore` 或 `ls-files -o -i --exclude-standard`；④ §3 入口枚举的排除集加“git 忽略且基线未跟踪”的路径，并写明首次接入的豁免对 `ignore` 两半同时生效；⑤ §5 第 5 行的过滤改为“与 pending 同形状”，不能用“带 `template` 键”；⑥ §5 三分法把“没有 base 树”单列为 degraded 一支，否则零提交的委托项目在“首次接入”与“degraded”之间未定）
