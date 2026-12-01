# `read-on-demand` 第 3 轮复审报告（`147ff92`）

复审对象：`../docaxioms-review` 分支 `read-on-demand`（`147ff92`，对比 `main` `dd75a19` 与上轮 `3c9bc48`）。`npm run check`（394 个测试 + 本仓报告模式检查）已实跑通过，`core/` 零改动（符合 AD-1 至 AD-4、AD-15）。

---

## P0

无。

---

## P1

### P1-1：`entry-guide-parts` 用 `there(p.at(guide))` 代替 `p.isFile(guide)`，且未过滤 `link.outside` / `link.image`，当 `GUIDE.md`（或 `core` 目录）为越界符号链接、悬空符号链接、目录或命名管道时会越界探测并抛出未捕获异常（或挂死），直接炸掉 `onboard()`

- **位置**：`src/onboard.mjs:184-188`（对比同文件 `:179` 与 `src/check.mjs:122-135, 396-408, 430`）
- **原因**：
  1. `there(path)` 调的是 `lstatSync(path)`（`src/onboard.mjs:20-22`），既不经过 `p.inside(guide)` 校验仓库边界，也不检查目标是普通文件（`isFile()`）。
  2. 新模板 `templates/AGENTS.md` 默认带有 7 个指向 `docaxioms/GUIDE.md#...` 的链接。当 `docaxioms/GUIDE.md` 是悬空符号链接或指向仓库外的符号链接时，`actual(p, "docaxioms/GUIDE.md")` 返回 `undefined`，于是 `identity(p, link.path)` 与 `identity(p, guide)` 都回退成字符串 `"docaxioms/GUIDE.md"` 并相等；同时第 184 行没有像第 179 行那样过滤 `!link.outside && !link.image`，导致 `named.size === 7 > 0`。
  3. 紧接着 `there(p.at(guide))`：
     - 若 `docaxioms` 目录本身是指向仓库外的符号链接，`lstatSync(join(root, "docaxioms/GUIDE.md"))` 会穿过符号链接去探测仓库外路径（违反 `src/check.mjs:105, 396` 与 `test/eol.test.mjs:364`“越界 core 目录只报告、不向里探测”的边界）；
     - 若 `docaxioms/GUIDE.md` 是符号链接（无论指向仓库外还是悬空），`lstatSync` 都返回自身的 `Stats`（真值），随后 `p.sections(guide)` 调 `p.read(guide)`，触发 `throw new Error("docaxioms/GUIDE.md leads outside the repository")`；
     - 若 `docaxioms/GUIDE.md` 被误建成目录，`there(p.at(guide))` 为真，`p.sections(guide)` 调 `readFileSync` 抛出 `EISDIR`；
     - 若 `docaxioms/GUIDE.md` 是 FIFO 管道（参考 `test/docaxioms.test.mjs:212`），`check()` 因 `isFile()` 为假安全跳过，而 `entryFailures` 因 `there()` 为真会打开管道永久阻塞。
  4. `onboard()` 里 `entryFailures(p, replaced)`（`src/onboard.mjs:349`）不在 `try/catch` 内，原本 `check()` 已经优雅转成 `file-unreadable` / `link-outside` finding 的异常，到这里会直接让编程调用 `await onboard(root, profile)` 未捕获拒绝崩溃，CLI `docaxioms onboard` 也丢失 `replaced at init` 和全部结构化 `FAIL` 列表。
- **复现**：
  - **输入**：在 `init(root, null)` 生成的新项目里，删掉 `docaxioms/GUIDE.md` 并建悬空/越界符号链接 `ln -s /tmp/outside.md docaxioms/GUIDE.md`（或 `mkdir docaxioms/GUIDE.md`），调用 `await onboard(root, profile)`（或运行 `docaxioms onboard --root <root>`）。
  - **实际**：`check()` 正常返回 `file-unreadable` 与 `link-outside` findings，但随后的 `entryFailures()` 在 `p.sections(guide)` 抛出未捕获的 `Error: docaxioms/GUIDE.md leads outside the repository`（目录时抛 `EISDIR`），`onboard()` 直接崩溃。
  - **期望**：不探测仓库外路径、不读取非普通文件、不崩溃；`entry-guide-parts` 跳过无法读取的 `guide`，由已有的 `check` findings（`file-unreadable` / `link-outside`）正常报告。
