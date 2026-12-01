只读复审完成。**本环境未提供 shell 工具，`git diff`、`npm run check`、临时目录探针都跑不了**，所以下面每条都是读码判断：凡是"会通过/会失败"的推断，我给出推理链，标注为未运行验证。

---

## P2

**1. GUIDE 的二级标题成了新入口的锚点契约，但 `update` 不迁移项目入口，跨项目一次全挂**
- 位置：`templates/AGENTS.md:3-12`（7 个 `docaxioms/GUIDE.md#...`）、`core/GUIDE.md:7/11/40/44/51/63/67`、`src/manage.mjs:419-453`（`update` 只写 core 文件）
- 复现：新项目 `init` → 入口里有 7 个锚点。上游把 GUIDE 的 `## Accept a change` 改名（core 改动合法，A4）→ 项目跑 `docaxioms update` → 项目 `docaxioms check` → 实际 `link-anchor-missing AGENTS.md: …#accept-a-change names a heading that does not exist`，这是 `gate`（`check.mjs:418-432`），项目自此过不了合并；入口是项目自己的文件，`update` 不碰，只能人工手改。改动前入口链 GUIDE 不带锚点，改标题不会波及任何项目。期望：这条耦合至少被记录，最好能被工具修。
- 改法（三选一，建议 1+2）：①在 plan 第 2 项或 README「templates」段写明"GUIDE 的二级标题是对外锚点，改名等于破坏性变更"；②`update` 在写 core 前比对旧/新 GUIDE 的二级标题，改过的在提示里列出"项目入口里的 `#old` 需手改为 `#new`"；③长期把入口的锚点写进 profile 由 `update` 重写（成本最大）。注意本仓测试（`docaxioms.test.mjs:632`）能抓到本仓模板，抓不到下游项目。

**2. 新测试没有锁住"不顺读整份 GUIDE"，而它名字正是这么说的**
- 位置：`test/docaxioms.test.mjs:619-635`，尤其 `:631` 只数"无锚点 GUIDE 链接 == 1"
- 复现：把 `templates/AGENTS.md:5` 改成 `Read [`docaxioms/GUIDE.md`](docaxioms/GUIDE.md) in full before any task, then the part it reaches:`（保留 1 个无锚点链接 + 7 个锚点链接）→ 实际：测试仍全过（line 3 四链不变、无锚点数 1、7 个文字对得上、7 节全覆盖）→ 期望：失败。同理加一句不带链接的 "Read all of GUIDE first." 也过。
- 改法：让入口不再有"指向整份 GUIDE"的链接——把 `:5` 的 `[`docaxioms/GUIDE.md`](docaxioms/GUIDE.md)` 改成反引号纯文本（`onboard` 的 `entry-specification` 只按 link.path 判，7 个带锚点链接已满足，`src/onboard.mjs:179-181`），然后把测试的 `:631` 改成"GUIDE 链接必须全部带锚点（== 0 个无锚点）"，这样"整份读"在结构上无处可写。**连带**：`docaxioms.test.mjs:275`、`:289` 现在断言 `](spec/core/GUIDE.md)`，正是靠那个无锚点链接命中；按此修法必须改成 `](spec/core/GUIDE\.md#before-work)`，否则测试变红。

**3. 关闭一个计划项没有任务行，§5 的收尾扫查（无 gate 兜底）会静默跳过**
- 位置：`templates/AGENTS.md:6`（bullet 1 只写"recording … an open item"，即新增）、`core/GUIDE.md:30` 附近的表行 "An item is done or dropped"、`core/GUIDE.md:61`（`When an item closes, look through the documents it touched …`，在 "Accept a change" 里）
- 复现：agent 完成一个计划项 → 按：6 打开 "Which document owns what" → 删项、研究移 history（横幅由 `history-banner` gate 兜住）→ 实际：`core/GUIDE.md:61` 的"回头扫一遍动过的文档：假的、断的、说了两遍的、已完成的，改前先对代码核实"没有任何 gate，也不会被读到；期望：入口有明确一行。
- 改法：在 `templates/AGENTS.md` 加一行 `- An item is done or dropped: [Accept a change](docaxioms/GUIDE.md#accept-a-change).`（同锚点复用已有先例，见 P3-6），或把 bullet 6 改成 `…, an open item or its closing, …` **并**在该句尾加 "and the sweep for what it left behind is in Accept a change"。

