# docaxioms“直管 / 委托”模式（原称“严格 / 宽松”）方案调研（第 1 轮）

基于本仓库 `main` 分支现行规范与源码（`core/`、`src/onboard.mjs`、`src/relaxations.mjs`、`src/check.mjs`、`src/profile.mjs`、`src/manage.mjs`、`src/onboarding.md`、`docs/decisions.md`、`research/迭代方案.md`）做只读分析。

先点出一个源码级根因：在 Dex 副本试跑中，agent 之所以停下来一次问 6 组问题，除了 `src/onboarding.md` 写着“不确定就问”，更直接的机械原因是 **`src/relaxations.mjs`（第 69–111 行）把两类完全不同的差异混在了一起**——无论是把比较基线改成 `origin/master`、把 `CHANGELOG.md` 加进 `log`、用 `landedSection` 冻结旧表、排除测试夹具目录，还是真正调高 `budgets` / `card` 上限、删掉门禁角色，统统作为 `owner to confirm` 输出，并要求一条 `status === "active"` 的 owner 决策配 `docaxioms-allow` 代码块才能消掉。对工程师这很诚实；对不懂软件工程的 vibe coding 用户，这些 JSON 差异行既看不懂，也不该由他拍板。

下面按简报的 9 个问题逐项展开，并在文末汇总所有需要 owner 拍板的决策点。

---

## 1. 它和 A0 怎么相容

### 1.1 公理不改即可相容，靠两道边界成立
`core/AXIOMS.lock.md` **一字不改**即可支持该模式，但不能笼统地说“宽松模式下软件做什么也由 agent 定”（那会直接违背 A0），而必须划清两道边界：

1. **区分“软件应该做什么（产品意图，A0 本体）”与“工程实现和文档编目怎么组织（技术/治理裁量）”**
   - `A0 Authority` 规定的是 *What the software should do is what its owner decided*。哪怕是非技术背景的 vibe coder，软件给谁用、有什么功能、删不删某项能力、数据存本地还是上云、花不花钱调外部服务，依然只有 owner 能定，agent 不能代定。
   - Dex 接入时暴露的 6 类问题（旧过程文档退役还是忽略、根目录文档归位、`CHANGELOG` 算不算 `log`、比较基线填哪个分支、`AGENTS.md` 提炼哪几条验证命令、旧计划与旧技术决定怎么归档）本质上**不改变软件对外行为**，而是仓库结构与文档角色的映射裁量。
2. **用一次显式的“范围委托（standing delegation）”锚定授权来源**
   - 本仓库自身已有委托先例：`docs/decisions.md` 中的 `AD-9`、`AD-10`、`AD-11`、`AD-12` 均写明 *“Left to Claude, codex and agy to settle, and their agreement taken”*——owner 把技术细则委托给 agent 定案完全符合 A0。
   - 在消费项目里，开启委托模式本身就是 **owner 做出的第 1 条真实决定**（例如 `D-1`：“工程实现与文档编目细节委托给 agent 按保守规则自主决定；涉及软件功能取舍、公理变更或放宽检查门禁时，用日常语言问我”）。后续 agent 的工程裁量都在这条明文委托之下运行，没有无源之权。

### 1.2 agent 的决定与 owner 的决定怎样区分、追认与推翻（两套方案对比）

这里有一个核心设计分叉，建议明确二选一（**推荐方案 A**）：

| 维度 | 方案 A（推荐）：职责分流，`decisions.md` 只记真 owner 决定 | 方案 B（备选）：同表分态，新增受托暂定状态（如 `provisional` / `delegated`） |
|---|---|---|
| **做法** | `decisions.md` 严格保持只记 owner 拍板的事（含开启/撤回委托模式的 `D-1`、用白话问过 owner 的产品决定与门禁豁免）。agent 自主做的技术选型和编目选择直接写入各自唯一所有者（`docaxioms.json`、K3 描述、`plan.md`、`history/`），并在 `log.md`（K1）记下依据，**不写进 `decisions.md`**。 | 允许 agent 把重大技术决定写入 `decisions.md`，但**严禁标 `active`**；参考 ADR 生命周期（Michael Nygard / MADR 区分 `proposed` 与 `accepted`），在 `check.mjs:726` 状态白名单新增 `delegated (by <id>)` 或 `provisional`，与 `active` 明确区分。 |
| **与 `GUIDE.md` 兼容性** | 完全兼容现行条文 `"Record only what the owner decided"` 与 `"in the owner's words"`，无需为决策表打补丁。 | 必须改 `core/GUIDE.md` 对 `Decisions` 表的定义（从“只记 owner 决定”改为“记 owner 决定及标明受托暂定的决定”），还要改 `check.mjs` 正则。 |
| **冷启动认知负担** | 下一个会话的 agent 不会把前任 agent 随手选的库或目录当成不可推翻的 owner 圣旨（K2），代码演进时可正常调整并同步 K3 描述。 | agent 容易把大量技术细节塞满决策表，稀释真正 K2 规范的权重（违背 A3、A7）。 |
| **事后追认（ratify）** | owner 事后觉得某项技术约定很重要、想锁成硬规矩时，说一句话，新增一条标准 `active` 决策 `D-n` 即可。 | 若允许原地把 `provisional` 改为 `active`，需在依赖图第 3b 步（决策表防改写）开状态转移白名单；若严守 A5 不改写原行，则需新增 `D-n` 并将旧行标为 `superseded by D-n`。 |
| **事后推翻（overturn）** | owner 说“换掉这个做法”，agent 直接改代码和 K3 描述、在 `log.md` 记一笔即可，连撤回旧决策行都不用。 | 将该 `provisional` 行状态改为 `withdrawn (<when, why>)` 或 `superseded by D-n`（AD-12）。 |

