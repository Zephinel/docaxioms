已读 `mode-brief14.md`、`agy-mode14.md`、`pi-mode14.md`、`mode-brief15.md` 与 `mode-agreed.md`，并对照 `main` 分支源码核对完毕。**§0、§3、§4、§5 全部同意**；在 **“有没有基线”第 1 条（基线决策文件不存在被计入 `degraded`）** 与 **§2 第 1 条（作用域未限死在委托项目）** 上各抓出一个会直接失败的具体输入，收口这两句即可定稿。

---

## 逐节核对

- **有没有基线（共用口径）**：**第 2、3 条同意；第 1 条把“`git show` 取不到基线决策文件”一并计入 `degraded` 并退化为“没有基线 profile”会打爆所有首次接入 PR**：
  - **失败输入 A（首次接入 PR 在 CI 跑 `check --require-base` 必挂，且架空第 3 条“首次接入”分支）**：存量代码仓库首次接入 `docaxioms` 提 PR 时，`origin/main`（`<base>`）原本既没有 `docaxioms.json` 也没有 `docs/decisions.md`。`resolveBase` 正常解析出 `base`（`degraded === null`），本应进入第 3 条“首次接入，对照模板”并通过 `check --require-base`；但因 `<base>:./docs/decisions.md` 不存在，按第 1 条字面会计入一项 `degraded` 并退化 → CI 的 `check --require-base`（任一 `degraded` 非空即 FAIL）**100% 失败**，治理报告也掉进“拿不到基线”而永远走不到“首次接入，对照模板”。
  - **失败输入 B（已接入但基线未配 `decisions`、本批新建 `decisions.md`）**：`<base>:./docaxioms.json` 合法存在但当时未设 `decisions`，本 PR 新建 `docs/decisions.md`；因 `<base>` 树无此文件，按第 1 条会把本来合法的基线 profile 抹掉并计 `degraded` 致 `--require-base` 失败。
  - **修法**：区分**“路径在 `<base>` 树中不存在”**与**“基线文件损坏”**——读基线文件前先查 `<base>` 树中是否有该路径（如 `git cat-file -e <base>:./<path>` 传允许退出码 `[0, 1]` 或查 `ls-tree`，绝不裸调 `git show` 抛错）：
    1. `<base>:./docaxioms.json` 不存在 → 走“首次接入，对照模板”，**不计 `degraded`**；
    2. `<base>:./<decisions.file>` 不存在 → 基线已有决定行集视为 `∅`，**不计 `degraded`、不抹掉已读出的基线 profile**；
    3. `<base>:./docaxioms.json` **存在但 JSON 解析失败 / 非对象**（或路径存在但非普通文件）→ 按“没有基线 profile”退化并计一项 `degraded`，不抛错。
- **§0**：**同意**。
- **§2**：**第 2、3 条同意；第 1 条前半句漏了“在委托项目里”统领，且首次接入/无基线时需指明判 `active` 行**：
  - **失败输入（有基线的纯 `direct` 项目新增 5 格确认行报错）**：两侧有效值都是 `direct` 的直管项目（如本仓库，5 列表头，有 `origin/main` 基线），owner 调大 `card.maxLines` 并按 `src/onboarding.md:100` 追加一条 5 格新行 `| D-2 | Card | Larger | active | [here](docs/README.md#card) |` 收下 `docaxioms-allow` 行（或追加 5 格行把 `D-1` 标 `superseded`）。第 1 条前半句没加“任一侧有效值为 `delegated`”限定，会要求纯直管项目的这条新增行也显式写 `By: owner`，直接违背第 2 条“By 列在直管项目里可选；5 格与空 By 算 owner”。
  - **修法**：把**“只在委托项目里（基线或当前有效值为 `delegated`）”**提到第 1 条最前面统领整条；并写明在首次接入或无基线时（此时无基线表可分“新增或改回”），普通行缺 `By` 只进报告，但当前 **`active` 状态且收下 `autonomy` 或非 `agent` 允许块（含底线 2–3 等作 `owner` 批准用的 `docaxioms-allow` 行）的决定行**必须显式写 `By: owner`（Pi 举的历史 `superseded by D-5` 旧行非 `active`，自然不触发；两侧均为 `direct` 的项目完全不跑这条）。
- **§3**：**同意**。
- **§4**：**同意**。
- **§5**：**同意**。

结论：有条件一致（条件：① “有没有基线”第 1 条区分“路径在基线树中不存在”与“基线文件解析失败”——先判存在性不裸调 `git show` 抛错，`<base>` 无 `docaxioms.json` 走首次接入、无 `<decisions.file>` 视基线已有行集为空且均**不计 `degraded`**，仅基线 `docaxioms.json` 存在但解析失败时退化并计 `degraded`；② §2 第 1 条把“只在基线或当前有效值为 `delegated` 的项目里”提到句首统领全条以保住纯 `direct` 项目的 5 格新确认行/supersede 行，且无基线/首次接入时按 `active` 且承载非 `agent` 允许块判 `By: owner`）
