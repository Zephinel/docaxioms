读 com 完四份输入（`guide-links-review2.md`、`pi-gl1.md`、`agy-gl1.md`，加上仓内被改的五处与相关码）。本会话无 shell，测试未实跑；下列判定全部按读码 + 读文件得出，凡属推断我都标了。

## 零、本轮五处修复的核验（都成立）

| 第 1 轮条目 | 现状 | 判定 |
|---|---|---|
| Pi P2-1：GUIDE「is not checked」过宽 | `core/GUIDE.md:56` 现为 “is an external address and is not checked as a link”，同句仍留 “A decision's landing is a document” | 成立。`landing-external`（`src/check.mjs:782`）确实仍拒绝外站落点，句子的“as a link”限定准确 |
| agy P2-1 + P3-1/P3-2、Pi P3-1/P3-2：导入句 | `src/onboarding.md:80` 改为「家目录三种形态（`@~`、`@~/…`、`@~user/…`）总是报；其余 `@` 词在「是地址或不以 `.md` 结尾」时不算导入」 | 成立。对照 `src/onboard.mjs:56-57`：家目录正则 `/^~(?:$|[^/\\\s]*[/\\])/` 正好覆盖这三种形态，且**先于** `fileAt`（`:59`）；`fileAt` 先于 `isAddress`（`:62-65`），故“先认项目文件再认地址”与「names no file」这个前提互相吻合。后句重复的家目录括号已删 |
| Pi P3-4：测试正对照 | `test/check.test.mjs:479-482` 同段 `[a](//nowhere/missing.md) [b](notes:missing.md) [c](./gone.md)`，断言恰好 1 条且含 `gone.md` | 成立且有效：整条检查抛错时 `.problems` 为 undefined，第一断言即失败；“全跳过”会得 0 条也失败 |
| Pi P3-5：决策行 | `docs/decisions.md:24` AD-19 已加，摘要式（合 AD-6），landing `../research/迭代方案.md#四现状缺陷` | 成立。锚点可解析：标题 `## 四、现状：缺陷`（`:120`）经 github-slugger（`node_modules/github-slugger/regex.js` 的 `\u2E30-\u3004` 含 `、`、`\uFF1A-\uFF20` 含 `：`）得 `四现状缺陷`；段落内 `research/迭代方案.md:159` 出现 `AD-19`，落地检查的“段落提到决策号”满足 |
| agy P3-3 / Pi P3-3：记录同步 | `research/迭代方案.md:159` 已改“不作为链接检查”，并加「CLI 里这条检查仍标 A2、A4：检查名说的是它的谓词，GUIDE 说的是规则」 | 成立 |

core 约束（静态核验，未跑）：`core/GUIDE.md:56` 无汉字、无 `https?:`、无 `@x.y`、无工具名、无 `[A-Z]{1,3}\d{2,}`、无 `AD-`（对 `test/check.test.mjs:768` 的正则逐项比对）；七个二级标题未动（AD-18 与 `test/docaxioms.test.mjs:621` 不需要改）；`core/GUIDE.md`、`src/onboarding.md`、`docs/decisions.md` grep 无 `\r`（AD-9 的 LF 成立，`research/迭代方案.md` 因内容含 CJK 未逐字验，属未核对项）。`docaxioms.json.core.files` 只钉 axioms，故 GUIDE 改动不引起本仓 core 失配——与第 1 轮结论一致。

## 一、P0 / P1

无。

## 二、P2

### P2-1　入口的「每节都要链」被 `//` 或协议写法整条绕过，且不留任何报告
- 位置：`src/onboard.mjs:191-196`（`entryFailures` 里 `reached` 一段）对 `core/GUIDE.md:56` 新句、AD-18。
- 复现：`AGENTS.md` 首段正常链 axioms 与 GUIDE，节链接写成 `[Before work](//docaxioms/GUIDE.md#before-work)`（把 `/docaxioms/GUIDE.md#…` 手误成两个斜杠，是很常见的写法）。
  - 实际：`p.links()` 里 `targetOf` 对 `//` 目标返回 `undefined`（`src/check.mjs:217-222`），该链接根本不进 `reached`；于是 `reached.size === 0`，`unnamed` 由 `reached.size ? … : []` 恒为空 → `entry-guide-parts` **不报**；`entry-specification` 因整份 GUIDE 另有正常链接也不报；`links and anchors resolve` 按新句跳过。整份入口零发现。
  - 与预期不符：AD-18 的兑现句是「链了部分节就必须链全」；换成 `//` 写法后这个门禁静默失效，而 `GUIDE.md:56` 只说“不作为链接检查”，读者不会推出“入口的节链接也一样隐形”。
