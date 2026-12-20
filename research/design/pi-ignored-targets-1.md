# pi：缺陷 13、30 方案第 1 轮

已读：`AGENTS.md`、`research/迭代方案.md` 第三、四节、`src/check.mjs`、`src/pins.mjs`、`src/manage.mjs`、`src/git.mjs`、`src/retire.mjs`、`src/view.mjs`、`src/floors.mjs`、`src/baseline.mjs`、`src/onboard.mjs`、`templates/docaxioms.json`、`core/GUIDE.md`、`core/AXIOMS.lock.md` 及相关测试片段。

## 1. 逐点判断

### 缺陷 13

**13.1 判断放在 `project()`：同意，但需补三处边界。**

- 位置对。只有 `project()` 同时有磁盘视图（`has`/`isFile`）和原始 git 列表（现有 `listed = list("--cached", "--others", "--exclude-standard")`）。不要改 `p.has` 本身；新增一个独立谓词，例如 `inCheckout(path)` 或 `notInCheckout(path)`，返回三态：在 checkout 里 / 不在（可区分“被忽略”或“空文件夹”或“嵌套仓库”）/ 不判断。`p.all` 会再过滤 `profile.ignore`，所以原始 `listed` 要和 `all` 分开保存。
- 判据用原始列表本身是对的，比 `git check-ignore <target>` 正确：能覆盖“文件夹本身没被匹配但所有内容都被忽略”、否定规则、全局 `core.excludesFile`、嵌套 `.gitignore`。对文件夹要按“路径本身或任意 `path + "/"` 前缀的条目”判断。
- **不能只信 `notOwnFile`**。它为了 base 比较，会把链接目录下的文件、大小写不同的文件都判成“非自有”，与这里的 checkout 语义不同。
- **符号链接要分两种**：
  - 路径中间经过链接目录，如 `alias/sub/f`（`alias -> real`）：只查真实路径会漏掉 `alias` 自己可能是未跟踪/被忽略的符号链接；clean checkout 里链接本身不存在，目标仍然断。应先确认每个链接前缀本身在 checkout 中，再把余下部分解析到真实路径检查。
  - 链接目标本身是符号链接：不要把最后一段解析掉；跟踪的是链接条目本身。
- **空文件夹**：git 不跟踪空目录。磁盘上的普通空文件夹会被这个谓词判成“clean checkout 没有它”，但并没有被 `.gitignore` 忽略。报告消息不能一律说“git ignores it”，否则事实错误。建议代码/消息用“clean checkout 不包含它”，并只在能区分时说明原因（被忽略 / 空文件夹没有条目 / 嵌套仓库）。
- **嵌套仓库不是 submodule**：不能当成“未跟踪的工作中文件”。父仓库的 clean checkout 不含它里面的文件；应报告不在 checkout 中，或至少明确测试并决定。不能简单沿用“submodule 不判断”。
- **大小写不敏感磁盘**：除了把链接写法解析到真实路径，还要处理 index 里拼写与磁盘拼写只差大小写的情况（`core.ignorecase`）。否则 `listed` 有 `Docs/x.md`、磁盘真实路径是 `docs/x.md` 时会误报被忽略。
- **git 读不完整（A6）**：`list` 已收集 `places`；谓词对落在 `gapOver(places, path)` 范围内的路径要返回“不判断”，不能因为列表里没有就报 finding。现有 `missed` note 仍保留。
- **skip-worktree / sparse checkout**：`--cached` 仍列出 skip-worktree 条目，所以“干净完整 checkout 有它”判断正确；磁盘上不存在的文件今天已由 `has` 报缺失，不是本方案新增回归。不要用 `--no-skip-worktree` 之类改动。
- **staged deletion**：`git rm --cached` 后磁盘若仍有被忽略文件，`--cached` 无、`--others` 无 → 判不在 checkout，正确；若磁盘文件未被忽略，`--others` 有，按“未跟踪但未忽略的工作中文件算存在”处理，本地过、CI 失败，与草案策略一致。
- **项目在仓库子目录**：现有 `ls-files` 调用在 `project()` 已被当作项目相对路径使用，并有子目录测试；沿用同一 `listed` 即可。项目目录本身被上层仓库忽略时 `inGitRepo` 为 false，不判断，保持今天行为。