- **改法**：
  1. 第 184 行与第 179 行保持一致，加上 `!link.outside && !link.image`（顺带避免 `![img](docaxioms/GUIDE.md#...)` 图片语法被算作章节导航链接，见 P3-1）；
  2. 第 186 行把 `there(p.at(guide))` 改为 `p.isFile(guide)`（若还想排除指向仓内其他文件的符号链接，可加 `!there(p.at(guide))?.isSymbolicLink()`，但先判 `p.isFile(guide)` 才能保证 `p.inside(guide)` 先执行且只读普通文件）：
  ```js
  const named = new Set(p.links(AGENTS)
    .filter((link) => !link.outside && !link.image && link.anchor && identity(p, link.path) === identity(p, guide))
    .map((link) => link.anchor.toLowerCase()));
  const unnamed = named.size && p.isFile(guide)
    ? p.sections(guide).filter((one) => one.top && one.level === 2 && !named.has(one.anchor)).map((one) => `#${one.anchor}`)
    : [];
  ```
  并在 `test/onboard.test.mjs` 补上 `docaxioms/GUIDE.md` 为越界/悬空符号链接及目录时的断言。

---

## P2

### P2-1：`templates/AGENTS.md` 第 15 行把 `Before a documentation commit` 改成了 `before a commit`，与 `core/GUIDE.md` 和 `README.md` 允许“代码与文档分两次提交”的规则冲突；同时“finish a task”在纯只读问答任务上也会触发读 `Accept a change` 和跑 `check`

- **位置**：`templates/AGENTS.md:10, 15`，对比 `core/GUIDE.md:53` 与 `README.md:59`
- **原因**：
  1. `core/GUIDE.md:53` 明确规定：`The check passes: docaxioms check, on every documentation commit and before a push. Where code and its documentation are separate commits, it is the pair that must pass.`；`README.md:59` 也写明：`Prefer pre-push to pre-commit: code and its documentation may be separate commits, and it is the pair that must pass.`。`main` 原模板写的是 `Before a documentation commit and before a push`。
  2. 本轮为了补“改了代码/文档但不提交直接结束任务时不跑 `check`”，把第 15 行改成了 `Before you finish a task, and before a commit or a push: npx --no-install docaxioms check.`，删掉了 `documentation`。一旦项目用了代码 pin（`<!-- pin: src/foo.py#L10-L20@hash -->`）或代码内节号/决策引用，agent 按两步提交（第 1 个 commit 提交代码，第 2 个 commit 更新文档与 pin）时，在第 1 个纯代码 commit 前跑 `docaxioms check` 必然因 pin 失配而失败，等于在入口层禁止了 `GUIDE.md:53` 明文允许的分开提交。
  3. 另一方面，第 10 行（`... and before you finish a task: [Accept a change]`）和第 15 行（`Before you finish a task ...: npx --no-install docaxioms check`）写的是无条件的 `finish a task`。对“解释某段代码 / 回答架构问题 / 只跑只读审计”这类零改动会话，字面上也要求 agent 结束前去读 `Accept a change` 并执行 `npx --no-install docaxioms check`，违背 `read-on-demand`（A3）为只读/轻量任务省上下文与步数的初衷（`GUIDE.md` 节名本身就叫 `Accept a change`）。
