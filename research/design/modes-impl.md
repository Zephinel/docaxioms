# 三种模式的实现方案（以 balanced 为主线）

owner 2026-12-02 批准了 [principle-agreed.md](principle-agreed.md) 第 6 节的 6 项（AD-20），并要求把 balanced 整理成完整的实现方案，排进总次序，等后续实现。

**规格就是三份设计稿**：[principle-agreed.md](principle-agreed.md)、[balanced-agreed.md](balanced-agreed.md)、[mode-agreed.md](mode-agreed.md)，冲突时前者为准（例如 mode-agreed 第 4 节 garden 阈值 aid“只在 delegated”，按 principle-agreed 改为三种模式都有）。本文不重述规则：每个工作包写明它**完整实现**哪几节，只另写设计稿里没有的东西（改哪些文件、测试、次序、风险）。第 6 节是覆盖表：设计稿的每一节都对应到工作包，复审时按表逐条核对。

balanced 不能单独落地：它与 delegated 共用 By 列、委托授权、底线与基线比较，又要求三种模式共有的维护机制先在。所以本文写出 balanced 端到端能用所需的全部工作包，分在总次序第 2、3 阶段。

## 0. 做完的标准（每条都能直接看到）
1. 终端里 `docaxioms init <dir>`：先出模式菜单（三项，光标项下方显示解释与适用情况），选定后折叠成一行，再问文档目录；结束语说明模式已写入、等 owner 的决定记下才生效。Ctrl-C 退出 130、输入流结束退出非零，两种情况都不写任何文件。非终端不提问、取 direct 并说明怎样指定；`--mode`、`--docs`、`-d` 的组合按 balanced-agreed 第 5 节。
2. 选了 balanced、授权行未记：`check` 因底线 1 失败；接入时记下 `By: owner` 的决定行并在落点收下 `{"set":"autonomy","now":"balanced"}` 后通过；工具在这一批打印一次 balanced 的必问清单（含架构级停下问人、放宽归人），direct 不打印。
3. balanced 下，当前 balanced 委托下的 agent 行在落点收下一条（底线允许范围内的）放宽：失败；改由 `By: owner` 的行收下：通过。
4. N 单独起作用：模板 45、基线 60、当前收紧到 50 且不登记——balanced、delegated 下 `check` 失败，direct 下只出 aid；登记后通过（这个输入不触发底线 2，失败只能来自 N）。
5. 三种模式下：描述文档既没有代码 pin 也不在 codeToDocs 里，出连线 aid；代码提交满阈值，出 garden aid；`ignore` 吃掉基线时被覆盖的源码、覆盖集缩小、受保护文档被藏，direct 出 aid，balanced、delegated 失败（失败项随 W12，在第 3 阶段末看）。
6. 第 2 阶段的检查（第 2 阶段末在 Dex 副本上看一次；分模式的结果在第 3 阶段末按三种模式各看一次）：改了基线决策行的“问什么”或“决定什么”，`check` 失败（3b 的 gate，三种模式都是，见下面第 2 节 W3；改 By 失败在第 3 阶段 W11 之后验收）；日志的旧记录被改，出 aid；删掉一份现行文档而没退役，出 aid 并点名路径；基线有 `core.version` 而当前删了或降了，出 aid；预算相对基线提高，direct 出 aid、balanced 与 delegated 失败；治理报告列出放宽与同批交集的路径。存量 direct 项目升级后，principle-agreed 第 2 节的机制只多出 aid 与 note，普通 `check` 与 `onboard` 的退出码不因它们改变。
7. 两侧都是 direct 的项目写了 `By: agent (D-404)`：报 D-404 不存在（读时 gate 三种模式都跑）。
8. 切换：balanced → delegated、balanced → direct，本批没有新增 `By: owner` 行并取代旧委托行时失败；拿不到基线时普通 `check` 出 note，`--require-base` 失败。
9. 委托生效那一步，agent 装上受 git 跟踪的钩子；项目已有钩子时不动，验收单第 3 行写明。
10. balanced 下交付一个需求：日志当天条目与对话里有 6 行验收单（第 5 行是工具输出），计划条目标为待验收、研究未退役；人说“行了”之后才关单。
11. 第 3 阶段末，Dex 新副本上 direct（同一版工具重跑）、balanced、delegated 三组对照的数据记进迭代方案。

## 1. 开工前提
- 合并顺序：#24（leftovers）→ guide-links → modes-plan。第 3 阶段的 core 改动依赖 AD-18（在 #24 里）。
- 总次序第 1 阶段做完：新副本能解析比较基线（本地裸仓库作 origin），direct 基线数据在手。
- 开工前要定的（迭代方案第三节待决定）：第 8 项“决策状态允许的转移”在 W3 之前定；第 6 项待验收标记、第 10 项 core 与模板的措辞、第 11 项模板升级与确认行，在第 3 阶段开头定。
- 每个工作包：独立分支；先写在旧代码上失败的测试；codex 与 agy（agy 不可用时 Pi）复审到没有 P1；owner 说了才推送、开 PR、合并。本仓库按 AD-7：新检查在自检里只作报告。

## 2. 第 2 阶段：三种模式共有，不改 `core/`
这些包都改 `src/check.mjs` 或 `src/relaxations.mjs`，按编号串行合入。

**W1 决策表解析模块。** 把 `decisionRows()` 从 `src/check.mjs` 抽到 src 下一个新模块（名字实现时定），`check`、`onboard`、`relaxations` 都从它取；`src/index.mjs` 的公开导出同步。保留现有字段（number、name、line、status、landing、landingTargets），另加每一格的文本，含可选的第 6 格（By）；无表头的回退分支同样；缺格与空格归一为同一个空值。id 字面匹配改用 `(?<![\w-])<转义后的 id>(?![\w-])`，`src/relaxations.mjs` 的 mention 判据同步（mode-agreed 第 8 节）。测试：5 格表、6 格表、6 格表头下的 5 格行、格式化工具补出的空第 6 格、无表头旧表、落点含多个链接、id 前缀为 `#`。实现（2026-12-02）：模块是 `src/decisions.mjs`，`parseDecisionRows(md, decisions)` 读解析过的文档，W3 读基线的决策文件时照用，`decisionRows(p)` 读项目的；每行加 `cells`（各格的 Markdown 原文，去掉首尾空白，去掉末尾的空格，所以缺格与空格相同）、`by`（第 6 格，缺或空时为 `""`）与 `columns`（该行所在表的表头宽度，无表头的行为空，W11 判“表头没有 By 列”用）。两个分支都按表格规则从源码切格（偶数个反斜杠后的竖线才分格，行首行尾的竖线不成格，只有空格与制表符算填充），有表头的行按它在源码里的位置取。无表头的行是源码里以 `| <id> |` 开头、行首不在围栏代码与注释里的行；这些行合起来当作一张表的表体，接上文档里的链接定义与脚注定义（按解析器匹配引用所用的标识写，写回去照样匹配；只有写出后变长、超过解析器 999 字符上限的标签对不上：大小写折叠、换行算成空格、给开头的 `^` 加的空格），另解析一次（表格的格里不会留下没关的块），状态、落点与链接都照表格行读：同一行有无表头读出的格、状态、落点与链接相同（测试与逐一比对）。旧代码在无表头的行里丢掉没有收尾竖线的末格、去掉格里的注释、在两个反斜杠后不分格、解析不出按引用写的落点，状态取原文而不是文字，落点检查现在照表格行查这些行；状态格里有注释时连注释读（有表头的行本来如此），因而不在白名单里。本工具只按换行符分行，所以行内还带着单独回车的行不算无表头的行（只用回车分行的文件因此读不到无表头的行）。行按它在源码里的起点区分、排序并与 `landedSection` 比，两个分支对起点没有分歧，所以前文的单独回车不会让一行读两次或吞掉另一行；`line` 仍是各自的行号，有单独回车时两者算法不同。复审留下、不在本包的两处：`onboard` 认旧行仍按 `line`，有单独回车时可能把两行认成一行；`landedSection` 对不上任何标题时所有行都算旧行、落点检查不查，也不报（W1 之前就如此）。`parseMarkdown` 给每个 HTML 注释算行号时从文首切分，注释多时是平方级，这是 W1 之前就有的，不在本包。每行另有 `width`（写出的格数，含末尾的空格），W11 与 `columns` 比。`landing` 的值改为该格原文（旧代码在有表头的行里连竖线一起取，只用过它是否为空值）；`status` 与 `landing` 仍分缺格（空值）与空格（`""`），`onboard` 与落点检查靠这个区分。`by` 与 `cells` 是 Markdown 原文，`status` 是 `toString` 的文字（保留 HTML）：W11 判 By 的值时自己去掉格式与注释。id 字面匹配沿用 2026-11-30 起 `check` 与 `relaxations` 已共用的 `citing()`（左边不是词字符、也不是词字符加连字符；右边不是词字符、也不是连字符加词字符），只把它移进新模块：它已满足本节的目的（不用 `\b`，`#` 前缀可用，`foo-D-1`、`D-1-beta` 不算引用），又能读出 `D-1--D-3` 两端，上面的写法会读不出后者；单边的连字符（`-D-8`、`D-9-`）照样算引用，有测试；mode-agreed 第 8 节这一条来自 Pi 第 19 轮，它说 `relaxations` 那里仍是 `\b`，与 2026-11-30 起的代码不符。

