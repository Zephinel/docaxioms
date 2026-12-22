# 接入时的陷阱、日常提示、旧记录的写法：实现复审第 2 轮（两个 PR；新的 codex 会话 2 个 P1、3 个 P2，Pi 2 个 P1、6 个 P2、2 个 P3）

第 1 轮的六处修法，两位都核实为正确。新发现都在接入指南的措辞上，代码没有 P1；四个 P1 由 Claude 实跑确认。

处理：

- codex 的两个 P1（旧表换文件夹时的链接，history 里的 `README.md`）、Pi 的两个 P1（删除清单漏掉 git 当成改名的，编号以 `decisions.id` 开头的一事一文件）：已改准，见[方案](onboarding-trap.md)第 8、9 节。
- codex 的三个 P2（没有日期标题的旧日志，验收单的序号，两个新测试没有确认旧表内容还在）：已改。
- Pi 的 P2：旧表的相对链接、`log` 写文件夹名、AD-44 里旧前缀那句、第一个新测试的名字，已改。
- 不改的 P2：GUIDE 说入口不导入文档，比检查严，照做不会失败；子目录的 `CLAUDE.md` 导入待退役的文件会报出，`init` 只在根下写这种导入。第一条提示的名字没写工具目录的文件：AD-42 已定它们不算项目文档。第二条的名字说“项目的现行文件”，被忽略的、core 里的也是项目里在的文件。两个新测试没有基线：改旧行、改旧日志由 `test/rewrite.test.mjs` 守，合并之后的情形 Claude 用命令行跑过。
- P3：AD-42 补一句“链接、路径和命令仍照查”；接入指南第 20 行对 `log` 说得比检查严，照做不会失败，不改。

## codex

### 发现

**P1｜`src/onboarding.md:70`**　旧决策表跨目录迁移时，原样搬行会破坏相对链接。临时项目原有 `design/decisions.md`，其中一行为 `| D-1 | [Cache](cache.md) |`，目标 `design/cache.md` 存在。用 `mk d`、`base pre`、`D init . -d` 建立项目，执行 `mv design/decisions.md docs/decisions.md`，追加新标题和模板表头，执行 `setp '{"decisions":{"landedSection":"## Decisions since docaxioms"}}'`，再运行 `D check`、`D onboard`。两者均失败，关键输出为 `docs/decisions.md: cache.md leads to a file that does not exist`。只把链接目标改为 `../design/cache.md` 后，两者均退出 0。建议收窄 “move its rows there as they are”，明确跨目录时保留行的文字，按新位置调整相对链接目标，与 `core/GUIDE.md:74` 一致。

**P1｜`src/onboarding.md:72`、`src/check.mjs:1291`**　“旧 history 文件改动或删除仍会失败”的保证漏掉了各级 `README.md`。临时项目用 `mk h`，执行 `mkdir -p docs/history/2024`、`echo '# Snapshot' > docs/history/2024/README.md`、`echo '# Old' > docs/history/old.md`、`base pre`、`D init . -d`、`setp '{"ignore":["docs/history/2024/README.md","docs/history/old.md"]}'`、`base post`。随后执行 `mv docs/history/2024/README.md "$W/save"`、`C deleted`、`O deleted`，输出为 `deleted: check exit 0`、`deleted: onboard exit 0`。再移走普通文件 `docs/history/old.md` 作对照，两者均退出 1，报 `history-deleted docs/history/old.md`。原因是防改写检查直接排除了所有以 `/README.md` 结尾的路径。建议收窄指南的保证，明确排除这些文件，并保留现有允许修改链接目标和追加勘误的例外。这与已知的 history 模板横幅措辞问题不同。

**P2｜`src/onboarding.md:71`、`core/GUIDE.md:63`**　原有日志按日期倒序排列，但日期写在列表项里，没有带日期的标题时，照指南在文件标题后、旧记录前插入第一条 `## YYYY-MM-DD`，会误报 `log-rewritten`。实跑以 `# Log` 和两条倒序日期列表为基线，插入 `## 2026-12-21`，direct、balanced 均输出 `aid log-rewritten docs/log.md`，两道命令仍通过。`src/check.mjs:573-582` 对没有日期标题的旧日志把整个文件算作记录。建议把前插的指引限定为原来已有日期标题的日志，其余从末尾追加。

