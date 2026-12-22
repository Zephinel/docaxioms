# 接入陷阱与六条待决定：Pi第 2 轮

我只读核对了 `check.mjs`、`floors.mjs`、`onboard.mjs`、`src/onboarding.md`、`core/GUIDE.md`、模板和 `docs/decisions.md`；没有写文件、运行测试或构建。

**一：CHANGE（只改第 1 点）**
- 第 1 点把免检范围放得过宽：登记过的 `ignore` 行覆盖的基线文件，既不算“读不到”，也不算“丢失”。常见场景是：项目把 `docs/api/` 的生成物列入 `ignore`，但该目录下还有一份手写的 `docs/api/README.md`，并且文档索引链接到它；登记决定后，`current-doc-unread` 和 `current-doc-deleted` 都不再报告。如果在同一次改动里删掉这个基线文件，文本就会在没有退役记录的情况下消失（`src/check.mjs:1360`、`src/check.mjs:1388`）。
- 改为：登记过的 `ignore` 行只免除 `current-doc-unread`，这个免除只适用于基线时没有入口走到、不匹配 `reachable`、也不是角色文件或 agent 文件的文件；`current-doc-deleted` 始终保留。`vendor/README.md` 这类文件仍可通过，真正现行文档仍会被拦住。`src/floors.mjs:407` 的保护集合相同。
- 第 2 点的后半句和“只排除覆盖检查、丢失检查，链接、路径、命令检查照旧读取”的做法一致；删除 `.claude/commands/*.md` 不应要求退役进 history。第 3 点同意；基线没有 profile 时根本不做现行文档比较，因此把接入工作放在分支上确实能绕过这个问题。

**二：AGREE**
- 三条都作为 aid、谓词只有一处定义、`onboard` 仍然失败，这个方向可以。把 `coverageFailures` 和 `importFailures` 共用是合理的；入口对公理和 GUIDE 的链接也应在 `core.dir` 设置时判断。不升 gate。

**三：CHANGE**
- 这条规则在平常场景下与 AD-12 冲突。项目原来使用 `ADR-`，模板 `decisions.id` 是 `D-`。按新文本把旧表移到 `log`、在模板位置新建空表后，新决定会变成 `D-`，项目没有保留自己的前缀。反过来，如果在首次接入时把 `decisions.id` 改成 `ADR-`，balanced/delegated 下底线 4 会拿模板比较，直接拦住（`src/floors.mjs:112`）。
- 另外，旧决定如果没有被解析，例如列表形式或一事一文件中的文件名，移到 `log` 后新表从 `D-1` 开始，就会重复旧编号；`log` 里的旧文件不再受决策行改写 gate 保护，只有 log aid。
- 在 `src/onboarding.md:67` 的第一条中补上英文原文："If the old ids use another prefix, set `decisions.id` to that prefix and start the new table's ids after the last old one. Under balanced or delegated, a first onboarding cannot change `decisions.id` from the template: onboard under direct, and choose the mode once the base holds that profile." 如果不想保留旧前缀，就必须另改 AD-12，不能两处同时承诺（`docs/decisions.md:17`）。`landedSection` 的缺标题 gate 和 GUIDE 中旧行原样保留的句子同意。

**四：CHANGE**
- `core/GUIDE.md:63` 的 "under a heading with its date" 在 newest-first 日志里同日写第二条时，仍会让人把第二条写进已有日期标题下；这样 `logParts` 既不走追加，也不走前插，会报 `log-rewritten`（`src/check.mjs:1327`）。要明确每条都用自己的标题：
  - `core/GUIDE.md:63`：“One short entry for each step, under a heading of its own with its date, `## YYYY-MM-DD`, after the others, or before them in a log that keeps its newest first: what was run, and what was not; the id of each decision made in it.”
  - `templates/docs/log.md`：“One short entry per finished step, each under a heading of its own with its date, `## YYYY-MM-DD`, the newest last: what was done, what was run, what was not.”
- 其余同意：`:94` 的导入例外与 `importFailures` 一致；`AGENTS.md` 的 "@" 在代码里不会触发导入；文件头变化时的新消息只在记录完整时出现，不会让人删掉 `[Unreleased]` 中刚写的内容。

**五：AGREE**
**六：AGREE**

CHANGES: 一 三 四