- 定位：这是 branch 之前就有的行为（`isAddress` 早于本轮），**不是本轮的回归**，但本轮正是把“地址不检查”写进 core 的那一次，缺口与 AD-18 的契约相邻。
- 改法（择一）：
  1. 代码（推荐，约 6 行）：在 `entryFailures` 里另取地址形链接——`p.markdown(AGENTS).linkSites()` 过滤 `isAddress(url)`，若去掉 `#`、解码后以 `GUIDE.md` 结尾，报一条 `entry-guide-address`：「`<url>` is written as an address, so it is not read as a link; write `./` or `/`」。
  2. 文档（最省）：`src/onboarding.md:80` 或 §5 第 1 条补一句：「A part of the guide is linked as a link: one written with `//` or a scheme is not one, so it links no part.」
- 同族但已被覆盖：决策落点写 `//docs/x.md` → `landing-external` 报；文档只被 `//` 链接指向 → `unreachable` 报（消息略绕但报了）。只有入口节链接这一条是真静默。

## 三、P3

### P3-1　导入句把「不以 `.md` 结尾」的词一律说成“名字或包”，而这也吞掉了漏写 `.md` 的路径
- 位置：`src/onboarding.md:80`（“is not an import (an address such as `//` or `https:`, a name or a package) when it is an address or does not end in `.md`”）对 `src/onboard.mjs:66-67`。
- 复现：在 `docs/notes.md` 写 `See @docs/index`（想导入 `docs/index.md`，掉了扩展名）。实际：`fileAt` 无、非地址、不以 `.md` 结尾 → `undefined` → 静默放过。句子把这类词归类为“a name or a package”，等于告诉读者这是正常写法；`@docs/`（目录路径）同理。这也是 M2「没有检查守住的要写在读它的地方」的一处空缺。
- 改法：（a）括号里别断言其身份，改成 `(an address such as // or https:, a name, a package, or a path with its .md left off)`；（b）或在“No import may lead to…”后补一句「A path with its `.md` left off is not reported」。

### P3-2　`as written` 与 `(any # fragment dropped)` 自相矛盾；且只去掉第一个 `#`
- 位置：`src/onboarding.md:80` 首句对 `src/onboard.mjs:83`（`match[1].split("#")[0]`）。
- 复现：`See @notes.md#a#b` → 读作 `notes.md`；而首句说导入“as written”（照原样读），紧接着又说片段被去掉。字面冲突，读者两处理解成本。
- 改法：`as written` → `as the text holds it`，或把括号提到冒号前：「… reads imports: `@` and a path, any `#` fragment dropped, at the start of a line or after a space, outside code.」

### P3-3　导入句仍没说清“为什么单字母加冒号不是地址”（agy P3-1 的第 2 点未采纳）
- 位置：`src/onboarding.md:80` 的 `(such as // or https:)` 对 `src/markdown.mjs:19`（协议 ≥2 字符）。
- 复现：`@C:/outside/x.md` → Windows 报 `import-outside`、POSIX 报 `import-missing`（`test/onboard.test.mjs:1011-1013` 守着），读者看不出这为何不是地址，而 GUIDE 那句已写明“两个以上字符”。
- 改法（几个词）：`(an address such as //, or a scheme of two or more characters such as https:)`。

### P3-4　家目录花括号写法漏了反斜杠，且 `@~alice` 这类 POSIX 家目录会静默
- 位置：同上句对 `src/onboard.mjs:57`。
- 事实：正则还接受 `~\x`、`~user\x`；反过来裸 `@~alice`（不带斜杠，POSIX 也是家目录）不命中，被当成“名字或包”静默放过。文档列举本身与代码一致，属精度不足。
- 改法：`(@~, @~/…, @~user/…, with either slash)`；若要覆盖裸 `~user`，须改代码，不建议顺手改。

