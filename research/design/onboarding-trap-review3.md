# 接入时的陷阱、日常提示、旧记录的写法：实现复审第 3 轮（小范围，只看第 2 轮之后的修改；新的 codex 会话 1 个 P1、2 个 P2，Pi 0 个 P1、1 个 P2、3 个 P3）

第 2 轮的修改，两位逐条核实为正确。

处理：

- codex 的 P1（旧 history 文件“改了仍会失败”，没说只改链接目标、追加带日期的勘误是允许的），Pi 定为 P3。Claude 实跑，事实如此；按这轮的尺度算 P3，因为话比检查严，照做不会失败。这句第二次被指出不准，所以不再复述规则，改成指向接入指南第 4 步。
- Pi 的 P2（行搬走后，旧文件怎么办）：加了一句，没有别的内容就删掉。
- 两个 PR 说明里少写的限制条件：已补。
- 改后的两句由 Claude 实跑核对，没有再送审。

## codex

### 发现

**P1｜`src/onboarding.md:72`**　旧 history 文件的保证仍然过宽。排除了 `README.md`，却遗漏了允许修改链接目标、追加带日期勘误的例外。临时项目执行 `mk hist`，建立 `docs/history/old.md`，内容为 `[Ref](../../README.md)`，执行 `base pre`、`D init . -d`、`setp '{"ignore":["docs/history/old.md"]}'`、`base post`。随后执行 `printf '\n## Erratum 2026-12-22\n\nRex: corrected date.\n' >>docs/history/old.md`、`C erratum`、`O erratum`，输出 `check exit 0`、`onboard exit 0`。仅改链接目标也退出 0，改正文和删除分别报 `history-changed`、`history-deleted`。建议把末句收窄到删除和不符合第 89 行规则的改动。

**P2｜第一个 PR 的说明 `pr1-body.md:6,9`**　点目录文件的 “not compared with the base” 范围过大。实跑将已有 `.github/PULL_REQUEST_TEMPLATE.md` 的 `.github` 列入 `ignore`，仍提示 `1 Markdown file is left out by ignore or git`。建议限定为不参加现行文档丢失检查。另补上后两条日常提示的 `core.dir` 和根 `AGENTS.md` 前提，与 AD-43 一致。

**P2｜第二个 PR 的说明 `pr2-body.md:7-8`**　两处遗漏本轮刚补的例外。倒序旧日志没有日期标题时，新条目仍应追加；没有横幅的旧 history 文件也排除 `README.md`。建议分别补上限制。

### 上一轮修改核实

- **旧表跨目录链接**：正确。调整为 `../design/cache.md` 后，实跑 `check`、`onboard` 均退出 0。
- **history 的 `README.md`**：排除正确，实跑删除嵌套 `README.md` 通过。其余保证仍有遗漏，见 P1。
- **删除清单**：正确。`--no-renames` 能列出原路径，也明确说明包含退役文件。
- **同前缀的一事一文件**：正确，已明确停下来问 owner。
- **无日期标题的旧日志**：接入指南正确，实跑末尾追加没有 `log-rewritten`。`GUIDE.md:63` 的倒序规则仍未同步这一限制。
- **验收单**：正确，按名称映射到第 1、2、3、6 行，与 GUIDE 对得上。
- **两个旧表测试**：正确，均增加了 `init` 后的原文断言，定向运行两项均通过。
- **`log` 路径或 glob**：正确。实跑 `docs/adr/*.md`，改写旧文件触发 `log-rewritten`。
- **AD-44 的旧前缀**：正确，已明确改用旧前缀后按第二种旧表处理。
- **首个测试名称**：正确，只声称允许从 D-7 开始。
- **AD-42 的链接、路径、命令**：补充正确，原有检查范围保留。

未重跑完整测试、全部模式组合和前两轮已确认不改的场景。克隆未编辑、未提交。

P1 或以上：1

## Pi

### 发现

