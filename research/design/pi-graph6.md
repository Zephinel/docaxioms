已按仓库现文核对：`core/GUIDE.md`（29-31、54）、`docs/decisions.md`（AD-9 行、AD-11 行、AD-16 行，编号最大为 AD-16）、`src/pins.mjs`（57-58、84-95）、`src/check.mjs`（219-280、724、796-812、833-870）、`src/markdown.mjs`（113-133、333）、`src/imports.mjs`、`src/onboard.mjs`（58、64、176-199）、`src/onboarding.md`（66、77-80）、`templates/CLAUDE.md`、`docaxioms.json`。只读，未改任何文件。

## 全部同意

五条均同意。以下每条的“补句”是写进该条的措辞与边界，不改结论。

### S1（R2，采纳 Pi）同意

核实：`src/pins.mjs:57-58` 的 `splitSourceLines` 把 `\r\n` 读作 `\n`，`hashSourceSlice`（84-95）用归一化后的文本算摘要——代码 pin 今天就是按 LF 读的。`docs/decisions.md:14` 的 AD-9 原文确为“……history comparison, sizes and research status read CRLF as LF, and nothing else is normalised”，与已发布行为不符。`core/GUIDE.md:54` 已写“In a project's own documents, CRLF and LF line endings read the same: changing only them changes no record and no size”，代码 pin 正是“行尾变了摘不变”，所以是 AD-9 一行漏记，不是 GUIDE 要改。`docs/decisions.md:16` 的 AD-11 写“anchor pins stay with the second batch”，锚点 pin 在代码里还不存在（全仓 grep `anchor` 无 pin 路径），所以“先决策，后代码”成立，新决策可先于实现。

须写进本条的两句：

1. 新决策编号接着 AD-16 往下取（`docs/decisions.md:21` 已是 AD-16），且照 AD-16 的先例在“问什么”格写明它补的是哪一条、哪一天settled 的话。
2. AD-9 只改状态格、正文一字不动：状态取 `partly superseded (pin digests read LF by <new id>)`，这是 `core/GUIDE.md:29-31`“set its status… leave the rest of the old row as it is”明确放行的唯一改法，也正是 R6 那道门禁的唯一出口。

### S2（R5，采纳 agy）同意

核实：`src/check.mjs:833-834` 的 `codeToDocs` 是 `level: "aid"`，粗边进环检测只会造假环，排除正确。反向边的存在也核实了：`src/check.mjs:739` 要求落点段落文本里出现决策 ID（`new RegExp(\\b${name}\\b)`），所以落点若链接回 `decisions.md`，就是一条真实的反向链接边——不排除它，任何“决策→落点”都会两节点成环。

须写进本条的两句：

1. 加上“边只在已有的 pin 上成立”：今天 pin 只有“文档→被 pin 的代码文件”这一种（`src/pins.mjs` 无锚点分支），所以这道检测在锚点 pin 落地前恒空，不能靠它验收；按 R8，它必须自带一个种子故障（两条互 pin 的文档），并且第一次真跑在真实项目上之后才谈合入。
2. 生成物输入这类边在本仓库没有生产者（R7 已核：`bin/docaxioms.mjs` 六个分支都不写文件），所以这类边同样只能靠种子故障证明，不能只写进说明。

### S3（R6，采纳 Pi）同意

核实：`decisionRows`（`src/check.mjs:219-280`）返回 `{ number, name, line, status, landing, landingTargets }`，第 2、3 格正文不在返回值里（252 行只取 `cells[4]`），照现文写防改写谓词确实看不见该看的东西。状态白名单在 `src/check.mjs:724`，放行状态演进不会成为任意文本的出口。基准写法在 `src/check.mjs:796-812`：`resolveBase(p.root, base)` + `git show ${base}:./${file}`，`withoutLinkTargets(toLf(text)).replace(/\n+$/, "")` 正是“去首尾空白和链接目标”。

须写进本条的三句：

1. 明确只比“问什么”和“决定什么”两格，第 1 格只当键；第 4 格按白名单放行，第 5 格（落点）自由改。否则“去链接目标”会把落点格一起放过，而落点之外还可能藏着改写。
2. 基准里有一行、现在没有的行，判 FAIL（AD-12 不删行、不复用号）；现在新加的行不判。这一条 S3 没写，而它才是防改写的主用例。
3. 取不到基准（无 git、无提交、`base` 缺失、或该文件在基准里不存在）时只记 note、不报 findings，照 `resolveBase` 的 `degraded` 写法；本仓库 `docaxioms.json` 没有 `history` 键，`resolveBase` 默认取 `origin/main` 再退到 HEAD，这条降级路径一定会走到，须真跑一次确认。

### S4（R9 (a)，采纳 Pi）同意

核实：范围收到“根目录的 CLAUDE.md”后，Pi 第三轮反对的误杀没了——子目录的 `@../AGENTS.md` 按 S5 判，`src/onboard.mjs:58-64` 的 `resolveImport` 从导入方文件所在目录解析，`sub/CLAUDE.md` 的 `../AGENTS.md` 落到根入口，存在即无错。符号链接分支今天已实现：`src/onboard.mjs:184` 是 `actual(p, root) === entry` 时整段跳过（桥接文件即入口），与 S4 第一支一致。`templates/CLAUDE.md` 全文只有一行 `@AGENTS.md`，与 S4 的形状一致。

须写进本条的三句：