**W2 基线读取。** 完整实现 mode-agreed 第 3 节“有没有基线”与第 8 节“基线读取”。测试：零提交、无远端、空远端、未 fetch、浅克隆、坏 JSON 进了 main 后往回找、某版本删过 profile、基线 profile 缺键、基线决策文件解析不出行。实现（2026-12-02）：模块是 `src/baseline.mjs`，只供检查内部用，不从包导出；`resolveBase` 从 `check.mjs` 移来，另给出所求的 `ref`。`readBaseline(root, profile)` 总是返回同一形状，键固定为：`state`（`none` 拿不到基线、`first` 基线树里 docaxioms.json 处什么都没有——首次接入，或基线那一提交删了它、`profile` 有可用的基线 profile、`unusable` 一份可用的都没有）、`base`、`ref`（所求的基线 ref）、`degraded`（`none` 时说明原因，并说明没有拿 HEAD 代替）、`notes`、`profile`（只含基线 profile 写了的键）、`profileCommit`，以及读基线树的 `has`、`read`、`decisionRows`（`none` 时这三个抛错）。先读基线那一版 profile（须是普通文件），不能用才往回找：用 `git rev-list --full-history <base> -- ./docaxioms.json`（`./` 让项目在仓库的子文件夹里时也对），不用第 8 节写的 `git log`：`git log` 受用户设置影响（签名输出、跟改名），默认的历史简化又会跳过被合并替换掉的版本；顺序按日期，不跟改名。docaxioms.json 处是链接或文件夹时不算首次接入，照样往回找。浅克隆只信从祖先关系能证明的，不拿互不为祖先的提交比日期；证明不了的一律 `degraded`，比完整历史下更严、但不给错的结果，取完整历史（如 `git fetch --unshallow`）即可。合并基：它就是两端之一（HEAD 或基线 ref 指的提交）时一定是；否则须 HEAD 或基线 ref 够得着的每个浅边缘都在它之下（是它的祖先或就是它），不然真正的合并基可能在边缘之外，`state` 为 `none`；`check` 里的两处仍用 `resolveBase` 原来的结果，本包不改（W8 起 `resolveBase` 并进 `findBase`，这两处不再退回 HEAD）。基线那一版可用时直接用，不往回找；往回找到的版本须是基线够得着的每个浅边缘的严格后代（边缘本身不算：它的父提交不在，看起来改了 profile 可能只是因为这个），这时边缘之外的都更早（按 `rev-list` 本身也依赖的、提交日期沿祖先递增），它就是最后可用的那一版；不然、或一份都没找到而有这样的边缘时，不取任何版本：`state` 为 `unusable`，记 `degraded`，不记说明；所以浅克隆的 CI 上修坏 profile 的 PR 可能在 `--require-base` 下失败，要取完整历史。这比第 3 节“一份都没有只出 note”更严：浅克隆里看不出边缘之外有没有可用的版本（比如删过又加回坏的）。只浅取了无关分支、或浅文件里的 id 已不是这里的提交时不算。profile 开头的字节顺序标记去掉再解析；profile 里的路径不许含 NUL。`has`/`read` 只认普通文件和可执行文件，文件夹、符号链接、子模块都算不在；查法是 `git ls-tree`，名字须与所给路径完全相同，不用第 8 节写的 `git rev-parse --verify --quiet <rev>:./<path>`：它对文件夹、符号链接与子模块也说有。路径须按 profile 路径的写法从项目根（不是仓库根）写：没有空段、`.` 段与 `..` 段，所以不空、不以 `/` 开头；末尾一个 `/` 表示文件夹（同 `gonePaths`），`has` 为否；别的写法抛错。`read` 给存进去的原文，不改 CRLF；有这个文件时调两次 git。`decisionRows` 用基线 profile 的 `decisions` 设置读基线树里那个文件（基线 profile 没写这个键时没有行），只在没有可用的基线 profile 时用当前的；有可用的基线 profile、而基线树里那个路径不是文件时，记一条说明（设置来自更早的提交时写出那个提交）。git 命令失败时抛错，W8 要接住。复审留下的：日志里把引用改成内联写法（或反过来）会报，因为定义那一行也在比较的文字里；历史关卡仍自己 `git show`，没有改走本模块；`has`/`read` 每次调 git，不缓存，往回找时每个版本也各调两次，等 W4 真有大量调用、或真有很长的坏 profile 历史时再看；`resolveBase` 给 `check` 的两处退回 HEAD 的说法与本模块“没有基线”的说法不同，两者说的是不同的事（W8 起只剩一种说法）；底线 5 要的 HEAD 不在返回值里，W7 用时自己取。浅克隆时每次读基线对每个浅边缘调几次 git，不缓存；`refs/replace` 与 `info/grafts` 改过的历史照 git 自己的看法读，不另查。读基线的途中另一个进程改了浅克隆（如 `git fetch --unshallow`）时可能取到旧的合并基，与检查的其余部分一样，不防读的途中仓库被改。

**W3 决策表与日志防改写（依赖图 3b）。** 完整实现迭代方案第六节“决策表防改写”“日志防改写”两条与依赖图 3b 一行：按 id 配对；有状态列的行只比“问什么”“决定什么”两格；状态按第 8 项定下的转移演进；落点可改；`landedSection` 之前没有状态列的旧行除链接目标外整行不改；基线有、当前没有的行失败；比较前去掉首尾空白和链接目标；缺格与空格归一。决策表 gate，日志 aid。决策表的 gate 三种模式都是：它是早先定下、不依赖 `autonomy` 的保护层（mode-agreed 第 7 节第 2 项、迭代方案依赖图 3b 一行；A5 要求记录不被静默改写），不属于 principle-agreed 第 2 节扩到 direct 的那批机制，principle 第 1 节“direct 不改退出行为”说的是那批。实现（2026-12-03）：状态的转移照 AD-21，日志的文件头与记录照 AD-22（迭代方案第三节“已定备忘”）。`src/decisions.mjs` 加 `statusForm`（状态的四种写法，原先 `check` 里的白名单正则改用它，只此一处）、`statusMoves`（AD-21；`partly superseded` 补的部分须接在原有括号内容之后、隔着一个不属于 id 的字符，所以 `by D-4` 改成 `by D-40` 不算补）与 `rewrittenRows`（按 id 配对，同一 id 写了几次就按先后配；两边的状态各按各自的 id 前缀读）；每行另有 `landed`（是否在 `landedSection` 起）与 `bare`（各格去掉链接目标与首尾空白后的文字：整张表一起解析一次，每格接在一个词后面当行内文字读，带上文档的链接定义，所以与表格里的读法相同）。`withoutLinkTargets` 按解析出的结构比：每个链接与图片（内联的，或任何写法的引用：`[a][p]`、`[a][]`、`[a]`）留下显示的文字，其余（括号、目标、引用标签）换成记号，结尾的记号里带着解析器读出的标题（内联链接自己的，引用的按解析器的标识取其定义的；字符引用与转义只读一次，所以写法不同、读出来相同的标题相同）；链接定义、尖括号自动链接、脚注调用与脚注定义的标签整个换成记号（脚注调用是引用：改指另一条已有的脚注不报，与改指另一个标题相同的链接定义一样；脚注正文在它所在的地方比，在日志与历史文件里随全文比，写在决策行之外的不在决策表守卫的范围里；让调用带上脚注正文的做法在复审里一轮轮长出新情况，已放弃）；记号带的标题不含换行；单元格补写的定义把标题转义写出，读回来不变；没解析成链接或脚注的照原文；原文里的 U+0001 写成两个，所以没有文字读成记号。于是改目标、改引用写法、标题在内联与定义之间挪动、连同定义改标签都放行（历史关卡同样），而链接变成看起来一样的纯文字（定义改名后的 `[Map]`、脚注同理）或反过来、标题变了（包括经由换一个定义），都算改动。状态检查改按 `landed` 选行，所以 `landedSection` 起少了落点格的行也查状态。`check` 加 gate“a decision row of the base keeps what was asked and decided, and its status only moves forward”与 aid“a log keeps its head and its earlier records”。基线行在 `landedSection` 起的只比第 2、3 格与状态，之前的比整行；缺格与空格相同；落点、第 6 格（By 归 W11）不比；行的先后与表格的填充不算改动；状态格读出来相同时不算转移（行挪到了 `landedSection` 之前也是）；基线在 `landedSection` 起的行挪到了它之前（或这项设置、标题变了），状态与落点就都不再检查，所以这样的行合报一条失败 `decision-unlanded`，状态格改没改都是（每行另有 `statusText`，是状态检查读出的状态文字）。删行每行一条失败；决策文件或 id 前缀与基线 profile 的不同时，消息说是换了文件或前缀；当前的决策路径存在但不是文件、或通到仓库外时不比（决策号检查报它）；决策文件不再是本仓库自己的文件（它或路上的文件夹是链接，暂存与否都算；或 git 没有按这个名字原样列出它：在子模块之下、被忽略、或大小写拼法与 git 的不同）、而基线的决策文件（按 W2 读基线所用的 profile：基线的，首次接入或不可用时当前的）在基线里是普通文件时报一条失败（基线只认本仓库的普通文件，合入后这些行就比不到了；profile 改去指一个链接也是；基线里本来就是链接的不报）；当前文件整个没了（且不是随 profile 换了文件）时报一条失败，点出文件与行数；profile 不再指定决策文件（或这项设置无效）而基线有行时，报一条失败，不逐行报。状态检查对 `landedSection` 起没有状态格的行说“没有状态格”。基线状态本就不合法的行不报转移；当前不合法的，行在 `landedSection` 起时由状态检查报（守卫不重复报），挪到它之前的随 `decision-unlanded` 报。基线行按 W2 的 `decisionRows` 读，所以决策文件随 profile 改名时照样配对；首次接入（基线树里没有 profile）或基线 profile 不可用时按当前设置读基线树，同批改了文件名就读不到基线行：基线读不到行而当前有行时记一条说明。日志：比的是基线树里不在 `ignore` 里、匹配当前 `log` 设置的每个文件（W2 的 `files()`，一次 git 调用；`log` 里的一项是基线（不论是否 ignore）或当前有的文件名时只指那个文件，删掉后不变成通配）；当前没有了（删掉或改名），或不再是本仓库自己的文件，出 aid，新出现的不比。先按 AD-22 切文件头与记录（引用块或列表里的日期标题从它所在行的行首切），链接目标在整份日志里找（记录里的引用能找到文件头里的定义），再各去掉链接目标、行尾空白与前后的空行；算保留的：整份基线是当前的前缀（往后追加；原先没有日期标题的日志头一次加记录走这一条），或文件头相同且基线的记录是当前记录的前缀或后缀，都按行切。原先没有日期标题的日志在它的标题之后、旧记录之前插入第一个日期标题时会报出（那个标题原是记录，现在在文件头里）。拿不到基线时两条都只出 note（`degraded`），W8 汇总。复审留下的：`withdrawn (<when, why>)` 括号里的文字不判内容，写成 `withdrawn (?)` 也算补过原因、此后不再改；`landedSection` 对不上任何标题时不另报（W1 之前就如此）。

**W4 治理报告与同批交集。** 完整实现 mode-agreed 第 5 节“治理报告”一条与迭代方案第二节“其他小项”里的“治理文件变更的报告”；加 principle-agreed 第 2 节第 11 条：三种模式都列出同批交集（放宽影响的路径 × 本批改、删的基线文件）。实现（2026-12-03）：新模块 `src/governance.mjs` 的 `governanceReport(p, invalid)`。`onboard` 在失败步骤之外调用它，CLI 在放宽清单之后印“governance report, read only”一段；它不出失败、不影响退出码、不抛错（做不出时 `baseline` 为 `unread`，写一条说明），行不写成 `docaxioms-allow` 块。设计稿没定报告挂在哪个命令上：放在 `onboard`，因为放宽清单与验收单第 5 行都出自它。