**P2｜`src/onboarding.md:136-142`**　增加删除清单后，验收单的序号引用没有同步。现在第四项是删除的文档，第五项才是抽查内容，正文仍要求把第四项放到验收单第 2 行，而 `core/GUIDE.md:99` 要求该行写 owner 去哪里验证。建议将 “the fourth” 改为 “the fifth”，并明确删除清单放在哪一行，或直接用事项名称代替序号。

**P2｜`test/onboard.test.mjs:62-93`**　两个新测试能守住示例配置通过和待确认设置准确，但守不住旧记录完整性。两个用例都没有 Git 基线，且没有断言 `init` 后旧表内容仍在。假如 `init` 把旧表替换成模板空表，第一个用例仍可把空表改名，第二个仍可在空表后追加新表，两者的通过条件都可能照旧成立。建议在 `init` 后直接断言原表内容未变，并让第二个用例引用一个旧编号，以确认旧行确实被读取。`D-7` 是测试手写的示例，现有断言只证明允许这样编号。

### 上一轮六处修法

1. **正确。** 基线 `reachable` 匹配的文档在 balanced、delegated 下不再因 owner 登记 `ignore` 而免检。相关四条定向测试通过，包括同批删除和 direct 对照。
2. **正确。** 后两条 aid 同时要求 `core.dir` 和可读的根 `AGENTS.md`。手写 profile、入口被忽略、入口不存在的定向测试通过。
3. **正确。** 三条检查名与覆盖范围、角色文件例外、根和子目录导入规则、GUIDE 整份链接规则相符。
4. **正确。** 新消息只说基线记录仍在，允许记录末尾新增文字。核对了判断分支和新增回归断言。
5. **正确。** `init` 和接入指南均改为接入完成后合并，第 7 行保留了设置确认和 owner 抽查条件。
6. **命令修正正确。** 无远端临时项目实跑，使用 `init` 前的提交成功列出 `docs/old.md`。清单新增后的验收单序号仍有上述 P2。

### 核对范围

三份 diff、方案第 1 至 9 节、相关代码和文档均已核对。AD-42 至 AD-44 与方案的主要决定一致，AD-34、AD-36 已标部分取代，未发现其他必须补标的旧行。AD-12、AD-22 的原决定仍成立。`core/` 新增文字未发现违反项目、工具、路径或语言禁令的内容。

分文件运行了 `onboard.test.mjs` 的 10 条和 `invariant.test.mjs` 的 4 条定向测试，全部通过。另在临时项目实跑了上述复现和对照。未跑整套测试，未重做上一轮的全部场景及变异验证。克隆内没有改文件或提交。

P1 或以上：2

## Pi

### 发现

**P1 `src/onboarding.md:141`** — 交接清单里的 `git diff <the commit before init's> --diff-filter=D --name-only -- '*.md'` 没有 `--no-renames`。`git diff` 默认开启重命名检测（porcelain 默认 `diff.renames=true`）；首次接入时把 `docs/old-setup.md` 的内容并进新建的 `docs/setup.md` 再删旧文件，diff 会把它判为 `R` 而不是 `D`，`--diff-filter=D` 直接不输出它。此时没有任何检查会比较首次接入的删除，清单命令输出为空，照做会漏报被删的记录（A5）。建议加 `--no-renames`（和 `src/check.mjs:1286` 历史检查一致），或写成 `git diff --no-renames <commit> --diff-filter=D --name-only -- '*.md'`。