1. “其中一行按磁盘大小写解析到根入口文件”要写成**直接的那一行**。今天 `src/onboard.mjs:186` 是 `loaded(p, root).files.has(entry)`，`loaded` 会递归跟到 5 层（`LOADED_DEPTH`），所以“`@docs/x.md`，而 `docs/x.md` 又 `@../AGENTS.md`”今天算通过。按 S4 应改为直判，这是收紧，须在条文里写明，否则实现会照旧递归。
2. “每个非空行都是 `@路径`”会新判一批今天通过的根桥接：带 `# CLAUDE.md` 标题或一句注释的桥接文件。这是 M3 的薄桥接该有的结论，不是误报，但必须同时改 `src/onboarding.md:78`（现文只说“imports it with a line that is only `@AGENTS.md`”，没说“别的行都不许有”），并在报错文案里给出改法，否则文档与门禁两张嘴。
3. 根桥接的 `@` 行只由 S4 报一次错，目标层面仍交 S5 的四类错（不存在、越出项目、过渡文件、在 history），不要两边各报一条同一行。另外“至少一行”要显式要求，否则空的 CLAUDE.md 在“每个非空行都是”下真空为真。

### S5（R9 (b)(c)，合并两边）同意

核实三条，都对得上：

1. 一次扫描、含入口文件和子目录 CLAUDE.md：这是把 `src/onboard.mjs:181-199` 今天只对 `bridges`（各层 CLAUDE.md）做的四类判定扩到全部现行文档，码值也是现成的——`import-missing` / `import-outside` / `import-history` / `import-transition`，过渡集合是 `src/onboard.mjs:190` 的 `replaced.filter(state === "here")`，封闭。
2. “以 .md 结尾的”这条限定就是今天的 `/\.md$/i.test(written)`（`src/onboard.mjs:64`）：不以 .md 结尾又指不到文件的 `@词` 当名字或包放过，`@scope/pkg` 因此不会误报。
3. 清代码这件事今天有现成正确实现：`src/imports.mjs` 的 `importSites` 走 marked 词法，`if (token.type === "code" || token.type === "codespan") continue`，缩进代码块也是 `code` 节点，一并跳过。而 Pi 第三轮点的 `md.withoutCode`（`src/markdown.mjs:113-133`）的 `fencedRanges` 要求切片以 ``` / ~~~ 开头，缩进代码块整段留下——所以条文该指向 `importSites`，而不是“清空后再正则”，两者的结果对 `@路径` 等价，但前者已有测试覆盖。

须写进本条的四处：

1. “除 CLAUDE.md 桥接行之外”这句现在是歧义句：它既像“不扫 CLAUDE.md”，又在括号里写“含子目录的 CLAUDE.md”。改成一句话指明排除粒度：**只跳过根 CLAUDE.md 里已由 S4 判过的导入行**，其他行、其他文件（含各层 AGENTS.md 与子目录 CLAUDE.md）全扫，同一行不判两次。另 `src/onboard.mjs:224` 的 `archiveFailures` 已经把 CLAUDE.md 的导入交给桥接判定，扩扫后要保留这个跳过，否则同一条 import 会同时报 `import-*` 和 `archive-linked`。
2. 家目录与绝对路径要给一句话。今天 `src/onboard.mjs:58` 是 `if (written.startsWith("~")) return undefined`，所以 `@~/notes.md` 直接消失，连 `.md` 都拦不住；S5 的四类错里没有它。要么归到“越出项目”，要么明写“以 `~` 起的行不判”，不能留空档。
3. 入口文件的 FAIL 要说清“即使目标是现行文件”。这正是 S5 与 (c) 的区别所在：`AGENTS.md` 里 `@docs/plan.md` 解析成功也报 FAIL，要求改成普通链接按需读；根和每个子目录的 `AGENTS.md` 一样。核过一条现实冲突：`src/onboarding.md:66` 要求 onboarding 中从 `AGENTS.md` 的 **Read first** 列表里删掉 `@` 行，这样的列表项正落在“行首或空白后的 `@路径`”上——两处是同一个结论（该删），但 `onboarding.md` §5 要把这条明写，否则读文档的人不知道谁在拦。
4. core 里写这条边界时不点名任何产品：`core/GUIDE.md:54` 那一带只讲“入口文件不装载文档，只链接”，`@` 与 CLAUDE.md 的写法留在 `src/onboarding.md` §5（AD-15 已核）。

结论：五条全部同意——S1 另立新决策、AD-9 只改状态（`partly superseded (pin digests read LF by <new id>)`）、编号取 AD-17，因代码 pin 摘要今天已按 LF 读（`src/pins.mjs:57-58`）而 AD-9 的“nothing else is normalised”是漏记；S2 环只在有向传播子图里算（`codeToDocs` 已核为 `level: "aid"`），但锚点 pin 与生成物输入在本仓库都还没有生产者，须各配一个种子故障才算验证；S3 须扩 `decisionRows` 返回值（`src/check.mjs:219-280` 确无第 2、3 格）并补齐三处：只比中间两格、基准确有今无的行判 FAIL、取不到基准只记 note；S4 的“一行”要写成直接那一行（今天 `loaded()` 递归 5 层会放行），并同步改 `src/onboarding.md:78` 说明桥接文件只放导入行；S5 的“除桥接行之外”须改写成“只跳过根 CLAUDE.md 已由 S4 判过的行”，判错复用现成的 `importSites`（跳 `code` 与 `codespan`，缩进代码也在内）与四个码值，另补 `~` 路径的归属、入口文件即使指向现行文件也 FAIL、以及 core 不点名产品（AD-15）。
