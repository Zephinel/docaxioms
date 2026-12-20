# pi：缺陷 32 第 1 轮（草稿 1）

1. 逐条意见
- 1 同意。补两点：`project()` 的 `walk` 有自己第二套 `ignored` 集合（`check.mjs:259,265`），必须删掉、统一走同一个 `ignoredPath`，目录命中要先剪枝；`ignoredBy` 可缓存目录判定，避免大目录逐文件重跑 picomatch。固定 `.git`、`node_modules` 可在同一个 matcher 里加入 `**/.git`、`**/node_modules`（或独立固定判断），不要又被用户条目影响。
- 2 同意。要给 `ignore` 一个新 kind（不能直接改 `files`，`entries` 还在用），校验取 `isPath(v) && !v.startsWith("!")`，保留拒 `\`、前导/尾随 `/`、`.`/`..`。新 kind 必须加入 `governance.mjs` 的 `NAMES`，否则治理报告把它当标量而非集合。若保持拒 `\`，字面 `[`、`*`、`?` 用字符类写（如 `app/[[]id]`），不用新增转义语法。
- 3 同意。字面项走 `:(exclude,literal)${name}`（根路径，如 `build` 不能再用 `**/build`）；固定名仍 `:(exclude,glob)**/.git`、`**/node_modules`；含任一 glob 元字符（至少 `* ? [ ] { } ( )`，若允许 `\` 也算）的项不生成 pathspec，交给结果过滤。代价：glob 项下若有巨大目录，`retire` 的 `git ls-files --others`/`status` 会先列出再过滤，慢；普通项目可接受，已知限制即可。
- 4(a) 同意，但 `update` 现在在 `!entries.length` 时提前 `return`，通知必须放提前返回之前；另外要提示“旧字面、今成 glob”的既有项（如 `app/[id]`、`build/**`、`*.md`）：昨天它们几乎不匹配，今天可能突然隐藏文档，这是变安静。检测“更深也匹配”用项目实际文件列表（git 列表或 walk），不要只按名字猜；`update` 只打印不改。
- 4(b) 选 B，但只改 `readBaseline` 一处，并用独立的“首次生效版本”常量（如 `0.1.0-alpha.3`，不能直接用 main 上的 `package.json` 版本，否则测试不触发）。转换必须保留旧字面义：无 `/` 的项 → `**/${escapeGlob(entry)}`，有 `/` 的项 → `${escapeGlob(entry)}`（旧代码只按字面前缀比，`app/[id]` 也要转义）；不只换 `build`。base 无 `core.version` 或非法时无法判定，建议按新义不转换（宁可大声失败，不能悄悄少查）。治理报告 `from` 会显示转义后的 `**/build`，与 base 原文不同，这是 B 的代价。
- 5 同意。`onboarding.md` 43-47 要写清“从根解释的 glob、目录命中含其下全部、字面 glob 字符用 `[[]` 这类写法”；GUIDE 行和一条决定行同上。

2. 问题
(i) 4(b) 在 A（不特判）下，项目是真卡死，而且不只是非 direct：
- `current-doc-unread`（`check.mjs:1326`，**所有模式都是 gate**）：base `["build"]` 按新义只隐藏根 `build`，所以 `docs/build/guide.md` 算 base 的当前文档；现在 `["**/build"]` 把它隐藏，直接 `current-doc-unread` 失败。决定行、owner 退出模式都清不掉，只有放回或错误地退役进 history。
- direct：`protected-ignored`、`code-ignored`、`difference-unrecorded`、`md-unread` 都只是 aid，只有上面的 `current-doc-unread` 使 exit 1。
- balanced/delegated：除 `current-doc-unread`，floor 6 `protected-ignored` 是 gate；floor 8 `code-ignored` 在 `docs/build/*.js` 这类 base code 文件上失败；N `difference-unrecorded` 因新行 `{"set":"ignore","now":"**/build"}` 失败（owner 新决定行能清 N，清不掉 `current-doc-unread`/floor 6）；`md-unread` 仍只是 aid（不可达的 `tools/build/x.md` 会报）；agent 记录该行时还触发 `same-batch-relaxed`。
- B，base `core.version` 旧：`readBaseline` 把 base 解释成 `**/build`；`baseDocuments` 排除 `docs/build/guide.md`，`current-doc-unread` 过；floor 6 视为 base 已隐藏，`protected-ignored`/`md-unread` 过；floor 8 `wasIgnored` 为真，`code-ignored` 过；N 的 before 已是 `**/build`，`difference-unrecorded` 过；治理报告不再列 ignore 改动。
- base 无 `core.version`：B 无法判断；按新义则等同 A（仍卡死），按旧义则新项目手删版本的 base 可能漏报新隐藏文档，建议按新义并接受大声卡住，或至少打印一句说明。
(ii) `app/[id]` 现在是 glob：匹配 `app/i` 或 `app/d`，**不**匹配字面目录 `app/[id]`。要隐藏字面目录写 `app/[[]id]`；保持校验拒反斜杠时就用字符类。要测试两种：`app/[[]id]` 隐藏字面目录（今天不隐藏），`app/[id]` 匹配 `app/i` 而不隐藏 `app/[id]`（今天恰好相反）。
(iii) 漏掉的读者/依赖：`ignoredFolders` 只有 `retire` 用它造 pathspec；`project()` walk 自己的 set；`governance.mjs` 的 `NAMES`（新 kind 必须加）；`onboard.mjs` 本身不直接读规则，但 `docs`/`moved` 读 `ignore` 有效性，并且用 `p.all`/`p.currentDocs`（随 project 覆盖）；`impact.mjs`、`garden.mjs` 用 `p.ignoredPath`（覆盖）；`check.mjs:1308/1338/1414` 用 `p.ignoredPath`/`p.unknown`（覆盖）；`relaxations.mjs` 的 `differences` 只比较值，不需要 matcher，但 `reached` 必须共用单条目 matcher。另：base 旧 profile 若含现在非法的 `!x`，`usable()` 会判整个 base 不可用，这是已知边缘。
(iv) 无 git 时 walk 会在每层剪枝，复杂度和今天同阶；但每个路径/祖先多跑 picomatch，超大目录建议加文件夹判定缓存。有 git 时列出的文件本来就逐个过 `ignoredPath`，同样加缓存即可。真正新增的慢点是第 3 条：含 glob 的 ignore 交给 `retire` 后，git 可能先列出大目录再 JS 过滤；固定名和字面项仍走 pathspec，普通项目影响不大。

3. 必须今天失败的测试 + 对照
- 会在今天失败的测试：
  1) 夹具 broken link `build/out.md` + `docs/build/guide.md`：`ignore:["build"]` 隐藏 `build/out.md`、仍报 `docs/build/guide.md`（今天 exit 0）；`["**/build"]` 两者都隐藏 exit 0（今天报两链）；`["build/**"]` 隐藏根 `build`、报 `docs/build`（今天根也不隐藏）。
  2) 祖先目录命中：`["docs/*"]` 隐藏 `docs/sub/deep.md`（今天不隐藏）；`["**/tmp"]` 根和深层都隐藏（今天不隐藏）。
  3) 校验：`ignore:["!build"]` 报 profile gate（今天通过）；`app/[[]id]` 隐藏字面 `app/[id]`（今天不隐藏）；`app/[id]` 不隐藏 `app/[id]` 而隐藏 `app/i`（今天反）。
  4) `reached`/same-batch：agent 记录新 ignore 行 `**/build` 且批次改了 `build/a.js` 触发 `same-batch-relaxed`（今天 `reached` 不匹配 glob）；反向 `ignore:["build"]` 只命中 `build/a.js`，不命中 `docs/build/a.js`（今天两者都命中）。
  5) 4(b)：base 旧 `core.version` + `ignore:["build"]`，现在改 `["**/build"]`，direct 与 balanced 均无 finding（今天报断链/current-doc 等）；base 新版本或缺失版本同改法仍按新义报错（对照）。
  6) retire：`snapshot` 在 `ignore:["build"]` 下仍把 `docs/build/guide.md` 当项目文件/当前文档（今天 `**/build` pathspec 加旧 skip 把它滤掉）；`ignore:["build/**"]` 隐藏根 `build` 下文件（今天不隐藏）。
  7) update：旧 `ignore:["build"]` 且深层存在 `docs/build/*` 时打印根目录新义和 `**/` 写法；无 entries 也打印；含旧 glob 项也提示；不改 profile。
  8) 治理/onboarding：新 kind 仍按集合比较 ignore（新增一项只报该项）；onboarding/GUIDE 文案断言新规则。
- 对照必须一直通过：`.git`/`node_modules` 任意深度仍隐藏；`/build`、`./build`、`build/`、`../x` 仍 profile-invalid 且只丢该设置；`docs/tmp` 仍隐藏其下全部；`budgets`/`garden.exempt` matcher 不变；本仓 `templates`（根）和自检不变；retire 固定名/字面项 pathspec 不重开。

AGREE WITH CHANGES（1: walk 去重+目录缓存；2: 新 kind 加 `governance` 的 `NAMES`，字面 glob 用 `[[]`；3: 字面项用根 `literal` pathspec，glob 元字符判定要全；4: `update` 通知放提前返回前并提示旧 glob 项；4b 选 B，加固定版本常量、转义旧字面项、缺版本按新义，且记住 `current-doc-unread` 在 direct 也卡死；5: onboarding 写清 glob 与字面字符写法）