**P1 `src/onboarding.md:69-70`（并 `src/check.mjs:848-872`）** — 旧决定按“一事一文件”存放且编号以 `decisions.id` 开头时（例如 `docs/adr/D-1.md`…`D-6.md`，profile 为模板默认 `decisions.id: "D-"`），两条规则都不覆盖：第一条只收“无编号或不以 `decisions.id` 开头”，第二条只写“an old table”。若照第一条的出口把这些文件列进 `log` 保持原样，`decision numbers` gate 仍扫描 `currentDocs`（`log` 不在豁免内），在旧文件里看到 `D-1` 等引用而 `decisions.file` 里没有这些行，报 `decision-unknown` gate，`onboard` 失败；balanced/delegated 下也不能靠把 `decisions.id` 改成别的前缀绕过（floor 4 保 `decisions.id`）。建议把第二条扩成“旧表或一事一文件的旧决定”，说明需在 `decisions.file` 中按原编号放行（及是否保留旧文件），否则 guide 对常见旧记录布局给出死路。

**P2 `src/onboarding.md:70`** — “if it is elsewhere, move its rows there as they are” 有两处未交代：旧表在另一目录时，行内相对链接以旧文件目录解析，照原样搬进 `decisions.file` 后会断（如 `docs/adr/decisions.md` 的 `[api](../architecture.md)` 搬到 `docs/decisions.md` 后解析为根下 `architecture.md`，`links and anchors resolve` gate 失败）；旧文件本身删不删、退役还是链接也没说，若仍留在 `docs/` 下且未被索引链接，`every current document is reachable from an entry point` gate 会报 `unreachable`。建议注明“链接目标可按旧行规则改指”以及旧文件的去向（退役或链接）。

**P2 `src/onboarding.md:69` / `src/check.mjs:559-565`** — guide 只说“List the old files in `log`”。一事一文件目录下若像 `ignore` 那样把目录名（如 `"docs/adr"`）写进 `log`，而该目录存在，`logFiles` 的 `has(one) === false` 为假，会把该值当字面文件名、从 glob 匹配里剔除，目录内任何文件都不匹配 `log`：旧决定被当普通描述检查，改写也不受 `log` 守卫提示。建议 guide 明确写“逐个文件或用 glob，如 `docs/adr/*.md`，不要写目录”，或让 `log` 的目录语义显式报错/收窄说明。

**P2 `docs/decisions.md:49` / `research/迭代方案.md:141` 对照 `src/onboarding.md:69-70`** — AD-44 与计划行写“direct 下 owner 仍可把 `decisions.id` 设成旧前缀”。若旧决定先按第一条放进自己的文件并列 `log`（新表按新前缀如 `D-7`），再把 `decisions.id` 设成旧前缀（如 `ADR-`）：旧文件里的 `ADR-1…` 现在命中 `decision numbers` 的引用正则但不在 `decisions.file` 的已知集合中，报 `decision-unknown` gate；新表的 `D-7` 也不再被解析。该选项只在旧表从一开始按第二条留在 `decisions.file` 并按旧前缀编号时成立。建议在 AD-44/接入指南限定“旧表（而非列进 `log` 的旧文件）仍可用旧前缀”，或删掉这句承诺。

**P2 `core/GUIDE.md:94` 对照 `src/onboard.mjs:277-298, 204-257`** — 新句“Entry documents … Do not import them with `@` and a path”和“A file that only leads a tool to the entry … during a move to docaxioms it may also import the files still to retire”比检查宽泛：代码只禁止 `AGENTS.md` 导入（`named(file, AGENTS)`），`README.md` 等其他 entry 的 `@` 导入不报；只有根 `CLAUDE.md` 由 `bridgeFailures` 放行“仍待退役”文件，子目录 `CLAUDE.md` 导入待退役文件会在 `importFailures` 先报 `import-transition`。例如 `frontend/CLAUDE.md` 写 `@../CLAUDE.project.md`：按 GUIDE 的“迁移期间可以导入”应通过，实际 `onboard`/`check` 报 `import-transition`。建议把 GUIDE 收窄到“工具加载的入口文件”和“根桥接文件”，或让代码一致。

