读完 `mode-brief13.md`、`mode-brief12.md`、`agy-mode12.md`、`pi-mode12.md`，以及 `mode-agreed.md` 全文；并逐条核对了 `main` 上的 `src/check.mjs`、`src/relaxations.mjs`、`src/onboard.mjs`、`src/manage.mjs`、`bin/docaxioms.mjs`、`docaxioms.json`、`templates/docaxioms.json`、`templates/docs/decisions.md`、`docs/decisions.md`、`src/onboarding.md`、`test/*.test.mjs`。只读，未改仓库。

## §0

改动方向同意；**其中一句对事实的表述需要改**，否则定义写错，照抄的人也会照错。

1. **“改 GUIDE 的同一提交里重算 `docaxioms.json` 的 `core.files` 摘要并前进 `core.version`” 在本仓库不成立。**
   本仓库 `docaxioms.json:1-6` 只 pin 了 `core/AXIOMS.lock.md` 一项，没有 `core.dir`、没有 `core.version`。所以：
   - 改 `core/GUIDE.md` 不会让任何已 pin 摘要失效 → Pi 第 12 轮那句“否则 ‘core files are the pinned version’ 直接红”是假的。真红不了。
   - 若照此句给本仓库加/前进 `core.version`，会失败的具体输入：`docaxioms.json` 写 `"core": {"dir":"core","version":"0.1.0-alpha.1",...}` 而 `package.json:3` 仍是 `0.1.0-alpha.0` → `check.mjs:380-381` 出 `core-version`，落在 BLOCKING 项 “core files are the pinned version” 里（`test/self.test.mjs:8-25`）→ 红。所以条件是：`core.version` 与 `package.json` 版本**同一提交一起动**；若只改 GUIDE，就别动这两处。
   - 另：本仓库的 `core/*` 是源，不是副本。若把 `core/GUIDE.md` 加进 `core.files`，`update` 不能代算（`manage.mjs:74-79` 写入 `dir`+`version`，`update` 只服务项目），等于手算一份自己 pin 自己，与 AD-4 的“项目 pin 规范副本”语义冲突。建议把这句改成“项目侧由 `docaxioms update` 一次重算 `core.files` 与 `core.version`，本仓库不适用”。

2. **两份表头同时补第 6 格**：事实核对成立（`docs/decisions.md:5-6`、`templates/docs/decisions.md:5-6` 均 5 格）。补一句必须写明的容差：**行比表头少一格合法，等于 By 空**。理由：本仓库现有 17 行都是 5 格；测试里约 10 处往 6 格表头后追加 5 格行（`test/onboard.test.mjs:341,503,541,577,650,699,716,795`）。GFM 会把缺的格补空，`cells[3]`/`cells[4]` 不变；但若新规则把“少格”当格式错，这些用例成片红。brief 只写了“多格报错”，方向对，需明写反向。

## §2

三条同意，均已核。另给 4 个会失败的输入。

- **允许行条件成立**：`difference(set, template, now)` 在 `template` 为 `undefined` 时被 `JSON.stringify` 省键（`relaxations.mjs:15,12-14`），故 `{"set":"autonomy","now":"delegated"}` 正确；`direct` 下不出行，`:246`、`:619` 保绿。同意。
- **By 基线判据同意**，但见 §0.2 的 5 格容差；否则 `:341` 这类新行会被判成“表头没有 By 列”。
- **离开委托按“值改掉或删键”判，必须按有效值（缺省 `direct`）比。** 会失败的具体输入：base profile 没有 `autonomy` 键，本批显式写成 `"autonomy": "direct"`（只是把缺省写清，不是离开委托）→ 若按原始字符串比，gate 要求新增 owner 委托决定行并 supersede 旧行 → 无谓 FAIL。
- **基线读取要用 `<base>:./<decisions.file>`，且无基线时不得按“新行”判 By。** 具体输入：首次接入（base 树没有 decisions 文件）→ 所有现有行都成“基线树里没有的新行”→ 每行都要显式 By → delegated 首跑 FAIL。建议写死“没有基线 profile 时不判新行/旧行，By 只进报告”。
- **By 与底线只在 `delegated` 下跑**（direct 下连 aid 都不出）。否则 `test/check.test.mjs` 的 `PROFILE` 固定表（`check.test.mjs:27`）与 `findings.test.mjs:17` 那些 5 格、无 By 的行会多出新 finding，`deepEqual` 断言红。
- **“普通 check 不是控制点、只有 `--require-base` 是”成立**：`resolveBase` 退化时 `base = HEAD`（`check.mjs:73-82`），committed 的 `autonomy: direct` 与 HEAD 一致 → 无差异、只出 note、退 0。文字照实写这一点正确。