- **复现**：
  - **输入**：
    1) 项目文档用 `<!-- pin: src/a.js#L1-L5@hash -->` 钉住代码，agent 按两步提交（先提交 `src/a.js`，紧接着再提交文档和刷新的 pin）；
    2) 用户向初次进项目的 agent 提一个只读问题（未改动任何文件）。
  - **实际**：
    1) 按 `templates/AGENTS.md:15`“before a commit”在第 1 个代码 commit 前跑 `check` 失败，与 `GUIDE.md:53` 冲突；
    2) 只读问答结束前也被第 10、15 行要求打开 `GUIDE.md#accept-a-change` 并执行 `docaxioms check`。
  - **期望**：只要任务产生了改动（哪怕不提交，或只提交了代码没提交文档），结束改动前必须读 `Accept a change` 并跑通 `check`；分两次提交时允许代码先 commit、成对在文档 commit / 结束任务 / push 前通过；纯只读任务不读 `Accept a change`、不跑 `check`。
- **改法**：把“结束任务”收束到“有改动的任务 / 结束改动”，并恢复 `documentation commit`：
  - 第 10 行：`- Adding a document, link, or anchor, closing an item, and before finishing a change: [Accept a change](docaxioms/GUIDE.md#accept-a-change).`
  - 第 15 行：`Before finishing a change, before a documentation commit, and before a push: \`npx --no-install docaxioms check\`.`

### P2-2：`templates/AGENTS.md` 第 9 行对 `Code pins, review aids, and gardening` 的路由既漏了“写描述时新增代码 pin”，又把 `aid` / `note` 写成 `Changing ... a check that prints a note`

- **位置**：`templates/AGENTS.md:9`，对比 `core/GUIDE.md:44-49`
- **原因**：
  1. `core/GUIDE.md:46` 的首要规则是：`where a description depends on a specific source slice, anchor it with an invisible comment <!-- pin: path/to/file#Lstart-Lend@hash -->`。第一次进项目的 agent 在撰写或修改依赖具体源码片段的 K3 描述时，只会按第 6、10 行打开 `Which document owns what` 和 `Accept a change`（这两节都完全没提 code pin）；而第 9 行写的触发条件只有 `Changing code that a description pins`（改了**已被**描述钉住的代码），导致新 agent 根本不知道何时、如何给描述加新的 code pin。
  2. 英文语法上，`Changing code that a description pins, a review aid, or a check that prints a note` 里三个宾语并列共享动词 `Changing`，字面意思是“修改被钉住的代码、修改 review aid、或**修改一个会打印 note 的检查**”。而在消费项目里，agent 并不是去“改一个打印 note 的检查”，而是在第 15 行跑 `docaxioms check` 时**看到输出里出现 `aid` 或 `note`**（例如新项目尚无 `origin/main` 或浅克隆时必出的 `note`，`GUIDE.md:48` 要求 `read it, because a check with a note held less than its name says (A6)`）。按现有措辞，看到 `note`/`aid` 输出的 agent 不会意识到该打开这一节。
- **复现**：
  - **输入**：
    1) 初次进项目的 agent 新增一份描述具体源码实现细节的 `docs/design.md`；
    2) 初次进项目的 agent 跑 `npx --no-install docaxioms check`，看到 `note a history file changes only in link targets...` 或 `aid code changed...`。
  - **实际**：两种情形都不满足“Changing code that a description pins, [changing] a review aid, or [changing] a check that prints a note”，agent 跳过 `#code-pins-review-aids-and-gardening`，既不会给依赖源码的段落加 pin，也不会去读 `note` 代表检查降级的规则。
  - **期望**：写依赖具体源码的描述、改被钉住的代码、或 `check` 输出 `aid` / `note`（以及配置 review aid）时，都能准确路由到这一节。
- **改法**：将 `templates/AGENTS.md:9` 改为：
  ```markdown
  - Pinning a description to code, changing pinned code, or when a check prints `aid` or `note`: [Code pins, review aids, and gardening](docaxioms/GUIDE.md#code-pins-review-aids-and-gardening).
  ```

### P2-3：`entry-guide-parts` 的代码注释与实际判定相反，且报错信息只给了一种改法，旧项目全文读 `GUIDE.md` 但顺带引用单个 `#锚点` 时会被误导