- 对照物按第 3 节的口径（W2 的 `readBaseline`，`degraded` 原因写进说明）：有基线 profile 时对照它；首次接入对照模板（`init.docs` 无效时不知道是哪个模板，不比）；基线 profile 不可用、拿不到基线、`history.base` 无效（连基线都定不了）时只说看不出。`compared` 说设置对照的是什么，`complete` 说各部分是否都比过了，CLI 只在比完且无一行时说“nothing changed”。
- 设置：对照基线时列出每一项变了的设置，带 `from`（基线值）与 `now`，缺席的一侧不写；不判断变宽还是变严，由负责人看。第 5 节只要求列出并带 `from`；W4 第 2 至 14 轮的 P1 几乎都出在我自加的 looser/changed 方向标签上——glob、正则、多部分的预算规则变宽还是变严，一般无法从值判断，逐轮补规则补不完，所以第 14 轮后去掉了这个标签。“放宽”的定义在验收单第 5 行（相对模板，W15），这里不重复。按检查的读法比，按两份文件的写法印：`from`、`now` 是文件里写的值，没写的一侧不写，补上的缺省值不印。怎样算“读法相同”从 `profile.mjs` 的 `SCHEMA` 推出，不另列清单（第 15 轮 Gemini 与 Pi 报的漏项都出在手列的清单上）：列表类型（`globs`、`patterns`、`files`、`folders`、`texts`、`strings`）按名字集合比，缺席同于空表；规则列表（`budgets`、`commands`、`codeToDocs`、`sections`）按规则的集合比，规则里的名字字段也按集合比，空的豁免列表同于没写。规则里由检查补缺省值的字段（`codeToDocs[].base`、`commands[].key`、`sections[].rowTables`）按写法比，把缺省值写出来也算一行：只会多报、不会藏住改动，而 `codeToDocs[].base` 的缺省值又随 `history.base` 变，不为此加特例（第 16 轮 Pi F2）。`SCHEMA` 表达不了的只有两处，各一张小表：缺省值（`reachable` 为 `^docs/`，三个豁免正则为 `^$`，`history.base` 为 `origin/main`），以及检查读值时的写法（`log` 去掉开头的 `./`，`gonePaths` 去掉末尾的 `/`）。`x-` 设置任何层级都整体按写法比；键路径按数组传，键名里的点不当路径。增加的 `codeExtensions` 不列，删掉的列（第 5 节），写重复的只列一次。首次接入时列的是相对模板的放宽，即 W2 的 `differences()`，同样按两份文件的写法印：整项设置的行，`from` 取模板里写的值、`now` 取 profile 里写的值，没写的一侧不写（`differences()` 为比较补的缺省值不印）；名字集合里增删的一项、规则列表里的一条规则是单独一行，用 `differences()` 给的值，新增的没有 `from`。首次接入不列核心，说明里写明；`complete` 指这种状态下报告包含的各部分都比完了。`gonePaths` 无效时不豁免：它一条路径都没列为已删。
- 无效设置按 A6 算未知、不算缺席：比的是检查读到的 profile，但无效设置之下不出行，点名并记为没比完。
- `core` 一节只在有基线 profile 时列出：`dir`、`source`、`version`、`commit`、`core` 里的 `x-` 设置与每个 `core.files` 哈希的变化，只列不判。
- 决策行：基线决策表里本批改了或删掉的行（按 id 配对，比解析出的各格；新增的行不算）；决策文件或 id 前缀变了、当前不再写决策表或文件不在、基线 profile 没设决策表、`decisions.file`/`decisions.id` 无效时不逐行比，记一条说明并记为没比完。
- 同批交集：一项设置会波及哪些文件，逐项推算三轮都有漏，所以不按设置收窄。有设置变了或无效（只变了 `gonePaths` 的不算，它豁免；`core.dir`、增删一个钉住的副本、`core` 里的 `x-` 设置也算，单是哈希更新不算）且本批改或删了基线文件时，给一条 `{ sets, paths }`：本批改或删的基线文件取基线对 HEAD、HEAD 对暂存区、暂存区对工作区三次 `git diff --name-only --no-renames --relative`，各自独立（一段改回另一段不会抵消；改名只算旧路径；限于基线树里的普通文件；不含 `docaxioms.json`）。

迭代方案第三节第 9 项（换规范副本、改旧决策行的批准怎样记录）本包不需要：报告只列出、不记录批准。README 已到字数预算，说明写在接入指南第 7 节。

**W5 不变量 A 与版本。** 完整实现 mode-agreed 第 3 节“不变量 A”（aid；`retire` 落地后升 gate，在依赖图第 4 步），以及“基线已有 `core.version` 时不删、不降”（aid，SemVer 含预发布段）。实现（2026-12-06）：`check` 里两个新的 aid，拿不到基线时只出说明（W8 汇总）。

- 与基线比的检查共用两样：
  - `project()` 的 `baseRef()` 给出要比的分支（`history.base`，缺省 `origin/main`）。`history.base` 无效时为未知，凡与基线比的检查（W3 的决策表与日志、history 文件、`codeToDocs`、W5 两项）都只出说明，不退回 `origin/main`。`baseline()` 用它读一次基线，供决策表、日志与 W5 两项共用；history 文件与 `codeToDocs` 当时仍用 `resolveBase` 自己选提交（W8 起改用 `baseCommit()`），`governance.mjs` 仍自己读基线（见下面的待办）。
  - `unknown(path)` 由 `invalidSettings()` 给出：检查读到的设置无效时按 A6 算未知，只出说明，点名那项设置。`invalidSettings()` 把列表里坏的一项记成整个列表（`budgets[0]` 记成 `budgets`），W5 里只有 `ignore` 是列表：坏一项就整项未知，不变量 A 只出说明（偏保守，profile 检查本身已失败）。
  - `readBaseline` 的说明分两种：`notes` 说用了哪一版基线 profile，读基线 profile 的检查（W5 两项、决策表、治理报告）都带；`decisionNotes` 只给读决策行的。日志检查只读基线的文件，只带 `degraded`。
- 不变量 A（“a current document of the base is still read, or retired into history”），只按路径判（第 3 节“按路径判”）：
  - 只管现行文档。基线的记录（history 里的文件、日志）归 history 文件检查、日志检查与 W3 管；同一批既改 `history.dir` 又删旧文件夹里的记录时，不变量 A 与 history 文件检查都不报，等底线 4（W12）禁止改 `history.dir`。
  - 基线的现行文档＝基线树里的 .md，不在 history 与核心文件夹下，不被 `ignore` 排除（`baseDocuments()`，与 `project()` 共用 `ignoredBy()`）。用基线 profile 判；首次接入或基线 profile 不可用时用当前 profile，两种情况说明里都写明（负责人 2026-12-06 定）。当前的 `ignore`、`core.dir`、`init.replaced` 无效时不比。
  - 还被读：原路径（或 `init.replaced` 给的新名字）上是普通文件，且检查把它当现行文档或 history 文件读；工具照样加载的 agent 链接也算。原路径上有东西而读不到的（被 `ignore` 或 git 忽略、落进核心文件夹、变成链接或文件夹、链到仓库外）是 `current-doc-unread`；`init` 改过名的，消息里写出新名字。
  - 原路径上什么都没有的，须已退役：本批往 history 里加了一个同名、检查读得到的 Markdown 文件，在 history 的哪一层都行；`README.md` 按接入指南退役成 `README.project.md` 也算（负责人 2026-12-06 定：“按路径判”取同名，因 GUIDE 只说移进 history、没规定路径）。否则 `current-doc-deleted`；改名也照报，消息里说明这时把旧路径退役。
  - 根目录的 `CLAUDE.md` 只指向 `AGENTS.md`，不算文档，删了、换成文件夹或链接都不报。profile 没有 history 时只出说明（第 3 节）；`history` 无效时说明写的是它无效。
  - 第 1 轮曾加“文字相同算改名”、第 2 轮曾按磁盘文件实体（dev/inode）判断“还被读”。第 3 轮两方在这两处又各报出新错例（同名文件认领错、硬链接、不报 inode 的磁盘），都是规格之外的推断，负责人 2026-12-06 定去掉，只按路径判。同轮报的 `README.project.md` 被误报是少了指南里的别名，另在退役规则里补上，与去掉推断无关。
  - 已知的边界：一个退役文件按名字算，能同时盖住几份同名文档；只改字母大小写的改名，在不分大小写的磁盘上报 `current-doc-unread`、在分的磁盘上报 `current-doc-deleted`；本批在 history 里挪动一个旧记录，它在新路径上算本批新加的（history 文件检查会报旧路径被删，但它跳过名为 `README.md` 的记录，所以挪动 history 里的 `README.md` 能悄悄盖住一份被删的同名文档；那个跳过是 W3 之前就有的，不在本包改）；稀疏检出（sparse checkout）里没检出的文档报 `current-doc-deleted`。都只是 aid，留到 `retire` 落地、升 gate 时再看。
- 版本（“the core version of the base is kept and does not go down”）：基线 profile 有 `core.version` 时，当前删了是 `core-version-removed`，按 SemVer 2.0 优先级降了、或不是 SemVer，是 `core-version-lowered`；构建元数据不参与比较。基线没有版本时不比，说明里写明（首次接入也是）；当前的 `core.version` 或整个 `core` 无效时按 A6 算未知，说明点名无效的那一项；写成 `null` 等于没写，是删除。
- 本仓库没有 history 角色，自检里不变量 A 只出说明。
- 审查中报出、不是 W5 引入的两件，负责人 2026-12-06 定另开包：
  - 没暂存的文件夹占了一个已跟踪文件的路径时，`project()` 的 `all` 曾列出它，读它的检查抛 `EISDIR`，整个 `check` 失败。已在 W5 之后的小修复包里改掉：`all` 不论有没有 git 都只收 lstat 说是普通文件的路径；子模块（暂存区里 mode 160000、磁盘上是文件夹）另列在 `submodules`，只给找路径、不读内容的两处用（`core-extra`、`codeToDocs` 的匹配），所以名字像 `.md` 或代码文件的子模块不会被读，也不会在 history 里冒充退役文件。读不了的普通文件仍让读它的检查报错；文件夹不在磁盘上的子模块不列。
  - 浅克隆里 history 文件检查与 `codeToDocs` 用 `resolveBase` 自己选提交，可能用了 `readBaseline` 已拒绝的合并基，或退回 HEAD。放进 W8，由 `baseline()` 统一选提交。W8 已做（`baseCommit()`）。

**W6 连线、N 与旧行归属。** 完整实现 principle-agreed 第 2 节第 3、8、9 条与 balanced-agreed 第 3 节 N 的定义（此阶段 N 三种模式一律 aid）；`recorded()` 改为未改动的基线旧行（含只改状态或落点的行）不认领本批新塞进落点的允许行，出 note；这条 note 的判定位置照 mode-agreed 第 8 节实现注（先于跳过 moving 文档与不在 currentDocs 的落点）。实现（2026-12-06）：`check` 里两个新的 aid，另改 `recorded()`。

- 连线（“code and descriptions are wired …”）：
  - 前半句：`codeExtensions` 为空（没写或 `[]`）而仓库里有看起来像源码的文件，出一条 `code-extensions-empty`，点名几个文件。“看起来像源码”＝`p.all` 里不在核心与 history 下、扩展名（不分大小写）在 `check.mjs` 的 `SOURCE` 表里的文件：一张写死的常见编程语言扩展名表，不含数据、标记与样式（`.json`、`.yaml`、`.html`、`.css`）。设计稿只说“候选源码”，没定怎样认，这是实现时定的；表外的语言这个 aid 认不出，是已知的边界。
  - 后半句：描述文档＝`descriptionDocs(p)`（已去掉决策表、日志、阶段卡、研究目录与计划、钉住的核心文件），再去掉写死的排除集：任何目录、任何大小写的 `AGENTS.md`、`CLAUDE.md`，`init.replaced` 的新名字，`sections[].document`（代码按节号引用它，本身就连着代码），`entries`，`garden.exempt`。有一个写对了的 pin（`parsePinComment` 读得出、不是 malformed，不论指向什么文件；锚点 pin 落地前所有 pin 都是代码 pin）或被某条 `codeToDocs` 的 `docs` 列出（按路径原样，与 `code changed` 的 aid 和 garden 的读法相同，不按 glob），就算连上；否则一条 `doc-unwired`，消息说“没有登记机械依赖”，明说不断言过时，并给三条出路。`p.code` 与看起来像源码的文件都没有时后半句跳过、出 note，说没有检查读的源码（可能全被 `ignore` 或 git 排除）。`checked` 是描述文档数加一（`codeExtensions` 这项设置）。
  - 读到的设置无效按 A6 算未知：`codeExtensions`、`ignore`、`history`、`core`（定哪些文件在、哪些是代码），`codeToDocs`、`garden.exempt`、`init.replaced`、`entries`、`sections`、`decisions`、`research`、`card`、`log` 任一无效时两半都不看，只出一条 note（第 1 轮 Gemini 1、4，Pi P2）。
