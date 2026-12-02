已完整通读 `mode-brief1.md`、`pi-mode1.md`、`agy-mode1.md`、`mode-brief2.md`、`pi-mode2.md` 与 `mode-brief3.md`，并对照 `main` 分支源码（`src/check.mjs`、`src/relaxations.mjs`、`src/markdown.mjs`、`src/onboard.mjs`、`src/manage.mjs`、`src/profile.mjs`、`bin/docaxioms.mjs`、`core/GUIDE.md`、`src/onboarding.md` 及 `test/*.test.mjs`）逐条核验。

整体上，第 2 版的合并框架与 Pi 第 2 轮的收敛方向非常扎实；对照源码走查后，本版（A–J）还有 **6 个会在真实运行中直接踩响的代码级边界**，集中在 B、C、D/F、E、H 五处。下面逐条表态、给出复现输入，并回答第 3 问。

---

## 1. 逐条（A–J）表态

### **A. 模板不加 `autonomy` 键** —— **同意**
- 与我第 1 轮建议一致，且与 `test/onboard.test.mjs:238` 对 `templateProfile()` 键集合的契约完全吻合。
- 顺带定死一处实现细节：`differences()` 对 `"autonomy": "delegated"` 产出的 JSON 行格式要唯一固定（建议统一用 `difference("autonomy", "direct", "delegated")` 即 `{"set":"autonomy","template":"direct","now":"delegated"}`，与 `history.base` 的隐式默认值写法一致），并写进 `src/onboarding.md` 示例块（参考 `test/onboard.test.mjs:614`）。当 `autonomy` 缺省或显式写为 `"direct"` 时，`differences()` 均不产出差异行。

### **B. 有效模式是算出来的，以及 `onboard` / `check` 输出** —— **有条件同意**
- **赞同核心机制**：`"autonomy": "delegated"` 作为请求值，必须被 `active` 决策的现行落地节以 `docaxioms-allow` 收下才算有效 `delegated`，否则按 `direct` 运行并打可操作的说明；`onboard` 把模式行放在 `replaced at init: …` 之后（第 2 行），不破 `src/onboarding.md` 第 1.3 步与 `test/onboard.test.mjs:205,403`。
- **两个必须满足的条件**：
  1. **正常生效的 `direct`（以及已正常记录生效的 `delegated`）绝不能塞进 `check` 某一项的 `notes` 数组**。看 `bin/docaxioms.mjs:62`：
     `const tag = errors.length ? "ERR " : problems.length ? (level === "aid" ? "aid " : "FAIL") : notes.length ? "note" : "ok  ";`
     只要 `notes` 非空，CLI 就会把该项检查的状态标签从 `ok  ` 翻成 `note`；而 `core/GUIDE.md:48` 明确规定 `note` 的公理语义是“检查未能按配置比对、实际守住的范围小于检查名所称（A6）”。因此：**只有“请求了 `delegated` 但未记录或已失效（回退 `direct`）”才属于配置未生效，应进入首项 profile 检查的 `notes`**；正常 `direct` 和正常生效的 `delegated` 下 `notes` 保持为空（`check` 文本输出单独在首行打 `autonomy: direct` 或 `autonomy: delegated (D-1)`；若 `check --json` 也需携带有效模式，可在首项检查结果对象上加可选属性如 `autonomy: { effective: "delegated", by: ["D-1"] }`，顶层数组形状不变且不污染 `notes`）。
  2. **`check` 与 `onboard` 共用有效模式计算时，必须同口径排除未退役的过渡文件（`init.replaced`）并做真实路径归一（`realpathSync.native`）**。目前 `onboard.mjs:340-341` 把 `moving` 和 `identity` 传给 `relaxations()`，而 `check.mjs` 里没有算 `transitions(p)`；抽离共用模块时必须把这两项一起带过去，否则把落地节写在尚未退役的 `.project.md` 里时，`check` 会算成 `delegated` 而 `onboard` 算成 `direct`。