- **位置**：`src/onboard.mjs:182-191`，对比 `src/onboarding.md:77`
- **原因**：
  1. `src/onboard.mjs:182` 注释写的是：`// An entry that leads to parts of the guide, not to the whole of it, leads to every part.`，声称“链了部分、而没链整份 GUIDE 的入口才要求链全”。但实际上 `templates/AGENTS.md` 第 5 行本身就链了整份 `docaxioms/GUIDE.md`（无锚点），因此代码实际判的是 `named.size > 0`（只要出现哪怕一个 `GUIDE.md#...` 链接，无论是否同时链了整份 `GUIDE.md`，都必须链齐全部 7 个二级节）。注释与代码行为直接相反。
  2. 对升级 `docaxioms` 的老项目（或选择 `onboarding.md:77` 所允许“只链整份 GUIDE”方案的项目）：如果它的 `AGENTS.md` 开头已经写了通读 `[docaxioms/GUIDE.md](docaxioms/GUIDE.md)`，但底下某条项目规则顺手引了一个锚点（如 `([the profile](docaxioms/GUIDE.md#the-profile))`，就像本仓 `README.md:43, 49` 那样），跑 `onboard` 就会触发 `entry-guide-parts`。
  3. 此时报错信息（`:190`）只写：
     `AGENTS.md: links to parts of docaxioms/GUIDE.md but not to #before-work, ...: link each part by the task that reaches it`
     完全没提 `onboarding.md:77` 允许的另一种改法（若入口本来就要求通读整份 `GUIDE.md`，去掉 `#...` 只链整份 `GUIDE.md` 即可）。对照 `onboard.mjs` 其余 finding（`:202, :211, :223, :300` 都列全两种合法改法），这里只给单边指引会诱导 agent 往已经通读 GUIDE 的旧入口里硬塞 7 行路由表。
- **复现**：
  - **输入**：旧项目 `AGENTS.md` 写 `Read [AXIOMS](docaxioms/AXIOMS.lock.md) and [GUIDE](docaxioms/GUIDE.md). Custom keys start with x- ([the profile](docaxioms/GUIDE.md#the-profile)).`，升级后运行 `docaxioms onboard`。
  - **实际**：报 `FAIL AGENTS.md: links to parts of docaxioms/GUIDE.md but not to #before-work, #which-document-owns-what, #retire-a-document, #code-pins-review-aids-and-gardening, #accept-a-change, #a-new-rule-or-check: link each part by the task that reaches it`。
  - **期望**：报错信息同时说清两种合法改法（按任务链齐每个二级节，或只链整份 `GUIDE.md` 不带 `#锚点`），并修正 `:182` 失真的代码注释。
- **改法**：
  1. `src/onboard.mjs:182` 注释改为：`// An entry that links any anchor of the guide leads to every second-level part; linking only the whole guide also passes.`
  2. `src/onboard.mjs:190` 报错改为：
     ```js
     failures.push(failure("entry-guide-parts", `${AGENTS}: links to parts of ${guide} but not to ${unnamed.join(", ")}: link each part by the task that reaches it, or link only the whole ${guide}`, AGENTS));
     ```

---

## P3

### P3-1：`entry-guide-parts` 未对百分号编码的锚点做解码，与 `links and anchors resolve` 的锚点解析规则不一致

- **位置**：`src/onboard.mjs:184-185`，对比 `src/markdown.mjs:153-160`
- **原因**：`src/markdown.mjs:153`（`const readings = (anchor) => [anchor, safeDecode(anchor)]`）在 `check` 的 `links and anchors resolve` 中支持百分号编码锚点（如 `#the%2dprofile` 或未来标题含编码字符）；而 `src/onboard.mjs:185` 只做了 `link.anchor.toLowerCase()`，未做 `safeDecode`，会导致 `check` 判锚点存在、`onboard` 却判该节未链到。
- **复现**：
  - **输入**：将 `AGENTS.md` 中的 `#the-profile` 写成 `#the%2dprofile`，运行 `docaxioms check` 与 `docaxioms onboard`。
  - **实际**：`check` 通过，`onboard` 报 `entry-guide-parts` 缺 `#the-profile`。
  - **期望**：两者对同一锚点的识别一致，均通过。