- N（“a difference from the template that is new since the base is recorded by a decision”）：N＝`differences(T, 当前)` 减去 `differences(T, 基线 profile)`，按 `canonical` 比，T 是 `relaxations.mjs` 的 `baseline(p)` 按当前 profile 取的模板（两侧同一个）。N 中没有被 `recorded()` 收下的每行一条 `difference-unrecorded`；`checked` 是与基线比过的差异行数。当前 profile 里比较要读的设置（`notCompared` 之外）无效时只出 note，也不算 `recorded()`，与 `onboard` 的比较同口径（第 2 轮 Gemini 1）。否则拿不到基线、首次接入、基线 profile 不可用时只出 note，不算 N，但 `recorded()` 的 note（旧行的那条在内）照出，与 `onboard` 相同（第 2 轮 Pi 1）；基线决策文件读不到的说明由 W3 的 gate 出，这里不重复。`moving` 与 `identity` 与 `onboard` 相同：`init.replaced` 的新名字还在、不在 history 里的算待退役；路径按磁盘上的真实位置比（`actualPath`，从 `onboard.mjs` 移到 `check.mjs` 共用）。这一阶段三种模式都只是 aid。
- 旧行（`recorded()`）：当前的 active 行若与基线的一行按 id 配对（`decisions.mjs` 的 `pairs()`，与 W3 的 `rewrittenRows` 同一配对），只收下它的基线行在基线树里的落点节原有的允许行：按基线决策文件解析落点，读法与当前相同（落点节须提到这一行的 id），基线行不是 active 时一行也没有。落点节里其余的行不收下；其中没有别的行收下的，出 note，点名行、落点与这些行，说它们不是这一行在基线时收下的，要另写一条新决策行（同一行两次链到同一节时只说一次）（同一节里由本批新行收下的不出，第 1 轮 Gemini 2；从另一条旧行挪来的也不说“新”，Pi P3）。配不上基线行的（本批新增的行，或拿不到基线时的所有行）照旧收下。候选在读到落点节之后、跳过待退役与不在 currentDocs 的落点之前收集，所有行读完后再判；基线文件每份只查一次在不在、只读一次；落点须是 `.md` 的文件。首次接入时基线树里已有的决策行同样按旧行算。`onboard` 的待确认清单因此也按这条归属算；同一条 note 已由 `check` 说过时，`onboard` 不再重复。
- 接入指南第 7 节补了旧行的规则与 N 的 aid；README 的检查列表只列部分检查，不改。本仓库的自检里，连线 aid 报出 4 份没有登记依赖的文档（`core/GARDEN.md`、research 下两份、`src/onboarding.md`），按 AD-7 只作报告。

**W7 底线的“削弱看得见”。** 完整实现 principle-agreed 第 2 节第 10 条（底线 2 相对基线、底线 3 由 N 覆盖、底线 4、5、6、7、8 各条及其例外），底线 6 的枚举与临时 GIT_DIR 判定照 mode-agreed 第 3 节第 6 条与第 8 节实现注。本包只做报告那一半，三种模式都作 aid；底线 6 等的 gate 分支在 W12。每条测试至少一个真阳性、一个合法调整（迁移目录、源码退役）照报 aid 而不失败、一个首次接入不把初值算变动；`update` 前进版本只更新非公理 core 文件的哈希与 commit 时，只进治理报告，不出底线 7 的 aid。direct 分支只出 aid 与 note（principle-agreed 第 1 节）：用存量 direct 的夹具断言普通 `check` 与 `onboard` 的退出码不变。
实现（2026-12-06）：新模块 `src/floors.mjs`，每条底线一个函数（W12 在它们之上加模式判断），`check` 里六个 aid；共用 `against()`：读到的设置无效按 A6 只出说明；拿不到基线只出说明；首次接入或基线 profile 不可用时，底线 2、4、7、8 只说明“`init` 写下的不算变动”，底线 6 在首次接入时以模板代基线 profile（mode-agreed 第 3 节“首次接入对照模板”），基线 profile 不可用时只出说明。

- 底线 2：`relaxations.mjs` 的 `looserCaps`、`looserBudgets` 拿基线 profile 当模板用：卡的上限、每条预算按 files 模式逐个比，提高、删除、`exempt` 新增各一行 `budget-loosened`，消息里的 JSON 写 `base` 与 `now`，`exempt` 新增的成员写 `added`（第 1 轮 Pi P3）。
- 底线 4：都在基线树上量。`reachable` 变了时，基线的现行文档（`baseDocuments`，按基线 profile）里原先匹配、现在不匹配的出 `reachable-narrowed`；`entries` 变了时，按基线树的链接（基线文件经 git 读，与 `reachableFrom` 同一走法）从两组入口各走一次，少到的出 `entries-narrowed`；基线的路径前缀若没有当前的前缀是它的前缀，且基线树里它覆盖的文件不是都被当前前缀覆盖（或它不覆盖任何文件，量不出），出 `path-prefixes-narrowed`；基线 `log` 匹配的基线文件不再被当前 `log` 匹配的，每个一条 `log-unlisted`（文件被删由日志 aid 报）；模板所用的文档文件夹变了出 `init-docs-changed`：`init.docs`，没写时取 `relaxations.mjs` 的 `baseline()` 推定的文件夹，所以基线没写、现在补写同一个文件夹不报（第 1 轮 Pi P3）；当前没写 `init.docs` 而推定要读的 `decisions.file` 或 `core.dir` 无效时，这一项只出说明，其余照比（第 2 轮 Gemini P2）。基线的前缀、扩展名写了两遍的只报一次；只看当前 profile 里比较要读的设置（`entries`、`reachable`、`pathPrefixes`、`log`、`init.docs`），别的设置无效不挡这条（第 1 轮 Gemini P2）。
- 底线 5：不读基线 profile。`fromHead()` 按 balanced-agreed 第 4 节的语法判（`HEAD`、`refs/HEAD`，或其后接 `~`、`^`、`@{`；单独的 `@`，或其后接 `~`、`^`、`{`），不在 git 里也判，出 `base-from-head`；不是缺省值 `origin/main`（写出来的也算缺省）的显式值，在有提交的仓库里 `readBaseline` 给不出基线（找不到、没有共同历史、浅克隆证明不了合并基）时出 `base-unresolved`；缺省值找不到时只有各检查原有的说明。
- 底线 6：P 照 mode-agreed 第 3 节第 6 条与第 8 节：基线一侧是基线树的普通文件，当前一侧是不跳 `ignore` 的 walk（跳 `.git`、`node_modules`、`.DS_Store`、符号链接、自带 `.git` 的文件夹，不进排除集里的文件夹，每一层的文件夹一次问 git）；P＝两侧按各自 `reachable` 匹配的 .md ∪ 任何目录、任何大小写的 agent 文件 ∪ 两侧的 entries、卡、决策文件、`research.items` 与 `init.replaced` 的新名字，减去排除集。排除集＝基线 profile 的 `ignore` 排除的（已跟踪的也算）∪ 基线的 `.gitignore` 规则忽略、基线没有跟踪的：在系统临时目录建一个临时库（`git init --template=<空目录> --object-format=<仓库的格式>`，对象经 alternates 指向 `git rev-parse --path-format=absolute --git-path objects`），`read-tree <base>` 作索引，工作树只写基线树里所有的 `.gitignore`（仓库根起），`-c core.excludesFile=<空文件>` 跑 `check-ignore --stdin -z`，路径加 `show-prefix` 前缀（只去行尾换行，文件夹名首尾的空格保留），文件夹带 `/`；`.gitignore` 由 `checkout-index --stdin -z` 一次从临时索引写出；基线有文件的文件夹不当整个排除，其中新放的文件逐个问（git 判文件时也看它所在的文件夹，基线 `.gitignore` 忽略的文件夹里新放的文件因此不在 P 里）。不碰仓库的索引与工作树；建库或任何一次 `check-ignore` 出错，整条按不排除任何路径重判并出说明，别的错照常是错误（第 1 轮 Pi P2）：只认 `git.mjs` 的 `GitError`，临时目录建不出之类是检查的错误（第 2 轮 Pi P3）。只看 P 要读的设置是否有效：`reachable`、`entries`、`card.file`、`decisions.file`、`research.items`、`log`、`init.replaced`、`ignore`（第 2 轮 Pi P3）。P 里没有 log 本身（mode-agreed 第 3 节第 6 条不列）：基线树里的文件新进 log，只在它本在 P 里时报（第 1 轮 Gemini P1）。现在磁盘上、在 P 里的文件：被当前 `ignore` 排除的合一条 `protected-ignored`；没被 `ignore` 排除而检查读不到的（git 忽略且未跟踪）合一条 `protected-git-ignored`；基线树里有、当前 `log` 匹配而基线 `log` 不匹配的合一条 `protected-logged`；其余检查读不到、又不在排除集里的 .md 合一条 `md-unread`。一条只点一个文件时 `file` 是它，否则是 docaxioms.json。`git()` 为此加了可选的标准输入。
- 底线 7：基线 profile 没有 `core` 时只出说明。`core.dir` 变（含增删）出 `core-dir-changed`；`core.source` 变出 `core-source-changed`，从没写或 null 变成包常量（`manage.mjs` 的 `CORE_SOURCE`，`init` 写的同一个值）不报；公理文件（名字是 `AXIOMS.lock.md` 的那一项，`manage.mjs` 的 `AXIOMS`）的哈希变（含增删）不论版本出 `axioms-changed`，提示核对有没有记下 owner 原话的新决定行；其余 pin 只在 `core.version` 相同（都没写也算；两边都是 SemVer 时按优先级比，只差构建元数据算相同，第 1 轮 Gemini P2）时变了才出 `core-pin-changed`；`core.commit` 不比。
- 底线 8：只看当前的 `codeExtensions` 与 `ignore` 是否有效。基线的 `codeExtensions` 里当前没有的，每个一条 `code-extensions-narrowed`；基线树里按基线 profile 是代码（扩展名匹配、不在核心文件夹、不被基线 `ignore` 排除）而被当前 `ignore` 排除的，合一条 `code-ignored`。只看 profile 的 `ignore`，不看 git。
- 已知的边界：只被本机 exclude（`.git/info/exclude`、`core.excludesFile`）忽略的文件夹照样被 walk 走进去，其中的 .md 每次报 `md-unread`，在 P 里的报 `protected-git-ignored`：设计如此（P 与机器无关），要排除就写进 `.gitignore`；底线 4 的覆盖只按基线树量，本批新加的文件不算（覆盖相同而写法不同的不报）。预算模式换写法而覆盖相同（如 `**/{AGENTS,CLAUDE}.md` 代两条）按模式字符串比，报“删除”；`entries` 换到本批新建的索引文件照报；`core.version` 删掉而 pin 变了，底线 7 不报，由 W5 的版本 aid 报删除（第 1 轮 Pi 列的边界）。基线在 `reachable` 之外的 log（如根目录的 `CHANGELOG.md`、非 .md 的日志）不在 P 里，本批用 `ignore` 或 `.gitignore` 藏起它，.md 的只由 `md-unread` 报，非 .md 的不报：P 照 mode-agreed 第 3 节第 6 条不含 log 本身，不另加（第 2 轮 Gemini P2，未改）。
- 开销：基线树每个基线只列一次（`readBaseline` 的 `files` 缓存）；入口走链接时读已列出的文件不先探存在（`readListed`），文件夹判定用一次建好的集合（第 1 轮 Pi P3、Gemini P2）。
- 测试 `test/floors.test.mjs`：每条底线的真阳性、合法调整（文件夹整体挪走、源码退役）照报 aid、首次接入不报；`update` 前进版本只改非公理 pin 与 commit 时底线 7 不报；存量 direct 夹具上普通 `check` 退出 0、`--strict-aids` 退出 1，`onboard` 的 `failing` 里没有这些 aid。接入指南第 7 节补了一段。

