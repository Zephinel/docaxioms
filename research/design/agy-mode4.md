已读 `mode-brief4.md` 与 `pi-mode3.md`，并再次对照 `main` 分支源码（`templates/docaxioms.json`、`src/relaxations.mjs`、`src/check.mjs`、`test/onboard.test.mjs`）逐条核对。我第 3 轮的 5 项条件均已吸纳，Pi 第 3 轮的条件我也总体接受，F 条不采纳“先斩后奏”我也接受；只在 **C 条新合入的两句话**上发现两处与现有代码/数学集合直接冲突的写法，修清这两句即可直接定稿。

---

## 1. 我第 3 轮的每个条件核对

1. **条件 ①（`check` 只在“请求 `delegated` 但未生效/已失效”时写 `notes`，正常 `direct`/`delegated` 保持 `ok`；与 `onboard` 共用过渡文件排除与真实路径归一）**：**已按我的意思落下**（见 B 条第 2、3 点，抽离 `src/decisions.mjs` 的边界也很干净）。
2. **条件 ②（`ignore` 扫未应用 `profile.ignore` 的原始文件集；禁区补齐 `entries` 与各角色文件、保留原 `docs/log.md`；`landedSection` 缺失标题问题处理）**：**落下了，但 C.3 / C.20 的“按路径范围不覆盖任何受检范围”字面写法有一个集合论死结**（见下方第 4 节输入 1）：
   - 模板的 `reachable` 是 `"(^|/)docs/"`（匹配任意深度的 `docs/` 子目录），而“agent 文件可能出现的位置”也是任意目录。如果对新增目录 `ignore`（如 `"vendor"` 或 `"testdata"`）按**纯假设路径集合不相交**判断，那么假设路径 `vendor/docs/a.md` 必然命中 `reachable`、假设路径 `vendor/AGENTS.md` 必然命中 agent 文件位置——结果是**没有任何目录能通过 C.3，目录级 `ignore` 白名单变成空集**。
   - **修法**：把 C.3 写成两步判定即可兼顾两头——① **路径自身检查（不看磁盘有无文件）**：新增项 `X` 本身及直接子项 `X/_` 不匹配 `reachable`（故空的 `"docs/archive"` 判放宽），`X` 不是任何 `entries`/角色文件/过渡文件/`AGENTS.md`/`CLAUDE.md`（不分大小写）本身或其祖先目录（故 `"docs"`、`"README.md"`、`"claude.md"` 判放宽）；② **原始文件集检查（扫未过滤 `profile.ignore` 的实存文件）**：被该 `ignore` 命中的实存文件里（含缺陷 32 跨层级命中，如 `"messy"` 命中实存的 `docs/messy/a.md`，或实存的 `vendor/docs/a.md`、`vendor/AGENTS.md`），没有任何一个落在受检范围内。至于未来往已忽略的 `vendor/` 里新建 `AGENTS.md`，如 C.20 括号所写，由报告提示（且一旦新建，下次 `onboard` 扫原始文件集就会立即翻成放宽）。
   - 另外 `landedSection` 已整体移入放宽检查，并把缺失标题 `Infinity` 单列进缺陷表，**完全同意**。
3. **条件 ③（落地节必须是标题节，改放 `<文档目录>/README.md` 的 `## Autonomy`，`AGENTS.md` 只留一行路由链接；`init` 不写具体 `D-1` 字面量、不改既有决策表）**：**已按我的意思落下**（见 D、F 条）。*（实现小提示：`bin/docaxioms.mjs` 解析 `init` 参数时允许 `-d` 与 `--autonomy=delegated` 同传，与现行 `-d --core` 一致；`update` 拒绝 `--autonomy`。）*
4. **条件 ④（日志识别前缀改用纯 ASCII `Delegated (D-x): <决定> (<理由>)`）**：**已按我的意思落下**（见 E 条）。*（实现小提示：计数时用 `markdown.mjs` 现成的 `withoutAnyCode` 代替 `withoutFences`，顺手跳过行内代码里的格式示例。）*
5. **条件 ⑤（子目录开放研究迁根 `research`、`CHANGELOG` 与 `docs/log.md` 并列、既有无横幅 `history` 死锁保留请示兜底）**：**已按我的意思落下**（见 H 条）。

---

## 2. 对 Pi 第 3 轮条件的表态