- **改法**：在 `src/onboard.mjs` 用 `safeDecode` 同时收集原文与解码后的小写名（如 `.flatMap((link) => [link.anchor, safeDecode(link.anchor)].map((one) => one.toLowerCase()))`）。

### P3-2：`templates/AGENTS.md` 第 6、12 行的少量触发词对首次进项目的 agent 仍有轻微盲区（“先知道要记才去翻表”及 profile 语法细则）

- **位置**：`templates/AGENTS.md:6, 12`，对比 `core/GUIDE.md:33-38, 82-83`
- **原因**：
  1. 第 6 行写 `or recording a finished step, an open item, research, a known limit, or what is active; closing an item`。对改了代码或文档的任务，前半句 `Changing code or what a document says` 已经会触发读表；但若任务是一次未改文件的验证/排查步骤（跑完一步按 `GUIDE.md:34` `A step is finished` 该记 `log`，或查明限制按 `GUIDE.md:33` `A limit became known` 该记入设计/限制文档而非 `plan`），写成 `recording a finished step ... a known limit` 预设了 agent 已经知道要去“记录”，不如直接按任务事件写（`finishing a step`、`finding a limit`、`closing or dropping an item`）。
  2. 第 12 行只写 `Changing docaxioms.json: [The profile]`，而 `GUIDE.md` 的 `The profile` 表还藏着写普通文档时会踩到的检查语法（如 `:82` 行内命令带参选项必须写成 `--name=value`、`:83` `openUntil` 边界）。当 `commands` 或 `research` 检查报错而 agent 并不打算改 `docaxioms.json` 时，入口没有提示去 `The profile` 查该键的判据。
- **复现**：
  - **输入**：
    1) 初次进项目的 agent 做完一次无代码改动的环境验证步骤，或排障发现一个已知限制；
    2) agent 在 `README.md` 写 `` `npm run --workspace web build` `` 触发 `command-unknown`，但不打算改 `docaxioms.json`。
  - **实际**：两处触发词未直接命中对应场景。
  - **期望**：按事件描述触发条件，并提示查 profile 键的检查规则时也看 `The profile`。
- **改法**：
  - 第 6 行可微调为：`- Changing code or what a document says, finishing a step, adding an open item or research, finding a limit, changing what is active, or closing or dropping an item: [Which document owns what](docaxioms/GUIDE.md#which-document-owns-what).`
  - 第 12 行可微调为：`- Changing docaxioms.json, or checking what a profile key holds: [The profile](docaxioms/GUIDE.md#the-profile).`

### P3-3：模板测试与 `onboard` 测试仍有几处漏锁边界

- **位置**：`test/docaxioms.test.mjs:619-650`、`test/onboard.test.mjs:90-100`
- **原因**：
  1. `test/docaxioms.test.mjs:627, 634` 用 `entry.tree.children.find((one) => one.type === "paragraph")` 取首段，再把 `children.filter((one) => one !== first)` 全归入“首段之后”。如果在 `# For agents` 与首段之间插入一个列表或引用块并在里面链整份 `docaxioms/GUIDE.md`（同时删掉第 5 行的整份链接），测试依然通过，锁不住第 641 行注释写的 `after that`。
  2. `test/docaxioms.test.mjs:625, 631, 645-646` 手写了 `definitions.set(...)`（同名 definition 后者覆盖前者，与 CommonMark 及 `entry.definitions` 的“首个生效”相反）、只做 `url.replace(/^(\.\/)+/, "")`（漏掉 `/docaxioms/GUIDE.md`、`docaxioms/./GUIDE.md`、`?query`），且锚点匹配区分大小写、未解码百分号，与 `check.mjs` 的 `resolveTarget` / `guideText.passage` 不一致。
  3. `test/onboard.test.mjs:96-97` 只断言了 `codes(await run())` 为 `["entry-guide-parts AGENTS.md"]`，未断言报错消息里列出的缺失锚点集合是否正确，也未测大写锚点（如 `#BEFORE-WORK`）、引用式链接（`[Before work][bw]`）和图片链接排除。