**判断**：采用**方案 A**。即使在严格模式下，也不是每次写代码的技术选择都进 `decisions.md`；把 `decisions.md` 留给真正的 owner 权威（K2），把受托配置适配绑定在 `D-1` 名下（见第 2、3 节），既严守 A0/M1/M3，又零噪音。

---

## 2. 模式到底切换什么

### 2.1 先立铁律：检查（gate / aid）本身绝不随模式改变
- **`docaxioms check` 和 `docaxioms onboard` 的机械门禁谓词、预算上限、断链/锚点/pin/history 防改写规则、退出码，在两种模式下完全一致。**
- 理由（A6、A7）：vibe coding 恰恰是没有人工逐行审代码的场景，agent 最容易把入口写超预算、留下断链、顺手删改历史文档。**owner 越不懂工程细节，就越依赖硬门禁替他守住文档结构底线。** 模式切换的是**“谁来做工程与编目裁量、何时停下提问、怎样出报告”**，绝不是放松检查标准。

### 2.2 现有及规划中所有“需要 owner”的触点逐项对照

| 触点 | 现行（直管 / 严格模式） | 委托（宽松模式）怎么变 | 是否仍留给 owner 及理由 |
|---|---|---|---|
| **1. 软件该做什么 / 意图冲突**（功能增删、交互/数据留存/外部计费、代码与既有 owner 决策冲突，`GARDEN.md:15`） | 停下问 owner，可带代码与架构术语；答案记入 `decisions.md`（`active`）。 | **仍停下问 owner**，但**改用无术语的结果语言**给 2–3 个具象选项及默认建议（如“登录状态在关掉浏览器后要保留吗？”）；答案按原话记入 `decisions.md`。 | **必须保留给 owner**（A0 本体：软件应该做什么是 owner 决定的）。 |
| **2. 改 `core/AXIOMS.lock.md` 与 `update --accept-axioms`**（`manage.mjs:448`） | 仅凭 owner 明文原话，记入决策表并引用原话后才可传 `--accept-axioms`。 | **完全不变**。agent 绝不可自行传 `--accept-axioms`。若升级涉及公理变更，必须用白话解释哪条原则变了，获 owner 明文同意后才执行。 | **必须保留给 owner**（AD-1、公理自锁条款；被委托人不能自己修改宪法和委托边界）。 |
| **3. 手改 `core/` 副本 vs 公理未变的常规 `update`** | 消费项目禁止手改 `core/`（A4）；常规 `update` 在治理报告列为待批。 | **禁止手改 `core/` 不变**；公理未变时的常规 `docaxioms update` 允许 agent 执行并在白话报告中告知版本更新。 | 手改 `core/` 谁都不许（A4）；公理未变的工具升级属工程维护，可委托。 |
| **4. 模式的开启、切换与撤回** | 不涉及（默认即为直管模式）。 | **开启或切回都必须由 owner 决定**，记为 `decisions.md` 的 `active` 决策，agent 不得自行切换。 | **必须保留给 owner**（A0：委托权只能来自委托人本人）。 |
| **5a. 接入第 2 步：推导 profile 基础键**（`codeExtensions`、`commands`、`pathPrefixes`、`history.base`） | 拿不准时问 owner；改 `history.base` 会进 `pending` 等确认。 | **不问 owner**。agent 从 Git 远端默认分支、文件后缀统计、`package.json`/`Makefile` 确定性推出并写入。 | 可委托（纯仓库客观事实映射，A1/A2）。 |
| **5b. 接入第 3–4 步：旧过程文档与过渡文件去向**（退役进 `history/onboarding/` 还是加 `ignore`） | 分类不确定时问 owner。 | **不问 owner，强制走保守默认**：凡旧说明、旧计划、过渡文件**一律退役进 `history/onboarding/` 加横幅，绝不删除，也不塞进 `ignore`**；只有明确的第三方源码/测试夹具/构建产物才进 `ignore`。 | 可委托（退役完整保留原文，符合 A5，且事后可逆）。 |
| **5c. 接入第 3、6 步：根目录文档去留与 `CHANGELOG` 角色** | 问 owner 根目录文档留不留、`CHANGELOG` 算不算 `log`。 | **不问 owner**：保留根 `README.md` 等原有根文档不动并接入可达链接网；只追加的 `CHANGELOG.md` 并入 `log`（如 `["docs/log.md", "CHANGELOG.md"]`）防误当 K3 改写。 | 可委托（不删文件、按 M1 区分记录与现状）。 |
| **5d. 接入第 3、5 步：`AGENTS.md` 写哪些规则** | 问 owner 哪些规则绑所有任务。 | **不问 owner**：只提取代码配置与原过渡文件中**已验证的构建/测试命令与明确安全禁忌**写入 `AGENTS.md`，细节下沉 `docs/`，不凭空编造业务规则。 | 可委托；若原过渡文件有疑似产品级禁令，原样保留并在白话报告列出。 |
| **5e. 接入第 3 步：旧计划与旧决策补录**（`onboarding.md:55,58`） | 列清单问 owner 哪些是他定过的决策、哪些进 `plan.md`；旧表/旧 history 格式报错时停下问。 | **旧文档里的技术决定不伪造进 `decisions.md`**，随原文档退役留存或提炼为 K3 现状；若原 `decisions.md` 有旧行缺落点，用 `decisions.landedSection` 冻结旧段；未完事项迁入 `plan.md`，存疑功能放进 `CURRENT.md` 的 `Not verified`（最多合并问一句白话“旧笔记里的 X 还要做吗”）。**但若既有历史文件无横幅且受 Git 历史比对门禁阻断，不擅改历史正文**，仅按规则补迁移或白话告知。 | 严守 A0（不造假决策）与 A5（不篡改历史记录）。 |
| **6a. 第 7 步差异批准：结构适配项（Scope/Role adaptation）**（`history.base`、`log`、`decisions.id`、`decisions.landedSection`、新增 `entries`、非文档目录 `ignore`） | 逐行展示给 owner 批准，记 `active` 决策 + `docaxioms-allow`。 | **不逐行拿 JSON 问 owner**：允许挂在开启委托模式的 `D-1` 决策名下的受托配置块中记录，并在第 8 步白话报告里汇总说明。 | 可委托（属于把模板对齐项目长相，并未降低门禁精度）。 |
| **6b. 第 7 步差异批准：实质放宽门禁（Gate loosening）**（涨/删 `card` 或 `budgets` 上限、加 `exempt`、删模板 `entries`/`pathPrefixes`、关掉检查角色、把文档或入口路径塞进 `ignore`） | 严禁为了过关放宽；确需放宽须 owner 批准并记 `docaxioms-allow`。 | **依然保留给 owner，严禁受托自签！** 超预算必须精简拆分文档，断链必须修链；若确有特殊理由非放宽不可，必须用白话向 owner 说明风险并单独获批（立新决策 `D-n`）。 | **必须保留给 owner**（否则委托模式会沦为 agent 逃避检查的后门，违背 A6/A7）。 |
| **7. 日常开发：`plan.md`、`CURRENT.md`、`research/`、`retire`、`pin`** | 计划拆解与阶段焦点主要由 owner 驱动；`retire` 预览确认（AD-13）。 | 在 owner 给定的产品目标内，agent 自主拆解 `plan.md`、建研究笔记、维护 `CURRENT.md`、执行 `pin --relocate`/`--write` 与 `retire` 归档，无需每步请示文档操作。 | 可委托（产品目标仍归 owner，文档生命周期维护归 agent）。 |
| **8. 接入第 8 步与任务收尾报告** | 输出技术向核对清单（替换路径、未决 JSON 行、`AGENTS.md` 抽查点）。 | **保留报告但改为非技术白话版**（四栏半屏摘要，见第 4 节），不抛内部配置键名。 | **必须保留报告**（A6：机械通过不证明内容正确，owner 仍需知情与体验级验收）。 |