**W8 `check --require-base`。** 完整实现 mode-agreed 第 4 节 `--require-base` 一条：汇总 W2–W7 所有需要基线的检查的 degraded。放在消费者之后，测试才能在旧代码上失败。另：history 文件检查与 `codeToDocs` 改用 `baseline()` 选的提交，不再自己 `resolveBase`（W5 审查报出，见 W5 待办）。
实现（2026-12-07）：

- 选提交：`baseline.mjs` 的 `resolveBase` 并进新的 `findBase(root, ref)`：求合并基，浅克隆里照 W2 的证明规则判（证明不了就没有基线），拿不到时 `base` 为 null 并说明原因，不再退回 HEAD。`readBaseline` 多一个参数，接 `findBase` 的结果（缺省按 profile 的 `history.base` 求）。`project()` 加 `baseCommit(ref)`，每个 ref 只求一次；`baseline()` 用它，history 文件检查与 `codeToDocs` 也用它（W5 待办的第二件）。所以没有基线时这两项只出说明、什么都不比：此前它们拿 HEAD 比未提交的改动，现在不比（README 与接入指南里“与 HEAD 比”的说法同步改了）。
- `check(root, profile, { requireBase })` 与 CLI 的 `--require-base`：在所有检查之后加一行 gate“every check that compares with a base had one (--require-base)”。逐个基线 ref 回报，按 ref 去重：先 `history.base`（缺省 `origin/main`），再按写的顺序是各条 `codeToDocs[].base`，消息里写出用它的设置（如 `base "nope" (codeToDocs[1].base, codeToDocs[3].base)`），`codeToDocs[].base` 与 `history.base` 相同的并进同一项。`history.base` 那一项用 `baseline()` 的 `degraded`，所以浅克隆里基线 profile 定不下来（W2 的 `unusable` 加 `degraded`）也算；其余用 `findBase` 的。`history` 无效（基线未知）是一项；`codeToDocs` 无效时它的基线未知，另报一项，不逐条列。不论有没有检查要比，基线都求一次。都找到时不失败，每个基线一条说明（基线提交的前 12 位），该行打 note。不带参数时没有这一行，退出码不变；profile 不是对象或仓库读不了时，这一行与别的检查一样报错。`--report` 照样对它生效（它是 gate 行，`--report` 下只有错误让退出码为 1）。
- 不在本包：离开委托的 gate 在 W12，到时它的基线就是 `history.base` 这一项；`governance.mjs` 仍自己读基线（在 `onboard` 里，不属 `check`）。
- 测试 `test/require-base.test.mjs`：没有参数时无此行；按 ref 去重、顺序与设置名；推送后只剩找不到的；都找到时 PASS 并出说明（CLI 退出码 0 与 1）；没有检查要比时也求基线；`history` 或 `codeToDocs` 无效；profile 不是对象；没有基线时 history 文件检查与 `codeToDocs` 不拿 HEAD 比；浅克隆里合并基证明不了时这两项与本行都说明原因。原先依赖 HEAD 回退的四个测试按新行为改了：`findings.test.mjs` 的夹具补上基线分支，因而几项与基线比的检查的计数变大。

**W9 在 Dex 副本上各报出一次。** 合入前每个新检查在真实项目上报出一次；自然出现不了的（如公理哈希变），在副本上临时改动造出来，并记下是造的。
做了（2026-12-07，记录见 [dex-w9-record.md](dex-w9-record.md)，各次输出的摘录见 [dex-w9-outputs.md](dex-w9-outputs.md)）：上次的副本已不在，重建一份，`init` 后由 Claude 造一次轻量接入作基线，再回放 Dex 之后的 11 个真实提交。W2–W8 新加的 13 行各报出了一次；各行每一种消息由单元测试按消息码守住，记录另把造得出的大部分消息、W4 治理报告的各部分、W6 的旧行 note 与 `--require-base` 各造了一次。日志 aid 是真实提交报出的；连线 aid 与 W8 改了基线的 `codeToDocs` 一行也来自 Dex 本身（连线在任何状态下都报，`codeToDocs` 是 0.2.2 发版提交报的），其余是造的。在这份存量项目上新旧代码失败的行只差一项，与新检查无关（旧代码运行时的检出与副本 pin 的提交不同）。没有改代码。记录列了六条要 owner 看的，第一条是 CHANGELOG 开头原地编辑的 `[Unreleased]` 节每次都出日志 aid，正是 AD-22 预见的，建议照旧报、数据留给日志检查升 gate 的决定；第六条是同批交集在一次接入里会列出上万个文件。

## 3. 第 3 阶段：共同规程、模式权限与交互式 `init`
同一次发版；改 `core/` 的部分前进包版本，项目 `update` 一次后看到。

**W10 profile 的 `autonomy`。** 完整实现 mode-agreed 第 8 节“profile”与 balanced-agreed 第 1 节第一条：`src/profile.mjs` 的 KINDS 加只认 `direct`、`balanced`、`delegated` 的类型，SCHEMA 加 `autonomy`；`differences()` 在当前值为 balanced 或 delegated 时出 autonomy 行。
实现（2026-12-07）：值不在三者之内是无效设置，按 A6 丢掉并报出，读作缺省 direct；`differences()` 在当前值为 balanced 或 delegated、且高于模板的值（没写即 direct；模板将来带上这个键时按 direct < balanced < delegated 比）时出 `{"set":"autonomy","now":…}`，所以 N 与接入的 pending 都列它（direct 下仍只是 aid，gate 随 W11–W13）；治理报告把没写读作 direct，写上 direct 不算改动，换模式列一行。本包不改 GUIDE、README 与模板（W14、W17）。

**W11 By 列与授权。** 完整实现 mode-agreed 第 2 节（By 列、直管项目、委托项目有无基线 profile 的两支、gate、撤回委托、By 是声明）与 balanced-agreed 第 2 节（允许行归属、只改状态或落点的行、取代链与 `withdrawn` 的门禁、balanced 下的放宽权）。作用域按 balanced-agreed 开头一句拆开：By 的解析与读时 gate 三种模式都跑；写时 gate、允许行归属、必须写 By 看基线或当前任一 ∈ {balanced, delegated}。`onboard` 另返回 `recordedLines`。W3 的比较在有基线时把 By 格也纳入不可改（迭代方案第六节 3b 的括注）：基线 `agent (D-1)` 的行改成 `owner` 失败；比较时空、缺格与 `owner` 视为同一个值，只有 `agent (D-x)` 与它们之间的变化、或 D-x 变了，算改动。
实现（2026-12-07）：By 的读法在 `src/decisions.mjs`：每行加 `byText`（第 6 格带上文档的链接与脚注定义、当行内文字读出的文字，去掉格式、链接目标与 HTML，所以去掉注释）与 `byForm`（`byForm()`：空为 owner、不显式；`owner` 不分大小写为 owner、显式；`agent (<id>)` 严格照这个写法，id 按 profile 的前缀；其余为 undefined）。W3 的守卫按 `byKey` 比 By 格（空、缺格与 owner 同值，agent 比它的 D-x，不合格式的按 `bare` 比），变化另报 `decision-by-changed`；`landedSection` 之前的行也照此比第 6 格，所以那里补写 `owner` 不再算改写。新模块 `src/authority.mjs` 有三项检查：By 格的写法（aid，三种模式；不合格式报 `decision-by-invalid`，有表头且行比表头宽报 `decision-by-unheaded`，格式化工具补出的空第 6 格也算）；读时 gate（三种模式，全表：agent 行的 D-x 存在、不是自己、有一行 By 为 owner，否则 `decision-agent-unknown`、`-self`、`-unowned`）；By 规则（gate，基线 profile 的值或当前值是 balanced 或 delegated 才跑；首次接入时基线值算 direct，基线没有可用 profile 或拿不到基线时按当前值判，当前为 direct 时出 note 说明；基线的 degraded 与 notes 照出；`recorded()` 要读的设置无效时与 N 同口径，只出 note；`autonomy` 无效时在判作用域之前就只出 note，因为 W10 把它读作 direct，规则适不适用不可知）。By 规则：有基线 profile 时，新增行（基线没有同 id 的行；基线决策文件读不出行时按 id 在其中字面出现判）与改动行（守卫报 `cells` 或 `by` 的行）须显式写 owner 或 agent，否则 `decision-by-missing`，agent 行的 D-x 须是当前模式的有效委托行，否则 `decision-agent-undelegated`；没有基线 profile 时分不出新旧，缺 By 的行只在一条 note 里列出。两支都判：active 行的落点节收着某条 autonomy 行、而没有一条显式 `By: owner` 的 active 行收下同一行时，By 不是显式 owner 的这些行报 `decision-mode-unowned`（与委托行落在同一节的 agent 行不报：它不收这行，委托照旧有效）；显式 owner 且收下 autonomy 行的 active 行多于一条报 `decision-delegation-many`；当前为 balanced 时，D-x 是有效委托行的 agent 行落点节收下了任何允许行即 `decision-agent-relaxes`（不依赖基线）。取代只读 `superseded by <id>` 与 `partly superseded (…)` 括号里的 `by <id>`，别的状态（如 `withdrawn (…)` 里的理由）不算点名。每一行新点名的取代行：基线行是状态格变了时点名的（基线与当前都是 `partly superseded` 时减去基线已点名的，部分取代改成整行取代时重新点名），新行是它点名的全部；基线行的取代行是基线已有的行报 `decision-superseded-by-old`；“owner 的行”（基线行 By 不是 agent 的，含空与不合格式；新行 By 显式写 owner 的）的取代行没有显式 `By: owner` 报 `decision-superseded-unowned`，所以本批新增的 owner 行在本批内再被 agent 行取代也报；基线行新标 `withdrawn`：原行是 agent 行而它的 D-x 此刻不是有效委托行报 `decision-withdrawn-undelegated`，否则状态须是带括号、括号里写明 `by owner` 的 `withdrawn (…)`，不然报 `decision-withdrawn-unowned`。没有基线决策行时所有行都按新行判，即显式 owner 的行的取代行须显式 owner（空 By 的存量行可被 agent 行取代，mode-agreed 第 2 节的已知边界）。当前值为 direct（离开委托的那一批）时，消息说明 direct 下由 owner 决定、agent 没有委托。“当前模式的有效委托行”＝active、显式 `By: owner`、落点节按 `recorded()` 的规则收下 `{"set":"autonomy","now":<当前值>}` 的行（基线已有的行只认它在基线树里收着的行，所以 owner 只批了 balanced 而值改成 delegated 时没有有效委托行）。归属在 `recorded()`，三种模式都照此：owner 行收下允许行，autonomy 行只认显式 owner；agent 行只在当前值为 delegated、D-x 是有效委托行时收下，且不收 autonomy 行；By 不合格式的行什么都不收；被取代的行本来就不收。所以撤回委托（包括退回 direct 之后的各批）agent 名下的放宽回到 pending，balanced 下 agent 行不收放宽（另由 `decision-agent-relaxes` 报）。`onboard` 另返回 `recordedLines`：每条已收下的差异行带收下它的决定（`name` 与 `by`，即 `byText`；按收下它的行取，同号两行不混）与 `agent`（任一为 agent 行）。`recorded()` 与 `decisionRows()` 每个项目只算一次（`recordedIn`、`decisionRows` 的缓存），各检查共用。N 与旧行 note 的消息说明记录行要由 owner 写（delegated 下有效委托内的 agent 行也算，autonomy 行除外）。读法上的取舍：“agent 名下的放宽 D-x 此刻有效”按归属落实（无效时不算收下，回到 pending；W13 让 N 在非 direct 下失败），不另报；切换（基线值非 direct 且当前值不同时须新增 owner 行并取代委托行）归 W12；agent 行见于日志的 aid 归 W15（principle-agreed 第 2 节第 7 条扩到所有新决定）。GUIDE、模板与 README 的文字归 W14、W17。