- **复现**：
  - **输入**：在 `templates/AGENTS.md` 标题后、首段前插入 `- [Read all](docaxioms/GUIDE.md)` 并把第 5 行的整份链接改成行内代码，运行 `npm test`。
  - **实际**：`the template entry leads to each part of the guide by name...` 测试通过。
  - **期望**：测试失败，确保首段就是标题后的第一个块，且链接解析与 `check.mjs` 一致。
- **改法**：
  1. 在 `test/docaxioms.test.mjs` 断言 `entry.tree.children[0]?.type === "heading"` 且 `entry.tree.children[1] === first`；直接复用 `entry.definitions`、`resolveTarget("AGENTS.md", ...)` 和 `guideText.passage(anchor)`（二级节用 `anchor.toLowerCase()` 查 `parts`）。
  2. 在 `test/onboard.test.mjs` 断言 `entry-guide-parts` 的 `message` 包含全部缺失的 6 个 `#...` 锚点且不含 `#before-work`，并补引用式链接、大小写锚点及 P1-1 的非文件/越界符号链接用例。

### P3-4：`research/迭代方案.md` 第七节 `onboard` 的“未通过”清单未同步补入 `entry-guide-parts`

- **位置**：`research/迭代方案.md:265`（对比同文件 `:42`）
- **原因**：第 42 行“接入链收尾”第 2 项已写明 `onboard` 新增 `entry-guide-parts`，但第七节第 3 条（`:261-270`，汇总 `onboard` 全部未通过判据的正文清单）第 265 行仍只写“根入口没链到公理和 GUIDE”，漏记“链了 GUIDE 某一节却没链全所有二级节”（对比第 1 项 `onboard-imports` 完成时同步更新了 `:41` 和 `:270-275`）。
- **复现**：
  - **输入**：阅读 `research/迭代方案.md` 第七节第 3 条核对 `onboard` 的全部失败判据。
  - **实际**：看不到 `entry-guide-parts`。
  - **期望**：第 265 行与第 42 行及 `src/onboard.mjs` 保持一致。
- **改法**：将 `research/迭代方案.md:265` 改为：`- 根入口没链到公理和 GUIDE，或链了 GUIDE 的某一节却未链全所有二级节；根入口、根桥接或归档的过渡文件因为符号链接、忽略或大小写，检查读不到；`。

---

## 其余核查项确认（均通过）

- **修法 2（节外规则进首段 + `--core` 改写）**：首段明确写出不读 history 和不改 `docaxioms/` 副本；`src/manage.mjs:370` 的 `(?<![\w./-])(docs|docaxioms)/` 能同时正确改写链接与行内代码 `` `docaxioms/` ``。
- **`core/` 纯净度与本仓 `AGENTS.md`**：`git diff main HEAD -- core/` 为空，符合 AD-1 至 AD-4、AD-15；本仓 `AGENTS.md` 保持全读 `core/` 合理。
- **入口不存在的锚点**：`AGENTS.md` 属于 `currentDocs`，链到 `docaxioms/GUIDE.md#不存在` 时，`check` 的 `links and anchors resolve`（`src/check.mjs:430`）已在 `onboard` 中稳定报 `link-anchor-missing`。
- **预算与过渡块**：`templates/AGENTS.md` 共 16 行、1836 字符；即使 `init` 5 个文件全部改名插入 `**Read first**` 块（约 25 行、~2300 字符），距模板预算上限（100 行 / 6000 字符）仍有充裕余量。
- **测试是否过度锁死**：改为按 AST 首段取链接、允许深链到三级标题或显式 `<a id>` 后，不再绑行号和折行；首段 4 个链接的顺序和二级节标题同名约束与模板定位一致，未见阻碍正常维护的过度锁死。

结论：有 P1 及以上问题（0 个 P0，1 个 P1，3 个 P2，4 个 P3）；需先修完 P1-1（`src/onboard.mjs` 中 `entry-guide-parts` 对非普通文件/越界符号链接直接调用 `p.sections(guide)` 导致越界探测与未捕获异常）再合入。