**13.2 读者：同意，但要按读者区分级别和消息。**

- 链接：`link-ignored`，gate。
- landing：`landing-ignored`，gate；放在 `inHistory` 之后、`!p.has(file)` 之前或紧邻处。
- pin：`judgePin` 在 `p.isFile` 之后、取内容之前加新状态；`pinMessage` 和 `syncPins` 要处理它，不能当可刷新状态。注意 anchor pin 到被忽略文档时，`inspectAnchor` → `p.documentStatus` → `leftOut` 可能已经返回 `pin-not-current`；要确认消息和级别一致，不要只测整文件 pin。
- 两个路径读者：见下面 (i)，建议只把“被忽略但磁盘存在”作为 **aid**。
- 消息里要能说明是“在磁盘存在但 clean checkout 没有”；`git check-ignore -v <path>` 可作为提示。真正不存在仍保留 `link-missing` / `path-missing` / `pin-missing` / `landing-missing`。

**13.3 级别：链接、landing、pin 是 gate；两个路径检查和代码提及改为 aid。**

- 链接、landing、pin 是“导航/依赖目标属于项目”的断言；clean clone 没有就是断言不成立。普通 CI 今天已经对同一引用失败，gate 不会引入新的 CI 失败；只有 CI 在检查前生成被忽略文件时才会新挡住，而那类目标本来就不该作为链接/pin/landing 目标。
- 但 `paths named in current documents exist` 和 `documents named in code exist` 的断言不同：文档可以真实地说“构建写出 `dist/app.js`”，代码注释/字符串也可以真实地写生成物路径。这个谓词对“描述性路径”并不精确，按 M2 应作 aid，而不是 gate（见 (i)）。

**13.4 不改 `p.has` 及其它读者：基本同意。**

- `gone-path-exists`、`logFiles` 的字面名称判断、`recordedIn` 的 `present`、`notOwnFile` 确实需要磁盘/原始列表语义，不能改。
- 但 `mappedChanges` 里 `p.has(doc)` 仍是磁盘存在：一个被 git 忽略的 `codeToDocs` 文档本地会走“未变化”，clone 会 `mapped-doc-missing`。建议要么让这个读者也用新谓词，要么把它记为已知剩余分歧。
- `retire` 不改可接受；它自己的 view 对被 git 忽略的目标本来就判不存在，和新谓词对“被忽略”一致。

### 缺陷 30

**30.1 写入前统一问 `git check-ignore`：同意，注意三点。**

- 要检查的是“实际会 CREATE 的路径集合”，不能直接拿现有 `targets` 全查：`targets` 包含 `plan` 里所有模板目标，其中已有且保留的 `docs/decisions.md`、`docs/log.md`、`docs/history/README.md` 不会被写，不能误拒。正确集合应是：
  - `templates.map(({ to }) => to)`（已含被 rename 顶替的原名）；
  - `CORE().map(name => `${dir}/${name}`)`；
  - `${dir}/${ATTRIBUTES_FILE}`；
  - `"docaxioms.json"`；
  - 每个 rename 的 `from` 和 `to`（`renames` 的 key/value）。
  去重后用一次 `git check-ignore --stdin -z`。
- 只在 `inGitRepo(project)` 时查；不在 git 仓库、或项目在被父仓库忽略的目录里时按现有语义不做（与 13 的“不判断”一致）。
- 继续保持现有 `git check-ignore` 默认的 index-aware 行为，不要贸然加 `--no-index`：对 rename 的 `from`，若它本来已被跟踪，即使 `.gitignore` 匹配也会继续留在 index，模板写回同路径仍会被提交；加 `--no-index` 会把它误拒。`to` 是新路径，默认检查能正确发现被忽略。
- `git` 读取 `.gitignore` 失败或输出 warning 时要在写前停止（A6），不要当“没有忽略”。现有 `toRename` 里的逐路径检查删除，由这一处统一做。
- `change.rewrite` 的临时文件 `*.pid.tmp` 是瞬时文件，不算 init 的产物，不用查；所有创建目录最终都有创建文件在上面的，查文件已覆盖空目录不跟踪的问题。

