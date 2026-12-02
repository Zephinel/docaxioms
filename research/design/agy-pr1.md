# 三种模式分界原则审视（A 防腐化保更新 / B 决定权分配）

按 owner 2026-12-02 原则：**A 类（保证文档不过时、不腐化、按时更新）三种模式都应具备**（阻断级别可随人机权责调整，但不能在某模式缺席）；**B 类（谁拍板、谁能确认放宽、代定范围与汇报契约）随模式调整**。即使在 `direct` 模式下，日常写代码和改文档的执行者往往也是 agent，只是决定权在人；若 A 类机制在 `direct` 缺席，文档同样会静默失真或被藏进盲区。

---

## 1. 现仅在非 direct（或归在委托首版）但属于 A 的机制逐项判断

### 1.1 代码与文档连线检查（有源码而 `codeExtensions` 为空；K3 描述既无代码 pin 也不在 `codeToDocs`）
- **归类与应否扩至三模式**：**纯 A，应扩到三种模式**。模板默认 `codeExtensions: []`；`direct` 下若漏配扩展名或新增描述文档未挂任何 pin/`codeToDocs`，代码演进时没有任何机械信号能触达该文档（A2, M2）。
- **direct 下的级别与形式**：`check` 中的 **`aid`**（报计数与未连线文件，不改退出码）。
- **打扰/误报与具体输入**：
  1. **纯规范/空代码仓库**（如刚 `init -d` 只有 `.md` 和 `package.json`）：前半句判“有源码而 `codeExtensions` 为空”，无源码文件时不触发；若仓库已有 `scripts/build.mjs` 而 `codeExtensions` 仍为 `[]` 则报出（属真缺口）。
  2. **纯路由/索引页或跨模块概念页**（如 `docs/README.md`、`AGENTS.md`、全局术语页）：若把路由入口（`entries`）或角色文件（`card`、`decisions`、`log`、`research`、`history`）算进需挂代码的描述，会必现误报。判据须排除角色文件、纯路由入口及 `garden.exempt`。
- **对现有项目影响**：本仓库按 AD-7 只作报告；`direct` 消费项目升级后 `check` 退出码仍为 0，未配 `codeExtensions` 或有悬空 K3 描述的项目会多一行 `aid`（启用 `--strict-aids` 的 CI 会变红，补配即可）。

### 1.2 `garden` 阈值提醒与日志 `Garden:` 行（距上次 `Garden:` 触及代码提交 ≥ 10，或当次 `codeToDocs` 命中 ≥ 3）
- **归类与应否扩至三模式**：**A + B 复合——定量触发提醒与 `Garden:` 记录格式属 A，应扩到三种模式**；“是否由 agent 自动新开只读会话执行并代修描述”属 B（`direct` 由人或人指令 agent 做；`balanced`/`delegated` 由 agent 主动开只读会话做）。`direct` 下原本全靠人凭记忆跑 `garden`，缺少定量触发器会导致长期不核对语义（A0, A2, A6）。
- **direct 下的级别与形式**：`check` 中的 **`aid`** + `core/GUIDE.md`、`GARDEN.md` 的 `Garden:` 行格式规程。
- **打扰/误报与具体输入**：
  1. **历史已有 ≥10 次代码提交、从未写过 `Garden:` 行的存量 `direct` 项目**：因“无 `Garden:` 行从首个提交起算”，升级后首次 `check` 会立即常驻一条 `aid`，直到跑一次 `garden` 并在日志记一行 `Garden:`。
  2. **未配置 `profile.log` 的项目**：没地方写 `Garden:` 行，若照算提交数会永远消不掉——**`profile.log` 缺省时，“提交数 ≥ 10”分支应降为 `note` 或跳过，只判当次 `codeToDocs ≥ 3`**。
  3. **纯格式化/重排提交满 10 次**：触发 `aid` 后抽检无漂移，记一行 `Garden: <date> checked, no drift` 即清零。
