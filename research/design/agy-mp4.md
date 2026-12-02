核对第 4 轮改动（`mp4.diff` 及改后 `balanced-agreed-e6eaec6.md`，对照第 3 轮两方发现）。第 3 轮全部发现均已落实，本仓静态门禁（链接、锚点、路径前缀、命令）不受影响；本轮新合成的 `balanced-agreed.md:29` 与加严的 `:37` 引入 **3 条 P2**，`:5` 有一处 **P3** 口径收窄。

## P0 / P1

无。

## P2（3 条）

### P2-1 `balanced-agreed.md:29` 的“不算这里的‘改动’”未覆盖允许行归属，改落点可越权认领新差异或让空 By 旧行丢确认
- **位置**：`research/design/balanced-agreed.md:29, 34`，对照 `research/design/mode-agreed.md:24`、`research/迭代方案.md:259`。
- **复现**：第 2 阶段 3b（`迭代方案.md:259`）已锁死基线行的“问什么 / 决定什么 / By”，基线 `active` 行唯一能合法改的格就是 `Landing`。`:29` 写“只改状态（按合法转移）或落点的行不算**这里的**‘改动’……不要求补 By”；若“这里的”只豁免 `:29` 写时委托校验与 `:24` 必填 `By`，而在 `:24`（“新出现的允许行要由一条新增或**改动**、写了 By 的行收下”）与 `:34`（“未改动的旧行不认领……”）里仍算“改动的行”：
  1. `balanced`（或 `delegated`）下，agent 改任一条基线 `By: owner` 行的 `Landing` 锚点并在该节塞入新允许行 `R ∈ N`，不用新增 `By: owner` 行即可让旧行以 `owner` 身份认领 `R`（绕过 `balanced` 禁放宽，也绕过 `delegated` 只管 `By: agent` 的同批规则）；
  2. 文档拆分或退役搬移落点时，基线空 `By` 旧行改了 `Landing` 且按 `:29` 不补 `By`，在 `:24` 里既不算“本批没动的行”也不满足“改动、写了 By 的行”，原有允许行会掉回 `pending`。
- **改法**：去掉 `:29` 的“这里的”（治理报告 `迭代方案.md:88` 仍照列改过状态或落点的旧行），并在 `:29`/`:34` 写明：只改状态或落点的基线行在 By 校验与允许行归属里一律按“未改动的旧行”算，只认领其基线 `Landing` 在基线树里原有的允许行；本批新出现的允许行（含 `N`）只能由**本批新增**的 `active` 行收下。

### P2-2 `balanced-agreed.md:29`“约束落在取代它的那条新增行上”漏掉无取代行的 `withdrawn`，且未把“`superseded` 须指本批新增行”写成门禁谓词
- **位置**：`research/design/balanced-agreed.md:29`，对照 `research/design/mode-agreed.md:24`、`core/GUIDE.md:30-31`。
- **复现**：`:29` 免除状态变更行重验委托与补 `By` 的理由是“约束落在取代它的那条新增行上”，但合法状态转移有两处让该前提落空：
  1. **`withdrawn (<when, why>)` 没有取代行**（`GUIDE.md:31`）：切换模式使旧委托 `D-old` 失效后，历史 `By: agent (D-old)` 行或基线 `By: owner` / 空 `By` 行被直接改成 `withdrawn (...)` 时，没有任何新增行触发写时 gate，agent 不写 `By: owner`、无当前有效委托也能单方废止旧决定；
  2. **指向基线旧行或 `partly superseded`**：`:29` 把“新增行”写成解释而非校验条件，`:24` 又只写“把 owner 行标 `superseded`”。有基线决策表时，把基线 owner 行改成 `superseded by D-1`（`D-1` 是基线已有的显式 `By: owner` 委托行，本批未新增行），或改成 `partly superseded (... by D-agent)`，字面上都能过。
- **改法**：在 `:29` 补齐状态变更的配对门禁（有基线决策表时）：
  1. 基线行新标为 `superseded by <id>` 或 `partly superseded (... by <id>)` 时，`<id>` 须是**本批新增**的 `active` 行（原行是显式 `By: owner` 或基线空 `By` 时，`<id>` 须显式 `By: owner`，两类同判）；
  2. 基线行新标为 `withdrawn (...)` 时：原行为 `By: agent (D-x)` 的，要求 `D-x` 此刻仍是当前模式的有效委托行（旧委托失效后只能走新增行 `superseded by <id>`）；原行为 `By: owner` 或基线空 `By` 的，要求括号内显式写 `by owner`（或走新增 `By: owner` 行取代）。

### P2-3 `balanced-agreed.md:37` 底线 4“不得增、删、改 `init.docs`”未限定“有可用基线 profile 时”，按“首次接入对照模板”会让首次接入必败
- **位置**：`research/design/balanced-agreed.md:37`，对照 `research/design/mode-agreed.md:33, 39`、`src/manage.mjs:140-148, 401-402`。
- **复现**：`init()` 落盘 `docaxioms.json` 总会写入 `"init": { "docs": folder }`，而 `templateProfile(folder)`（`templates/docaxioms.json`）没有 `init` 键（`undefined`）。按 `mode-agreed.md:33, 39`，首次接入（基线树无 `docaxioms.json`）“对照模板”，且底线 4 不降为报告；直接判“`init.docs` 须与对照对象一致，不得增、删、改”会把首次接入 `init` 写下的 `init.docs` 判成“新增”而必 FAIL。
- **改法**：`:37` 改为：“底线 4 加锁：**有可用基线 profile 时**，`init.docs` 须与基线 profile 一致，不得增、删、改（它决定模板参照系；首次接入无基线 profile，伪造 `init.docs` 已由底线 4 其余角色键对照 `templateProfile(init.docs)` 拦住）。”

## P3（1 条）

### P3-1 `balanced-agreed.md:5` 把原兜底代换拆成两类后，字面漏掉 `mode-agreed.md:79` 等非“底线/时机”条文
- **位置**：`research/design/balanced-agreed.md:5`，对照 `research/design/mode-agreed.md:62-63, 79`。
- **复现**：`:5` 拆成“底线与时机看当前值……；By 与决策表的规则看基线或当前任一……”，使 `mode-agreed.md:79`（“`differences()` 补 `autonomy`，只在当前有效值为 `delegated` 时出”）等既非底线也非时机的条文字面悬空。
- **改法**：`:5` 改为：“By 与决策表的规则看基线或当前任一 ∈ `{balanced, delegated}`（含退回 direct 的那一批）；**其余条文**（底线、时机、`differences()` 等）看当前值 ∈ `{balanced, delegated}`。”

结论：没有 P1 及以上；有 3 条 P2（`balanced-agreed.md:29` 只改落点未同步纳入允许行归属的“未改动旧行”、`:29` 状态转移漏拦无取代行的 `withdrawn` 与指向基线旧行的 `superseded`/`partly superseded`、`:37` 底线 4 锁 `init.docs` 未排除首次接入对照模板）和 1 条 P3。