**30.2 消息：同意，补两点。**

- 列少量路径 + `(+N more)`，按稳定顺序排序。
- 说明 `git check-ignore -v <path>` 能显示规则，规则可能来自机器级 exclude。
- `--docs` / `--core` 只对“规则按文件夹名忽略”的情况有帮助；`docaxioms.json`、`AGENTS.md`、`CLAUDE.md`、`CURRENT.md`、`*.lock.md` 这类规则换目录无用，消息不要只说“换个文件夹”。

**30.3 不加 override，`update` 不改：同意。**

- `update` 确实可能遇到同样的新 `.gitignore` 规则问题，但不在本次范围；作为已知残留记下即可，不要顺手扩大。

## 2. 关键问题

### (i) 反引号路径和代码提及

建议：**两者的“磁盘存在但 git 不忽略”情况都作为 aid 加入，链接/landing/pin 才是 gate。**

理由：

- “`build` 生成 `dist/app.js`”是诚实的描述；代码里写生成物路径 `docs/generated/<name>.md` 也常见。门禁会把合法描述挡住，属于 A7 的误报。
- 今天被忽略的路径在干净 clone 里本来就会失败；aid 能报告“本地过、clone 断”的隐患，但不阻断构建产物/生成文档项目。
- 现有 exemption 没有适合“单个生成路径”的：
  - `pathExempt` 是整份文档 exempt，粗且是受治理的放宽；
  - `codeDocExempt` 是整份代码文件 exempt；
  - `gonePaths` 不行：文件在磁盘存在会让 `gone-path-exists` 直接失败；
  - `pathPrefixes` 只能按前缀整块缩小，无法从 `docs/` 中单独放过 `docs/generated/`；
  - 今天可行的规避只有不写反引号里的完整路径、或者写成占位形式（`<name>`、`…`、`...`，会被现有 regex 跳过），或者把生成物放到不在 `pathPrefixes` 的目录。作为 aid 就不需要这些绕法。
- 代码提及还受 `pathsInCode` 现有范围限制：它只匹配 `p.all` 中存在文档目录下的 `.md`，且模板默认无 `codeExtensions`；保持这个范围即可。

### (ii) gate 还是 aid；CI 中的 `node_modules` 与生成文档

- 链接、landing、pin：gate。理由同上：这些是对仓库内目标的硬依赖；clean checkout 没有就不成立。
- 两个路径检查、代码提及：aid（只对“在磁盘但不在 checkout”这一新发现，不改变原有 `path-missing`/`named-doc-missing` gate）。
- `node_modules` / 生成文档：不需要 CI 探测或新设置。CI 在检查前生成被忽略文件时，链接/landing/pin 会失败，这是有意的——那些文件不属于干净 checkout；如果生成文档要作为现行文档被检查和链接，应提交它，或者用 aid 的路径提及而不是链接。被跟踪的生成文件在 `--cached` 中，仍会通过。

### (iii) 事实位置与各读者是否出现两种答案

位置对：`project()` 是唯一同时掌握磁盘视图和 git 原始列表的地方，`view.mjs` 的 `documentView` 从 `project()` 接收 `files`，不用分散到各检查。

读者核查：