- **对现有项目影响**：本仓库按 AD-7 只报告；`direct` 消费项目升级后退出码不变，老项目首次会收到一次盘点提醒，补做一次 `garden` 记日志即消（`--strict-aids` 需先记基线 `Garden:` 行）。

### 1.3 开工核对与交付清单（及 `impact` 落地前用 `codeToDocs` + pin 降级）
- **归类与应否扩至三模式**：**纯 A，应扩到三种模式**。无论谁拍板，动手改代码前清点受影响描述与未验项、收尾时逐项核对波及的 K3 描述与 pin，都是防漏改文档的基本工序（A2, M3）。
- **direct 下的级别与形式**：**`core/GUIDE.md` 规程文字**（并入 `Before work` 与 `Accept a change`）+ 复用现有 `codeToDocs` `aid`（后续接依赖图 `impact` 命令）。
- **打扰/误报与具体输入**：改内部实现触发 `codeToDocs` glob 时仅见原有 `aid`，无新增失败或额外噪音。
- **对现有项目影响**：随 `core/` 发版更新 `GUIDE.md` 文字，不改变现有检查结果。

### 1.4 两段式交付验收（`deliver ≠ accept`：挂 `Not verified`、计划标待验收、未验不删计划不退研究、反馈按根因分三路）
- **归类与应否扩至三模式**：**A（文档状态保真与反馈分流）+ B（谁何时触发 `accept`）——状态机制与三路分流属 A，应扩到三种模式**。`direct` 下 agent 写完代码交给 owner 时同样尚未经人实跑验收（Dex 直管试跑本身就处于“已交付、待 owner 抽检”）；若 agent 当场删掉计划条目、把研究退进不可改的 `history/`（A5），一旦 owner 实测打回就会造成过早归档与失真描述（A0, A1, M1）。“验收说不对时：实现 bug 修代码或先把描述改回真实表现、补全意图加决定、推翻旧需求 supersede 旧决定”在三模式下完全通用。
- **direct 下的级别与形式**：**`GUIDE` 通用规程文字 + 待验收标记 + 第 5 阶段通用 `deliver`/`accept` 命令**。与非 direct 的唯一 B 类区别：**agent 交付给 owner 时一律停在 `deliver`**；而在 `direct` 下**若 owner 本人已当场实跑确认（或自写自验），允许直接 `accept` 一步关单**，不强制拆成两次提交。
- **打扰/误报与具体输入**：单人 `direct` 开发者自己写完功能并本地实跑通过后提交——允许一步 `accept`，不会被迫为同一人的左右手拆两次提交；仅当存在未实跑项或 agent 交给人待验时才挂 `Not verified`。
- **对现有项目影响**：本仓库与消费项目均不改变现有 `check` 退出码；随 `GUIDE` 与待验收标记统一落地。

### 1.5 验收单（6 行编号表单）与第 5 行未确认/新增放宽输出（`pending ∪ N`）
- **归类与应否扩至三模式**：**拆分处理**——
  - **属 A（扩至三模式）**：① 日志记录实跑与未实跑范围（`GUIDE` 原有 A1 要求）及阶段卡 `Not verified`；② 工具计算并暴露 `pending ∪ N`（未确认放宽与本批新引入的模板差异）。
  - **属 B（仅 `balanced`/`delegated`）**：6 行固定编号、禁用技术术语的白话汇报模板（尤第 4 行“我替你定的事”、第 6 行带默认答案提问）及整单写入 `log.md`。
- **direct 下的级别与形式**：日志保持 `GUIDE` 现有的简短技术记录（不要求填 6 行白话单）；工具侧在 `check`/`onboard` 输出中对三模式同等暴露 `pending ∪ N`（见 §1.7）。
- **打扰/误报与具体输入**：若把 6 行白话单强加给 `direct`，工程师每改一个小函数都要在 `log.md` 写第 4/5/6 行“没有”且禁用术语，会严重污染技术日志；拆分后 `direct` 零打扰。
- **对现有项目影响**：对 `direct` 现有日志格式零影响。

