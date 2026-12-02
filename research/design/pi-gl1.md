读完了：本轮文件（`core/GUIDE.md:56`、`src/onboarding.md:80`、`test/check.test.mjs:478-482`、`research/迭代方案.md:159`），对照 `src/markdown.mjs:16-19`、`src/check.mjs:72-83/215-222/466-482/764-790`、`src/onboard.mjs:51-70`、`core/AXIOMS.lock.md`、`docaxioms.json`、`test/self.test.mjs:8-18`、`test/docaxioms.test.mjs:621-650/685-693`、`test/onboard.test.mjs:1003-1017`、三份方案稿。本会话无 shell，测试未实跑。

## 一、对代码的描述是否准确

**链接侧（GUIDE:56）——基本准确。** 逐项对码：

- `isAddress = /^(?:[a-z][a-z0-9+.-]+:|\/\/)/i`（`markdown.mjs:19`）：`//` 命中；协议要求首字符字母 + 至少 1 个后续字符 ⇒ 「two or more characters」成立（也符合 RFC 的 scheme 形状，`a_b:`/`2fa:` 不算地址，但同句的 `./` 建议把这类也兜住了）。
- `targetOf` 先判 `isAddress`，命中返回 `undefined`（`check.mjs:218`），`links()` 过滤掉（`:226-232`），`reachableFrom` 不跟（`:398-401`），`link-outside`/`link-missing`/`link-anchor-missing` 都不报（`:474-480`）。「不检查」对链接规则成立。
- 「首段带 `:` 的相对路径以 `./` 开头」：`./notes:draft.md` → `join(dirname, "./notes:draft.md")`，不进地址分支，`normalize` 保留 `docs/notes:draft.md`，可过检查、可计入可达性；不写 `./` 则被跳过，且若 `docs/notes:draft.md` 真实存在反而报 `unreachable`（`check.mjs:753-758`）。这条建议救的正是这个困惑报错，方向对。
- 盘符/UNC 不写：单字母+冒号不是地址 ⇒ 走 `resolveTarget` 的 `^(?:[a-z]:|\/\/)` 分支（`:76`）⇒ `outside` ⇒ `link-outside`；UNC 反斜杠先被 `\/` 归一成 `//`，同样 outside（`test/docaxioms.test.mjs:685-693` 守着）。句子用「two or more」已隐含盘符被检查，读者不会误解。
- 一处不严：见 P2-1。

**导入侧（onboarding:80）——主干准确，一处例外。**

- 「names no file of the project … 是地址 … 或不以 `.md` 结尾 ⇒ 不是导入」对应 `resolveImport`（`onboard.mjs:57-70`）：先 `fileAt` 认文件，再 `isAddress`，再 `\.md$/i`。逆命题（既非地址、又以 `.md` 结尾 ⇒ 是导入并检查）也成立，所以没有「说成被检查其实漏检」的方向。
- 例外：`~` 开头的词在 `.md` 判定之前就走 `outside`（`onboard.mjs:59`）。见 P3-1。
- 措辞变薄：旧句说明「是一个名字或一个包」，新句只说「不是导入」。见 P3-2。

## 二、core 约束

- 无汉字：✓（全英文）。
- 禁用词（`test/check.test.mjs:764-768`，**不是 760**，行号已偏移）：句子无 `https?:`、无 `@x.y`、无 `git`/`npm` 等、无 `AD-`、无 `[A-Z]{1,3}\d{2,}`、无 `\p{Script=Han}`。✓
- AD-18：只改 `## Accept a change` 内的一条 bullet，二级标题仍 7 个，`templates/AGENTS.md` 与 `test/docaxioms.test.mjs:621-650` 都不用动。✓
- LF：两文件 grep 无 CR。✓
- 轴 `(A2, A4, A6)`：A6 =「a gate guarantees only its predicate」，与「外站地址不检查」同类，合规；`M2` 未列（GUIDE:47 讲同类事时列了 `M2`），只是口径不齐，不违规。见 P3-3。

## 三、改 GUIDE 对消费项目的影响

- 钉住副本逐字节比较：项目升级包后未 `update` 会报 `core files are the pinned version … (it comes from docaxioms; change it there, then update)`（`test/docaxioms.test.mjs:313-318`、`test/line-endings.test.mjs:69-75`），消息自解释，**不需要另处写明**。
- 真正成本是发版：`update` 只从已发布包取 core（`manage.mjs:53-56/427-447`）。本仓库 `docaxioms.json.core.files` 只钉 `core/AXIOMS.lock.md`，所以自己不会因 GUIDE 变而报，**但要发版**否则下游拿不到。
- 行为上是「放宽」：以前 `//docs/typo.md` 会报缺（走路径），现在静默跳过；无 CHANGELOG 可写，记录已落 `迭代方案.md:159`。

## 四、发现

### P2-1　GUIDE 说外站地址「is not checked」，但决策落地的 gate 会报它
- 位置：`core/GUIDE.md:56`（新句）对 `src/check.mjs:782`（`landing-external`，所在检查 `level: "gate"`，`:766-767`）。
- 复现：项目里把某 active 决策的 landing 写成 `[x](https://example.com/a)`；`docaxioms check` 报 `AD-x: landing https://example.com/a is an external link; a decision must land in a document in the repository`，退出 1。句子说「不被检查」，读者预期是静默通过。
- 为什么算 P2：本轮改动存在的理由就是 A6/M2「没被检查的要写在读它的地方」；写出一句覆盖过宽的「不检查」，正好把同类错误又造一处。同 bullet 后半句「A decision's landing is a document」能救，所以不到 P1。
- 改法（2 词）：`is an external address and is not checked` → `is an external address and is not read`（与 `check.mjs:70/215` 的注释同词，且对落地仍留出后半句的限制）。若嫌「read」含糊，写 `is an external address: it is not checked as a link`。

