## 复审：补定义（3a）@ `df1cb4d`（相对 `f058e84`）

方法：只读。读了 diff、`src/onboarding.md`、`src/onboard.mjs`、`src/check.mjs`、`src/relaxations.mjs`、`core/GUIDE.md`、`docs/decisions.md`、`research/退役与写入协议.md`、相关测试。**本环境没有 shell 工具，未跑 `npm run check`、未跑探针**；下面结论来自读代码与文字，标「推断」处未实跑。

### 一、第 2 轮处理核对

| 条目 | 判定 | 依据 |
|---|---|---|
| codex P2（按 reachable 说可达） | 已修，说法与代码一致 | `unreachable` 用 `reachable` 正则过滤 `currentDocs`（`check.mjs:751-756`），`log` 不豁免，嵌套 `sub/docs/` 被默认 `(^|/)docs/` 命中；第 49 行改写后与实现一致。措辞有一处小偏差，见 P3-3 |
| Pi P2-1（先搬事实） | 已修，且必要 | 第 78 行“First move what is still true … as for a renamed file”与 `GUIDE.md:42` 一致；2–4 步只写机械动作，不改这句时确实是两读 |
| Pi P2-2（AD-13 冲突） | 只解决一半 | 指南加了“while you move a project”，计划第 169 行写明 AD-13 管将来的 `retire`；但 `docs/decisions.md:18` 与 `research/退役与写入协议.md:72` 的“history 只留文件名”本身没加范围 → P3-4 |
| Pi P2-3（第 6 节互斥出路） | 指南已修，工具文案未修，危害搬了家 | 第 95 行现在给三分支；但 `onboard` 的 FAIL 文案仍只说 “link … or list it under `ignore`”（`onboard.mjs:324`）→ P2-1 |
| Pi P2-4（`log` 塞变更清单） | 只加理由，未动契约 | 第 37 行说“records what changed, so it is a record”；`GUIDE.md:78` 仍定义 `log` 为“Dated log file(s) of finished steps” → P2-2 |
| Pi P3-1/2/5/6 | 已处理 | 第 78 行句式已顺；第 58 行改成“退回 HEAD，基线类检查在它上面只多一条 note”，与 `resolveBase` 的 degraded note（`check.mjs:95`、`851-853`）相符；`log` 格加了链接指针（第 37 行）。P3-1 的状态写法一半未处理 → P3-2 |
| P3-3/4/7/8/9 不处理 | 同意 | 3、4 确是试跑要观察的现象；其余是仓库自身配置或等 3b |

结论：两条 P2 都是“上一轮只改了其中一半”，不是新引入；`def3.diff` 的四段文字本身没有与代码冲突的新说法。

### 二、P2

**P2-1 `onboard` 的 `uncovered` 文案仍把旧文档往 `ignore` 推 —— `src/onboard.mjs:324`**

证据：`coverageFailures` 对每个不在 `reachable`、无入链、无自有落点的现行文档打 `uncovered`：`link it from a document an entry leads to, or list it under "ignore"`。测试 `test/onboard.test.mjs:187` 的样本正是 `CHANGELOG.md` 与 `design/notes.md`。指南第 95 行现在说：变更清单进 `log`，旧文档进 history，`ignore` 只收从来不是项目文档的。照 FAIL 行做，agent 会把旧设计笔记塞进 `ignore`——正是第 2 步/A5 禁止的动作，而且 `ignore` 要 owner 批一行，等于把违例当放宽项收下；选 “link” 则把过时文本留在阅读路径（M4）。

改法（本阶段可只改文档）：第 6 节补一句，如 “`onboard`'s line names only a link or `ignore`; a change list goes into `log` (step 2) and a document that was once current into history (step 4)”；或把该文案改成三分支（代码改动留给后续批次）。

**P2-2 `log` 键的含义被扩大，`core/GUIDE.md` 未同步 —— `src/onboarding.md:37` vs `core/GUIDE.md:78`**

证据：GUIDE 的键表定义 `log` 为“Dated log file(s) of finished steps … (K1 records; excluded from K3 description checks and gardening)”，项目会按 `core/` 原件 pin 住；接入指南却要求把 CHANGELOG 这类非步骤日志列为同一键的记录。并列时两种读法，且入口必读的是 GUIDE（窄定义）。

后果（推断，未实跑）：agent 按 GUIDE 不把 CHANGELOG 放进 `log` 而改成链接，根 CHANGELOG 确实不再 `uncovered`，但它随后作为 K3 描述文档被 `descriptionDocs` 读（`check.mjs:386` 的 `isLog` 跳过不再生效），可能撞描述类检查；将来 3b 若按“步骤日志格式”（如第一个日期标题）划记录边界，CHANGELOG 会撞格式。

改法：GUIDE 的 `log` 行加半句“and the files that record what changed, such as a change list”（AD-15 允许 GUIDE 写自己的格式），与接入指南同一次发版；若刻意不动 `core/`（要升版本、要项目 `update`），至少在计划或缺陷表记一条，别让两处定义长期并列。

### 三、P3

1. **退役深路径不处理文件自身的相对链接，第 78 行放大了暴露面** —— `onboarding.md:76,78`。第 4 步第 4 条只改“指向旧处的链接”；文件移入 `history/onboarding/...` 后自身的 `../` 链接断掉不报（`check.mjs:472` 只扫 `currentDocs`，history 排除）。计划第 277 行本来要求“改写它自身的相对链接和 pin”，指南没写。建议第 78 行加一句“write its own relative links and `./`/`../` pins for the new depth”，否则试跑会把断链带进归档。
2. **缺陷 27 状态写法与全表不一致** —— `迭代方案.md:169`。“接入时已修（补定义，onboarding-definitions 分支）”在合入前写“已修”，其余行用 `已修（#N）`；同格“接入之后的嵌套归档仍是新功能”没说清缺的是自动判定/检查。“接入时”与 `archive-linked`（`onboard.mjs:301-311`，范围 `${history}/onboarding`）、横幅门禁（`check.mjs:732-736`）的说明本身准确。
3. **第 49 行仍用目录概念限制** —— `onboarding.md:49`。“in any documents folder” 读起来像范围限定，代码只看 `reachable` 正则（与 `init.docs` 无关）。用 codex 原句式更准：“matched by `reachable` … this includes nested documents folders”。
4. **AD-13 与 `onboarding/` 深路径的文字并列仍在** —— `docs/decisions.md:18`、`退役与写入协议.md:72`。“history 只留文件名”没写主语是 `retire`；解释只落在 `迭代方案.md:169`。建议第 78 行的“This is the place for what you retire while you move a project”补一句“`retire`, when it arrives, keeps only the file name”，或在决策表补一行。
5. **“the log” 现在可能指整个数组** —— 第 37 行把变更清单也算进 `log` 后，第 3 步“A finished step goes into the log”与第 4 步“the log … may link”需要读者自己把“init 建的步骤日志”挑出来。建议固定写“the log of finished steps”。
6. **第 58 行括号仍四项一堆、分号套分号** —— `迭代方案.md:58`；P3 级可读性，不影响行为。

另外同意不处理 Pi P3-4（`log` 里的文件仍被链接/锚点门禁扫，`check.mjs:472`），但新文本把它叫 record，会加深“记录不改”与“门禁照扫”的落差；试跑记录里点一句即可。

### 四、结论

没有 P1。两条 P2 都是上一轮修了一半、另一半落在工具文案与 `core/GUIDE.md` 上；P3 主要是 `research/迭代方案.md` 未同步和“移动后自身链接”这一句话。