### 1.6 未改动的基线旧决定行不得静默认领本批新塞入的允许行（`mode-agreed` §2、`balanced-agreed` §3）
- **归类与应否扩至三模式**：**纯 A，应扩到三种模式**。现行 `src/relaxations.mjs` 只看当前树：在 `direct` 下，agent 只要把新豁免行塞进某条旧 active 决定的落点节 `docaxioms-allow` 块里、不动 `decisions.md`，旧决定就会静默替新豁免背书，架空 AD-16（“值变了就重新确认”）与 A5。
- **direct 下的级别与形式**：有基线时 `recorded()` 统一只让未改动旧行认领基线同一块中已有的允许行；新塞入行不计 `recorded` 并出 **`note`** 指明被哪条旧行丢下、需新增决定行（`direct` 下无需写 `By` 列）。
- **打扰/误报与具体输入**：仅当有人往已归档在基线里的旧决定落点节硬塞新 `docaxioms-allow` 行却不补新决定行时触发（本就违背 AD-16）；存量已确认行完全不受影响。
- **对现有项目影响**：本仓库与合规 `direct` 项目零影响。

### 1.7 有基线 profile 时“本批新增且未登记的模板差异 `N`”进日常 `check`（`balanced-agreed` §3）
- **归类与应否扩至三模式**：**检出属 A（应扩到三模式），谁有权签字确认属 B**。目前 `direct` 下 `relaxations()` 只在接入命令 `onboard` 跑，日常和 CI 跑的 `docaxioms check` 完全不管 `pending` 或 `N`——接入完成后，agent 或人在 `direct` 下改宽 `budgets` 或 `ignore` 而不记决定，`check` 静默全绿。
- **direct 下的级别与形式**：至少在日常 `check` 中对 `N` 出 **`aid`**（若 owner 同意三模式统一收口 AD-16，也可三模式同为 **`gate`**，仅确认主体随模式变：`direct`/`balanced` 只认 `By: owner`，`delegated` 认 owner 或底线内有效 `By: agent`）。存量 `pending` 与首次接入照旧只报告。
- **打扰/误报与具体输入**：`direct` 用户在分支上把 `card.maxLines` 从 45 调到 60、尚未写决定行就跑 `check`——若作 `aid`，提醒有一条新放宽待按 AD-16 确认但不阻断本地试验；若作 `gate`，须补齐 owner 决定行与 `docaxioms-allow` 才绿。
- **对现有项目影响**：因 `N = differences(T, 当前) - differences(T, 基线)`，**存量未确认差异不在 `N` 里**，现有 `direct` 项目升级后不会因历史遗留未确认项报警或变红。

### 1.8 本地 Git 钩子（防漏跑检查的作用 vs 自动安装权）
- **归类与应否扩至三模式**：**提交/推送前触发 `check` 的作用属 A**（三模式已有“CI `--require-base` 硬门禁 + 项目验证脚本 + `AGENTS.md` 必跑指令 + 可选本地钩子”四层体系）；**允许 agent 不经询问写 `.githooks/` 并改本机 `core.hooksPath` 属 B**（owner 2026-12-01 已拍板 `direct` 不自动装、只给示例）。
- **direct 下的级别与形式**：维持 README 与接入指南提供现成 `pre-push` 示例供人自选启用，不自动改本机 git 配置。无新打扰、对现有项目零影响。

---

## 2. 反过来：现三种模式都有、但其实属于 B 的机制