---

## 3. 放在哪、谁能切换

### 3.1 存放在哪：`docaxioms.json` 唯一机器事实源 + `AGENTS.md` 一行路由落点
对比三种存放方式：
1. **只在 `AGENTS.md` 写一句话**：CLI（`onboard`、`relaxations`、治理变更报告）无法可靠读取，改几个词就静默失效（违背 A6）。
2. **只在 `docaxioms.json` 加键，`AGENTS.md` 不提**：本仓库刚完成“缩短必读链”（`read-on-demand`），`templates/AGENTS.md` 开工只读公理、`CURRENT.md` 和相关文档，**不要求每次冷启动先读 `docaxioms.json`**。如果入口不提，agent 日常工作时根本不知道当前是委托模式，直到碰巧改 profile 才看见（违背 A3 / M4）。
3. **推荐做法（M3 + A3 + AD-16 闭环）**：
   - **唯一机器事实源**：`docaxioms.json` 顶层键 `"autonomy": "direct" | "delegated"`（省略时默认为 `"direct"`，现有项目与测试夹具零改动兼容）。
   - **入口可达声明兼决策落点**：采用 `"delegated"` 时，在根 `AGENTS.md` 放一行简短声明（兼作开启该模式的决策 `D-1` 的 landing，满足 `check` 的 `landing-unmentioned` 门禁！），例如：
     `Autonomy: delegated (D-1) — handle engineering and documentation structure without asking; ask the owner in plain language about what the software should do, and never loosen a gate on your own.`