### P3-1　导入句对 `~` 开头且不以 `.md` 结尾的词不成立
- 位置：`src/onboarding.md:80` 对 `src/onboard.mjs:59`。
- 复现：`docs/notes.md` 写 `See @~/notes`（无扩展名）；句子说「不是导入」，实际报 `import-outside docs/notes.md`（`~` 分支在 `.md` 判定之前）。`@~` 同理。同 bullet 后句「a home folder is outside」是唯一提示，读者能推回来。
- 改法：句尾加 `; a path from a home folder is reported either way`（+9 词），或把条件写成 `when it is an address … or does not end in .md` 之后紧跟 `and is not a path from a home folder`。

### P3-2　导入句丢了「是一个名字或一个包」
- 位置：`src/onboarding.md:80`（旧句 `… is a name or a package, not an import`）。
- 影响：`@scope/pkg` 一类词现在只被告知「不是导入」，没说这样写没问题；读者可能改写为行内代码，无害但多一步。
- 改法：`is not an import …` → `is not an import (a name or a package, say) when …`。

### P3-3　同一事实两份手抄：GUIDE 的轴是 `(A2, A4, A6)`，CLI 打印的仍是 `(A2, A4)`
- 位置：`core/GUIDE.md:56` 对 `src/check.mjs:469`（`axioms: "A2, A4"`），README:23 的示例输出里可见。
- 影响：不是错（检查名描述的是它的谓词，GUIDE 描述的是规则），但读者两处看到不同轴会以为漏了引用。无测试钉住该字符串。
- 改法：二选一——保持现状并在 `research/迭代方案.md:159` 补一句「轴不同是有意的」；或把 `check.mjs:469` 改成 `"A2, A4, A6"`（会改 CLI 输出与 README 示例；README 预算 `maxChars: 8000` 且已接近上限，`budgets` 不阻断但仍会报，故不建议）。

### P3-4　新测试缺同文件正对照
- 位置：`test/check.test.mjs:479-481`。
- 复现：把 `links` 检查整体改坏（抛错），`:480` 仍通过（`problems` 为空，错误在 `errors` 里），只有 `:481` 会挂；两个断言分别看还行，但「跳过」与「整条检查没跑」在第一个断言里不可区分。
- 改法：`:480` 用 `[a](//nowhere/missing.md) [b](notes:missing.md) [c](./gone.md)`，断言恰好 1 条且含 `gone.md`；保留 `:481` 测 `./` 前缀。

### P3-5　core 正文被 owner 批准改了，没有决策行
- 位置：`docs/decisions.md`（最后一行 AD-18，无 AD-19）。
- 事实：`research/迭代方案.md:159` 记了「owner 批准，两方一致」并链 `design/guide3334-brief1.md`，A8 的记录在；但 AD-15、AD-18 的先例是 owner 对 core 内容的决定各占一行。
- 改法（可选）：加一行 AD-19 摘要本条（`//`/协议不检查、首段带 `:` 走 `./`、33 与盘符不写），landing 到 `core/GUIDE.md#accept-a-change` 或研究行。不加也不破坏任何检查。

### P3-6　接入指南可补「外站链接要写协议」，core 写不了
- 位置：`src/onboarding.md`（第 3 节或第 5 节）。
- 复现：`[site](www.example.com)` → 不是地址 → 报 `leads to a file that does not exist`，改法是「补 scheme」，但 core 被 `test/check.test.mjs:766` 禁写 `https?:`，GUIDE 无法举例；接入指南本来就有 `https:`。
- 改法（可选）：一句 `A link to another site needs its scheme: without one it is read as a path inside the repository.`

### P3-7　`isAddress` 判的是未解码目标（记录用，不建议改）
- `check.mjs:218` 判原始目标，`resolveTarget:73` 才 `safeDecode`。`%2F%2Fhost/x` 会被当成路径再归一出 `//`，报 `link-outside` 而非静默跳过。极罕见，与句子不冲突，仅登记。

### 事实核对备注
- 设计稿引用的行号已偏移：core 禁用词测试在 `test/check.test.mjs:764-768`（稿写 760）。
- 「420 测试 / 419 过 / 1 跳过」未实跑核对；结构上自洽（在大小写不敏感磁盘上 `test/onboard.test.mjs:1072` 会 `t.skip`，与本机 macOS 相符）。
- 句子与 owner 批准的原文逐字一致（GUIDE:56、onboarding:80），轴与 `(A2, A4, A6)` 一致。

结论：两句话对代码的描述主干准确，core 约束（无汉字、禁用词、AD-18、LF）全部满足，钉住副本的成本已被 `check` 的消息自解释；没有 P1 及以上，最高一条 P2——`core/GUIDE.md:56` 的「is not checked」与决策落地的 `landing-external` gate（`src/check.mjs:782`）冲突，建议改为「is not read」（2 词）；其余为 P3：导入句对 `~` 非 `.md` 词不成立、丢掉「name or package」、GUIDE 轴与 CLI 打印轴两份手抄、新测试缺同文件正对照、无决策行、接入指南可补「外站链接要写协议」。