1. **现行 `core/GUIDE.md`、`templates/AGENTS.md`、`src/onboarding.md` 中写死的“只有 owner 能记决定 / 确认放宽”**（5 处措辞）：本质是把 `direct` 的 B 类权力分配写成了全局硬规则；第 3 阶段已计划将这 5 处改为按模式分流，方向正确。
2. **模板 `templates/docs/decisions.md` 在 `direct` 下也默认铺第 6 列 `By`（`mode-agreed` §0）**：`By` 列记录“人定还是委托下 agent 代定”，纯属 **B**。解析器 `decisionRows()` 在三模式下兼容可选第 6 列是必要的（支持模式切换与保留历史行），但让纯 `direct` 新项目的初始模板也带 `| By |` 表头，会导致直管项目每行要么重复写 `owner`、要么少写一格被 Markdown 格式化工具补成空列。建议改为 `init` 在 `direct` 下写 5 格表头、在 `balanced`/`delegated` 下写 6 格表头（切入非 direct 时再补表头），或明确 6 格模板仅作未来切模式免改表头的兼容预留。
3. **核查第 2 阶段保护层其余各项**（`--require-base`、不变量 A、`core.version` 不降、只读治理变更报告、3b 决策表与日志防改写）：均确属 **A**，无错放。公理锁与 `update --accept-axioms` 虽涉及决定权，但在三模式下恒归 owner（A0 宪章权不委托），不随模式变化。

---

## 3. 底线 1–8 审视：`direct` 下靠 AD-16 是否足够，哪几条应作 `aid`

**结论先行：`direct` 下仅靠现有 AD-16 不够。** 对照 `src/relaxations.mjs` 实现，AD-16 在 `direct` 下有三个结构性盲区：
1. **时机盲区**：`relaxations()` 只在 `onboard` 跑，日常 `docaxioms check` 不报新增未确认放宽 `N`（见 §1.7）。
2. **模板参照盲区**：`differences(template, now)` 只跟**初始模板**比、不跟**基线 profile** 比——凡是模板默认为空、项目接入后配严了又在后续提交里删掉或缩窄的项（如删掉已配的 `codeExtensions`、删掉自定义 `pathPrefixes`），对模板差异仍为 0，AD-16 完全看不见；而手改 `init.docs` 更会直接漂移模板参照系 `baseline(p)`。
3. **Profile 外与非放宽键盲区**：`.gitignore` 不在 profile 里，`core.*` 不进 `differences()`，`history.base: "HEAD~1"` 即使经人登记也会在多提交分支上遮住前序提交，使基线检查名存实亡（A6）。

在不限制 `direct` 下 owner 决定权（不锁死配置、不阻断合法调整）的前提下，底线 1–8 在 `direct` 下应这样设：
- **底线 1（委托开关）**：纯 B，`direct` 无需设（两侧 `direct` 若出现无有效委托的 `By: agent` 新行，由 `By` 写时 gate 拦即可）。
- **底线 2、3（预算上限、豁免键）**：这些键全在 `differences(模板, 当前)` 覆盖内，人在 `direct` 下有权调整，无需单设底线 `aid`；只需补上 §1.7（日常 `check` 对未登记新增差异 `N` 出 `aid` 或 `gate`）。
- **底线 4（角色键、`init.docs`、覆盖集不缩）**：应在 `direct` 下对**`init.docs` 相对基线变动**（违反 GUIDE“不由手改”且漂移参照系）及**`pathPrefixes`/`reachable`/`entries` 在基线树覆盖集缩小、基线原有 `log` 文件移出**作 **`aid`**。
- **底线 5（Git 与 `history.base`）**：不在 git 仓库在 `direct` 下维持现有 `note`（允许本地无 git 试用）；但**`history.base` 设为 `HEAD`/`@` 起点表达式（如 `HEAD`、`HEAD~1`）或显式改为无法解析的 ref** 应在 `direct` 下作 **`aid`**（防假基线架空历史与 `codeToDocs` 检查，A6）。
- **底线 6（受保护集合 P 不被 `ignore`/`.gitignore`/新增 `log` 吞掉 + 无检查读的 `.md`）**：定稿已定在 `direct` 下作 **`aid`**，完全正确（堵住 `.gitignore` 与宽 `ignore` 藏文档盲区；注：若项目刻意把含 `.md` 的 `vendor/` 放进 `ignore`，“无检查读的 `.md`”会持续报一行计数提醒，符合 M2 显式暴露盲区的要求）。
- **底线 7（`core` 锁定与版本）**：第 2 阶段已有“`core.version` 不删不降（`aid`）”；应在 `direct` 下补齐**同版本下 `core.files` 哈希相对基线变动、公理哈希无引述原话决定而变动、`core.dir`/`core.source` 改动**作 **`aid`**（防“连 core 副本带 json 哈希一起私改”绕过当前树校验）。
- **底线 8（`codeExtensions` 不缩小、`ignore` 不吞基线已覆盖源码）**：应在 `direct` 下从“仅列在治理报告”升为日常 `check` 的 **`aid`**（一旦合入主干基线更新后 `aid` 自动消失，仅在缩圈当次 PR 提醒审阅人，无永久打扰）。