### 3.2 谁能切换、怎样记录、`init` 时怎么选
- **谁能切换**：**只有 owner 能切换**。切换本身是一条标准 `active` 决策（记在 `docs/decisions.md`，landing 指向 `AGENTS.md` 的声明处）。
- **默认是哪个**：**默认永远是直管（严格）模式（`"direct"`）**。在不确定用户是谁时，“多问一句”最多烦人，“擅自替工程师做主”则会造成越权破坏。
- **新项目 `init` 时怎么选**（严格对标 `AD-8` 选文档目录的设计）：
  - 传 `-d`（defaults）或**无交互终端（非 TTY，如 agent 在后台调用 `init`）**：不提问，直接取默认 `"direct"`（严格模式）并打印说明。**这保证了后台运行的 agent 无法借 `init` 静默开启委托模式。**
  - 有交互终端（TTY）且未传 `-d`、未传显式参数时：继 `Documents folder (docs):` 之后只多问一句非技术用户也能秒懂的话：
    `Autonomy — direct asks you technical choices, delegated lets the agent handle them (direct): `
  - 显式 CLI 参数：`docaxioms init <dir> --autonomy=delegated`（遵循 `GUIDE.md:82` 带值参数写成一个词 `--name=value` 的约定）。当选定 `delegated` 时，`init` 写入 `"autonomy": "delegated"` 并在 `AGENTS.md` 生成上述一行声明，同时提示用 owner 原话在 `docs/decisions.md` 记录 `D-1`（之前 `onboard` 会把它列在 `pending` 提醒落定）。

### 3.3 从宽松（委托）切回严格（直管）时，之前 agent 的决定怎么办
按 `A5`（历史记录不改写）和 `AD-12`（撤回不删行）处理，且与现有 `src/relaxations.mjs` 产生一个极干净的联动：
1. **更新模式与决策表**：将 `docaxioms.json` 的 `"autonomy"` 改回 `"direct"`（或删掉该键），更新 `AGENTS.md` 对应句子；新增 owner 决策 `D-k` 记录切回直管模式，把原委托决策 `D-1` 的状态改为 `superseded by D-k` 或 `withdrawn (<日期>, switched to direct)`，保留原行不删。
2. **已落地的文档与代码**：委托期间写下的 K3 描述、`plan.md`、`history/` 归档文件、`log.md` 记录**全部保留，不回滚、不重写**（它们记录的是真实状态与历史）。若采用了方案 A，`decisions.md` 里本来就没有掺杂假冒的 agent 决策，无需清洗决策表！（若采用方案 B，则由 `onboard` 列出剩余 `provisional` 行供严格 owner 逐条追认为 `active` 或标 `withdrawn`。）
3. **受托配置适配项自动浮出复审（现有代码天然支持）**：注意 `src/relaxations.mjs:126` 只读取 `status === "active"` 的决策行下的 `docaxioms-allow` 块！一旦 `D-1` 被改为 `withdrawn` 或 `superseded`，**此前挂在 `D-1` 名下的所有 `history.base`、`log`、`ignore` 等受托适配项，在下次运行 `docaxioms onboard` 时会自动重新出现在 `owner to confirm` 清单里**，供切回直管模式的 owner 一次性审阅（认可的转挂到 `D-k`，不认可的当场收紧）。

---

## 4. 怎样防止被滥用

结合 `AD-16` 与 `迭代方案.md` 第五节“本地边界”（同一本地用户总能绕过本地文件，强阻断靠远端 CI + 受保护分支 + owner 审批，本地靠让改动在输出和 diff 里藏不住），针对三条现实滥用路径设防：

### 4.1 防路径一：agent 在直管项目里偷开 `delegated`
- `"autonomy": "delegated"` 本身在 `relaxations.mjs` 中算作一项差异（`{"set":"autonomy","template":"direct","now":"delegated"}`），必须有 `active` 决策 + 落点声明；
- 纳入“治理文件变更的报告”（`迭代方案.md` 第二节其他小项）：相对 git base 新增或修改 `autonomy` 时，作为首条“待 owner 批准治理变更”醒目打出；有远端时，按 README 现有的 CODEOWNERS 建议保护 `docaxioms.json` 与 `AGENTS.md` 即可在 PR 阻断。