## §3

方向同意（`.gitignore` 半只判检查读不到的、无 git 用不跳 `profile.ignore` 的 walk、reachable 取有效值、根∪基线树但排除基线已 ignore 的路径——均核对成立：`check.mjs:138-160`、`:704`、`templates/docaxioms.json:3`）。四处会失败：

1. **“被 `.gitignore` 命中且不在 `all` 里”判据不精确。** `all` 还排除了 `profile.ignore` 命中的、以及磁盘上不存在的文件（`check.mjs:157-160` 的 `has(file)` + `ignoredPath`）。具体输入：base 树 P 含 `docs/old.md`，本支已把它退役并从磁盘删掉（不变量 A 升 gate 之前合法），`.gitignore` 没提它 → 不在 `all` → 被报成“`.gitignore` 命中 P”。若这半是 gate 还会 FAIL。改用 `git check-ignore --no-index -q` 或 `ls-files -o --ignored --exclude-standard`。
2. **入口文件枚举在有 git 时也要走不跳 ignore 的 walk。** brief 只把那条 walk 给了“无 git”。会失败的具体输入：delegated + git 仓库，agent 新建 `svc/AGENTS.md`，把 `svc/` 加进 **`.gitignore`**（不动 `profile.ignore`）→ `svc/AGENTS.md` 不在 `all`、不在 P → `.gitignore` 那半无从判 → 全绿。Pi 修的那个逃逸以另一条路复活。
3. **同一条 walk 在首次接入会刷出第三方文档。** 具体输入：首次接入（base 无 `docaxioms.json`，所以“基线 profile 已 ignore 的路径”集合为空）+ `ignore: [".venv"]` + 磁盘上 `.venv/lib/pkg/AGENTS.md`（部分包确实带）→ 该文件进 P → `profile.ignore` 命中 P → 底线 6 FAIL 且无解，正是 A7 说的假警报。建议：入口文件那一半排除“当前 profile 已 ignore、且该路径不被 git 跟踪”的第三方路径，或至少把 `.venv`/`target`/`.dart_tool` 与 `node_modules` 同等跳过。
4. **P 用了 `init.replaced`，但底线 4 的锁清单不含 `init`**（`mode-agreed.md` 底线 4 只锁 card、decisions、research、history）。具体输入：delegated 迁移中，agent 删掉 `init.replaced` 里仍 `state=here` 的条目 → 该过渡文件从 P 掉出，再把它加进 `ignore` → 底线 6 不命中；`onboard` 的 `transitionFailures` 也读不到（`onboard.mjs:132-139,326-329`）→ 静默不查。修法：把 `init` 加进底线 4 的锁，或 P 的过渡文件改取“基线 profile ∪ 当前 profile”的并集。
5. monorepo 前缀：`git ls-tree` 默认给相对当前目录的路径（`--full-name`/`--full-tree` 存在即为此），所以 `git -C <sub> ls-tree -r <base>` 可用；但 `git show` 的路径相对仓库根，必须写 `<base>:./<path>`（`check.mjs:830` 已是这个写法）。因此“基线树按项目根相对化”这条成立，需在文字里点明 `./`。

## §4

