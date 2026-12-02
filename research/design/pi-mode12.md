核过 `main` 源码与测试（只读，未改文件）。

## §0 有条件
- **By 列追加在 Landing 之后：成立。** `decisionRows` 读 `cells[3]`/`cells[4]`（`src/check.mjs:244-254`），无表头回退同位置（`:268-273`）；新列在最后，旧代码读到的状态与落点不变。现有 `docs/decisions.md` 是 5 列 16 行，新列表头可只加一格；但**列数核对不能把"行少于表头"判错**，否则这 16 行全红（GFM 补空格，By 空＝owner，正好接上 §2）。
- **GUIDE 新句进现有二级节：成立，但 brief 少算一处。** 新增 `##` 不只红 `test/onboard.test.mjs:102`（那串锚点是 GUIDE 全部二级节的动态清单），还红 `test/docaxioms.test.mjs:620-644`：`templates/AGENTS.md` 必须为新节加一行链接。写进现有 `## The profile` / `## Accept a change` 两处都不触发。
- **会失败的具体输入：引用 AD-18。** `main` 的 `docs/decisions.md` 止于 AD-17，全仓 `*.md` 搜不到 AD-18；它只出现在 `.git` 日志里 `leftovers` 分支的提交信息中。把 AD-18 写进 `main` 的文档 → `decision-unknown` 报红；新委托决定若取 AD-18，`leftovers` 合入后同表两行 AD-18 → `decision-number` 报红（`src/check.mjs:486-489`）。先合分支或先定编号。

## §2 有条件
方向与三条事实核得住：`difference()` 无条件构造（`src/relaxations.mjs:16`），模板无键时 `template: undefined` 被 `JSON.stringify` 省掉，正好是 `{"set":"autonomy","now":"delegated"}`；`scope()` 只在 `before !== undefined` 出项（`:97-100`），确实不能用；`recorded()` 已按 `canonical()`（`:12,144`）；空 By＝owner 保住旧行；degraded 交给 `--require-base`、普通 `check` 只 note，与 A6 和 `test/docaxioms.test.mjs:411-417`（退化 note 下 `--strict-aids` 仍 exit 0）一致。§2.7 撤回正确：`onboard` 仍比模板时，AD-16、`#confirmed`、`src/onboarding.md:88,90` 的"相对模板"都为真，不改。

**会失败的具体输入 1（"无条件出项"必须加 guard）**
- `init` 后 profile 无 `autonomy` 键；照字面无条件调用 → `difference("autonomy", undefined, undefined)` → `{"set":"autonomy"}` → `pending` 非空 → `test/onboard.test.mjs:243-246`（新项目 `pending=[]`）红。
- 只按"值不同就出"写也不行：项目撤委托后显式写 `"autonomy": "direct"` → 出 `{"set":"autonomy","now":"direct"}`，让 owner 确认一个收紧项，违 AD-16 与 `:249-262` 的取向。
- 条件写死：仅 `now.autonomy === "delegated"` 出项，`template` 不带。模板键表测试（`:236-240`）已钉住模板不能加 `autonomy`。

**会失败的具体输入 2（ref 取哪一份 profile）**
- 基线 `origin/main` 的 profile 是 `autonomy:"delegated"` 且已有确认的 `ignore:["vendor"]`。同一提交：删 `autonomy`、把 `history.base` 改成委托之前的 tag `v1.0`、加一条 5 格新决定行。若 ref 取**工作树**的 `history.base` → gate 拿 `v1.0` 的 profile（无 `autonomy`）比 → 不触发；底线 4/6 也比 `v1.0` 树 → 文件更少的旧树 → 静默过。`history.base` 不在底线 4 的角色锁里（只锁 dir/banner/erratum），底线 5 只要求可解析且不是 HEAD，固定 tag 合法。
- 修法二选一：ref 取基线那份 profile 的 `history.base`（缺省 `origin/main`），工作树 ref 与它不同就算"改了 base"，要求同一条 By owner 行；或把 `history.base` 并进底线 4 角色锁。
- 附带：degraded 的 note 必须点名"委托 gate 与基线树未跑"，现有回退文案只说 committed changes 没比（`src/check.mjs:75`），读者会以为 gate 跑过。
- 提醒（不是阻塞）：By 空＝owner 让 5 列表里的新行天然满足 gate；By 本来就是声明不是认证（A6），别当作者校验。