### 4.2 防路径二：agent 在委托模式下靠“涨预算 / 加豁免 / 塞 `ignore`”糊弄过关
**绝不能让委托模式把放宽设置变得不可见或可自签！** 在 `src/relaxations.mjs` 中把差异硬拆为两类：
1. **`gateLoosening`（门禁削弱，委托模式下仍禁止挂在委托决策下自签）**：
   - 调高或删除 `card.maxLines` / `card.maxChars`、`budgets` 上限；
   - 新增 `budgets.exempt`、`pathExempt`、`codeDocExempt`、`decisions.citeExempt`、`garden.exempt`；
   - 删除模板原有的 `entries` 或 `pathPrefixes`，或整块删除 `card`、`decisions`、`history`、`research`；
   - **堵死 `ignore` 逃逸洞**：凡新增的 `ignore` 路径命中了项目的 `reachable` 文档范围、包含了 `init.replaced` 过渡文件、或底下含有任意大小写的 `AGENTS.md`/`CLAUDE.md`，一律判为 `gateLoosening`！
2. **`scopeAdaptation`（结构适配，允许在委托模式下挂入 `D-1` 的受托块）**：
   - `history.base`、`log`、`decisions.id`、`decisions.landedSection`、`card.file`、新增 `entries`、以及不触碰上述红线的 `ignore`（如 `vendor`、`testdata`、`dist`）。
3. **输出始终可见**：即使 `scopeAdaptation` 已在 `D-1` 下记录，`docaxioms onboard` 依然输出一行明确计数（例如 `4 scope settings recorded under delegation (D-1); 0 looser gates`），绝不静默隐身。而任何 `gateLoosening` 若只挂在 `D-1`（开启委托的那同一条决策）下，在 `delegated` 模式中仍留在 `pending` 并提示 `loosens a check: requires its own owner decision even in delegated mode`。

### 4.3 防路径三：agent 把影响用户的决定当“技术细节”吞掉 —— 保留非技术白话报告
在委托模式下，**必须保留**接入第 8 步及重要里程碑收尾时的报告，但严禁向非技术 owner 倾倒路径和 JSON 键名，固定为**四栏白话摘要（控制在 10 行以内）**：

> 1. **已自动整理好的部分（未删任何原有内容）**：如“原有的 3 份旧说明已完整移入历史档案保存；自动接入了项目的测试命令与主分支对比。”
> 2. **记下的当前进度与待办**：一句话列出 `CURRENT.md` 当前焦点，以及从旧记录归拢到 `plan.md` 的待办标题。
> 3. **需要你拍板的功能问题（无则写“无”）**：只列影响软件怎么用、数据存哪、花不花钱的问题（最多 1–3 个选择题，附默认建议）。
> 4. **还没实跑确认的地方**：对应 `CURRENT.md` 的 `Not verified`，用大白话告诉 owner 哪块功能建议他点开试一下。

同时在 `onboarding.md` 给 agent 一条硬判据防滑坡：**“凡改变用户能看到什么、能操作什么、数据保存在哪或会不会丢、是否联网/付费的，一律算软件行为（A0），必须问 owner；仅限内部怎么摆文件和跑脚本的，才属受托范围。”**

---

## 5. 和现有档位（minimal / full）的关系

- **完全正交的两个独立维度，不应合并。**
  - **档位（`minimal` / `full`）**切的是**文档物理颗粒度与防合并冲突能力**：单文件表（9 个模板）还是一事一文件 + 生成索引（`迭代方案.md` 第三节第 6 项、第八节）。
  - **模式（`direct` / `delegated`）**切的是**工程与编目裁量的人机分工**。
- **四个象限在真实世界都存在**：
  1. `minimal` + `direct`：工程师的中小型项目（默认）。
  2. `minimal` + `delegated`：非技术用户的中小型 vibe coding 项目（最常见）。
  3. `full` + `direct`：工程师团队或多分支并行的大型项目。
  4. `full` + `delegated`：非技术创始人用多路并行 coding agents（多分支/多 worktree）长期迭代变大的产品——单文件 `plan.md` 和 `decisions.md` 会频繁合并冲突，他需要升级到 `full` 档的一事一文件布局，但他依然不需要也不应该被追问工程细节。如果把“宽松”和 `minimal` 合并成一个低配档，项目长大后就没法只升物理结构而不改协作模式。
- **与待决定第 6 项“两档的结构”的协同**：配置与概念上保持正交不合并；只在改写 `core/GUIDE.md` 时统筹篇幅，把模式差异集中在一处简短说明，不在全文到处写 2×2 分支。

---

## 6. 命名