**W12 底线禁令、切换与同批规则。** 完整实现 mode-agreed 第 3 节底线 1–8 与同批规则、balanced-agreed 第 2 节（底线 1 与切换）、第 3 节（`init.docs` 锁）、第 4 节（底线 5 与新仓库）。作用域：底线禁令看当前值 ∈ {balanced, delegated}；**切换检查单独判，看基线值 ∈ {balanced, delegated} 且当前值不同**，含退回 direct 的那一批。在 W7 的比较之上加模式判断，不另写一套比较。

实现（2026-12-08）：
- 级别随模式：检查的 `level` 可以是项目的函数（`check.mjs` 的 `levelOf`；检查都跑不了时按 gate，反正报错）。`floors.mjs` 的 `floorLevel`：当前值 ∈ {balanced, delegated} 为 gate，否则 aid；底线 2、4、5、7（含 W5 的版本检查，移进 `floors.mjs` 的 `coreVersionKept`）、8 用它。底线 6 用 `protectedLevel`：首次接入时只作报告（mode-agreed 第 3 节）。底线 6 拆成两行：受保护文档那一行随模式；“没有检查读的其余 .md”另成一行，三种模式都是 aid（同一次计算，按项目缓存）。
- 首次接入：direct 下照 W7 只说明；非 direct 下底线 2、3、4 以模板代基线 profile（mode-agreed 第 3 节“首次接入对照模板”），作 gate。底线 7 对模板无可比（模板不带 core），底线 8 照 W7 只说明。
- 新检查，都只在当前值 ∈ {balanced, delegated} 时判（direct 下由 N 与治理报告看得见，这几行不出东西也不出说明）：底线 3 `exemptionsKept`（三个豁免正则新设或改写，改窄也算，写成 `^$` 与没写相同，删掉不算；`garden.exempt` 新增成员；`exemption-written`、`garden-exempt-added`）；底线 4 的角色键 `rolesKept`（`card.file`、`decisions` 的 file/id/landedSection、`research` 的 dir/items、`history` 的 dir/banner/erratum，基线写了的不许删改，基线没写的补上不算；`role-changed`）；同批规则 `sameBatchKept`（见下）。消息都写出路：owner 在同一批让项目离开该模式，再照 direct 放宽。
- 底线 5：非 direct 下不在 git 仓库报 `not-in-git`；显式的 `history.base` 解析不了时，非 direct 下零提交也报 `base-unresolved`（balanced-agreed 第 4 节），direct 照 W7 只在有提交时报。
- 底线 7：非 direct 下 profile 设了 `core` 而没有 `core.version` 报 `core-version-missing`，有无基线都判；基线有版本而删了的仍只报 `core-version-removed`。
- 底线 1 `modeAuthorized`（`authority.mjs`，gate）：当前值 ∈ {balanced, delegated} 时，`recorded()` 的 `delegations` 为空报 `mode-unauthorized`；显式 owner 的 active 行收着别的 autonomy 行报 `mode-other`。有无基线、首次接入都判。两条有效委托由 W11 的 `decision-delegation-many` 报，这里不重复。
- 切换 `modeLeft`（gate）：基线 profile 的值 ∈ {balanced, delegated} 且当前值不同（含 direct）时，本批须有一条新增、显式 `By: owner` 的行（`mode-left-unowned`），基线的委托行（`relaxations.mjs` 的 `baseDelegations`：基线 active、显式 owner、在基线树的落点收着 `{"set":"autonomy","now":<基线值>}`）现在须是 `superseded` 或 `partly superseded`（`mode-left-unsuperseded`）；取代行须是本批新增、显式 owner 的，由 W11 的 By 规则判。基线行被删由 W3 报，这里跳过。拿不到基线只出说明（`--require-base` 由 W8 的 `history.base` 一项失败）；基线 profile 不可用时说明看不出。
- 同批规则：N 里（`differences(模板, 当前)` 减去基线的，与 W6 同一算法）由 agent 行收下的行（任一收下它的行是 agent 行即算，mode-agreed 第 5 节），`gonePaths` 除外，与本批改或删的基线文件（治理报告的 `touchedFiles`，导出共用；profile 本身除外）相交时报 `same-batch-relaxed`。“影响的路径”按读它的检查匹配文件的方式在基线树上展开：`ignore` 一项按 `ignoredBy`，`garden.exempt` 与 `budgets.exempt` 成员按 glob，预算行按它的 `files`，卡的上限按卡文件；其余设置从值看不出触及哪些文件，算触及全部，所以 agent 不能在改了任何基线文件的一批里收下它们（记录行本身就改决策文件），只能由 owner 收下：漏列只会更严，不会放过。首次接入、基线 profile 不可用时算不出 N，只出说明。balanced 下 agent 行不收任何放宽（W11），这条实际只在 delegated 下有对象。
- 第 1 轮复审（Pi 无 P1；Gemini 3 条 P1，记录 [pi-w12-1.md](pi-w12-1.md)、[gemini-w12-1.md](gemini-w12-1.md)）后改的：首次接入时 `init.docs` 不与模板比（模板就是它指的那份，模板推定不出文件夹时曾误报，Gemini P1）；以模板代基线时，模板定不下来（`init.docs` 无效，没写时 `decisions.file` 或 `core.dir` 无效）整条只出说明（Gemini P1）；底线 7 的版本须是 SemVer，`""` 也算没写（Gemini P1）；作 gate 时各底线的消息写出路（owner 在同一批离开该模式），作 aid 时照旧请人看依据（Gemini P2）；同批规则的 `ignore` 只认这一项本身（不带 `ignoredBy` 加的 `.git`、`node_modules`），预算按 `measures` 认大小写不同的 agent 文件（两方 P2）；切换检查在 `decisions` 无效时只出说明、带上基线决策表的说明，基线委托行只认落点在基线时是现行文档、不是 `init` 改名文件的（Gemini P2）；底线 6 两行的说明只在受保护那一行说，什么都没比时两行都说（两方 P2、P3）；三条消息改了措辞（Pi P3）；补了测试：首次接入照模板写下的 profile 过底线 2–4、削弱底线 4 失败，删掉角色键，`autonomy` 无效，基线 profile 不可用，底线 6 两行的计数与说明。
- 第 2 轮复审两方都无 P1（[pi-w12-2.md](pi-w12-2.md)、[gemini-w12-2.md](gemini-w12-2.md)），循环停在这里。之后改了 Pi 的 P3：只在非 direct 下判的三行（底线 3、角色键、同批规则）级别也用 `floorLevel`，direct 下列为 aid（本来就出不了东西）；四条消息的出路写准（没有决策文件、决策文件不存在、看不出范围的设置只能由 owner 收下、不在 git 时照 `OUT`）；补了切换在基线 profile 不可用时、同批规则的卡上限与 `budgets.exempt` 的测试。没改 Pi 的 P2：底线 2 按模板的预算模式字符串比，单条 `**/AGENTS.md` 或 `**/{AGENTS,CLAUDE}.md` 代替模板的两条时报“删除”，W7 已列为已知边界；现在非 direct 下它会失败，项目照模板的写法列出两条即可。改成按覆盖比要判两组 glob 谁包含谁，正是 W4 停下的那一类。owner 2026-12-08 定：保留为已知边界，不改。
- 不在本包：N 升 gate（W13）；GUIDE、接入指南（`src/onboarding.md` 第 7 节仍写“review aids”，描述的是 direct）、模板与 README 的模式文字（W17）。
- 测试 `test/modes.test.mjs`：三种模式下各底线的级别与真阳性；不受保护的 .md 在 delegated 下仍是 aid；`onboard` 在 delegated 下因底线失败、direct 下不失败；底线 1 的未授权、空 By、owner 只批了 balanced 而值改成 delegated、撤回后、首次接入与无基线；底线 3 的新设、改窄、`^$`、删除与 direct；角色键的改、删、补；底线 5 的不在 git 与零提交；底线 7 的缺版本；首次接入时底线 2、3 对模板作 gate、底线 6 只报告、direct 不比；切换到 direct 与 balanced 的合法写法、委托行没被取代、被 agent 行取代、进入模式不算；同批规则的命中、不触及、owner 收下、`gonePaths`、看不出范围的设置；检查都跑不了时级别仍是字符串。15 条测试在旧代码上都失败。

**W13 N 在非 direct 下升 gate。** 完整实现 balanced-agreed 第 3 节第 1、2、3、5 条（第 4 条 `init.docs` 锁在 W12，验收单第 5 行在 W15）。AD-16 与迭代方案 `#confirmed` 的收尾归 W17。

实现（2026-12-08）：
- N 这一行（W6 的 `difference-unrecorded`）的级别改用 `floorLevel`：当前值 ∈ {balanced, delegated} 为 gate，否则 aid。算法不变：`differences(T, 当前)` 减去 `differences(T, 基线 profile)`，同一个模板对象，按 canonical 比，再减去 `recorded()` 收下的行。
- 第 1 条“当前有效的确认”与“有效归属”都已在 `recorded()`（W11）：balanced 下 agent 行不收任何行，delegated 下只收当前有效委托下的；基线已有的行只收它在基线时落点收着的行，本批塞进去的不算并出说明（W6）。所以本包只改级别；收下之后的底线与同批规则是别的行（W12）。
- 第 2 条：收紧后仍宽于模板的新值 canonical 不同，在 N 里；收紧到模板值的不是差异（W6 的测试已有）。
- 第 3 条：存量 pending（基线 profile 已有的差异）不在 N 里，撤回委托后回到 pending 的 agent 行也是基线已有的差异，照旧只由 `onboard` 列出；首次接入、基线 profile 不可用时只出说明；没有基线时原有的 degraded 说明之外，另说“算不出哪些差异是新的”，`--require-base` 由 W8 的 `history.base` 一项失败。设置无效时与 W6 同口径只出说明，不失败。
- 第 5 条：保证范围照实写在检查的注释里（有可用基线 profile 时新差异不登记过不去；不追溯存量 pending；`By: owner` 是声明不是证明）。GUIDE、接入指南与 README 的文字归 W17（`src/onboarding.md` 第 7 节仍写 N 是 review aid，描述的是 direct）。
- 测试（`test/modes.test.mjs` 末尾一组）：做完标准第 4 条的输入（模板 45、基线 60、当前 50 不登记）balanced、delegated 下失败且失败只来自 N，direct 下是 aid；owner 行收下三种模式都过，agent 行在 delegated 下过、balanced 下仍在 N 里；基线行落点新塞的行在 delegated 下失败；基线已 pending 的与撤回委托后回到 pending 的不失败；首次接入、没有基线只出说明。前一、三、五条在旧代码上失败，另两条守住 W11 已给的归属。`test/by.test.mjs` 的 N 级别随模式。
- 第 1 轮复审两方都无 P1（[pi-w13-1.md](pi-w13-1.md)、[gemini-w13-1.md](gemini-w13-1.md)），循环停在这里。之后补了两方 P2 的测试缺口：进入 balanced（基线 direct）时 N 是 gate、基线已 pending 的不升、模式行只由显式 owner 收下且消息不提 agent 行，退回 direct 时是 aid；`onboard` 的 `failing` 在非 direct 下含 N、direct 下不含；基线 profile 不可用时 N 是只出说明的 gate，`autonomy` 无效时是只出说明的 aid；owner 行收下的测试加了 direct，balanced 下 agent 行一支与 pending 一条断言级别是 gate，这些断言在旧代码上失败；`wiring.test.mjs` 的夹具写明不设模式所以 N 是 aid（Pi P3）。N 的消息加一句：记下它不解除底线或同批规则自己的失败，出路见它们的消息（Pi P3）。
- 已知边界（Pi P2，未改）：基线提交上的 profile 不可用时，W2 照 mode-agreed 第 8 节“坏 JSON 进了 main 后往回找”取最近一个可用版本作基线 profile 并出说明；那之后、基线之前才出现的差异在 N 里算新的，非 direct 下失败。这是规格定下的基线 profile，W12 的底线在同一状态下同样失败；只为 N 改判会让两处读法不一。owner 2026-12-08 定：保留为已知边界，不改。