## §3 有条件
四点都核得住：模板预算就是 `**/AGENTS.md`/`**/CLAUDE.md`（`templates/docaxioms.json`），`services/api/AGENTS.md` 例成立、`vendor/pkg/AGENTS.md` 新文件不进 P；现有 `walk()` 跳 `profile.ignore`（`src/check.mjs:139,146`），无 git 时必须换一条不跳它的 walk；`all` 用 `ls-files --cached --others --exclude-standard`（`:154`），已入库文件在 `all` 里，"命中 `.gitignore` 且不在 `all`"正好不误判（`git check-ignore` 本身也不报已跟踪路径，判据一致）。

**会失败的具体输入 1：同一 ref 问题。** P 的"基线树已有"用的也是 `history.base`；§2 那个改 base 的提交同时把 P 缩到旧树，"已有 AGENTS.md"少了，ignore 就命中不到。

**会失败的具体输入 2：`reachable` 缺省不能一律取 `^docs/`。** profile 缺键的有效值是 `^docs/`（`src/check.mjs:704`），但**首次接入**的基线是 `templateProfile()` 的 `(^|/)docs/`（非默认 docs 目录还有改写形式，`src/manage.mjs:145`）。输入：首次接入（基线无 `docaxioms.json`），文档在 `pkg/docs/a.md`，项目把 `reachable` 设成 `^docs/`。基线覆盖 `pkg/docs/a.md`、新值不覆盖＝覆盖缩小，该判红；若把 `^docs/` 当基线侧缺省 → 判过，文件脱离全部检查。

## §4 有条件
`degraded` 进 notes 后该行自然打 `note`（`bin/docaxioms.mjs:52-57`），`--require-base` 作为独立失败点也成立。

**会失败的具体输入 1（必须按行归属各 base）。** `test/check.test.mjs:437-443` 的 codeToDocs 用 `base: "origin/missing"`，断言该结果 `notes.length === 1`。若把 `history.base` 的退化也挂到这一行，或把所有 base 汇总挂在一个结果上 → notes 变 2 → 红。规则：`history.base` 记在 history 行，每个 `codeToDocs[].base` 记在自己那行。

**会失败的具体输入 2（"无对象也跑"会误杀）。** 只有 `init`、没有 `history`/`codeToDocs` 的项目，CI 是 depth-1 检出（无 `origin/main`）→ 若仍回报缺省 `origin/main` 的退化，`check --require-base` 因"没有基线"红，而这次运行根本不比较任何基线（A6/A7 的假门禁）。条件：只回报确实被某检查用到的 base；一项都没有 → PASS + note。

## §5 同意
- `onboard` 的 `relaxations()` 仍比模板：agy 两个失败输入（已合入的放宽、无远端提交后的放宽）都被这条堵住，且 AD-16/`#confirmed`/`src/onboarding.md:88,90` 一字不改。
- `core.*` 不进 `differences()`/pending：否则 `init` 写了 `core`、模板没有 → `test/onboard.test.mjs:243-246` 红，`:614-619`（guide 例子＝pending）也红。
- `codeExtensions` 只报相对基线被删的：`:249-262` 里 `[".js"]` 是加，仍只出 `entries` 一行。
- `recordedLines` 另开字段：`recorded` 形状被 `:355/:377/:547` 钉住，另开才不红。
- 一条注意（不是失败）：验收单第 5 行取"本批基线放宽 ∪ pending"，把 `core.*` 排除了；若希望 owner 在验收单上看到规范副本换代，得另起一行带治理报告的"列出"节。