### 6.1 为什么“严格 / 宽松”（`strict / loose | relaxed | permissive`）不合适
1. **诱导模型把“宽松”当成“检查放水”**：在几乎所有工程工具与训练语料里，`strict` vs `loose`/`relaxed` 都指门禁检查严不严。agent 一旦在上下文看到 `"mode": "relaxed"`，极易误判为允许跳过 `check` 或随便调宽预算。
2. **与本仓库现有术语正面撞车**：
   - CLI 已经有 `docaxioms check --strict-aids`（`bin/docaxioms.mjs:52`）；
   - 放宽检测模块就叫 `src/relaxations.mjs`，提示语反复使用 `looser than the template`（`onboarding.md:88`、`bin/docaxioms.mjs:194`）。再引入一个叫 `strict / relaxed` 或 `loose` 的模式，代码、文档和报错信息会彻底混淆。

### 6.2 建议命名与理由

| 位置 | 推荐命名 | 备选命名 | 理由 |
|---|---|---|---|
| **profile 键名** | `"autonomy"` | `"delegation"` / `"governance"` | 简短明确，一眼看出管的是 agent 自主裁量边界，不与 `core`、`decisions`、`strict-aids`、`relaxations`、`GUIDE` 任何现有词冲突（注：避开 `"guided"` 以免和 `GUIDE.md`、`--guide` 撞词）。 |
| **取值（英文）** | `"direct"`（默认） / `"delegated"` | `"none"` / `"engineering"`（配 `delegation` 键） | 直接扣住 **A0 Authority**：权威始终在 owner；`direct` 表示 owner 直接定夺工程细节，`delegated` 表示 owner 将工程与编目细节**委托**给 agent（受托意味着要守规矩、交账，绝不是“宽松放水”）。 |
| **中文称呼** | **直管模式 / 委托模式** | 亲定模式 / 委托模式 | 对内精确无歧义；在面向零基础用户的提示语里可括注一句白话：“直管（技术细节问你）/ 委托（技术细节交给 agent，只问你软件做成什么样）”。 |

---

## 7. 最小可交付的第一步

### 7.1 做什么与改哪些文件
第一步聚焦**把委托合同立住、跑通 `init` + `onboard` 闭环并堵死借委托放宽门禁的漏洞**，改动范围极小且封闭：

1. **`core/AXIOMS.lock.md`**：**不改**（0 行）。
2. **`core/GUIDE.md`**（需 owner 确认，因属钉住的 `core/`）：
   - 在 `## The profile` 表加一行 `autonomy`（`"direct"` 默认或 `"delegated"`，说明委托范围与切换须记为 owner 决策，引用 `A0`）；
   - 在 `## Which document owns what` 补半句：受托的工程与组织选择归入各自文档与日志，不记入 `decisions`（`A0, M1`）。
   - **硬约束核对**：不新增 `##` 二级标题（避免破坏已有项目的 `entry-guide-parts` 锚点契约），不出现 `test/check.test.mjs:758` 禁用的工具名、路径或非拉丁字符；同步更新本仓库及测试快照的 `core` 哈希（本仓库 `docaxioms.json` 只钉了 `core/AXIOMS.lock.md`，它没变）。
3. **`src/profile.mjs`**：在 `KINDS` 与 `SCHEMA` 注册 `autonomy: "direct" | "delegated"`，非法值报 `profile-invalid` 并自动剥离回退默认 `"direct"`。
4. **`src/relaxations.mjs`、`src/onboard.mjs`、`bin/docaxioms.mjs`**：
   - 将 `"autonomy": "delegated"` 纳入差异项（须有 `active` 决策确认）；
   - 将原 `differences()` 拆分为 `scopeAdaptation` 与 `gateLoosening`（含 `ignore` 逃逸判定）；在 `delegated` 已由某条 `active` 决策（如 `D-1`）确认时，允许 `scopeAdaptation` 挂在 `D-1` 下记录并单独统计展示，而 `gateLoosening` 拒绝与 `autonomy: delegated` 共用同一条委托决策（必须有独立的 owner 批准决策行，否则仍留 `pending`）。
5. **`src/onboarding.md`**：在 `Rules` 及第 2、3、7、8 步补齐 `delegated` 分支规则（保守默认不删文件、工程项不打扰、产品项用白话问、门禁不许自放宽、第 8 步四栏白话报告）。
6. **`src/manage.mjs`、`bin/docaxioms.mjs`、`templates/AGENTS.md`**：
   - `templates/` 默认文件保持 `direct` 形态（若不开启 `delegated`，生成物与现状逐字节一致或仅 `GUIDE.md` 哈希更新）；
   - `init` 增加 `--autonomy=delegated`（及 TTY 下可选一行提问；`-d` 与非 TTY 默认 `direct`），选 `delegated` 时写入 `"autonomy": "delegated"` 并在 `AGENTS.md` 插入一行委托声明。

### 7.2 怎样测试（先写在旧代码上必败的测试）
1. **`test/check.test.mjs`**：
   - `autonomy: "delegated"` 与 `"direct"` 通过校验；`autonomy: "loose"` 报 `docaxioms.json: autonomy must be "direct" or "delegated"`，且其余检查照常运行；
   - `core/` 违禁词测试继续通过。
