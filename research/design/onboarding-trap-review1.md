# 接入时的陷阱与日常提示实现复审第 1 轮（新的 codex 会话 5 个 P1、2 个 P2；Pi 1 个 P1、3 个 P2）

基于第一个 PR 的第一版实现。两位都读到底线 6 看不见已删的文件（codex 第 1 条、Pi 第 1 条）；codex 的第 1、2、5 条由 Claude 实跑确认。

处理：

- codex 第 1 至 5 条、Pi 第 1 条：已改，见[方案](onboarding-trap.md)第 8 节。都是收窄或改准，没有加设置。
- codex 第 7 条：命令改成同 `init` 之前的提交比；“没有检查会比较”说的是删掉而没有退役的文档，保留。
- codex 第 6 条（根 `CLAUDE.md` 既被忽略又没有读取权限时，提示变成运行错误）：少见，不改。
- Pi 第 2 条（`landedSection` 按前缀匹配标题）：原来就是这样，不改。
- Pi 第 3 条（工具目录的文件列进 `ignore` 后，`md-unread` 仍会提示）：只是提示，不改。
- Pi 第 4 条（受底线 6 保护的不止 `reachable` 匹配的）：消息只说 `reachable`；别的受保护文件，还在时由底线 6 拦，owner 登记后同一次删掉的不拦。
- 另由改代码的 subagent 发现：第二条提示的名字对子目录的 `CLAUDE.md` 说宽了，已改准。

## codex

**P1 · `src/check.mjs:1368-1370`、`src/floors.mjs:445`**　balanced 项目基线有 `docs/api/README.md`，本次新增 `ignore: ["docs/api"]`，由 owner 有效登记，同时删除该文件及指向它的链接。新 gate 先排除了这个文件，底线 6 又只检查 `onDisk.has(file)` 的候选，因此两者都放行，`md-unread` 也看不到它。这与方案第 7 节所依据的验证结果、接入指南对 `reachable` 的保证不符。建议保留已经决定的 owner 豁免和底线 6，收窄文档中的保证，明确同时删除时的实际边界，并补一条删除场景的测试；现有 `test/invariant.test.mjs` 只验证了文件仍在的情况。

**P1 · `src/onboard.mjs:229-245`、`src/check.mjs:1729-1737`**　手写 profile 以 `README.md` 为唯一入口，没有根 `AGENTS.md`，根 `CLAUDE.md` 写的是 `@README.md`。日常检查会报 `bridge-import`，要求添加 `@AGENTS.md`。照做后即使那个文件根本不存在，`isEntry` 也会接受这行，日常入口检查又因 `readsEntry(p)` 为假而跳过。这样 `check --strict-aids` 可以通过这两项，`onboard` 仍报 `entry-missing`。原来的缺失目标特判依赖 `onboard` 同时检查入口存在，拆出来后这个前提丢了。建议在日常检查里收窄根桥接规则的适用范围，至少不要把指向不存在的入口当成有效导入，并补手写入口和缺失入口的对照测试。

**P1 · `src/check.mjs:1731-1737`、`src/onboard.mjs:197-207,242,279-290`**　三个新检查的名称承诺得比实际检查多。例如根 `AGENTS.md` 只链接公理和整份 `GUIDE.md`，没有任何分节链接，第三项仍显示 `ok the entry links to the axioms and to each part of the guide`。普通 `notes.md` 导入存在的 `@design.md` 也能通过第二项，根桥接文件接入途中还可以导入待退役文件。第一项则跳过角色文件、日志和 agent 文件等。建议直接收窄检查名，尤其把第三项写成链接 GUIDE 的部分章节时才要求全部链接。同步修改 `test/findings.test.mjs` 和 `test/onboard.test.mjs` 里的名称断言，保留现有谓词。

**P1 · `src/check.mjs:1332-1336`**　基线 CHANGELOG 有 `[Unreleased]` 和最后一条已发布记录 `## 1.0 - 2026-12-01`，本次修改 `[Unreleased]`，又在最后一条已发布记录末尾补了一条 `- fixed ...`，没有新日期标题。`startsAt(now.records, before.records)` 成立，于是消息明确说旧记录未变，并允许保留这次修改。实际上旧条目已经被改写。建议收窄消息，只说基线记录的原文仍连续出现在开头或末尾，提醒核对新增内容确实属于新记录；不要保证旧记录没变。补一个同时改文件头和最后一条记录的测试。

**P1 · `bin/docaxioms.mjs:323`、`src/onboarding.md:7,20`**　首次接入时，新增的 `ignore` 还在 `pending`，owner 也没有抽查，`onboard` 仍可退出 0。`init` 新消息却直接让人通过后合并，恰好会把尚未确认的设置送进基线，之后“新差异要登记”也不再把它当作新增项。建议删掉 `merge it once onboard passes`，只要求在分支完成接入并按指南执行，或者把合并条件写成指南开头已经定义的接入完成条件。

**P2 · `src/onboard.mjs:236-237`、`src/check.mjs:1666-1675`**　根 `CLAUDE.md` 被 git 或 profile 忽略，且当前用户没有读取权限时，`bridgeFailures` 已经发现 `bridge-unread`，随后仍调用 `readFileSync`。异常会丢掉已收集的 finding，变成检查运行错误，普通 `check` 甚至 `--report` 都退出 1。建议对已经判定为不可读的桥接文件停止内容检查，保留 `bridge-unread`，并用读取失败的测试守住退出行为。真正需要读取而无法执行的检查仍按现有错误规则处理。