**P2 `src/check.mjs:1734-1741`** — 第 3 项修法把三条提示名改准，但第一条仍比检查宽：`each current document that reachable does not cover is led to by an entry, or has a role of its own`，而 `coverageFailures` 还静默跳过 `toolFile`（根下点目录内且 `reachable` 不匹配）——测试自己写的 `.claude/commands/release.md`、`.changeset/x.md` 就是 `currentDocs`、没被 `reachable` 覆盖、没有 profile 角色，却无 finding。第二条 `an import leads to a current file of the project` 也比检查宽：`importFailures` 只拒绝 missing/outside/history/still-to-retire，导入被 `ignore` 的文件、core 文件或存在的非 md 文件（如 `README.md` 里 `@vendor/lib.js`）不报。建议名字加上 `unless in a root dot folder`，第二条改成“a file of the project that is there and not in history”等实际谓词。

**P2 `test/onboard.test.mjs:58-90`** — 两个新测试都在无 git 的临时项目里跑，`check`/`onboard` 的基线比较一路 `state: "none"`：它们只能证明“没有基线时接受这套文件”，没有验证合并后把旧 `log`/旧表行当记录守住（改旧行、改旧 log、改/删旧 history 仍报）；且第一个测试名说“numbering continues at D-7”，但断言不会拒绝把 `newTable("D-1")` 换进去（代码也不校验编号连续性），实际只验证“某个 `D-` 编号能通过”。建议把两个场景放进带基线的 git 夹具（或补一个合并后修改旧文件的断言），并把“D-7”改成对实际所验行为的描述或加上旧编号重用的失败断言。

**P3 `src/onboarding.md:20`** — “under balanced or delegated no decision lets a document that `reachable` matches go under `ignore` or into `log`”对 `log` 过宽：floor 6 的 `byLog`（`src/floors.mjs:453`）只检查 `there.has(file)` 的基线文件，GUIDE floor 6 也明说“a new file made a log”不算；新分支上新建的 `docs/old.md` 列入 `log` 不会被拦。建议限定为“a document of the base that `reachable` matches”。

**P3 `docs/decisions.md:47`（AD-42）** — 行里说点目录文件“are a tool's own, not the project's documentation”，实际上代码只在“基线的现行文档”与 `coverageFailures` 两项跳过它们，链接、路径、命令检查照读（设计第 1 节第 2 点也这么写）。建议行里补“不参加这两项检查”，避免读成所有检查都忽略。

### 六处修法核对

1. 第 1 条：对。`src/check.mjs:1367-1372` 只用 owner 的 active 行登记的 `ignore` 行构造 `leftOut`，`delegating(p)` 下 `reachable` 匹配的基线文档不再被免，删除也在 `current-doc-deleted` 被拦；测试覆盖 owner/agent/direct/balanced/delegated、存在与删除。注意到 `onboarding.md:20` 的 `log` 句子仍过宽（见上）。
2. 第 2 条：对。`src/check.mjs:1726` 对非 coverage 的两条 aid 加 `core.dir && readsEntry(p)`，手写 profile 无 `AGENTS.md` 与忽略 `AGENTS.md` 都 idle；测试覆盖。
3. 第 3 条：未完全改准。名字已改长，但 coverage 名字漏掉点目录工具文件，imports 名字比检查宽（见发现）。
4. 第 4 条：对。`src/check.mjs:1331-1336` 只在记录整体仍在前或在后时发 `log-head-changed`，消息改为“the base's records are still there”，`CHANGELOG` 的 `Unreleased` 与末尾追加都符合；新测试覆盖 late 追加。
5. 第 5 条：对。`bin/docaxioms.mjs:323` 与 `src/onboarding.md:20` 都改成“once the move is done”，定义在 `src/onboarding.md:7`；源码、模板、README 无残留“once onboard passes”（只有 `research/design/onboarding-trap.md` 原稿及忽略的研究记录）。
6. 第 6 条：目标（无远端也能比）对，但命令少了 `--no-renames`，会漏掉被识别为重命名的删除（见 P1）。

没跑的：只读审阅，未构建、未跑测试、未跑 git；六处及新测试均按源码推演，未做动态验证。

P1 或以上：2