### **C. 差异两分改成按效果、白名单、fail closed** —— **有条件同意**
- **完全赞同**采用显式白名单 + fail closed、将 `decisions.id` 和 `decisions.file` 归入放宽检查、以及在文档中写明“代码分的是差异类别而非批准人（A6）”。
- **三个必须补严的白名单边界条件**（否则白名单本身会被绕开或实现失效）：
  1. **`ignore` 的命中判定与点名，必须在“未剔除 `profile.ignore` 的原始文件集”上跑**。看 `src/check.mjs:139-164`：`project()` 在构造 `p.all` 和 `p.currentDocs` 时**已经把命中 `profile.ignore` 的路径过滤掉了**！如果分类器或报告器直接拿 `p.currentDocs` / `p.all` 去测新增的 `ignore` 项，结果永远是“0 个文件命中”（既抓不到它屏蔽了 `docs/` 里的现行文档，也列不出被移出检查的文件名）。必须单独扫一遍未应用 `profile.ignore` 的仓库文件集（且注意缺陷 32 未改前，不带 `/` 的名字匹配任意层级）。
  2. **`log` 和 `ignore` 的禁区除了“`reachable` 文档、过渡文件、agent 文件”，还必须加上“profile 点名的角色文件与入口文件”**（`entries`、`card.file`、`decisions.file`、`research.items`、`research.dir`、`history.dir`），且 **`log` 不能删掉模板原有的 `docs/log.md`**。原因：根目录的 `README.md`（入口）和 `CURRENT.md`（阶段卡）**并不匹配默认 `reachable`（`(^|/)docs/`）**！如果不把入口和角色文件加进禁区，把 `README.md` 或 `CURRENT.md` 塞进 `log`（`src/relaxations.mjs:107` 整组比较 `log`）或 `ignore`，就会绕开 `reachable` 判定落入结构适配，使它们退出 K3 描述/预算检查；同样，把 `"log"` 从 `["docs/log.md"]` 换成 `["CHANGELOG.md"]` 删掉了原日志，也必须判放宽而非“增加文件”。
  3. **`decisions.landedSection` 只有在其指定的标题确实存在于 `decisions.file` 时才算结构适配**。看 `src/check.mjs:226-228`：当 `landedSection` 在决策表里找不到对应标题时，`landedAtLine` 会静默退化为 **`Infinity`**（目前没有报 finding），导致整张表所有行都被视为旧行而跳过状态与落点检查！因此 `landedSection` 找不到标题时不能算结构适配（顺便也应在报告里写明“该标题之前的 M 行旧决策不查落点”，而找不到标题时报出或判放宽）。
  4. *（小建议）*：`card.file` 其实极少需要改（`init` 已经处理了原有 `CURRENT.md` 的改名替换）；若保留在白名单里，须要求原 `card.file`（`CURRENT.md`）不在磁盘上残留为未受卡片上限约束的普通文档，否则改指一个空文件就能绕开 45 行上限。更简单的做法是直接把 `card.file` 移出白名单。

### **D. 委托失效的情形写明并提示** —— **有条件同意**
- **赞同**把 `superseded`、`withdrawn`、`partly superseded` 以及落地节被退役/不可读全部列为委托失效并打印具体原因的 note。
- **条件（修掉一个必炸陷阱）**：条文里括号写的 **“（新项目就是 `AGENTS.md` 里 `init` 写的那一行声明）”在现有解析器下不能成立**！
  - 看 `src/relaxations.mjs:134-138` 与 `src/markdown.mjs:167-172`：`document.under(where.anchor, "docaxioms-allow")` **硬性要求 `anchor` 指向一个 Markdown 标题节点（`#`–`######`）**，指向普通段落或 `<a id>` 一律返回 `undefined` 并报 `not a heading, so no docaxioms-allow block is read there`（已有测试 `test/onboard.test.mjs:513-515` 锁死）；而如果指到首行 `# For agents`，一旦 `AGENTS.md` 中间有任何 `##` 标题（真实项目几乎必有），后面的代码块就会被截断漏读（`test/onboard.test.mjs:595`）。
  - 同时，`AGENTS.md` 有 100 行硬预算且每个会话自动全量加载（M4：*routing map, not a manual*），把十几行 JSON 的 `docaxioms-allow` 块塞进 `AGENTS.md` 既烧上下文又占预算。
  - **改法（二选一，推荐 ①）**：
    - ① `AGENTS.md` 只放 1 行声明并链向 `<docs>/README.md#autonomy`，真正的落地标题节 **`## Autonomy`**（写明 `D-1` 并放 `docaxioms-allow` 块）建在 `<docs>/README.md`（同在 `entries` 里，是永久现行文档且按退役设计稿不可退役，又不污染每次会话提示词）；
    - ② 若坚持落地在 `AGENTS.md` 本身，则 `init` 写的必须是**标题节 `## Autonomy`** 而非“一行声明”，且文档写明块内行数计入 `AGENTS.md` 预算。