**W14 交互式 `init`。** 完整实现 balanced-agreed 第 5 节（顺序、两问、选择器、取消、旗标、落盘、测试；“接入指南”一条的文字归 W17），另：
- 菜单的解释文案逐条覆盖该节要求（谁定技术方向、agent 做什么、什么总回到人、适合谁；非 direct 两项的 Git 基线与“底线不能由 agent 放宽”；balanced 的“其余放宽也须 owner 确认”）；第二问说明这是新结构的位置、不是搬旧文档；`NO_COLOR` 与 `TERM=dumb`。
- 非终端给了 `--mode` 没给 `--docs`：目录取缺省并照现有方式说明。
- `bin/docaxioms.mjs` 的 USAGE、README 的 init 说明、现有 init 测试同步。AD-8 的正文不改（旧行只改状态）：`-d` 改为“取 direct 与缺省目录”记成一条新决定，AD-8 标 `partly superseded (… by <新 id>)`。
- 现有目录问答在注入的伪终端（Node 24）上 Ctrl-C 退出 13：实现前在真实终端上实测，两问统一按 130 处理。
- 依赖：`@inquirer/select` 4.x 在 Node 22.0.0 上实测；不合用时停下，带替代方案回 owner，不自行换路线。

实现（2026-12-08）：
- 依赖 `@inquirer/select` `^4.4.2`（4.x 最新版）；整棵依赖树的 engines 都容 Node 22.0.0，在 22.0.0 上跑了新测试并在真实终端里走完一遍菜单。
- 实现前实测：main 的目录问答在真实终端（Rex 面板，Node 24）里 Ctrl-C 与 Ctrl-D 都退出 1（`Aborted with Ctrl+C`/`D`），不写文件；退出 13 只出现在注入的伪终端里。
- 新模块 `src/ask.mjs`：`initAnswers` 是写入前的整段流程，先拒绝（`-d` 与 `--mode`、`--docs` 同用，`--core`，`initRefusal`，`--mode` 不在三值之内，已给的 `--docs`），再在终端里只问旗标没给的那一问，非终端取缺省并各说一句（`-d` 不说）；`bin` 只调它，再调 `init`。`init` 多一个 `mode` 参数，非 direct 时 profile 写 `autonomy`，别的都不变。非 direct 的结束语不印“run: … check”，改印模式已写进 docaxioms.json、等 owner 的决定记下才生效、在此之前 check 失败，附 `onboard --guide` 的命令。
- 选择器：光标固定为 `>`，选定后折成 `Mode: <m>` 一行；解释每行不过 78 列。库在 Ctrl-C 时抛 `ExitPromptError`（退出 130），但输入流结束或 Ctrl-D 时不结束、一直等，所以调用侧监听 `end` 与 Ctrl-D，经 `AbortSignal` 停下（退出 1）。`TERM=dumb` 用编号列表加行输入，答错重问。第二问用 readline，Ctrl-C 130，Ctrl-D 或输入结束 1；输入结束时没按回车的半行不算答案。readline 只在同一个接口里把 `\r` 后 100ms 内的 `\n` 算作同一个行尾，第一问用 `\r` 选定后单独来的 `\n` 会被第二问当成空答案，所以两问共用一份按键记录，照同一规则跳过它（这时提示会再印一次）。
- 测试 `test/init-ask.test.mjs`（注入流，输出像 stdout 一样不被库的 `end()` 关掉）：提问顺序与折叠、默认值、移动时解释切换、回车返回值、`\r\n` 同块与分块、两问各自的 Ctrl-C、Ctrl-D 与输入结束、窄窗口与 resize、`TERM=dumb`（含答错重问、每行不过 80 列）、NO_COLOR（子进程，同一终端不设它时有颜色作对照）、写前拒绝时什么都不显示、旗标优先级、非终端不等输入；三种模式的落盘与 check（非 direct 在授权记下前因模式一项失败）、项目自己的决策表逐字保留、预检冲突与只读目录时什么都不写；CLI 的 `--mode`、结束语、`-d --mode`、`update --mode`。真实终端（Rex 面板，Node 24 与 22.0.0）上实测了菜单、移动、两问各自的 Ctrl-C 与 Ctrl-D、`TERM=dumb`。Windows 终端没有实测（本机没有）。
- AD-8 标 `partly superseded (what -d takes by AD-23)`，AD-23 记 `-d` 取 direct 与 `docs/`；`AGENTS.md` 那一条同步。README 的 init 说明与 USAGE 同步；模式的说明文字归 W17。
- 已知：Node 22.0.0 上 `check exits 1 when a check cannot run…` 一条测试失败，main 上同样失败，与本包无关。
- 第 1 轮复审两方都无 P1（[pi-w14-1.md](pi-w14-1.md)、[gemini-w14-1.md](gemini-w14-1.md)），循环停在这里。之后按原因改了：`TERM=dumb` 下行输入交给终端自己读（readline 不用终端模式，所以不出光标控制码；Ctrl-C 是信号，照样 130 并换行；Ctrl-D 结束输入，退出 1）（Gemini P2）；答案与输入结束在同一刻时答案算数，选择器的中止推迟到下一轮事件循环（Gemini P2）；测试不读本机的 `TERM`（`io.env`），`\r\n` 的测试用注入的时钟（`io.now`，另加一个 `\n` 晚到时算回车的对照），NO_COLOR 的子进程按显示的内容按键并清掉 `NODE_DISABLE_COLORS`，每条测试有时限、问答循环有上限（两方 P2、Pi P3）；resize 一条改名为“下一次绘制用新宽度”：库在 resize 时不重画，要等下一个键，记为已知边界（两方 P2）；`--core docs` 时缺省目录用不了，在提问前就拒绝（Pi P3）；菜单可循环（Pi P3）；“Always yours”照 mode-agreed 第 1 节补全，每行不过 76 列，`TERM=dumb` 每行短于 80（Pi P3）；“所有拒绝都在提问前”的注释写准（问答里打的目录由 `init` 在写之前查），README 的 `-d` 是跳过而不是回答（Pi P3）；补了 `TERM=dumb` 的 Ctrl-C 与输入结束、三种模式下旧决策逐字保留与 `autonomy`（Gemini P3、Pi P3）。新加与改写的测试中，覆盖这些改动的 4 条在第 1 轮的代码上失败。没改：Windows 的 Ctrl-Z（Gemini P2，未实测；规格只要求 Ctrl-C 与输入结束），记为未实测；非 direct 的结束语之后仍建议把 check 接进 verify 与 CI（Pi P3）：授权记下前它失败正是要的。owner 2026-12-08 定：这两条与 resize 不重画保留为已知边界，不改。

**W15 必问清单的单次打印与共同工具输出。**
- 模式生效时打印一次必问清单（mode-agreed 第 1 节；balanced 另含 balanced-agreed 第 1 节那条）：由 `onboard` 在模式生效的那一批打印，不建状态文件：当前值为非 direct 且授权有效，而基线下这个值没有生效（基线值不同；基线没有 profile，即首次接入，算没有生效；或基线没有收下这个值的有效授权行）。拿不到基线时判断不了，只出一行 note 指向必问清单（不每批打印整张清单），GUIDE 与输出文案照写。direct 不打印。测试：本批新增授权行、授权行早已在而本批才切值、基线值相同但基线缺有效授权行而本批补上、首次接入（基线没有 profile）、基线 profile 没有 `autonomy` 键而授权行已在基线、拿不到基线连续两批都只出 note、已生效后的下一批不再打印。
- garden 阈值 aid 与 `Garden:` 行：完整实现 principle-agreed 第 2 节第 4 条与 mode-agreed 第 4 节 garden 一条，三种模式都有（阈值 ≥10、≥3；没有 log、不在 git 或零提交时“提交数”一支降为 note；`Garden:` 行对应一次实际审计）。由谁跑按 principle-agreed 第 3 节。
- 新决定见于日志的 aid：principle-agreed 第 2 节第 7 条。
- 验收单第 5 行的工具输出：完整实现 mode-agreed 第 5 节第 3 条的两支（有基线 profile：pending ∪ N；没有：pending ∪ 当前 agent 名下生效的 recordedLines，注明没有比较基线），canonical 去重。
- 次序：排在 W17 之后合入（日志格式由 W17 写进 GUIDE）。