1. **B 条：精确匹配整行 JSON，且要求“恰好一条 `active` 决定”收下 `autonomy` 行（0 条或多于 1 条均回退 `direct` + `note`），多处写明 profile 键只是请求值**：**接受**。绑定唯一决定 ID 能保证撤回该决定时委托必定失效（实现时按去重后的决定 ID 集合 `ids.size === 1` 判，避免同一条决定行里重复出现链接被误判为多条决定）。
2. **C 条：把 `history.base`、`card.file`、`decisions.landedSection` 全部移出结构适配、改判放宽，且 `log` 结构适配只接受字面文件路径（禁 glob）**：**接受**。`history.base = "HEAD"` 让历史与 `codeToDocs` 空转的攻击路径确实致命，移出白名单最干净。
3. **H 条：根目录 `CHANGELOG.md` 判结构适配、`docs/CHANGELOG.md` 因命中 `reachable` 按 C 判放宽（不搞文件名特例）**：**接受**，规则透明一致。
4. **C.22 / J 条：加 schema 键审计测试**：**接受审计测试本身，但不接受 C.22 后半句“把删除 `codeExtensions`、`research.openUntil` 纳入 `differences()` 比较并判放宽”的写法**（见下方第 4 节输入 2）：
   - `differences(template, now)` 只拿当前 profile 跟 **`templateProfile()`** 比（AD-16，不读 git base）；而 `templates/docaxioms.json` 里 `codeExtensions` 是空数组 `[]`、`research.openUntil` 根本未设置（`undefined`）！
   - 相对模板而言：项目没写 `codeExtensions` 跟模板 `[]` 读的代码文件数一样是 0；项目加上 `codeExtensions: [".py"]` 或 `research.openUntil: "## Done"` 都是**比模板更严**（`src/check.mjs:667` 中未设 `openUntil` 时 `lastOpenLine = Infinity`，设了反而收紧开放范围，且 `test/onboard.test.mjs:255,259` 已明确断言设置这两个键产生 **0 条** `pending`）。如果项目曾经配了 `[".py"]` 后来又删回 `[]`，拿 `now` 跟 `template` 比根本看不出它存在过（`src/relaxations.mjs:66` 已写明这一边界）。
   - **修法**：在 `relaxations` 的 schema 键审计测试里，将 `codeExtensions`、`commands`、`sections`、`codeToDocs`、`evolutionary`、`research.openUntil`、`projectChecks` 明确归入 **“不与模板比较（模板为空或未设，相对模板配置它们只会变严；项目配置后又删除由对比 git base 的‘治理文件变更的报告’捕获）”**，不要在 `differences(template, now)` 里对它们报错。

---

## 3. 关于 F 条不采纳“没有原话时先按委托做完再请 owner 确认”

**完全接受。** B 条已经定死“owner 的 `active` 决定落下之前，有效模式就是 `direct`”；如果在有效模式仍是 `direct` 时就按 `delegated` 先把事情做完，确实自相矛盾且构成先斩后奏。按直管规则先用一句话让 owner 确认委托（或者回答批量带推荐答案的问题），收到原话落入决策表后再激活 `delegated`，逻辑完全自洽。

---

## 4. 本版还会出问题的具体输入（仅剩上述两处）

1. **输入**：项目在委托模式下往 `docaxioms.json` 加 `"ignore": ["vendor"]`（仓库里只有 `vendor/lib.js`，没有任何 `.md` 和 agent 文件）。
   **按本版 C.3 + C.20 字面会发生什么**：由于 `reachable` 正则是 `"(^|/)docs/"`，而 C.3 要求“按路径范围（不按现在有没有文件）判断它不覆盖 `reachable` 和任意大小写 agent 文件可能出现的位置”，`vendor/` 这个路径范围天然包含子路径 `vendor/docs/x.md`（命中 `reachable`）和 `vendor/AGENTS.md`（命中 agent 文件可能出现的位置），导致 `"vendor"`（以及任何目录名）全部被判为**放宽检查**，C.3 的目录 `ignore` 白名单实际上恒为空。按第 1 节第 2 点的“路径自身/直接子项 + 实存原始文件集”两步法写清即可消除。
2. **输入**：项目在 `docaxioms.json` 设置 `codeExtensions: [".js"]`、`research.openUntil: "## Later"`（或保持模板默认的 `codeExtensions: []`、无 `openUntil`），运行 `test/onboard.test.mjs:250-262`。
   **按本版 C.22 后半句会发生什么**：`differences(template, now)` 没有 git base，只看得到模板（`codeExtensions: []`、`openUntil: undefined`）；若把未设/空数组判放宽，刚 `init` 出来的新项目就会凭空多出 `pending`（破“新项目零待确认”测试 `:243`）；若把设了值判差异，则直接打挂 `:255,259`“更严设置不列待确认”的测试。把“删已启用扩展名/`openUntil`”归回基于 git base 的“治理文件变更的报告”，在 `differences()` 的键审计里标为“不与模板比较（附理由）”即可。

结论：有条件一致（条件：① C.3 对新增 `ignore` 的判定写清为“路径自身及直接子项 `X/_` 不落入 `reachable`/入口/角色/agent 文件名，且未过滤 `profile.ignore` 的实存文件集中无受检文件被其命中”，避免因假设子路径 `X/docs/…` 和 `X/AGENTS.md` 让所有目录 `ignore` 全军覆没；② C.22 中 `codeExtensions`、`research.openUntil` 等模板为空/未设的键在 `differences(template, now)` 的 schema 审计中归入“不与模板比较（删已有配置归 git base 治理变更报告）”，不破新项目零差异与增严零差异契约）