---

## P3

**4. "改代码"仍只有半个落点（第 1 轮 P1 的残余）**
- 位置：`templates/AGENTS.md:6` 指向 `Which document owns what`，但该表 10 行全是"文档该怎么改"，没有"代码改了"这行；pin 规则在 `core/GUIDE.md:44-49`（另一个节）
- 复现：agent 只改代码（重构，行为不变）→ 打开 owns-what → 表里无对应行 → 结论"无事可做" → pin 漂移只能等 gate 报。实际能兜住（`pin` 不匹配是 gate），但入口措辞没提。
- 改法：`:6` 尾加半句 `— and refresh the pins on what it changes`（或把 "a code pin" 那句改成 "A code change, a code pin, a review aid, or a check that prints a note"）。

**5. 新增文档要挂到索引：入口没有行，core 也没有这条规则**
- 位置：`templates/AGENTS.md:6`、`core/GUIDE.md:58-60`；默认 profile `reachable: "(^|/)docs/"` 让 `docs/` 下任何孤儿页都过检查
- 复现：新建 `docs/architecture.md` 不挂索引 → 实际 check 全过（`reachable` 已覆盖 `docs/`），入口也没让它做 → 读者从入口找不到它。期望：要么有任务行，要么 gate 报。
- 改法：这一条属 core 缺口（本任务不能改 core），先记入 plan（"索引挂链无 gate"），core 改动时在 §5 加一句；入口侧可先加 `- A new document: [Accept a change](…#accept-a-change).`

**6. 新测试过度锁死（三处，且诊断不带改法）**
- `test/docaxioms.test.mjs:626` 把"开头一段"写死成第 3 行（`line === 3`）：把 `:3` 折成两行就不报"该链什么"，报四链 deepEqual 失败。
- `:632-634` 要求链接文字**逐字等于**节标题，因此不能写 "before you commit → Accept a change"；`:632` 对任何**不在二级节表**里的锚点直接失败（`parts.get` 为 `undefined`），即**禁止深链到将来的三级节**——深链本来更精确。
- `:635` 要求 GUIDE **每个二级节**都必须出现在入口，新加一个二级节必然先红；这符合设计意图，但报错只有裸 anchor 名，没有"在 templates/AGENTS.md 加一行"的提示。
- 改法：`first` 改成"第一个段落里的链接"（按 AST 段落节点取，不用行号）；文字断言放松为"文字里包含节标题"，或允许 `text` 走一个显式的 `label` 表；`:632` 改成"锚点必须存在于 GUIDE 的 anchors 里"，再单独断言二级节全覆盖（拆成两条，消息各自写改法）。

**7. plan 第 2 项的措辞与事实有偏差**
- 位置：`research/迭代方案.md:42`："GUIDE 按任务列出各节的链接" —— 实际是 `templates/AGENTS.md` 列链接；"GUIDE 的每一节都有入口" 实际只守二级标题（`test/docaxioms.test.mjs:622` `level === 2`）
- 改法：改成 "`templates/AGENTS.md` 按任务列出 GUIDE 各节的链接；GUIDE 的每个二级节都有入口，由测试守住"。

**8. 本仓库入口仍是"整份 GUIDE"，与新策略并存且没写理由**
- 位置：`AGENTS.md:3`（本仓）要求读 axioms、GUIDE、GARDEN、README 全文
- 复现：新项目入口按需读；本仓仍全读 → 两套策略。不是缺陷（本仓 50 行预算、AD-7 内容不同），但读者会问为什么。
- 改法：在 `AGENTS.md` 或 plan 里加一句"本仓的检查全在 core 上，改动都可能触到 GUIDE 任一节，故全读"，或本仓也切到路由式（成本另算）。