### P3-5　AD-19 与方案第 34 行把“不写进 GUIDE 的行为”只列了 33 与盘符，漏了反斜杠网络共享
- 位置：`docs/decisions.md:24`（“the byte order mark and the drive letters are left to the messages and the tests”）、`research/迭代方案.md:159`（“33 的行为和盘符一条不写”）对同行的“反斜杠的网络共享……报出了仓库”（`test/docaxioms.test.mjs:685-693`）。
- 影响：同一段记录里刚说了反斜杠共享的行为，却又声明“只留 33 与盘符不写”，枚举不完整；日后核对“哪些可见行为刻意不进 GUIDE”会漏一项。
- 改法：两处枚举补 “and a network share written with backslashes”（+ 中文对应）。

### P3-6　GUIDE 那条的轴写 (A2, A4, A6)，而它披露的正是“某个检查不守什么”，M2 未列
- 位置：`core/GUIDE.md:56` 对 `core/AXIOMS.lock.md` 的 M2 与 `core/GUIDE.md:47`（同类披露列了 `(A6, A7, M2)`）。
- 影响：不违规（A6 足够），但与文件内口径不一；且 CLI 打印仍是 `(A2, A4)`，两份手抄的差异现在靠 `research/迭代方案.md:159` 末句解释。另外 GUIDE 这条从 `(A2, A4)` 变成 `(A2, A4, A6)` 这件事本身，AD-19 与方案行都没记一笔。
- 改法：`(A2, A4, A6, M2)`，或保持现状并在 AD-19 补“轴加 A6、不加 M2 的理由”；不建议动 `src/check.mjs:469`（会牵 README:23 示例，README 预算已近 8000）。

### P3-7　导入句未写“相对路径从导入文件所在目录读”
- 位置：`src/onboarding.md:80` 对 `src/onboard.mjs:60`（`join(dirname(from), written)`）。
- 复现：`docs/notes.md` 里写 `@docs/README.md`（想指仓库根的 docs/README）→ 解析成 `docs/docs/README.md`，报 `import-missing`；文档只写了「`@` 和一条路径」。
- 改法：`@` 与 a path 之间补 `read from the importing file's folder`（与 GUIDE 链接那条同口径）。

### P3-8　`after a space` 与 `\s`；`.md` 结尾大小写
- 位置：`src/onboarding.md:80` 对 `src/onboard.mjs:73`（`(?:^|\s)@`）、`:56`（`/\.md$/i`）。
- 事实：制表符、NBSP 也算“space”；`.MD` 也算 `.md`。两处都是文档比代码窄，方向上不算骗人；顺手可写 `after a space or a tab`。属 NIT 级。

### P3-9　导入这条规则没有任何测试钉住文档
- 位置：`src/onboarding.md:80`；`test/` 内无一处引用 `onboarding.md`（已 grep）。
- 影响：本轮这句是两轮打磨出来的，但文档措辞与 `resolveImport` 再漂移时无人报告——与 core 那条禁用词测试的待遇不同。可考虑一条极小测试：把句子里的三个形态串成 fixture 断言与 `resolveImport` 结果一致；不做也不算缺陷（GUIDE 的“A new rule or check”要先当 aid）。

### P3-10　登记不修：`isAddress` 判未解码目标
- `src/check.mjs:217` 先判、`:73` 才 `safeDecode`；`%2F%2Fhost/x` 会当成路径并归一出 `//` 报 `link-outside` 而非跳过。与本轮句子不冲突，仅登记（与第 1 轮 Pi P3-7 一致）。

## 四、我没能核对的

- 未跑 `npm run check` / `docaxioms check`（无 shell）；“420 测试、419 过、1 跳过、本仓无 FAIL”按简报采信，未复核。结构上自洽：`test/onboard.test.mjs:1072` 的 `t.skip` 与本机大小写不敏感磁盘相符。
- `research/迭代方案.md`、`test/check.test.mjs` 的 `\r` 未逐字验（前两处已验无 CR）。
- `docs/`、`walkthrough/` 无 GUIDE 句子的第二份手抄（已 grep “not checked / home folder / external address” 确认），walkthrough 是带快照横幅的记录（`test/docaxioms.test.mjs:762-772`），允许滞后（A5）。

结论：本轮五处修复全部到位，core 约束与 AD-19 落地记录成立，没有 P0、没有 P1；仅 P2 一条（`src/onboard.mjs:191-196`：入口节链接写成 `//` 或协议形式时 `entry-guide-parts` 整条静默失效，AD-18 的“链全”契约在该写法下无人守，且本轮 GUIDE 新句不会让读者想到这一点；属 branch 之前既有行为，非本轮回归），其余 10 条为 P3/NIT。