---

## 4. 对总次序（第 2、第 3 阶段）与待决定项的影响

### 4.1 总次序调整（按“不改 `core/` 提前进第 2 阶段，改 `core/` 留第 3 阶段同批发版”切分，消费项目仍只 `update` 一次）
- **挪到第 2 阶段（保护层，三模式同开，纯 CLI 逻辑、不改 `core/`）**：
  1. **代码与文档连线 `aid`**（提前在 Dex 试跑中积累真实信号，服务 AD-7）；
  2. **底线 4/5/6/7/8 的三模式共用 `aid`**（底线 6 的 P 集合 `aid` 与无检查读 `.md` `aid`、底线 4 缩圈与 `init.docs` `aid`、底线 5 `HEAD`/`@` 假基线 `aid`、底线 7 完整 `core` 基线异动 `aid`、底线 8 源码脱钩 `aid`；第 3 阶段只需为非 direct 加一行升 `gate` 的模式判断）；
  3. **旧决定行防塞新豁免 `note`** + **有基线时新增未登记差异 `N` 进日常 `check`（第 2 阶段先统一作 `aid`）**。
- **留在第 3 阶段，但改为对三种模式同批发布（因需改 `core/GUIDE.md`、`core/GARDEN.md` 或依赖待验收语法）**：
  1. **`garden` 阈值 `aid` 与日志 `Garden:` 行格式**（三模式共用阈值 `aid`；仅执行主体分工按模式写）；
  2. **两段式交付验收的文档状态规程与待验收标记 + 开工核对/交付清单**（三模式共用 `Not verified` 与待验收标记；仅“owner 自写自验可直 `accept` vs agent 交付必停 `deliver`”按执行角色区分）；
  3. **第 3 阶段末三组对照注意**：因 `direct` 新增了上述 A 类 `aid` 与规程，对比 `direct / balanced / delegated` 时需在同一版 CLI 上重跑或补齐 `direct` 检查输出，避免把 A 类检查增量误算成模式差异。

### 4.2 对第三节待决定项的联动与新增 owner 拍板项
- **联动现有待决定项**：第 4 项（覆盖缺口进日常 `check` 作 `aid`）与底线 6 / 连线 `aid` 合并收口；第 6 项（待验收标记写法）明确为三模式通用语法；第 10 项（改 `core/` 一批）把 `Garden:` 行、两段式状态规程、开工/交付核对写成三模式通用条文。
- **需新增/修订的 owner 拍板项（并入待决定第 12 项一起拍）**：
  1. **A 类机制扩至 `direct` 的级别（推荐：同意）**：连线检查、`garden` 阈值提醒（无 `log` 时提交数分支降 `note`）、底线 4/5/6/7/8 的缩圈与假基线检测在 `direct` 下统一作 `aid`；两段式交付验收状态规程三模式通用（`direct` 下人已自验允许直接 `accept`）；旧决定行不认领新塞入允许行三模式通用。
  2. **有基线时新增未登记模板差异 `N` 在 `direct` 日常 `check` 的级别（二选一，推荐 α）**：α. `direct` 作 `aid`、`balanced`/`delegated` 作 `gate`（保留 `direct` 本地调参不阻断退出码，同时消除日常 `check` 盲区）；β. 三模式统一作 `gate`（仅确认人权限随模式变）。
  3. **纯 `direct` 初始模板是否带 `By` 表头列（可选，推荐 `direct` 写 5 列、非 direct 写 6 列，解析器均兼容）**。