**P2 · `src/onboarding.md:134`**　交接清单说首次接入没有检查比较被删的文档，但基线没有 profile 时，日志检查仍按当前 `log` 比较基线文件，历史文件也仍有删除检查。另一个常见情况是项目没有远端，按第 2 步保留默认 `origin/main`，这里给出的 `git diff --merge-base` 就无法执行。建议限定为“首次接入不比较基线现行文档是否保留”，并注明列举命令需要可解析且有共同历史的基线。

已只读核对完整差异、方案、四条决策、相关指南及调用路径。`ignore` 的确认键、父目录匹配、owner 与 agent 区分，以及首次接入、不可用基线、浅克隆和子目录的处理，未发现其他新增问题。`md-unread` 和新增差异检查仍各自独立。

`onboard` 正常路径的检查顺序、退出条件和 note 汇集方式保持原有结构。标题 gate 沿用原来的 `startsWith` 和 Markdown 标题位置，标题后缀可接受，引用或列表中的标题按原始行匹配，缺失决策文件仍由原检查报告。

按要求未构建、未运行测试、未写文件。以上场景均为静态推演，未独立复现实跑结果。已知的接入途中桥接导入测试缺口未重复计入。

P1 或以上：5

## Pi

1. **P1 — `src/check.mjs:1368-1370`、`src/floors.mjs:445-449`、`src/onboarding.md:20,123`** 在 balanced 模式下，如果项目基线里有一个被 `reachable` 匹配的文档 `docs/api/README.md`，同一次改动把它列入 `ignore`，由 owner 的有效决定行登记，并删除该文件（同时删掉指向它的链接），那么 `leftOut` 会把这个基线文档从 `current-doc` 门禁的 `documents` 中直接过滤掉；底线 6 的 `protectedNow` 只覆盖 `onDisk.has(file)` 的现存文件，因此已删除的文件不会触发 `protected-ignored`，`md-unread` 也看不到它。于是 `check` 以 0 退出，文件没有退役就丢失了。这与 onboarding 第 20/123 行说的“under balanced or delegated no decision lets a document that `reachable` matches go under `ignore`”以及门禁消息括号里“not for a document that `reachable` matches”的保证不符。建议在 `current-doc-deleted` 上，对 balanced/delegated 下 `reachable` 命中的文档不应用 `leftOut`（不改变底线 6 也能补上），或者把指南和消息的保证收窄为只针对仍存在的文件。

2. **P2 — `src/decisions.mjs:114-117`、`src/check.mjs:1099-1101`** `landedOffset` 用 `sec.line.startsWith(landedSection)`，且不要求 `sec.top`。在“旧表上方/下方分节”的常见迁移中，旧表标题是 `## Decisions`，新表标题是 `## Decisions since docaxioms`，若 profile 写成 `landedSection: "## Decisions"`，门禁不会报缺标题，反而把旧的 `## Decisions` 当成落点起点，随后对旧行报 `decision-status` 等错误；标题带后缀时 `startsWith` 也会把更早的同前缀标题当成落点。引用或列表里的标题因原始行带 `> ` 或缩进而不匹配，这和 `research.openUntil` 用 `one.top && line.trim() === openUntil.trim()` 的处理不一致。建议像 `openItems` 一样按顶层标题整行比较（去首尾空白），并补测后缀、引用和列表中的标题。

3. **P2 — `src/floors.mjs:441,458`（对照 `src/onboard.mjs:332-334`）** 基线或现行目录里根下点目录中的文件（如 `.changeset/x.md`）按已定规则“不算项目文档”，`coverageFailures` 和 `current-doc` 门禁用 `toolFile` 排除了它们，但 `hidden` 的 `unreadMd` 仍把磁盘上被 `ignore` 或 git 忽略的这类 Markdown 收进去。项目把 `.changeset` 列进 `ignore` 后，日常 `check` 会出 `md-unread` aid：`... .changeset/x.md ... if it holds documentation, stop leaving them out`，`--strict-aids` 下还会失败；这与“根下点开头目录里、`reachable` 不匹配的文件不算项目文档”相矛盾。建议在 `unreadMd` 上也跳过 `toolFile` 的文件（或在规则里明确说明这条 aid 例外）。

4. **P2 — `src/check.mjs:1371`、`src/onboarding.md:123`（对照 `src/floors.mjs:433-436`）** 新消息和指南说“under balanced or delegated, not for a document that `reachable` matches”，但底线 6 保护的不止 `reachable` 命中的文档：`entries`、`card.file`、`decisions.file`、`research.items`、agent 文件、`init.replaced` 的文件在非 `reachable` 时也在 `roles`/`candidates` 中。例如 balanced 下基线有 `CURRENT.md` 或 `docs/CLAUDE.md`，`reachable` 默认 `(^|/)docs/` 不匹配 `CURRENT.md`，按消息列进 `ignore` 并让 owner 登记后，当前文档门禁放过，但底线 6 的 `protected-ignored` 仍作为 gate 失败。建议把括号改为“not for a protected document（`reachable` 命中、entry/角色文件、agent 文件、`init` 改名的文件）”，或直接用底线 6 的说法，避免只列 `reachable`。

我核对了：基线门禁的 `confirmationKey`/`holders` 与 owner/agent 区分、`toolFile` 在门禁与覆盖检查中的使用、首次接入/无 `init`/无 `AGENTS.md`/无 `core.dir`/非模板 `entries` 下三条 aid 的跳过与提示、invalid settings 的读取集合、`onboard` 重构前后的步骤/顺序/失败物化、日志新消息的 `startsAt`/`endsAt` 分支、`landedSection` 门禁的早退、以及新增测试覆盖；未能运行测试或构造仓库，结论基于代码路径推演。

P1 或以上：1
