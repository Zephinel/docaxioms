### 已核验通过项

- **规范锁定与一致性**：`core/` 未作任何修改（符合 AD-1 至 AD-4、AD-15）；全量 `npm run check`（394 条测试 + 本仓 `--report`）全部通过；与 [README.md](file:///Users/rexxin/Development/docaxioms-review/README.md) 及本仓库 [AGENTS.md](file:///Users/rexxin/Development/docaxioms-review/AGENTS.md)（本仓作为规范源头仍要求通读 `core/`）一致。
- **`init --docs` / `--core` 改链与门禁**：经临时目录实跑验证（含 `--docs doc/dev --core spec/law`、`--core spec --docs docaxioms` 互换目录名、以及 5 个既有文件同时改名 `.project.md`），[src/manage.mjs](file:///Users/rexxin/Development/docaxioms-review/src/manage.mjs#L370) 的 `moved()` 会将所有裸链接和带 `#anchor` 的链接同步改写，生成的项目跑 `check` 与 `onboard` 均无报错。
- **预算与 `GUIDE` 二级节变更检测**：[templates/AGENTS.md](file:///Users/rexxin/Development/docaxioms-review/templates/AGENTS.md) 现为 16 行 / 1497 字符（5 个 `.project.md` 全改名加多层自定义目录时为 24 行 / 2291 字符），远低于 100 行 / 6000 字符预算；`core/GUIDE.md` 改动现有二级标题或新增二级节时，测试均能抓到。
- **上一轮部分修复确认**：`a note` 改为 `a check that prints a note` 消除了与研究笔记（research note）的歧义；owner 决策补上 `(record only what the owner decided)` 与 [templates/docs/decisions.md](file:///Users/rexxin/Development/docaxioms-review/templates/docs/decisions.md#L3) 呼应，且撤回决策的具体写法不在入口剧透，不会诱使 agent 在处理 owner 决策时跳过 `Which document owns what`（唯独漏提 `overturned`，见下 P2-1）。

---

### 发现的问题（无 P0；1 项 P1，4 项 P2，2 项 P3）

#### P1-1：`Accept a change` 仅挂在 `Before a commit` 下，且导语新限定 `Before you start a task`，导致不执行 `git commit` 的常规任务、关闭计划事项及事中触发场景跳过必读规则与 `check`

- **位置**：[templates/AGENTS.md](file:///Users/rexxin/Development/docaxioms-review/templates/AGENTS.md#L5-L15)（对照 [core/GUIDE.md](file:///Users/rexxin/Development/docaxioms-review/core/GUIDE.md#L51-L61)）。
- **复现**：
  1. **不提交只改工作树的常规任务 / 结项任务**：
     - **输入**：用户让第一次进项目的 agent 改代码并更新文档（含写 `/` 根相对链接、`<a id>` 锚点或决策落点），或“把已做完的计划事项 X 关掉”，**未要求执行 `git commit`**（Claude Code、Codex 等编码 agent 默认只改工作树，交由用户审阅提交）。
     - **实际**：第 10 行写 `- Before a commit: [Accept a change](...)`，第 15 行写 `Before a documentation commit and before a push: npx --no-install docaxioms check.`。因全程没有 commit / push，agent 按字面执行时**既不会打开 `Accept a change`，也不会在交付前跑 `docaxioms check`**。`Accept a change` 里多条无门禁兜底的注意力规则（第 55 行核对事实所有者、第 58 行不经 research/history 即可获知现状、**第 61 行 `When an item closes, look through the documents it touched for what is false, broken, said twice, or finished...`**）以及写文档时就该遵守的链接/锚点规则（第 56–57 行）全部被跳过。
     - **期望**：完成改动、关闭事项或写链接与锚点时都要读 `Accept a change`，且在结束改动交付前（不仅是 commit / push 前）也要跑 `docaxioms check`。
  2. **第 2 轮新加 `Before you start a task` 带来的时序冲突**：
     - **输入**：agent 开始修一个普通代码问题（起初未涉及 pin、退役或提交）；中途编辑文档碰到 `<!-- pin: ... -->`、跑 `check` 看到打印了 `aid`/`note`，或准备收尾提交。
     - **实际**：第 5 行本轮从 `Open the part ... the task reaches:` 改为 `Before you start a task, open the part ... it reaches:`，但第 8 行（退役文档）、第 9 行（`a check that prints a note`，不跑 `check` 根本不会出现）、第 10 行（`Before a commit`，与“开始任务前”字面矛盾，且提交前看到第 15 行已直接给出 `check` 命令更容易让人以为无需再翻 `Accept a change`）往往在任务中途或收尾才触发。
     - **期望**：导语同时覆盖“开始前”与“推进过程中触及时”。
- **改法**：
  - 第 5 行改为同时覆盖任务开始前与触及该动作前，例如：`Before you start a task, or before you act on any of these during it, open that part of [\`docaxioms/GUIDE.md\`](docaxioms/GUIDE.md):`；
  - 第 10 行扩充触发条件，把链接/锚点、结项复核与收尾验收纳进来，例如：`- Writing links or anchors, closing an item, or finishing or committing a change: [Accept a change](docaxioms/GUIDE.md#accept-a-change).`；
  - 第 15 行补上结束任务交付前的时机，例如：`Before finishing a task, before a documentation commit, and before a push: \`npx --no-install docaxioms check\`.`。

---

#### P2-1：完成/放弃事项时归档研究笔记，以及向已有 `history` 记录追加勘误（erratum），在入口中路由不到 `Retire a document`

- **位置**：[templates/AGENTS.md](file:///Users/rexxin/Development/docaxioms-review/templates/AGENTS.md#L6-L8)（对照 [core/GUIDE.md](file:///Users/rexxin/Development/docaxioms-review/core/GUIDE.md#L25-L42)）。
- **复现**：
  1. **归档已完成或放弃的研究**：
     - **输入**：用户让 agent 将计划里某事项标记完成或放弃，并处理其关联的 `docs/research/foo.md`。
     - **实际**：agent 按第 6 行打开 `Which document owns what`，读到第 37 行 `An item is done or dropped`：`Move the research to history.` 该表未说明移入 `history` 必须加横幅（banner）、先查反向引用、移入后只读；而第 8 行通往 `Retire a document` 的条件写的是 `A document no longer describes the present`。研究笔记原本是未决事项笔记（K4），从未“描述现状”，agent 在跑 `check` 报错前找不到 `Retire a document`，也会漏掉其中无门禁的 `Look at who cites it first`。
  2. **修正已有 `history` 记录**：
     - **输入**：用户指出 `docs/history/old.md` 有一处史实错误或断链需要修正（老项目接入时 `init` 按 AD-14 保留原有的 `history/README.md`，不一定有模板说明）。
     - **实际**：第 6 行 `Changing ... what a document says` 指向 `Which document owns what`，该节对 `history` 文件如何修改只字未提；第 8 行 `A document no longer describes the present` 只管把现行文档退役，不管修改已在 `history` 里的文件。具体规则（仅允许改链接目标或在文末追加带日期的勘误）在 `Retire a document`（`core/GUIDE.md:42`）。
  - **期望**：归档文档或研究进 `history`、以及修正 `history` 记录，都能在入口直接命中 `Retire a document`（同时第 6、7 行顺手对齐表里的结项、已知限制与推翻旧决策）。
- **改法**：
  - 第 6 行改为：`- Changing code or what a document says, or recording a finished step, an open or closed item, research, a known limit, or what is active: [Which document owns what](docaxioms/GUIDE.md#which-document-owns-what).`；
  - 第 7 行补上 `overturned`：`- The owner decided something, or overturned or withdrew a decision (record only what the owner decided): [Which document owns what](docaxioms/GUIDE.md#which-document-owns-what).`；
  - 第 8 行改为：`- A document no longer describes the present, or moving a file to history or correcting one there: [Retire a document](docaxioms/GUIDE.md#retire-a-document).`。

---

#### P2-2：按锚点跳读后，`GUIDE.md` 首个二级标题之前的“整个规范目录禁止本地修改”悬空，且 `as [Before work] says` 引而不读漏掉了 `Leave history alone`

- **位置**：[templates/AGENTS.md](file:///Users/rexxin/Development/docaxioms-review/templates/AGENTS.md#L3-L5)（对照 [core/GUIDE.md](file:///Users/rexxin/Development/docaxioms-review/core/GUIDE.md#L3-L9)、[src/manage.mjs](file:///Users/rexxin/Development/docaxioms-review/src/manage.mjs#L80)、[README.md](file:///Users/rexxin/Development/docaxioms-review/README.md#L65)）。
- **复现**：
  1. **编辑 `docaxioms/GUIDE.md` 或 `GARDEN.md`**：
     - **输入**：用户让 agent “把项目新增的文档约定写进文档指南里”。
     - **实际**：`core/GUIDE.md` 第 3 行（位于 `## Before work` 之上，不属于任何二级锚点节）写着 `The files in this folder are copies of docaxioms, pinned: change them there, never here (A4).`；改成按节跳读后没有锚点指向第 1–6 行。而 `templates/AGENTS.md` 第 3 行只给 `AXIOMS.lock.md` 标了 `(locked: never edit it)`，磁盘权限也只有 `AXIOMS.lock.md` 是 `0o444`，`GUIDE.md` 与 `GARDEN.md` 均为 `0o644` 可写。这反而暗示其余规范文件可改；若 agent 同时改了 `docaxioms/GUIDE.md` 和 `docaxioms.json` 中的哈希，连 `docaxioms check` 都会通过（`README.md:65`）。
     - **期望**：入口明确说明整个 `docaxioms/` 目录都是钉住的副本，不可在本项目内修改。
  2. **冷启动误读 `history/`**：
     - **输入**：agent 进入一个接入过老文档（含 `docs/history/onboarding/*.project.md`）的项目，只按第 3 行读完公理、阶段卡与相关索引页，随后用 `rg`/`grep` 全仓搜索实现与文档。
     - **实际**：第 3 行写 `..., as [Before work](docaxioms/GUIDE.md#before-work) says.`，语义是引证出处而非要求打开 `#before-work`；但 `#before-work` 第二句 `Leave history alone unless you trace why something was decided.` 并未抄入 `templates/AGENTS.md`（`AXIOMS.lock.md` M4 只抽象写 `what is out of date is kept off that path`，未点名 `history`；接入项目的自定义 `docs/README.md` 也未必保留模板注释），agent 搜到 `history/` 下的旧规则时缺少直接禁令。
     - **期望**：首段直接写出除非追查决策来由否则不读 `history`。
- **改法**：
  - 第 3 行补上 `Leave history alone`：`... linked from [\`docs/README.md\`](docs/README.md) (leave history alone unless you trace why something was decided), as [Before work](docaxioms/GUIDE.md#before-work) says.`；
  - 第 5 行（或第 3 行括号内）点明整个 `docaxioms/` 目录只读（`moved()` 会自动把 `` `docaxioms/` `` 改写为 `--core` 目录）：例如在导语前或末尾加一句 `The files in \`docaxioms/\` are pinned copies: never edit them here.`。

---

#### P2-3：新测试用物理行号 `line === 3` 代替 AST 首段，既可在首段第 4 行绕过“冷启动不通读整份 GUIDE”的约束，又在首段正常折行时误报失败

- **位置**：[test/docaxioms.test.mjs](file:///Users/rexxin/Development/docaxioms-review/test/docaxioms.test.mjs#L619-L637)。
- **复现**：
  1. **漏锁（绕过测试）**：
     - **输入**：在 `templates/AGENTS.md` 首段末尾换行（第 4 行，仍属首段同一 `paragraph` 节点）加上 `and read all of [\`docaxioms/GUIDE.md\`](docaxioms/GUIDE.md) in this order.`，同时把第 5 行的整文件链接改为纯代码文本；或写 `[Guide](./docaxioms/GUIDE.md)` / 引用式链接 `[Guide][g]`。
     - **实际**：测试**全部通过**——`first: node.position.start.line === 3` 看不到首段第 4 行，第 1 轮的 `assert.doesNotMatch(entry, /in this order/i)` 已删，`url.startsWith("docaxioms/GUIDE.md")` 和 `visit(..., "link")` 也看不到 `./docaxioms/GUIDE.md` 或 `linkReference`。
     - **期望**：测试失败，锁死整个首段（无论几行）只能链向那 4 个目标，且整篇对 `GUIDE.md` 的链接无论怎么拼写都计入。
  2. **过度锁死排版**：
     - **输入**：把长达 246 字符的第 3 行按常规列宽折成两行（文字与 Markdown AST 完全不变）。
     - **实际**：`assert.deepEqual(links.filter(({ first }) => first)...)` **报错失败**，因为折到第 4 行的链接不再满足 `line === 3`。
     - **期望**：测试通过。
- **改法**：
  - 取 AST 首段节点 `const firstParagraph = entry.tree.children.find((one) => one.type === "paragraph");`，按节点是否位于 `firstParagraph` 子树内判断 `first`，不再绑物理行号 `3`；
  - 用 `resolveTarget("AGENTS.md", url.split("#")[0]).path === "docaxioms/GUIDE.md"` 识别指向 `GUIDE.md` 的链接，并同时覆盖 `linkReference`（通过 `entry.definitions` 解析）；收集 `parts` 时加 `one.top && one.level === 2` 以排除引用块或列表项内的二级标题。

---

#### P2-4：接入迁移时若删掉 `AGENTS.md` 第 5–12 行的整段 GUIDE 路由表，`onboard` 的 `entry-specification` 仍通过，且接入指南未说明需保留该路由

- **位置**：[src/onboard.mjs](file:///Users/rexxin/Development/docaxioms-review/src/onboard.mjs#L178-L181)、[src/onboarding.md](file:///Users/rexxin/Development/docaxioms-review/src/onboarding.md#L77)。
- **复现**：
  - **输入**：已有项目执行 `init` 后，agent 按 `onboard --guide` 合并 `AGENTS.project.md` 并精简行数以符合 100 行预算，删掉了 `AGENTS.md` 第 5–12 行的 `Before you start a task...` 整段，只留下第 3 行的 `..., as [Before work](docaxioms/GUIDE.md#before-work) says.`，然后运行 `npx --no-install docaxioms onboard` 和 `check`。
  - **实际**：`onboard` 与 `check` **全部 0 错误通过**。旧版模板只有一处 `docaxioms/GUIDE.md` 链接，删掉即触发 `entry-specification`；新版第 3 行多了一处仅作引证的 `docaxioms/GUIDE.md#before-work`，而 `onboard.mjs:179` 取 `link.path` 剥掉了 `#before-work`，导致其余 6 节和整份 `GUIDE.md` 全部失联也毫不报错；同时 `src/onboarding.md:77` 只写 `AGENTS.md at the root links to the axioms and GUIDE.md`，未提示保留按需路由。
  - **期望**：`AGENTS.md` 不能只剩一个 `#before-work` 片段链接就通过接入验收。
- **改法**：
  - 在 [src/onboard.mjs](file:///Users/rexxin/Development/docaxioms-review/src/onboard.mjs#L179) 的 `entry-specification` 中，要求对 `AXIOMS.lock.md` 和 `GUIDE.md` 至少各有一条**不带 `#anchor` 的整文件链接**（`!link.anchor`）——这样既能兼容旧式“通读整份 `GUIDE.md`”的项目，也能在删掉新版第 5–12 行路由块（只剩第 3 行 `#before-work`）时立即报错；或者进一步当入口没有通读整份 `GUIDE.md` 时检查二级节锚点；
  - 在 [src/onboarding.md](file:///Users/rexxin/Development/docaxioms-review/src/onboarding.md#L77) 补半句说明：根 `AGENTS.md` 链向公理与 `GUIDE.md`（按需读时保留通往 `GUIDE.md` 各节的任务链接）。

---

#### P3-1：测试禁止 `templates/AGENTS.md` 额外链向 `GUIDE.md` 的三级标题或 `<a id>` 锚点；`onboard` 自定义目录测试漏断言 `out.failing`

- **位置**：[test/docaxioms.test.mjs](file:///Users/rexxin/Development/docaxioms-review/test/docaxioms.test.mjs#L633-L635)、[test/onboard.test.mjs](file:///Users/rexxin/Development/docaxioms-review/test/onboard.test.mjs#L203-L207)。
- **复现**：
  1. **输入**：未来（如依赖图第 0/1 步扩充 `GUIDE.md` 时）在 `GUIDE.md` 增加 `###` 子标题或 `<a id>` 段内锚点，并在 `templates/AGENTS.md` 已覆盖全部二级节的前提下，额外加一条指向该子锚点的链接。
     **实际**：`parts.get(url.split("#")[1])` 返回 `undefined`，`assert.equal(text, undefined)` 失败——第 1 轮修掉了“强制链到所有三级标题”，第 2 轮却反过来“禁止链到任何三级标题或 `<a id>`”。
     **期望**：锁住“所有二级节都有以该节标题命名的链接”，同时不封死指向有效子锚点的补充链接（断链已由 `check` 的 `links and anchors resolve` 门禁兜底）。
  2. **输入**：查看 [test/onboard.test.mjs](file:///Users/rexxin/Development/docaxioms-review/test/onboard.test.mjs#L203-L207) 中唯一同时传入 `{ docs: "handbook", core: "spec/docaxioms" }` 的 `onboard` 测试。
     **实际**：第 206 行只断言了 `[out.pending, out.recorded, out.inferred]`，漏了 `out.failing` 为 `[]`。
     **期望**：一并断言 `out.failing` 为 `[]`。
- **改法**：
  - `test/docaxioms.test.mjs` 改为对 `parts`（所有二级节）逐一断言 `guide` 中存在 `url === \`docaxioms/GUIDE.md#${anchor}\`` 且 `text === title`；若还要限制其他 `#` 链接，可允许命中 `GUIDE.md` 任意标题（`sections`）的标题名或显式锚点；
  - `test/onboard.test.mjs:206` 改为 `assert.deepEqual([out.failing, out.pending, out.recorded, out.inferred], [[], [], { count: 0, by: [] }, undefined]);`。

---

#### P3-2：`research/迭代方案.md` 新改语句主语错位；`templates/AGENTS.md` 的 `"no longer"` 在项目启用 `evolutionary` 时会命中入口自身

- **位置**：[research/迭代方案.md](file:///Users/rexxin/Development/docaxioms-review/research/%E8%BF%AD%E4%BB%A3%E6%96%B9%E6%A1%88.md#L42)、[templates/AGENTS.md](file:///Users/rexxin/Development/docaxioms-review/templates/AGENTS.md#L8)（对照 [src/check.mjs](file:///Users/rexxin/Development/docaxioms-review/src/check.mjs#L323) 与 [L875-L905](file:///Users/rexxin/Development/docaxioms-review/src/check.mjs#L875-L905)）。
- **复现**：
  1. **输入**：阅读 `research/迭代方案.md` 第 42 行：`` `templates/AGENTS.md` 开头只要求读公理、阶段卡和索引里与任务相关的页，GUIDE 按任务列出各节的链接，到时再读 ``。
     **实际**：后半句主语变成了 `GUIDE`（仿佛是 `GUIDE.md` 自己按任务列链接），实际列链接的是 `templates/AGENTS.md`。
     **期望**：表述为“按任务列出 GUIDE 各节的链接，到时再读”。
  2. **输入**：消费项目在 `docaxioms.json` 中启用 `evolutionary: { "phrases": ["no longer"] }`（常见演化过渡词），未手动豁免 `AGENTS.md`，运行 `docaxioms check --strict-aids`。
     **实际**：`AGENTS.md` 属于 `descriptionDocs(p)`，第 8 行 `A document no longer describes the present` 触发 `AGENTS.md:8: contains "no longer"`。
     **期望**：模板默认文案尽量避开典型过去时过渡词（如改写为 `When a document is out of date` 或 `Moving an outdated document or research to history`），避免消费项目一开 `evolutionary` 就先在模板入口上产生噪声（A7）。
- **改法**：`research/迭代方案.md:42` 改为“按任务列出 GUIDE 各节的链接，到时再读”；结合 P2-1 重写 `templates/AGENTS.md:8` 时可顺手用 `out of date` 替代 `no longer describes the present`。

结论：有 P1 及以上问题（共 1 项 P1、4 项 P2、2 项 P3；无 P0）。
