已读 `mode-brief15.md`、`agy-mode15.md`、`pi-mode15.md`、`mode-brief16.md` 与 `mode-agreed.md`，并对照 `main` 分支源码（重点核对了 `src/relaxations.mjs`）逐条检查完毕。**“有没有基线”与 §3 全部同意**；在 **§5 第 3 条（`differences(基线, 当前)` 写错 `template` 字段值导致永久 `pending`）** 和 **§2 第 4 条（无基线 profile 时存量 5 格 `superseded` 旧链条误报 FAIL）** 各抓出一处具体失败输入。

---

## 逐节核对

- **有没有基线**：**同意**。
- **§2**：**第 1、2、3、5 条同意**（第 2 条实现留心：查基线行在基线树里的允许块时，按该行在**基线决策表**里的 `Landing` 路径去 `<base>` 树取，以免本批迁移落点文档并改链接目标后失配）；**第 4 条（无基线 profile 时“把 owner 行标 superseded 的行必须显式写 `By: owner`”）会误伤存量 5 格旧表的推翻链**：
  - **失败输入**：存量项目首次接入 `delegated`（`origin/main` 无 `docaxioms.json`，但原有 `docs/decisions.md` 被 AD-14 保留；或无远端 `degraded`），旧表里有接入前的两条 5 格行：`| D-2 | Cache | Mem | superseded by D-4 | - |` 与 `| D-4 | Cache | Redis | active | [d](d.md#c) |`（均为空 `By`）。无基线 profile 时 `D-2` 空 `By` 算 `owner`，`D-4` 因取代了 `D-2` 被要求“必须显式写 `By: owner`”而直接 **FAIL**。
  - **修法**：① 首次接入若有基线树且 `<base>:./<decisions.file>` 存在，其中已有行本就属于基线旧行，直接豁免；② 真无基线决策表时，收准为**“把*显式写了 `By: owner`* 的行标 `superseded` 的行，必须显式写 `By: owner`；把空 `By` 行标 `superseded` 的行不得是 `By: agent`（空 `By` 放行）”**——委托行 `D-1` 已强制显式 `By: owner`，故取代委托行仍必须显式 `By: owner`，同时存量 5 格旧表零误伤。
- **§3**：**同意**。
- **§5**：**第 1、2 条同意；第 3 条直接调 `differences(基线 profile, 当前 profile)` 会在所有带 `template` 键的项上产出错误行，导致去重失效且照抄后永久 `pending`**：
  - **失败输入**：模板 `card.maxLines = 45`，基线 profile 已确认放宽为 `80`，本批改为 `90`。看 `src/relaxations.mjs:16, 39, 162, 167`：`difference(set, template, now)` 会把**第一个参数**的值写进 JSON 的 `"template"` 键！因此：
    - `differences(基线 profile, 当前 profile)` 产出：`{"set":"card.maxLines","template":80,"now":90}`（`template` 成了 `80`）；
    - `relaxations().pending`（固定调 `differences(模板 profile, 当前 profile)`）产出：`{"set":"card.maxLines","template":45,"now":90}`（`template` 是 `45`）。
    - **后果**：① 两者 `canonical()` 不同（`80 !== 45`），按 `canonical()` 去重失败，验收单第 5 行同时印出两行矛盾 JSON；② 若把 `template:80` 那行照抄进 `docaxioms-allow` 块，`relaxations()` 只认 `template:45`，**永远匹配不上、永久卡在 `pending`**（所有走 `difference()` 的键——`card.*`、`budgets`、`reachable`、`entries`、`pathPrefixes`、`log`、`decisions.*`、`research.*`、`history.*` 全部如此；且若基线为 `100`、本批收紧为 `80` 仍宽于模板 `45`，`differences(基线, 当前)` 返回空，还会漏掉 AD-16 要求重签的新确认行）。
  - **修法（同样不另造比较器，直接做集合差）**：令 `baseSet = new Set(differences(模板 profile, 基线 profile).map(canonical))`，将“这一批相对基线的放宽变化”定义为 **`differences(模板 profile, 当前 profile).filter(one => !baseSet.has(canonical(one)))`**。每行都出自 `differences(模板, 当前)`，`template` 键恒为模板值（`45`），与 `pending` 100% 同形状、同 `canonical()` 键，照抄进确认块一次即清。

结论：有条件一致（条件：① §5 第 3 条不能调 `differences(基线 profile, 当前 profile)`（会把基线值写进 `template` 键导致与 `pending` 不等、照抄后永久 `pending`），改为 `differences(模板 profile, 当前 profile)` 滤掉已在 `differences(模板 profile, 基线 profile)` 中的 `canonical()` 行；② §2 第 4 条在无基线决策表时，仅对取代**显式 `By: owner`** 行的决定强制要求显式 `By: owner`（取代空 `By` 旧行只禁 `By: agent`、放行空 `By`；首次接入但基线树已有决策文件时其中旧行照旧豁免），以免误杀存量 5 格旧表的 `superseded` 链）