- `onboard`：直接调用 `check`，新 gate 自动进入 `failing`，不会出现“check 失败但 onboard 通过”的门禁分歧。但 `onboard` 自己的 `resolveImport` / `fileAt`、`entryFailures` 等仍用磁盘存在性；被 git 忽略的普通 `@` 导入仍可能被 `onboard` 视为存在。这是已有缺口，不在本次 `p.has` 清单里，若要求所有读者一致应另记或纳入同一谓词。
- `retire`：它自己的 view 从 index + 非忽略 `others` 构造；被 git 忽略的目标在它看来本来就不存在，和新谓词对“被忽略”一致。它对被 `profile.ignore` 忽略但被 git 跟踪的文件会判不存在，而新谓词判“在 checkout 中”，这是既有差异（本次不改）。
- `impact`、`garden`：不直接用 `p.has` 判链接目标存在，使用 `p.currentDocs` / `p.all` / pins；被忽略文件本来不在 `currentDocs`，没有新的相反答案。
- `floors`：`protectedRead`/`unreadMarkdown` 用 `p.all`、磁盘遍历和 `baseGitignore` 的 scratch 仓库判断“文档是否被隐藏”，回答的是“基线之后是否被忽略”，不是“当前 clean checkout 是否有链接目标”。当前 `p.all` 也用 `--exclude-standard`，方向一致；基线部分刻意排除机器级全局 exclude，语义不同但不矛盾。
- base 比较：`baseline.has` 是“base commit 的树里是否有这个文件”，不是当前工作树 clean checkout；新加的未跟踪文件在 base 中不存在是正常历史比较，不是两种答案。
- 额外发现的 `p.has` 读者：`mappedChanges` 用 `p.has(doc)` 判断 `codeToDocs` 文档；建议同步或记录为剩余分歧。

### (iv) 原始列表够不够

够作主判据，但必须加上面这些显式规则：

- skip-worktree / sparse checkout：`--cached` 保留条目，完整 clean checkout 有它；磁盘缺失的既有报错不变。
- staged deletion：`--cached` 移除；磁盘剩余未忽略文件按未跟踪 WIP 算存在，符合草案“WIP 算存在”，但 staged deletion 单独提交时 clone 会断，这是既定策略。
- 嵌套仓库不是 submodule：不能当未跟踪 WIP；必须检测并报告不在 checkout（或明确不判断并测试），不能只依赖 `--others` 的行为。
- 项目在仓库子目录：沿用现有 `ls-files` 相对项目根的输出即可；项目目录本身被父仓库忽略时不判断。
- 空文件夹：原始列表无条目 → 判 clean checkout 没有；行为正确，但消息不要误说“被忽略”。
- 另需：符号链接前缀与最终符号链接、大小写不敏感磁盘的 index 拼写、git 读不完整的 gap、`checkout` 里被 `profile.ignore` 忽略但已跟踪文件（原始列表有，所以算存在）。

### (v) init 其它写入与故意忽略 `CLAUDE.md`

- 其它写入：`templates` 创建文件、core 全部文件、core `.gitattributes`、`docaxioms.json`、rename 的 `from` 与 `to` 已覆盖；`folders()` 创建的目录都伴随上述文件；临时 `.pid.tmp` 无需检查。`update` 写 core/`docaxioms.json` 的同类问题不在本计划内，记残留。
- 故意忽略 `CLAUDE.md`：仍然应当拒绝，保持“init 写出的每个文件都能被版本控制带走”一条规则，不加 override，也不按“是否可选”做特例。拒绝前什么也不写；消息里告诉用户根文件/扩展名规则不能靠 `--docs`/`--core` 绕过，只能改忽略规则。若项目确实不用 Claude，可以先去掉规则运行 init，再删除 `CLAUDE.md` 并恢复规则；或者接受这一摩擦。不要静默跳过创建，否则 init 的结果随 ignore 状态变化且不再一份契约。

## 3. 必须新写、在今天的代码上会失败的测试

1. 缺陷 13 本地干净 clone 一致性：
   - `.gitignore = build/` + `*.local.md`，磁盘存在 `build/out.md`、`build/`（含只忽略内容的规则 `build/*` 也测）、`docs/x.local.md`；文档链接 `build/out.md`、`build/`、`build/out.md#part`、反引号 `docs/x.local.md`；期望 `link-ignored` / `path-ignored`（按决定断言 aid 有 finding 或 gate 失败）。今天本地全过，因此测试失败。
   - pin 到 `build/out.md`（整文件与 anchor 两种）期望 `pin-ignored`/一致 gate 失败；今天本地过。
   - decision landing 到被忽略文档期望 `landing-ignored` gate；今天本地过。
   - 代码注释/字符串提及被忽略 `docs/...` 文档期望 `named-doc-ignored` finding（aid 时也断言有 finding，不是只看 exit 0）；今天无 finding。
   - 嵌套仓库不是 submodule 的路径测试：期望失败或按决定不判断，但先证明今天会本地通过/行为；若决定失败，必须会失败。