---

## 5. 三种模式机制总表

| 机制 | 类别 A/B | direct | balanced | delegated |
|---|---|---|---|---|
| 基础门禁（链接/锚点、代码 pin、命令、路径、预算、章节引用、可达性、历史不可改、当前树 `core` 校验） | A | `gate` | `gate` | `gate` |
| 既有审阅辅助（`codeToDocs`、`evolutionary`） | A | `aid` | `aid` | `aid` |
| 基线可用性 `check --require-base` | A | CI `gate`（普通 `note`） | CI `gate`（普通 `note`） | CI `gate`（普通 `note`） |
| 不变量 A（现行文档/记录不静默消失，未退役不得删） | A | `aid`（`retire` 后 `gate`） | `aid`（`retire` 后 `gate`） | `aid`（`retire` 后 `gate`） |
| 决策表旧行防改写与状态转移 / 日志防改写（3b） | A | 决策 `gate`、日志 `aid` | 决策 `gate`、日志 `aid` | 决策 `gate`、日志 `aid` |
| 只读治理文件变更报告（含 `from` 基线值、`gonePaths`、`codeExtensions`、`core.*`） | A | 只读报告 | 只读报告 | 只读报告 |
| 代码与文档连线检查（有源码而 `codeExtensions` 空；K3 描述无 pin 且不在 `codeToDocs`） | A | `aid`（扩至三模式） | `aid` | `aid` |
| `garden` 阈值提醒与 `Garden:` 行（代码提交 ≥10 或 `codeToDocs` ≥3） | A（提醒）/ B（谁跑） | `aid` + `Garden:` 格式；人或按指令跑（无 `log` 时提交数降 `note`） | `aid` + `Garden:` 格式；agent 新开只读会话跑 | `aid` + `Garden:` 格式；agent 新开只读会话跑 |
| 开工核对与交付清单（`impact` 前用 `codeToDocs` + pin 降级） | A | `GUIDE` 规程 + `aid` | `GUIDE` 规程 + `aid` | `GUIDE` 规程 + `aid` |
| 两段式交付验收（`Not verified`、待验收标记、未验不删计划不退研究、反馈三路分流） | A（状态）/ B（关单权） | 通用状态规程；agent 交付停 `deliver`，owner 自验可直 `accept` | 必经 `deliver` → owner 验收后 `accept` | 必经 `deliver` → owner 验收后 `accept` |
| 实跑证据与放宽显影 vs 6 行白话验收单 | A（证据与 `pending ∪ N`）/ B（表单） | 日志记实跑/未跑，工具报 `pending ∪ N`；不填 6 行白话单 | 6 行白话验收单入日志+对话（架构事前可展开） | 6 行白话验收单入日志+对话（≤10 行） |
| 旧决定行防塞新豁免（未改动基线行不认领新塞入允许行） | A | 不认领并出 `note`（扩至三模式） | 不认领并出 `note` | 不认领并出 `note` |
| 有基线后新增未登记的模板差异 `N` 进日常 `check` | A（检出）/ B（谁确认） | `aid`（或拍板升 `gate`）；仅 `By: owner` 确认 | `gate`；仅 `By: owner` 确认 | `gate`；`By: owner` 或底线内有效 `By: agent` 确认 |
| 底线 1：模式开关与委托授权（`autonomy` 允许行与切换规则） | B | 缺省 `direct`；切离非 direct 须新增 `owner` 行并 supersede 旧委托 | `gate`（须显式 `By: owner` 确认 `balanced`） | `gate`（须显式 `By: owner` 确认 `delegated`） |
| 底线 2、3：预算上限与豁免键锁死（`budgets`、`card`、`*Exempt`） | B（限权）/ A（防藏） | 允许人调，由 owner 按 AD-16 确认（`N` 见上行） | `gate`（放宽须同批切回 `direct` 由 owner 确认） | `gate`（放宽须同批切回 `direct` 由 owner 确认） |
| 底线 4：角色键、`init.docs` 与覆盖集不缩小 | B（限权）/ A（防缩圈） | 缩圈与改 `init.docs` 作 `aid`；人可按 AD-16 确认 | `gate` | `gate` |
| 底线 5：Git 仓库要求与 `history.base` 禁 `HEAD`/`@` 起点表达式 | B（禁无 git）/ A（防假基线） | 无 git 出 `note`；`HEAD`/`@` 表达式或坏 ref 作 `aid` | `gate`（须在 git；缺省缺远端普通 `note`、`--require-base` FAIL） | `gate`（同左） |
| 底线 6：受保护集合 P 不被 `ignore`/`.gitignore`/新增 `log` 吞掉 + 无检查读 `.md` | A（防盲区）/ B（级别） | `aid`（已定） | `gate` + 无检查读 `.md` `aid` | `gate` + 无检查读 `.md` `aid` |
| 底线 7：`core` 锁定、`core.version` 不降、同版本哈希与公理不私改 | A | 基线比对异动作 `aid`（当前树失配为 `gate`） | `gate` | `gate` |
| 底线 8：`codeExtensions` 不缩小、`ignore` 不吞基线已覆盖源码 | A（防脱钩）/ B（级别） | `aid`（由仅报告升为 `check` `aid`） | `gate` | `gate` |
| 同批规则（放宽路径与本批改/删存量文件不相交） | B（防自批自删）/ A（可见性） | 不阻断 `By: owner`；治理报告列出 | 不阻断 `By: owner`；治理报告列出 | 对 `By: agent` 放宽为 `gate` |
| 决定权分层与必问清单 | B | 全部决定归 owner | 必问+架构级事前问 owner；方向内约定归 `agent (D-x)` | 必问归 owner；其余技术与日常文档归 `agent (D-x)` |
| 决策表 `By` 列、读写 `gate`、新增 agent 行见日志 | B | 5 格/空算 `owner`；禁无有效委托的 `agent` 新行 | 新增/改动必填 `By`；读写 `gate`；agent 行见日志 `aid` | 同左 |
| 本地 Git 钩子（触发检查 vs 自动安装） | A（跑检查）/ B（装钩子） | 给示例供人自选；靠 `AGENTS.md`+验证脚本+CI | 待拍板：生效后 agent 自动装（不覆盖已有） | 生效后 agent 自动装（不覆盖已有） |
| 交互式 `init` 选模式 | B | 默认高亮 / `-d` 直选，不写 `autonomy` | 只写 `autonomy: "balanced"`，待 owner 决定生效 | 只写 `autonomy: "delegated"`，待 owner 决定生效 |

结论：按新原则，连线 `aid`、`garden` 阈值 `aid`（及 `Garden:` 行）、开工/交付核对、两段式交付验收的文档状态规程、旧决定行防塞新豁免、有基线新增未登记差异 `N` 的日常检出以及底线 4–8 的缩圈/假基线/盲区检测均属 A，应扩至三种模式（在 `direct` 下以 `aid`/`note` 和通用规程呈现，既补齐 AD-16 只比模板、不在 `check` 跑、管不到 `.gitignore`/`core.*`/`codeExtensions` 的盲区，又不限制人的决定权、不给存量项目制造误报阻断）；不改 `core/` 的纯 CLI `aid` 宜提前并入第 2 阶段保护层，改 `core/` 的规程留在第 3 阶段对三模式一次发版，仅把谁拍板、谁签字确认放宽、`By` 列委托链、6 行白话验收单与自动装钩子留作随模式变化的 B 类机制。