2. **`test/onboard.test.mjs`**：
   - 未经决策确认就写 `"autonomy": "delegated"` 时，`onboard` 的 `pending` 包含 `{"set":"autonomy","template":"direct","now":"delegated"}`；
   - 当 `D-1`（`active`）确认了 `autonomy: delegated` 并在同一受托块放入 `history.base`、`log`（`CHANGELOG.md`）、安全 `ignore`（`vendor`）时，`pending` 为空且 `recorded` 标明受托记录；
   - **防滥用故障样本**：把 `{"set":"card.maxLines","template":45,"now":80}` 或 `{"set":"ignore","now":"docs/legacy"}`（命中 `reachable` 文档域）塞进同一个 `D-1` 委托块时，它们**依然留在 `pending` 未被消掉**；只有另立一条独立 `active` 决策 `D-2` 才算获批；
   - **切回严格模式回归测试**：将 `D-1` 状态改为 `withdrawn (2026-12-01, back to direct)` 并去掉 `"autonomy"` 后，原先挂在 `D-1` 下的 `history.base`、`log`、`vendor` 全部重新回到 `pending`。
3. **`test/docaxioms.test.mjs`**：
   - `init <dir> -d` 与无 TTY 的 `init <dir>` 均不设 `delegated`；`init <dir> -d --autonomy=delegated` 正确写入 profile 与 `AGENTS.md` 声明，且新项目 `check` 全绿。

### 7.3 在真实项目（Dex 副本）上怎样验证
用同一个初始 commit 的 Dex 副本做对照验证：
- 已有的 `direct` 试跑记录为基线（停下问了 6 组工程问题）。
- 在新克隆的 Dex 副本上，模拟非技术 owner 只给一句指令：“我不懂软件工程细节，按委托模式把文档接进 docaxioms，别丢原有内容，只有涉及软件功能取舍时再用大白话问我”，让全新冷启动的 agent 走完 `init` 与 `onboard --guide`。
- **五项通过判据**：① 先前 6 类纯工程/编目提问降为 0 次；② `npx --no-install docaxioms onboard` 退出码为 0、`check` 全通过；③ `gateLoosening` 为 0（未靠涨预算、删入口或把旧文档塞 `ignore` 过关，旧过程文档完整退役在 `history/onboarding/`）；④ `docs/decisions.md` 里只有 `D-1`（开启委托）及真实回答过的产品问题，无伪造的旧技术决策；⑤ 第 8 步产出的白话摘要不含 JSON 差异行和内部字段名，非技术读者可直接读懂。

---

## 8. 在 roadmap 里排在哪

### 8.1 排期位置：放在“接入链收尾”内，与第 4 项（建议段）协同完成，早于依赖图第 0–8 步
- **与接入链收尾第 3、4 项的关系**：
  - 当前已经在 Dex 副本上做了一次 `direct` 试跑并抓到了真痛点。建议：① 先在现有试跑上把 `direct` 模式的机械数据收完（循环轮数、误报点）；② **把“接入链收尾第 4 项（`onboard` 建议段：从仓库自动推导扩展名、命令、路径前缀、比较基线、入口及旧链接提醒）”与“委托模式第一步”紧挨着一起做**——因为 `onboard` 建议段算出的确定性推荐值，刚好给 `delegated` 模式下的 agent 提供零猜测的标准答案，同时也能帮 `direct` 模式少问废话；③ 随后在 Dex 副本补跑一轮 `delegated` 模式验证，圆满收尾整个“接入链”。
- **为什么要排在依赖图第 0–8 步之前**：接入是用户接触 docaxioms 的第一关，6 组工程问题会直接把非技术用户挡在门外；而且依赖图后半程的多步规程都要引用这个模式边界，先定下免得返工。

### 8.2 与依赖图各步及“其他小项”的依赖关系
- **其他小项 — 治理文件变更的报告**：**直接依赖**。实现该报告时，需把 `autonomy` 变更列为待批项，并复用 `relaxations.mjs` 拆分好的 `gateLoosening` vs `scopeAdaptation` 分类。
- **依赖图第 0、1、2、3 步（锚点摘要、锚点 pin、`impact`、生成物）**：**无依赖**，纯确定性计算。
- **依赖图第 3b 步（决策表和日志防改写）**：采用方案 A（agent 选择不进决策表）则**无额外依赖**；若改采方案 B（`provisional` 状态），则第 3b 步必须同步定义 `provisional -> active / withdrawn / superseded` 的合法状态演进。
- **依赖图第 4 步（`retire`）**：命令合同（`--apply <摘要>`）不变；仅在 `delegated` 下由 agent 自主走完预览与确认。
- **依赖图第 5、6、7 步（任务收尾、沿图起草规程、开工核对简报）**：**消费该模式**。第 6 步写进入口模板的起草规程与第 7 步简报，按 `autonomy` 切换提问门槛和收尾报告受众语言。
- **依赖图第 8 步（`full` 档）与待决定第 6 项**：**正交无阻塞**。