2. 缺陷 30 init 拒绝：
   - 对 `.gitignore` 六种规则 `docs/`、`docs/history/`、`docaxioms/`、`*.lock.md`、`docaxioms.json`、`CLAUDE.md` 分别运行 `init`，断言抛错（消息含被忽略路径、计数/`git check-ignore -v` 提示），并且文件和目录快照完全不变；今天均成功，测试失败。
   - 多个被忽略路径时消息只列少数并报告余下数量。
   - 规则只匹配已有文件而不匹配创建文件时（例如已有被忽略的 `docs/log.md`、只导入 `AGENTS.md` 的 `CLAUDE.md`）不拒绝。
   - 项目在父仓库子目录且父 `.gitignore` 匹配创建路径时拒绝；不在 git 仓库时不查。
3. 级别断言：链接、landing、pin 的 ignored 发现导致失败；两个路径检查的 ignored 发现以 aid 出现在结果中但不改变退出码（若 owner 最终选择 gate，则改为断言失败）。

## 4. 必须保持通过的对照

- 已有 `toRename` 的 `*.project.md` / 未跟踪且被忽略的 `CLAUDE.md` 等拒绝用例；`init` 失败时零写入；现有 `update` 测试。
- 普通创建路径：无忽略、`.gitignore = build/` 且无目标命中、已有文件不被重写时不问、一切 rename 正常。
- 缺陷 13 正向：被跟踪文件、未跟踪未忽略的新文件、否定规则 `build/` + `!build/out.md`、路径经过已跟踪的符号链接目录、真实 submodule 内/上路径不误报、非 git 仓库、项目在父仓库忽略目录、git 读取失败只报 note 不出 ignored finding。
- 现有 `link-missing` / `path-missing` / `pin-missing` / `landing-missing` 对真正不存在文件的断言不变；`gonePaths` 语义不变；`floors` 的 `.gitignore` 基线测试、`retire` 的引用配对测试、`onboard` 通过检查传播的测试不变。
- 仓库自身：`core/GUIDE.md` 改动后 AD-2/3/4 禁用词测试（“version control” 已在 GUIDE 使用，不能写工具名）、AD-18 GUIDE 第二级标题链接、AD-7 gate 列表、核心 LF/字节测试、`npm run check`。

## 5. 对 owner 决定的建议

- a) 13：链接、landing、pin 为 gate；两个路径检查与代码提及为 **aid**，不要一刀切全 gate（否则普通构建输出描述会误报，且没有合适的逐路径豁免）。
- b) GUIDE 链接一句：同意加“链接指向 clean checkout 里存在的文件或文件夹（文件夹指其下至少有一个 checkout 中的文件）”；core 只能写“version control”，不能写工具名。
- c) 30：`init` 在写前统一拒绝，不加 override；消息说明根路径规则与 `--docs/--core` 的差别。
- d) 决策行：同意记录，并在行中明确链接/landing/pin 的 clean-checkout gate、路径 checks 的 aid、init 拒绝及 `update` 未改的边界。

最后一行：**AGREE WITH CHANGES**（主要改动：13 的两条路径检查/代码提及降为 aid；13.1 补符号链接条目、空文件夹消息、嵌套仓库、大小写、gap 处理；13.2 pin 的 anchor 状态与消息一致；30.1 只检查实际创建集合且保持 index-aware `check-ignore`，消息补根路径规则）。

已核对上述文件和测试片段；未运行代码、测试或 git 命令（遵守只读要求），未能实测嵌套仓库下 `ls-files --others` 的具体输出、大小写不敏感文件系统中 index 拼写差异、以及 `check-ignore` 对不存在路径的实机行为，以上由代码阅读与现有测试推断。