## §6 同意
保留 `docaxioms-allow` 例子块成立（`:614-619` 从 `onboard --guide` 抓**第一个**该语言块与 pending 比）。具体约束：card 例子必须仍是 guide 输出里的第一个块；在它之前插 autonomy 例子块 → `example` 变成 `{"set":"autonomy","now":"delegated"}`，pending 仍是 card 行 → 红。只搬 accept 步序、块留在指南，没问题。

**另记一条事实**：`docs/decisions.md` 现在是 16 行（AD-1…AD-17，无 AD-5），不是前几轮说的 17 行。

结论：有条件一致（条件：① §2 的 autonomy 行只在 `now === "delegated"` 时出，显式 `direct` 与两边缺键都不出；② §2/§3 的基线 ref 取基线那份 profile 的 `history.base`，工作树改 base 也要 owner 行（或把 `history.base` 并入底线 4 角色锁），degraded 的 note 点名没跑的 gate 与基线树；③ §3 的 `reachable` 缺省分侧：profile 缺键用 `^docs/`，首次接入用 `templateProfile` 的 `(^|/)docs/`；④ §4 各 base 按行归属（否则 `test/check.test.mjs:437-443` 的 notes=1 红），无 history/codeToDocs 时不产生 item（否则 depth-1 CI 误杀）；⑤ §6 让 card 例子保持为 guide 里第一个 `docaxioms-allow` 块；⑥ §0 的 AD-18 不在 `main`，先定编号或先合 `leftovers`）
是 agy 失败输入 2 的报告版。退化时应写“没有基线，不列本批变化”，不要静默退回模板。
3. **`codeExtensions` 缩小只进报告/验收单，`check` 里没有任何 gate 管。** 输入：delegated 分支把 `codeExtensions` 从 `[".js",".ts"]` 删成 `[".js"]`，其它不动 → `check` 全绿。若这是有意的（缩小属收紧要求人工看图），在 GUIDE 与验收单里说清“靠报告发现、不靠 gate”；否则要给它一条底线。

附带一句：验收单第 5 行两集合可能有同一行（相对基线与相对模板都算放宽），按 `canonical()` 去重再打印。

## §6

同意，一条条件要写死：`src/onboarding.md` 的 `docaxioms-allow` 例子块留下，并且**仍是指南输出里第一个该栅栏块、仍是一行**（`:616-619` 用 `exec` 取首个匹配，再与 `pending.join("\n")` 全等）。搬走的只是 accept 步序。

---

结论：有条件一致（条件：① §2 的 autonomy 行只在 `now.autonomy === "delegated"` 时出（无条件只指对照侧无键），否则 `test/onboard.test.mjs:246`、`:618-619` 红；新行必须显式写 By，空 By 只对基线已有行算 owner，`owner` 做 trim＋小写归一，否则空 By 新行可代签离开委托。② §3 的 P 改为“入口文件 ∪ 基线已有，但排除基线 profile 已 ignore 的路径”，否则新 `svc/AGENTS.md`＋`ignore` 逃逸；基线树取 `resolveBase` 的 merge-base 并按项目根相对化（`--relative` 语义），否则 monorepo 子目录项目与超前 main 都误判；无 git 的 walk 只用于报告、按点名目录收窄，否则 `.venv` 第三方文档刷屏。③ §4 逐项按 base 去重、顺序稳定，且 `codeToDocs[].base` 缺基线不得被 `history.base` 掩盖。④ §5 治理报告不得复用 `template` 字段名（改用 `from`）且不得进第一个 `docaxioms-allow` 块；degraded 时不退回模板重列老放宽；`codeExtensions` 缩小的监管方式写成明文（报告发现，不靠 gate）。⑤ §6 例子块留在指南，且仍是首个 `docaxioms-allow` 块、仍是一行。⑥ §0 的 GUIDE 改动同一提交重算 `core.files` 并前进 `core.version`，两份 decisions 模板表头同改。）