---

## 9. 风险、反对意见与待拍板清单

### 9.1 我看到的 5 条主要风险与反对意见
1. **反对意见：“是不是 `onboard` 本身问得太蠢，哪怕对工程师也不该问 6 组问题？”**
   - 有道理，但只说对了一半。像“比较基线是 `origin/main` 还是别的、`codeExtensions` 填什么”，靠接入链收尾第 4 项（`onboard` 自动推导建议段）就能让两种模式都少问废话。但像“`CHANGELOG` 算不算 `log`、`AGENTS.md` 留哪几条规则、旧设计笔记怎么拆、日常选什么方案”，资深工程师**确实要拍板权**，而非技术用户**确实答不了**。正确做法是“自动推导先降噪 + 委托模式切主权”，两者互补而非替代。
2. **风险：产品意图与技术实现的灰区滑坡**
   - 例如“数据存浏览器本地还是存数据库”“失败时静默降级还是报错拦住”，表面是技术实现，实则直接决定用户体验与数据安全。若只写抽象的“技术归 agent、产品归 owner”，agent 极易越界。必须用第 4.3 节的“用户可见结果 / 数据留存 / 外部付费”硬判据约束。
3. **风险：白话报告过长引发“人类侧的 A7 疲劳”与虚假安全感**
   - 如果每次小改动都给非技术 owner 弹一大段报告，三次之后他就不再看直接点确认（与 A7 门禁误报训练人盲过同理）；同时本地无远端 CI 时，门禁绿只代表文档结构自洽，不代表软件功能没做歪（A0、A6）。对策：日常小步不刷屏，只在接入完成、任务收尾或有未验证风险时输出不超过 10 行的摘要，并突出 `Not verified` 让 owner 实跑体验验收。
4. **风险：入口文件预算膨胀（A3、M4）**
   - `templates/AGENTS.md` 上限仅 100 行 / 6000 字符。委托规则的细则绝不能堆进 `AGENTS.md`，入口最多放 1 行声明，细则留在 `GUIDE.md` 与 `onboard --guide`。
5. **风险：既有历史记录已损坏时的两难（A5 vs 不打扰用户）**
   - 若旧仓库里原本就有 `docs/history/` 且缺横幅，或原 `docs/decisions.md` 语法破损连 `landedSection` 都兜不住，agent 若为了不问用户而直接改写旧记录，就违背了 A5。此时宁可由 agent 先试非破坏性手段（如 `landedSection`），真兜不住仍须用一句白话征求 owner 同意，守住 A5 底线。

### 9.2 汇总：需要 owner 本轮拍板的决策点
1. **公理与决策表边界**：是否采纳**方案 A**（`AXIOMS.lock.md` 不改；开启委托记为 owner 的 `D-1`；agent 的工程/编目选择落入各自文档与 `log.md`，不写进 `decisions.md` 冒充 owner 决定）？
2. **差异分级铁律**：是否同意把 profile 差异拆成 `scopeAdaptation`（委托模式下可挂在 `D-1` 下）与 `gateLoosening`（涨预算、加豁免、删角色、把文档塞进 `ignore`——即使在委托模式下也禁止挂在 `D-1` 下自签，必须由 owner 单独批准）？
3. **命名与存放位置**：是否采用 `docaxioms.json` 的 `"autonomy": "direct" | "delegated"`（默认 `"direct"`，中文称“直管 / 委托”）+ `AGENTS.md` 一行声明作为 `D-1` 落点？
4. **`init` 交互方式**：是否按 `AD-8` 范式——`-d` 与非 TTY 默认 `"direct"`，TTY 交互多问一句，另供 `--autonomy=delegated`？
5. **改 `core/GUIDE.md` 的许可**：第一步需在 `core/GUIDE.md` 的 profile 表加一行 `autonomy` 并在所有权表补半句边界（不增二级标题），是否批准？
6. **排期**：是否放在“接入链收尾”内与第 4 项（`onboard` 建议段）协同做完，并在 Dex 副本补跑委托模式对照验证后，再进入依赖图第 0 步？

结论：推荐在不改公理的前提下增加与 minimal/full 正交的 `autonomy` 模式（`direct` 直管默认 / `delegated` 委托），由 owner 以一条 `active` 决策授权开启并落地在 `AGENTS.md`；机械门禁全量保持不变，工程与编目裁量及结构适配项交由 agent 按保守默认处理并输出精简白话报告，而软件行为意图、改公理与实质放宽门禁（`gateLoosening`）仍必须由 owner 拍板，排在接入链收尾与 `onboard` 建议段一起落地并在 Dex 副本上做对照验证。