### **E. agent 的决定不进决策表，固定日志格式并计数** —— **有条件同意**
- **完全同意**不进决策表、不加 `By` 列，并支持固定可检索格式 + 计数。
- **条件**：日志行的机器识别前缀**必须定成纯 ASCII / 语言无关格式**（例如 `- Delegated (D-x): <决定> (<理由>)`，冒号后的内容可用中文、英文或项目任意语言书写），**不能把中文 `依据 D-x 决定：` 定成规范前缀**。
  - 原因两条：① 本规则若要写进 `core/GUIDE.md`，“`core/` 不得包含任何汉字”由 `test/check.test.mjs:758`（`/\p{Script=Han}/u`）硬门禁守住，写中文直接测试红灯；② `docaxioms` 是跨语言通用包（AD-2），英文项目不会在 `docs/log.md` 里写中文前缀。同时统计计数时用 `withoutFences` 跳过日志里的代码块，避免把示例行算进去。

### **F. `init --autonomy=delegated` 的行为** —— **有条件同意**
- **赞同** `init` 不替 owner 伪造决策行、且后续不重复问“选哪种模式”。
- **两个必须避开的陷阱（条件）**：
  1. **`init` 写进 `AGENTS.md`、`<docs>/README.md` 或新建 `docs/decisions.md` 的任何提示文字（包括 HTML 注释和行内代码！）里，绝不能出现字面量 `D-1`**。
     看 `src/check.mjs:491-502` 与 `test/check.test.mjs:99`：`decision-unknown` 门禁在 `withoutFences`（**不剥除 HTML 注释，也不剥除行内代码**）上扫描 `\bD-(\d{1,4})\b`。只要 `docs/decisions.md` 里还没有真正的 `| D-1 | ... |` 表格行，哪怕写一句 `<!-- 在此补 D-1 -->` 或声明里写 `(D-1)`，**刚跑完 `init` 执行 `docaxioms check` 就会直接报 `FAIL decision-unknown: cites D-1` 退出 1**，打破“新 `init` 项目立即通过 `check`”的不变量！提示语应写 `D-<n>` 或 `the owner's decision`，等落表时再写具体编号（顺便兼容已有 `docs/decisions.md` 且 `D-1` 早已被占用的存量项目，因为 `init` 从不覆盖已有的 `docs/decisions.md`）。
  2. **补齐跨会话的“原话”衔接规则**：如果人类先在终端跑了 `init --autonomy=delegated`（或在 TTY 选了 `delegated`），随后开一个新会话对 agent 只说一句“按 `onboard --guide` 接入”，agent 上下文里并没有 `init` 那一刻的对话记录。`src/onboarding.md` 要写清：若本次会话里 owner 已表达了委托意图（如“帮我接好、技术细节你定”），直接引述该原话补齐 `D-<n>`；若会话里没有任何关于委托的原话（例如只说了“跑 onboard”），agent 先按委托规则完成全部整理工作，在最后第 8 步白话报告里附一句请 owner 确认的话，拿到回复后再落入 `decisions.md`，而不是在开工第 1 步卡住反问模式。

### **G. 白话报告触发时机** —— **同意**
- 只在接入完成、任务收尾、有未验证项时输出，完全一致。

### **H. 先补定义（3a）补齐两个缺口** —— **有条件同意**
- **赞同**补齐非 `init` 改名旧文档的手动退役过渡规则，以及在第 2 步键表补齐 `log`、`research`、`history`。
- **条件（两处细节写准，防止新矛盾）**：
  1. 改写 `src/onboarding.md` 第 2 步第 44 行（原 *"Use `ignore` also for an archive or research folder in a subfolder"*）时，不能只提归档忘了**开放中的子目录研究**（缺陷 27）：应写明“子目录里的旧归档移入根 `<history folder>` 加横幅（注意保留相对子路径或改名防冲突），子目录里仍开放的研究移入根 `<research folder>` 并从计划链接；只有生成物、第三方代码、测试样本、外部材料这类从不是项目现行文档的才进 `ignore`”。
  2. `log` 键表里的 `CHANGELOG` 判据必须写明**“与 `docs/log.md` 并列写成数组（如 `["docs/log.md", "CHANGELOG.md"]`），不要替换掉 `docs/log.md`”**（否则既丢了步骤日志归属，又会触发 C 条“删除原 `log` 判放宽”）。同时保留 `onboarding.md:58` 的兜底：若仓库原有的 `docs/history/` 里在接入前就已提交了不带横幅的旧文件，直接改文件头加横幅会触发 `history-changed` 门禁（`src/check.mjs:815-825`），这种物理死锁仍需停下请示 owner。