**P2｜`src/onboarding.md:70`**　上轮指出的“旧表本身去向”仍没有写。平常场景：项目原有的决策表在 `docs/adr/decisions.md`，行号是 `D-1`、`D-2`（编号以 `decisions.id` 开头）。照指南把行搬进 `docs/decisions.md` 后，原文件还留在 `docs/` 下，被 `reachable` 匹配，`onboard`/`check` 的 `every current document is reachable from an entry point` 会失败，消息只报路径。建议补一句清空后的旧文件怎么办：删掉没有别的内容的文件，或把它链接进索引，或按第 4 步退役。

**P3｜`src/onboarding.md:72`**　“the check fails on a banner added to one”对 `docs/history/2024/README.md` 不成立：检查会跳过所有以 `/README.md` 结尾的路径，给这种文件加横幅不会失败。同句“the check still fails when a file listed this way changes”也比检查严：`history-changed` 允许只改链接目标或追加带日期的勘误。建议在横幅那句加“except a `README.md`”，并写明这两种允许的改动。

**P3｜第一个 PR 的说明 `pr1-body.md:9`**　“Three review aids share `onboard`'s own conditions”比文档和代码宽：后两条 aid 只在设了 `core.dir` 且检查读得到根 `AGENTS.md` 时才判（AD-43、`src/onboarding.md` 第 7 节都写了）。建议补上这一条件，或说成“在相同判定上，最后两条另需 `core.dir` 和可读的入口”。

**P3｜第二个 PR 的说明 `pr2-body.md:3,7-8`**　说明比文档多：① “none of them rewritten”没算旧文件末尾加带日期的说明和旧表相对链接改目标；② “new ones follow its order”对没有日期标题的旧降序日志不成立，指南要求追加在末尾；③ “old history files without a banner are listed in `ignore`”漏了 `README.md` 例外。建议按第 3、9 节收窄措辞。

### 上一轮修改核对

1. **旧表相对链接（Codex P1）**：对。第 70 行改为只改相对链接目标，其余不动；但旧文件去向仍漏，见 P2。
2. **history 的 `README.md`（Codex P1）**：基本对。第 72 行把 `README.md` 排除出 `ignore`，并把“仍会失败”限定为“以这种方式列出的文件”；仅横幅那句仍比检查严，见 P3。
3. **`--no-renames`（Pi P1）**：对。第 141 行已加，与历史检查一致，列出被识别为改名的删除。
4. **一事一文件且编号以 `decisions.id` 开头（Pi P1）**：按本轮尺度接受。第 74 行已明写停下来问 owner，不再算死路。
5. **没有日期标题的旧日志（Codex P2）**：对。第 71 行把向前插限定为已有带 `YYYY-MM-DD` 日期标题且新的在前的日志，与 `logParts` 一致。
6. **验收单序号（Codex P2）**：对。第 136 行改成按名称指交接清单各项，与 GUIDE 的验收单六行对应。
7. **两个新测试确认旧表仍在（Codex P2）**：对。第 74、89 行在 `init` 后断言旧表原样，第二个测试用 `in place of D-1` 让 `D-1` 被引用，确认旧行可读；“无 git 基线”按上轮不改项不重报。
8. **`log` 写文件夹名（Pi P2）**：对。第 69 行改为逐个路径或用 glob，并写明不要写文件夹。
9. **AD-44 旧前缀（Pi P2）**：对。`docs/decisions.md:49` 与 `research/迭代方案.md` 都限定为“旧表按第二种处理”时 direct 下 owner 可设旧前缀。
10. **AD-42 点目录仍查链接/路径/命令（Pi P3）**：对。`docs/decisions.md:47` 已补。
11. 上轮写明不改的项（GUIDE 入口导入规则比检查严、aid 名称、无基线测试、`src/onboarding.md:20` 对 `log` 的说法）未动，不重报。

### 没能核对什么

只读审阅，未构建、未跑测试、未跑 git；上述结论均来自 diff、源码和文档推演。未重跑上一轮的实跑场景。

P1 或以上：0