**9. 两条 bullet 指向同一个锚点，易被读成两节**
- 位置：`templates/AGENTS.md:6`、`:7` 都链 `#which-document-owns-what`
- 复现：读者看"两个任务、两个链接"，点开发现同一节。可接受（第 1 轮为让 owner 决策可见而拆开），只是冗余。
- 改法：保留则标一下 `(same part)`，或把 owner 句并入 `:6` 用分号分隔（会牺牲可见性，二选一）。

**10. P3-2 修法会暴露的旧断言**
- 位置：`test/docaxioms.test.mjs:275`、`:289`
- 复现：删掉无锚点链接后，`](spec/core/GUIDE.md)` 不再命中 → 两处红。属联动项，列在此以免漏改（改法见 P2-2）。

**11. `walkthrough/flows.html:338`、`:358` 描述旧必读链**
- `:338`"按顺序读公理、GUIDE、CURRENT.md"；`:358`"GUIDE 是唯一的说明书，每次都要整份读完"
- 该目录自述"基于提交 `d840742`"（`walkthrough/index.html:35`），是快照不是现行描述，按本仓规则可不动；但如果被当现行说明读就会误导。改法：要么在 `index.html` 顶部再加一句"入口已改按需读，见 templates/AGENTS.md"，要么归档到 history。**不是本分支引入的漂移。**

**12. `src/onboarding.md:1.1` 与按需读相反（可接受）**
- "Read the axioms and `GUIDE.md`." —— 迁移要动到每一行表，全读是对的；建议补半句"in full: this task reaches every row"，免得以后有人把它改成按需读而漏行。

---

## 已核对、无问题的地方（供交叉验证）

- 锚点 slug 与生成规则一致：`src/markdown.mjs:33-44` 用 `GithubSlugger`，7 个 slug（`before-work`、`which-document-owns-what`、`retire-a-document`、`code-pins-review-aids-and-gardening`、`accept-a-change`、`a-new-rule-or-check`、`the-profile`）都对得上。
- `init --docs` / `--core` 改写：`src/manage.mjs:365-366` 的 `moved()` 只替换 `docs/`、`docaxioms/` 前缀，锚点原样保留；`--docs doc`/`notes`/`documentation` 这类名字也都对（替换是"模板里的字面名 → 真实目录"）；`docaxioms.test.mjs:274-276`、`:288-291` 末尾的 `failing == []` 会把 7 个锚点在新目录下真正校验一遍。
- `init` 注入 **Read first** 仍落在 `# For agents` 之后（`src/manage.mjs:405` 首个 `\n\n`），`docaxioms.test.mjs:87-89`、`onboard.test.mjs:69/417/815` 的正则都还匹配；`entry-specification` 只用 `link.path`（锚点被丢掉），照常通过。
- 模板没有列表/段落吞并问题：`:12` 与 `:14` 之间有空行，`:14-16` 不会被吸进最后一条 bullet。
- 预算：模板 16 行、约 1.5 KB（占 `**/AGENTS.md` 的 100 行/6000 字符约 1/4，实测字符数为估算），带 Read first 的生成入口约 24 行；`docaxioms.test.mjs:42` 的 `failing == []` 会把生成入口送进 budget gate，模板超预算会被抓到。
- 与 `onboarding.md` §4.1（"删 **Read first** 里的条目，最后一条时删整块"）、§5（"入口链公理和 GUIDE"）、`README.md:19`、`templates/docs/README.md` 均无冲突。
- `core/` 无改动需求这块成立：7 个节都在 GUIDE 已存在的二级标题里，AD-1～AD-4 未触。

**未验证项**：测试全绿、`npm run check` 通过、`git diff main HEAD` 的实际改动面（`templates/AGENTS.md` + `test/docaxioms.test.mjs` 之外是否还动了别的文件）——这些需要跑命令，本环境做不到。

结论：无 P0、无 P1；P2 三条（锚点契约未记录且 `update` 不迁移、测试未锁"不准整份读"、关单项无入口致无 gate 的收尾扫查被跳过），P3 九条。合并前建议先修 P2-1、P2-2、P2-3。