### **I. 排期与抽离公共模块** —— **同意**
- 赞同不把 3a 之后的问题组数当作砍掉 3b 的门控（owner 的需求还覆盖日常 vibe coding，不止接入那一次），也赞同先把决策行与 `docaxioms-allow` 块的解析抽成无环底层模块（后续依赖图第 3b 步决策表防改写也能直接复用）。

### **J. 第一版测试** —— **有条件同意**
- 赞同所列全部测试，**条件是补上对应上述代码边界的 4 条必败回归测试**：
  1. `init --autonomy=delegated` 刚跑完（尚未写 `D-1` 行）时，`docaxioms check` 退出码为 `0`（不触发 `decision-unknown`），且在已有 `docs/decisions.md`（已占用 `D-1`）的存量项目上跑 `init --autonomy=delegated` 不覆盖原表；
  2. 正常 `direct` 和已激活的 `delegated` 项目跑 `docaxioms check` 时，所有检查标签保持 `ok  `（不因模式展示误翻成 `note`）；
  3. 当 `docs/legacy/old.md` 存在时，设 `"ignore": ["legacy"]` 或 `"ignore": ["docs/legacy"]` 仍被判为**放宽检查**（验证分类器未误读已被过滤的 `p.currentDocs`）；把根 `README.md` 或 `CURRENT.md` 加进 `log`/`ignore` 或从 `log` 删掉 `docs/log.md` 均判为**放宽检查**；
  4. `decisions.landedSection` 指向不存在的标题时，不被当作有效结构适配放行。

---

## 2. 还会出问题的具体输入（输入 → 会发生什么）

1. **输入**：`init --autonomy=delegated` 在 `AGENTS.md` 写了一行声明（如 `<a id="autonomy"></a>Autonomy: delegated (D-1)`）或在新建 `docs/decisions.md` 写了注释 `<!-- 补 D-1 -->`，用户随即跑 `docaxioms check`。
   **会发生什么**：① 立刻报 `FAIL decision-unknown: AGENTS.md: cites D-1, which is not in docs/decisions.md`（`src/check.mjs:497` 不剥除注释与行内代码）；② 即便用户后来补了 `D-1` 行链向 `AGENTS.md#autonomy`，`src/markdown.mjs:167` 的 `under()` 因 `#autonomy` 不是标题节点返回 `undefined`，`onboard` 永远报 `not a heading, so no docaxioms-allow block is read there`，`delegated` 永远无法激活。
2. **输入**：一个健康的默认 `direct` 项目跑 `docaxioms check`，实现按 B 条把 `"autonomy: direct"` 放进了某项检查的 `notes`。
   **会发生什么**：`bin/docaxioms.mjs:62` 因 `notes.length > 0` 把该检查从 `ok  ` 打印成 `note`，违背 `GUIDE.md:48`“只有检查降级才打 note”的契约，且破坏现有断言 `notes` 为空的测试。
3. **输入**：仓库里有 `docs/messy/spec.md`，agent 在 `docaxioms.json` 写 `"ignore": ["messy"]`（或 `"ignore": ["docs/messy"]`）并抄进 `D-1` 的 `docaxioms-allow` 块。
   **会发生什么**：如果实现直接查 `p.currentDocs` 或 `p.all`，由于 `src/check.mjs:158` 已先按 `profile.ignore` 过滤，查出来命中数为 `0`，于是被误判为合法的“结构适配”，白话报告也列不出任何被排除的文件名，`docs/messy/spec.md` 被静默藏匿。
4. **输入**：agent 在委托模式下把 `"log"` 设为 `[" docs/log.md", "CURRENT.md", "README.md"]`（或把 `"log"` 设为 `["CHANGELOG.md"]` 顶掉 `docs/log.md`），抄进 `D-1` 块。
   **会发生什么**：`CURRENT.md` 和 `README.md` 在仓库根目录，不匹配 `reachable`（`(^|/)docs/`），也不叫 `AGENTS.md`/`CLAUDE.md`，按 C 条字面规则会被放行成“结构适配”，导致根入口和阶段卡直接脱离 K3 路径、命令与 garden 审计。
5. **输入**：agent 在委托模式下设 `"decisions.landedSection": "## Landed"` 抄进 `D-1` 块，但 `docs/decisions.md` 里漏写了 `## Landed`（或把 `## Landed` 写在文末、以后把别的决策行插在它前面）。
   **会发生什么**：漏写标题时 `src/check.mjs:227` 算出 `landedAtLine = Infinity`，整张表所有决策行（含 `D-1`）状态变 `undefined`；若把 `## Landed` 写在后面，前面新插的行不查落点也不会报错。
