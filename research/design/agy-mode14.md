已读 `mode-brief13.md`、`agy-mode13.md`、`pi-mode13.md`、`mode-brief14.md` 与 `mode-agreed.md`，并对照 `main` 分支源码（`src/check.mjs`、`src/git.mjs`、`src/relaxations.mjs`、`src/onboard.mjs`）及测试集核对完毕。§0、§4 全部同意；§2、§3、§5 各有一处具体失败输入（均只需半句精确修补即可封死）。

---

## 逐节核对

- **§0**：**同意**。（实现留心一处 AST 细节：6 格表头下追加 5 格行时，`remark-gfm` 补齐的第 6 格节点可能无 `position`，读取 `By` 时用 `cells[5] ? toString(cells[5]).trim() : ""`，勿直接读 `cells[5].position`。）
- **§2**：**后三条同意；第 1 条在“无基线 profile 的 `delegated` 项目”里有一处底线 2–3 绕过输入**：
  - **失败输入**：首次接入 `delegated` 的 PR（`origin/main` 上尚无 `docaxioms.json`，即无基线 profile）或无远端委托仓库中，`D-1` 写了 `By: owner` 收下 `autonomy` 允许行；同一批里 agent 按 5 格格式追加 `| D-2 | Caps | Raise | active | [card](NOW.md#caps) |`（空 `By`），在其 `docaxioms-allow` 块放入 `{"set":"card.maxLines","template":45,"now":200}`（底线 2）或 `{"set":"pathExempt","now":".*"}`（底线 3）。按“无基线 profile 时不分新旧行，By 只进报告 + 空 By 算 owner”，`D-2` 会被当成 `owner` 批准，在 CI `check --require-base` 下也直接放行底线 2–3。
  - **修法**：把“收下 `autonomy` 允许行的决定行与把旧委托标 `superseded` 的决定行，任何时候都必须显式写 `By: owner`”微扩半句为：**在 `delegated` 下收下任何非 `agent` 允许块（含 `autonomy` 及底线 2–3 等作 `owner` 批准用的 `docaxioms-allow` 行）的决定行，以及把 `owner` 决定标 `superseded` 的决定行，任何时候都必须显式写 `By: owner`**。接入前的存量旧表行原本就不含 `docaxioms-allow` 块，首次接入仍零误伤。
- **§3**：**第 4 条同意；第 1 条（`--no-index`）和第 2–3 条（`.venv`/`target`）各有一处误伤 FAIL 的具体输入**：
  1. **第 1 条 `git check-ignore --no-index` 与 `ls-files -o -i --exclude-standard` 不等价**：
     - **失败输入**：仓库 `.gitignore` 写了 `*.md`（或白名单式 `*`），而根 `README.md` 已通过 `git add -f` 跟踪入库。`check.mjs:154`（`ls-files --cached --others --exclude-standard`）因 `--cached` **正常读到** `README.md`；但 `git check-ignore --no-index README.md` 会无视 git index 把已跟踪文件当未跟踪判，退出码为 0，误触底线 6 FAIL（违背“只判命中且检查读不到的文件”）。
     - **修法**：去掉 `--no-index`，只用**不带 `--no-index` 的 `git check-ignore`**（仅对磁盘现存候选路径调）或 `git ls-files -z -o -i --exclude-standard`——二者都天然排除已跟踪文件和已删除文件。
  2. **第 2–3 条只排除“基线 profile 已 ignore”，漏了“基线 `.gitignore` 已忽略”**：
     - **失败输入**：Python / Rust 委托项目已合并接入（`main` 已有 `docaxioms.json`，故第 2 个 PR 起入口文件一半已是硬 gate）；项目按常规只在 `main` 的 `.gitignore` 里写了 `.venv/` 或 `target/`，并未重复写进 `docaxioms.json` 的 `ignore`。本地或 CI 安装依赖后，第三方包自带 `.venv/lib/python3.12/site-packages/pkg/AGENTS.md`。不跳 ignore 的 walk 扫进 `.venv/`，因 `.venv` 不在基线 `profile.ignore` 中而将该文件归入 `P`，随后被 `.gitignore` 命中 → **底线 6 直接 FAIL**。
     - **修法**：把第 3 条“排除基线已 ignore 的路径”写明为**排除基线 `profile.ignore` 或基线 `.gitignore` 已经忽略的路径**（`base..HEAD` 新加进 `.gitignore` 以藏匿 `svc/AGENTS.md` 的路径不在基线 `.gitignore` 里，照常被挡；基线原本就忽略的 `.venv/`、`target/` 直接跳过）。
- **§4**：**同意**。
- **§5**：**第 1、2 条同意（小注：`allowed()` 生成的 `ignore`/`autonomy` 等行本来不带 `template` 键，第 2 条括注写“即 `differences()` 输出形状、不带 `from` 键”更准）；第 3 条三分法须先判 `degraded` 以免被 `resolveBase` 的 `HEAD` 回退骗过**：
  - **失败输入**：看 `src/check.mjs:75`——当仓库有提交但没有 `origin/main`（或浅克隆无共同祖先）时，`resolveBase` 返回的是 **`{ base: head, degraded: "base ... so HEAD was used instead" }`**（注意 **`base` 非空，等于 `HEAD`**！）。在无远端本地委托项目里，agent 用 `By: agent (D-1)` 新增 `"ignore": ["vendor"]` 并执行 `git commit` 后生成报告与验收单：此时 `base`（即 `HEAD`）树里**有** `docaxioms.json` 且与工作树一模一样！若三分法不先看 `degraded` 而直接看“`base` 树里有没有 `docaxioms.json`”，就会误入第 1 支拿工作树跟 `HEAD` 比出**零差异**，治理报告漏报退化，验收单第 5 行再次打出**“没有”**。
  - **修法**：明确三分法顺序——① **`degraded !== null`**（含非 git、无提交、缺远端/浅克隆退回 `HEAD`）一律进“拿不到基线”分支，绝不拿回退的 `HEAD` 充当基线 profile（§2、§3 判“有无基线”同此口径）；② **`degraded === null` 且 `<base>:./docaxioms.json` 存在** → 对照基线 profile；③ **`degraded === null` 且 `<base>:./docaxioms.json` 不存在** → 首次接入，对照模板。

结论：有条件一致（条件：① §2 在 `delegated` 下凡收下非 `agent` 允许块作 `owner` 批准用的决定行及 supersede `owner` 决定的行均须显式写 `By: owner`，防首次接入/无基线时用空 `By` 绕过底线 2–3；② §3 `.gitignore` 判定去掉 `--no-index` 以免误报已跟踪文件，且“基线已 ignore”同时包含基线 `profile.ignore` 与基线 `.gitignore` 以免第 2 个 PR 起 `.venv`/`target` 内第三方 `AGENTS.md` 打爆底线 6；③ §5 三分法（及 §2/§3 有无基线判据）先判 `degraded !== null` 进“拿不到基线”，不把 `resolveBase` 回退的 `HEAD` 当作基线树）