同意。补一条会失败的具体输入：**底线/gate 自己解析的基线也要逐项回报**，否则——delegated 项目从未配 `history`（也没有 `codeToDocs`）、无远端，agent 提交 `autonomy: direct` → 没有任何 check 调 `resolveBase` → `--require-base` 无项可报 → PASS，“CI 是硬门禁”落空。所以 §2 的离开委托 gate 与底线 4/6 的 `resolveBase` 都必须把 `degraded` 汇入这张表。其余（按 base 字符串去重、顺序稳定、`codeToDocs[].base` 自成一项）与 `check.mjs:839-844` 的逐 mapping 解析一致，成立。

## §5

同意切法（`onboard` 仍与模板比、治理报告用基线、`core.*` 不进 pending、`codeExtensions` 只报删减），三处要钉：

1. **`from` 只能加在报告层，不能改 `difference()`。** 会失败的具体输入：把 `difference()` 的键从 `template` 改成 `from`（`relaxations.mjs:15`）→ 待确认行形状变，`test/onboard.test.mjs:262`、`:405`、`:352-355` 全红。报告另造对象即可。
2. **“报告行不可抄”与“验收单第 5 行照抄”互相打架。** `recorded()` 只收 active 决定落地节内、按 `canonical()` 全等比（`relaxations.mjs:120-160,167-172`）。具体输入：base `card.maxLines=80`、now 90、模板 45 → 基线侧打印 `{"set":"card.maxLines","from":80,"now":90}`，onboard 侧是 `{"set":"card.maxLines","template":45,"now":90}`；`canonical()` 不同 → 按 canonical 去重去不掉 → 验收单两行；agent 照抄 `from` 行 → 永不等于任何差值 → pending 永不清。修法：第 5 行只印 onboard 形状（`template` 键）的行，基线侧变化要折算；或明写“报告段只读，确认只抄 onboard 段”。
3. **degraded 三分法**成立（否则 agy 第 11 轮输入 2 复现：无远端 + 半年前确认过 `ignore:["legacy"]` → 退回模板 → 老放宽重列）。需写死判定口径：以“base 树里有没有 `docaxioms.json`”为准，而不是“git 能不能用”；退化时也要把各 `codeToDocs[].base` 的退化计入（同 §4）。
4. `codeExtensions` 现行确无监管：`differences()` 完全不看它（`relaxations.mjs:76-118`），所以 direct 下“只进报告、靠人看”是事实描述；delegated 由底线 8 挡也依赖基线，退化时 `--require-base` 红。写成明文成立。

## §6

同意。已核：`src/onboarding.md:94-98` 是全文唯一 `docaxioms-allow` 栅栏，且只有一行；`onboard --guide` 只输出这个文件（`bin/docaxioms.mjs:171-174`）；测试取首个匹配（`test/onboard.test.mjs:617`）。条件成立，只需保证：它仍在指南输出里第一个、仍是一行，且别在任何更早位置加同类栅栏。

---

结论：有条件一致（条件：① §0 把“重算 `core.files` 并前进 `core.version`”改成“项目侧由 `docaxioms update` 一次做”，本仓库的 `core.version` 若加必须与 `package.json` 同提交同值，否则 BLOCKING 的 `core-version` 红；两份表头补第 6 格后，行少一格＝By 空要明写。② §2 离开委托按有效值（缺省 `direct`）比；基线读取用 `<base>:./<path>`，无基线时不判新旧行；By/底线只在 delegated 下跑。③ §3 `.gitignore` 半改用 `check-ignore`/`ls-files --ignored` 判，入口文件枚举两种模式都用不跳 ignore 的 walk，首次接入排除第三方目录，`init` 进底线 4 的锁或 P 取基线∪当前。④ §4 底线与 gate 自己的 `resolveBase` 也逐项回报。⑤ §5 `from` 只在报告层，验收单第 5 行只印 onboard 形状的行，degraded 按 base 树有无 `docaxioms.json` 三分。⑥ §6 例子块留在指南、仍首个、仍一行。）