6. **输入**：中文项目在 `docs/log.md` 写 `依据 D-1 决定：…`，而 `core/GUIDE.md` 同步写进这条规则并跑 `npm run check`。
   **会发生什么**：`test/check.test.mjs:758` 因 `core/GUIDE.md` 含汉字（`\p{Script=Han}`）直接失败；反之若英文项目接入，agent 写英文日志，`onboard` 按中文前缀统计永远报 `0 条`。
7. **输入**：存量项目在 `origin/main` 上原本就有 `docs/history/2024-design.md`（无 `"Out of date"` 横幅），agent 在委托模式下尝试不打扰 owner 完成接入。
   **会发生什么**：不加横幅败于 `history-banner`（`check.mjs:686`），加横幅败于 `history-changed`（`check.mjs:825`），改 `history.banner` 又属于 C 条的“放宽检查”不能挂在 `D-1` 下——形成机械死锁，必须按特例向 owner 请示一次。

---

## 3. 我第 1 轮被改掉的做法及是否接受

1. **把 `decisions.id` 从“结构适配”移入“放宽检查”，并改为白名单 fail closed（C 条）**：**完全接受**。我第 1 轮忽略了改 `decisions.id` 会让既有 `D-*` 行全部退出 `decisionRows()` 解析（`check.mjs:224`），Pi 抓得很准。
2. **彻底砍掉我第 1 轮列为备选的“方案 B（`provisional` 决策状态）”，统一用“不进决策表 + 固定日志行与计数”（E 条）**：**接受（附日志前缀用纯 ASCII 如 `Delegated (D-x):` 的条件）**。方案 A 本就是我第 1 轮的首选，不改决策状态机也省去了与依赖图第 3b 步的耦合；只须把机器识别前缀改成语言无关的 ASCII，否则在 `core/GUIDE.md` 纯洁性测试和英文仓库上会失败。
3. **从“读 profile 键 + 提醒补记”收紧为“有效模式由 `requested delegated ∧ active 决策块记录` 算出，未确认前按 `direct` 运行”（B、D 条）**：**接受（附不污染正常 `check` 的 `notes` 条件）**。这堵住了只改 `docaxioms.json` 单边生效的分叉问题；只要正常状态下不往 `check` 的 `notes` 塞非降级信息（否则 `ok  ` 全变 `note`），就完全严密。
4. **D-1 落地在“`AGENTS.md` 里 `init` 写的那一行声明”及 `init` 留 `D-1` 位置（D、F 条）**：**不接受“一行声明”和字面量 `D-1` 的字面写法（接受永久现行落点与不代写决定的意图）**。如第 1、2 节所证，非标题行会让 `markdown.under()` 返回 `undefined` 导致永远无法激活，而未入表前出现 `D-1` 字面量会让 `check` 的 `decision-unknown` 当场失败；落地处必须是真正的 Markdown 标题节（建议放 `<docs>/README.md#autonomy`，或在 `AGENTS.md` 写 `## Autonomy` 标题），且落表前提示文本不写具体 `D-1` 编号。
5. **在 3b 前先拆出零代码的“3a 补定义”（H、I 条）**：**完全接受**，只要补齐子目录开放研究归位与 `CHANGELOG` 不顶替原 `docs/log.md` 两处文字即可。

结论：有条件一致（条件：① `check` 只在“请求 `delegated` 但未生效/已失效”时写 `notes`，正常 `direct`/`delegated` 不写 `notes` 以免把 `ok` 翻成 `note`，且与 `onboard` 同口径排除过渡文件；② C 条判定 `ignore` 须扫未应用 `profile.ignore` 的原始文件集，`log`/`ignore` 禁区补上 `entries` 与各角色文件且不得删原 `docs/log.md`，`landedSection` 须匹配真实存在的标题；③ D/F 条落地处必须是 Markdown 标题节（建议 `<docs>/README.md#autonomy` 或 `AGENTS.md` 的 `## Autonomy`，不能是单行声明），且 `init` 在 `D-1` 入表前不写入 `D-1` 字面量以免触发 `decision-unknown`；④ E 条日志可检索前缀改用纯 ASCII 如 `Delegated (D-x):` 以符合 `core/` 禁汉字测试与跨语言可移植性；⑤ H 条补写子目录开放研究迁根 `research` 及 `CHANGELOG` 与 `docs/log.md` 并列保留）