**W16 `onboard` 的建议段。** 接入链收尾第 4 项（迭代方案第一节），总次序要求与第 3 阶段同批；不影响退出码。实现（2026-12-12）：`onboard` 的结果多两项，都不进 `failing`。`suggestions`：从仓库推出、profile 里还没有的取值，以及要人看一眼的链接，每条一个 code；`enabled`：相对模板更严的设置，每项一行 `{ set, now }`（更低的上限与去掉的模板 `garden.exempt` 项为 `{ set, template, now }`），读不到时为 null。命令行在 note 之后、“owner to confirm”之前打印 `suggestions: N` 与 `enabled beyond the template, read only: N` 两段，为 0 也打印，`enabled` 未知时写 unknown；`enabled` 的每行前缀 `enabled: `，不是可以抄进 `docaxioms-allow` 块的行。`project()` 读不了时结果仍有 `suggestions: []`、`enabled: null` 与一行 note。每条建议有 `code`、`message`、`file`，链接的另有 `line`。推出的规则，只写这些，不再推测：
- `codeExtensions`：项目文件（不含 core、history 与被忽略的）里，扩展名在连线 aid 的常见源码表里、又没有被 `codeExtensions` 覆盖的，按扩展名列出与文件数，扩展名照文件的写法（检查按名字结尾原样比较，`.py` 读不到 `A.PY`）；不在表里的语言不建议。
- `commands`：只看根目录，npm 与 make 是两步。`package.json` 的 `scripts` 是非空对象、且没有规则以 `key: "scripts"` 读它时，建议 `{"prefix":"npm run","jsonFile":"package.json","key":"scripts"}`；`Makefile`、`makefile`、`GNUmakefile` 各自没有规则读时，各建议 `{"prefix":"make","makefile":…}`。先解析 `package.json`（已有规则读它也一样），解析不了时 npm 一步出 note、不建议，make 一步照常；合法 JSON 而没有 `scripts` 对象（含 `null`）不建议也不出 note。make 文件不读内容，文案只说没有规则读它的 make 目标。
- `pathPrefixes`：根目录下放着项目文件、名字不以 `.` 开头、不是 core 目录或装着它的文件夹、也没有前缀覆盖（前缀等于它、在它下面或在它上面）的文件夹。
- 比较基线：只认 git 记下的 `refs/remotes/origin/HEAD`（只去掉 git 输出末尾的换行）；它与当前基线不同时建议改成它。没有 origin/HEAD 或不在 git 里时不建议（基线类检查自己出 note）。profile 没有 `history` 时，文案另说这个角色还要 `dir`、`banner`、`erratum`。
- `entries`：根目录以外、`entries` 没有列出（按写法比）的现行 `AGENTS.md`，git 的记录与磁盘上文件夹里的名字都要是这个写法（大小写不对的由 `agent-file-name` 要求改名）；profile 写不了的路径（两端有空白、含反斜杠）不建议加，单列一条说要改文件夹名；文案写明改 `entries` 会列进待 owner 确认。
- 指向被替换路径的链接（A2）：被替换的文件还没退役时，现行文档里解析到它原路径的 Markdown 链接（不含图片）与 HTML 的 `href`、`src`（`init` 不改写 HTML 链接；HTML 的值先去掉首尾空白），链到文件夹的按它的 README 算；链接只按记录的原路径认是哪一对（退役的那对认出来就不报），不按磁盘上是不是同一个文件认：通过链接或另一种大小写到达被替换文件的链接不列（已知限制）；不看的模板也按路径认，模板路径后来改成指向别的文档的链接，不连累那份文档；每行每个路径报一次，按文件与行排序；文案用过去时说 `init` 把原文件改名成了什么，不说它现在在哪（它可能已不见或在读不到的归档里）；不看 `init` 放在被替换路径上的模板本身（模板互相链接是本意）、日志与决策表的旧行。这一对退役后不再报。
- “已启用的项目配置”（`relaxations.mjs` 的 `stricter`，`differences` 的另一面）：`codeExtensions`、`pathPrefixes` 新加的项；`commands`、`sections`、`codeToDocs`、`projectChecks` 里模板没有的规则；`evolutionary` 有非空的 `phrases` 且与模板不同、`research.openUntil` 有值且与模板不同；卡片上限低于模板；预算规则不是模板原样（`files` 与 `exempt` 当集合比，顺序、重复与空的 `exempt` 不算不同）、至少有一个上限、没有自己的豁免、共享模式上没有高于模板的上限；模板 `garden.exempt` 里有、profile 去掉的项（多审一份文档）。放宽的一面仍只在待 owner 确认。
每一步读的设置有无效的，这一步不建议，出一行 `not worked out` 的 note；需要替换记录而它未知时同样。用哪份模板：按校验后的 profile 判断，有效的 `init.docs` 在时只依赖它，不在（没写、`null` 或无效）时还依赖 `decisions.file` 与 `core.dir`。命令行把建议里的换行显示为 `\n`，一条建议只占一行。命令规则也按写法比路径。profile 没有 `core.dir` 时，要排除 core 的四步（扩展名、路径前缀、entries、链接）不建议，出 note。冲突的索引同一路径列多次，各步按路径去重。已知限制：路径前缀用 git 记录的文件夹写法，未提交的仅大小写改名会给出与磁盘不同的写法；没记 `init.docs` 时，不看的模板按推断的文件夹认（命令行已出推断的 note）；命令只认根目录的 npm 与 make；基线只认 origin/HEAD；扩展名只认表里的语言；被替换路径的链接只在退役前提醒。测试在 `test/suggestions.test.mjs`。第 1 轮（Pi 无 P1，codex 5 个 P1）的报告是 [pi-w16-1.md](pi-w16-1.md) 与 [codex-w16-1.md](codex-w16-1.md)，复审自此改为 Pi 与 codex。第 2 轮（Pi 无 P1，codex 2 个 P1）：[pi-w16-2.md](pi-w16-2.md)、[codex-w16-2.md](codex-w16-2.md)；Pi 第 4 条（同时写两种来源的命令规则）不改：profile 校验要求规则恰好一种来源，这种规则到不了这一步。第 3 轮（Pi 无 P1，codex 1 个 P1）：[pi-w16-3.md](pi-w16-3.md)、[codex-w16-3.md](codex-w16-3.md)；按磁盘身份认路径的问题第二次出现（第 2 轮的 pair、第 3 轮的模板），改为整步只按写法比，不再在这一步推断两条路径是不是同一个文件。第 4 轮（Pi 无 P1，codex 1 个 P1：profile 写不了的 entries 路径）：[pi-w16-4.md](pi-w16-4.md)、[codex-w16-4.md](codex-w16-4.md)。

**W17 `core/`、模板与接入指南（待决定第 10 项的一批，作为一条 owner 决定先定措辞）。**
- 5 处措辞：`templates/docs/decisions.md:3`、`templates/docs/README.md:3`、`core/GUIDE.md:29`、本仓库 `docs/decisions.md:3` 与表头；两张决策表的表头与分隔行补第 6 格。
- `core/GUIDE.md` 写进现有二级节（AD-18，禁词测试照过），至少含：By 列与 `autonomy` 三个值、进入与离开委托（含 GUIDE 里的 autonomy 允许行示例）、底线与它们在委托下的出路（底线 2、3 同批切回 direct）、委托要求项目在 git 里、没有远端时 gate 挡不住、撤回委托后放宽回到 pending 是预期、balanced 的三层边界（通用措辞，不提具体平台）、开工核对与交付清单、两段式状态、`Garden:` 行、AD-16 的新规则与保证范围（有基线时新增差异不能不登记通过、不追溯存量 pending、`By: owner` 是声明）。
- `core/GARDEN.md`：阈值、只读会话与披露、`Garden:` 行。
- `templates/AGENTS.md`：首段后的条件句（非 direct 的必问清单；balanced 另写架构级停下问人与放宽归人）；可选的 owner 背景行写在委托决定的落点节。
- `src/onboarding.md`：照 balanced-agreed 第 5 节“接入指南”一条；保留第一个 `docaxioms-allow` 例子块的位置与单行。
- AD-16 收尾：AD-16 标 `partly superseded (… by AD-20)`；迭代方案 `#confirmed` 那句只改收紧子句为“收紧到不宽于模板时不用”，另加两句：“非 direct 且有基线时，未登记的新差异让 check 失败”；“By 为 agent 的确认行，只在它引用的委托此刻有效、且该项不在底线之内时才算确认”（mode-agreed 第 2 节，写进落点节，不改 AD-16 的行）。其余子句不动；W11、W13 各有对应测试。
- 本仓库 `docaxioms.json` 不动；`package.json` 前进版本。

**W18 钩子。** 完整实现 mode-agreed 第 4 节钩子一条，适用 balanced 与 delegated（AD-20）。测试：正常安装；`.git/hooks` 下已有同名钩子、`.githooks` 下钩子已存在、`core.hooksPath` 已指向别处，三种情况都不动并在验收单第 3 行写明；direct 不装。

**W19 6 行验收单与两段式交付。** 完整实现 mode-agreed 第 5 节第 1 条（何时出、6 行各写什么、≤10 行不计第 5 行条目、无术语、写进日志当天并在对话给出）与第 6 节（交付不等于关闭、人说“不对”的三路、Not verified 积到 2–3 项问一句、沉默不算验收）；principle-agreed 第 3 节：6 行单只在非 direct，direct 下人当场实跑可一步验收，日常小维护不新增人的验收。收尾命令（deliver / accept）仍在依赖图第 5 步。

**W20 对照。** 完整实现 balanced-agreed 第 6 节对照一条与 principle-agreed 第 5 节“direct 重跑”。

## 4. 合入顺序
- 第 2 阶段：W1 → W2 → W3 → W4 → W5 → W6 → W7 → W8 → W9（串行：都改同一批文件）。
- 第 3 阶段：W10 → W11 → W12 → W13 → W14 → W16 → W17 → W15 → W18 → W19 → W20。W17 的措辞先作为一条 owner 决定定下；W15 在 W17 之后（依赖日志格式）。

## 5. 风险
- `@inquirer/select` 4.x 的依赖树与 Node 22.0.0：实测不合用时回 owner（W14）。
- Windows 终端的取消与重绘只能实测。
- 底线 6 的临时 GIT_DIR 判定在只读沙盒或 partial clone 下失败时，不排除任何路径（只会假红）。
- 本地无法证明作者（A6）：`By: owner` 与“owner 撤回”都是声明；控制点是远端的 `check --require-base` 与审阅。

## 6. 覆盖表
| 设计稿的节 | 工作包 |
|---|---|
| mode-agreed 第 0 节（钩子、发版：`autonomy` 键、By 列、`Garden:` 行） | W10、W1、W11、W15、W17、W18 |
| mode-agreed 第 1 节（角色、必问清单、单次打印） | W15、W17 |
| mode-agreed 第 2 节（模式、By 列、gate、撤回） | W10、W11、W12 |
| mode-agreed 第 3 节（有没有基线） | W2 |
| mode-agreed 第 3 节（底线 1–8、同批规则） | W7（效果 aid）、W12（禁令） |
| mode-agreed 第 3 节（不变量 A）与第 7 节的版本不降 | W5 |
| mode-agreed 第 4 节（钩子、`--require-base`、开工降级、garden） | W18、W8、W17、W15 |
| mode-agreed 第 5 节（验收单、onboard、第 5 行、治理报告） | W19、W11、W15、W4 |
| mode-agreed 第 6 节（两段式） | W19 |
| mode-agreed 第 7 节（排期） | 第 4 节 |
| mode-agreed 第 8 节（实现注） | W1、W2、W6、W7、W10、W11 |
| balanced-agreed 第 1 节（语义、三层、家务、owner 背景、验收单） | W10、W17、W19 |
| balanced-agreed 第 2 节（作用域、切换、归属、放宽权） | W11、W12 |
| balanced-agreed 第 0 节（5 项拍板） | 已被 principle-agreed 第 6 节取代，不实施 |
| balanced-agreed 第 3 节（N、`init.docs` 锁） | W6（检出）、W13（gate）、W12（锁）、W15（第 5 行） |
| balanced-agreed 第 4 节（底线 5 与新仓库） | W7、W12 |
| balanced-agreed 第 5 节（交互式 init） | W14、W17 |
| balanced-agreed 第 6 节（排期与对照） | 第 4 节、W20 |
| principle-agreed 第 1 节（分法；direct 不改退出行为、存量项目只多报告） | 全部工作包；W7、W15 的 direct 分支与测试 |
| principle-agreed 第 2 节第 1、2、5、6 条（规程） | W17、W19 |
| principle-agreed 第 2 节第 3、8、9 条 | W6 |
| principle-agreed 第 2 节第 4、7 条 | W15 |
| principle-agreed 第 2 节第 10 条 | W7 |
| principle-agreed 第 2 节第 11 条 | W4 |
| principle-agreed 第 2 节第 12 条 | W17、W18 |
| principle-agreed 第 3 节（B 类） | W11、W12、W13、W14、W15、W17、W18、W19 |
| principle-agreed 第 4 节（表头） | W1、W3、W17 |
| principle-agreed 第 5 节（排期） | 第 2、3、4 节、W20 |
| principle-agreed 第 6 节（拍板） | AD-20，不实施 |
| 迭代方案第一节接入链收尾第 4 项 | W16 |
| 迭代方案第六节 3b（决策表、日志、By 格不可改） | W3、W11 |
| 迭代方案第二节“其他小项”的治理报告 | W4 |
