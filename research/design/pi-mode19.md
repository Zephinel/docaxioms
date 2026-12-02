核对所据：main 的 `src/profile.mjs`（`KINDS`:20、`SCHEMA`:42、`profileProblems`:116、`usableProfile`:125）、`src/git.mjs`（`LOCAL`:7-12、`options()`、`commitOf`:72）、`src/relaxations.mjs`（`baseline`:20、`differences`:60、`recorded`:119-160、跳过分支`:131`、id 边界`:141`）、`src/check.mjs`（`resolveBase`:69 返回 sha、`profile-invalid` gate:364-368）、`templates/docaxioms.json`；合并稿读的是另一工作树的 `mode-agreed.md`（仍停在“十三轮”，第 14–19 轮改动确实还没进去；main 里没有此文件）。只读，未改任何文件。

## 有没有基线

**第 1 条（可用＝能解析、是对象、`profileProblems()` 为空）：同意。** 已核 agy 的失败输入成立：`usableProfile` 只在根值不是对象时返回 `undefined`（`src/profile.mjs:126`），`{"autonomy":"delegated","budgets":"docs"}` 会返回 `{autonomy:"delegated"}` 这个真值对象（drop 在 `problemsOf` → `drops` 里，:125-149）。`profileProblems` 对非对象也给一条问题，所以“是对象”被它覆盖，两个条件不矛盾。

**第 2 条（沿 `git log` 回退、路径不在树里跳过、不抛）：条件。** 方向同意，但“按 `commitOf` 的写法（退出码 0、1，stderr 空即跳过）”只在探针用 `rev-parse --verify --quiet` 时成立：
- **失败输入**：本批探针写成 `git show <rev>:./docaxioms.json`。该路径在某版本被删时，git 退出 **128** 且 stderr 有 `fatal: path 'docaxioms.json' does not exist in '<rev>'` —— 按“stderr 空才跳过”会抛错，整次 `check` 崩，回退不发生（正是 Pi 第 18 轮要修的那条，写完却仍是坏的）。
- 修法：存在性探针用 `git rev-parse --verify --quiet <rev>:./docaxioms.json`（缺失时退出 1、无输出，与 `commitOf` 同形），或 `git ls-tree --name-only <rev> -- docaxioms.json`（缺失时退出 0、空输出）。`git log --format=%H <sha> -- ./docaxioms.json` 本身没问题（`resolveBase` 给的是 sha，`git -C <项目根>` 下 `./docaxioms.json` 相对项目根解析，子目录项目也对）。

**第 3 条（id 字面出现用 `\b<id>\b`，落点节与允许块仍从基线树取）：条件。**
- **失败输入**：`decisions.id` 是自由文本（`SCHEMA.decisions.id: "text!"`），前缀可以是非词字符，例如本仓迭代方案自己的写法 `#16`。`\b#16\b` 在“见 #16”里**不匹配**：`#` 前是空格、空格与 `#` 都是非词字符 → 无边界；只有 `x#16` 这类前面紧贴词字符时才命中。同理 id 末尾是非词字符（`D-1-`）也失效。这一轮把这条用在“这行算不算基线已有”，判错就直接落到“新增行”或“被丢下的行”，后果是线要么被要求重写 By、要么被判成丢下。
- 本仓已有定论可复用：`research/迭代方案.md:71`「6 的词边界改为 `(?<![\w-])`」，`src/relaxations.mjs:141` 目前也仍是 `\b`（同一个隐患，`:141` 的 mention 判据）。
- 修法：一个 helper：`(?<![\w-])${escape(id)}(?![\w-])`，`escape` 用 `relaxations.mjs:8` 那个。补回“落点节与允许块从基线树取”是对的（`diff` 第 18 轮漏了这句）。

**第 4 条（基线该键缺失或被删时，底线 2、3 与 §5 按模板值判并出 note）：同意。** 补一句免得实现走偏：模板里**没有的键**（`pathExempt`、`codeDocExempt`、`decisions.citeExempt`、`garden.exempt`、`budgets[].exempt`、`entries`/`pathPrefixes` 的成员），“按模板值判”＝“模板没有这项”，即基线缺键时这些项一律不许新设；写成“缺失就跳过不判”就把 agy 第 18 轮要堵的静默放行又打开了。caps 侧无歧义：模板 `card` 有 45/4000、`budgets` 有 100/6000，`looserCaps` 的 `template[cap] !== undefined` 一定成立。基线写成 `"budgets": null` 时 `profileProblems` 为空、`usableProfile` 去 null → 正好落到这条，判法必须写死。

## §2

**第 1 条（有基线 profile 时基线空 By 的旧行算 owner 行，本批标 superseded 的行必须显式 `By: owner`；无基线时分两支）：同意**，与合并稿 §2「基线已有的行没有 By 列或为空算 owner；新行必须显式写 By」一致，agy 的 `D-2` 失败输入也成立。一个必须同批写进 GUIDE 的前提：
- **失败输入**：本仓这种直管项目（main 有 `docaxioms.json`）。owner 在对话里让 agent 落一条决定去取代基线行，agent 按“我敲的所以写 `By: agent (D-11)`”写 → `By: agent` 的新行要求 D-x 此刻 active，直管下没有 → FAIL，正常批次被挡。可写的只有 `By: owner`。所以 GUIDE 必须有一句“By 记的是谁决定的，不是谁敲的；owner 口头决定、agent 落笔时写 `By: owner`”，否则实现者与审查者会在这条上来回。
- 无基线那一支的不对称（空 By 旧行收得下允许行、却挡不住被 `By: agent` 取代）建议明写成首次接入的已知边界（A6），跟合并稿 §3 已写的“分两次提交”同类，不要指望它可修。

**第 2 条（被 superseded 的行收下的允许行不再计 recorded，回 pending；GUIDE 点明）：同意**，已核两处：AD-16 现行规则「`superseded`、`withdrawn`、`partly superseded` 和没有状态的旧行不算」（`research/迭代方案.md:114`）与代码 `recorded()` 的 `if (status !== "active") continue`。精确一点（不是分歧）：
- 若取代行的落点与被取代行同一节，且该节正文提到了新的 active 行 id（`relaxations.mjs:141` 的 mention 判据按 active 行的 id 匹配），那些行**仍会被 recorded**。所以准确说法是“只由被取代行提到、且该节不再被任何 active 行提到时，才回 pending”，GUIDE 照这句写，否则实现者会误以为按行数守恒。

**第 3 条（正则豁免“不新设、不改写”是有意保守，改窄也 FAIL，出路走 §2）：同意，但要落进代码注释与检查文案。** 理由：`^legacy/(a|b)/` 收窄成 `^legacy/a/` 判 FAIL 与“底线只收紧”看起来矛盾，写不清就会被当缺陷反复报（合并稿正文没有这句）。同批把“出路”写全：同批离开委托，或直管下 AD-16。

**第 4 条（离开委托那批当前值 direct，底线含 1 都不跑，也不去取委托对象）：同意。** 与合并稿 §2「值为 `delegated` 就生效」一致；写进正文时点明“那批连 D-x 对象都不存在”，否则实现者会去解析一个不存在的引用。

**第 5 条（实现注：`recorded()` 在 `src/relaxations.mjs:128-131` 之前先判 note）：方向同意，位置要写准。**
- **失败输入**：只在 `:131`（`if (!current.has(path) || moving.has(path)) continue;`）之前插一句判断，此时还没有 `section`；那条 note 要说“哪一行丢下了哪条新允许行”，必须读那个落点的块，而块只能在 `:132-135`（`p.isFile` → `p.markdown` → `document.under`）之后拿到。正确写法是：把 `:132-135` 提到 `:131` 之前，在 `section` 上判，再 `continue`。`:132` 的“文件不在工作树里”仍要保留（不在就没有块、没有 note）。
- 行号本身核对无误：`:128-131` 正是 `targetOf` → `outside` → `identity` → 跳过 `current/moving` 那四行。

## §3

**第 1 条（换掉第 18 轮的排除集：只认基线树 `.gitignore` 与基线 `profile.ignore`，不认本机 `info/exclude` 与 `core.excludesFile`）：同意。** 这条推翻第 16 轮是对的，而且只有临时 `GIT_DIR` 才真能关掉 `info/exclude`（无配置开关），与本条机制自洽。合并稿 §3 那句“基线树的 .gitignore、info/exclude、core.excludesFile”要一起改掉，别改一半。

**第 2 条（在仓库外建临时 GIT_DIR + alternates、每 base 一个新 index、`read-tree`、只把 `.gitignore` 写进工作树、`-c core.excludesFile=/dev/null`、`check-ignore -q`、仓库根相对带 show-prefix 前缀、目录带 `/`；`LOCAL` 删的变量要显式放行；失败按不排除+note）：方向同意，四处具体缺口：**
1. **`profile.ignore` 没有来源（会假红）**：`-c core.excludesFile=/dev/null` 清掉本机配置后，基线 `profile.ignore` 没被喂给 git。失败输入：项目基线 `profile.ignore: ["vendor/"]`，工作树有 `vendor/lib.md`；git 不看这个 ignore → 判“未忽略” → 进 P/进忽略命中报告 → 每批假红（正是 Pi 第 18 轮要堵的那半边）。修法写死一处：把基线 `profile.ignore` 写进**临时** `GIT_DIR` 的 `info/exclude`，或 `-c core.excludesFile=<tmp>/baseline-ignore`（临时库的，不是项目的）。
2. **`/dev/null` 不跨平台**：Windows 上落到 `C:\dev\null`，读不到就当没有（无害，但不是允许的写法）；换成空临时文件。
3. **对象格式**：`git init` 默认 sha1；基线仓库若是 `--object-format=sha256`，alternates 读不到对象 → `read-tree` 报 `invalid object` → 每个批次都走“失败 → 不排除任何路径”。修法：`git init --object-format=$(git rev-parse --show-object-format)`（`core.ignoreCase`/`precomposeunicode` 用默认即可）。
4. **`check-ignore` 必须以 `<tmp>/tree` 为 cwd**：`GIT_WORK_TREE=<tmp>/tree` 而 cwd 是项目根时，git 用 cwd 求 `--show-prefix`，前缀落在工作树之外 → `pathspec is outside repository` / 与临时树的 `.gitignore` 对不上。所以临时调用要 `git -C <tmp>/tree`（`git()` 的 `root` 传临时树，不是项目根），路径按仓库根相对传入，正好同时满足“`show-prefix` 前缀”。另：`LOCAL` 会删 `GIT_DIR`、`GIT_INDEX_FILE`、`GIT_ALTERNATE_OBJECT_DIRECTORIES`（`src/git.mjs:7-12`、`options()` 里 `delete`），这三样都要为内部只读调用放行——已核，brief 写对了；`check-ignore` 的退出码要 `expected=[0,1]`（`inGitRepo` 已是这个写法）。可选优化：逐个 `check-ignore -q` 是 N 个进程，P 大的项目改用 `--stdin -z --non-matching` 一次判，结果等价。

**第 3 条（失败按“不排除任何路径”+note）：同意**（P 只变大，只会假红）。

**另两处与本轮原则冲突，建议同批处理：**
- **排除集里“git 在基线上判为忽略的路径”太宽（会静默放行，正是 Pi 警告的方向）**。失败输入：`docs/generated/index.md` 被 `git add -f` 跟踪、同时命中基线 `.gitignore` 的 `docs/generated/`。基线 git 说“忽略”，但 `ls-files --cached --others --exclude-standard` 仍列出它（`--cached` 不看忽略），检查也读它；按本条它从 P 里被去掉 → 之后 `ignore`/`.gitignore` 命中它时底线 6 静默绿。修法：这一半只用“基线时**未跟踪**且被忽略”的路径（基线树上 `ls-files --others --ignored --exclude-standard`），或与“当前未被跟踪”求交。
- **枚举侧仍认本机 exclude**。失败输入：审查机 `.git/info/exclude` 写 `docs/`，本机新增未跟踪的 `docs/new.md` 在 `ls-files --cached --others --exclude-standard` 里不出现 → 本机 P 不含它、忽略检查也不看它；CI（无该 exclude）含它并 FAIL。同一提交不同机器结果，与本轮第 1 条的理由同一类。要么枚举也走临时库，要么在正文承认这个边界。

## §5

**第 1 条（“这一批相对基线的放宽变化”改称“这一批需要重新确认的变化”，收紧但仍宽于模板也出一行；验收单第 5 行标题相应改）：同意**，落地要点两条：
- 行本身今天已经出得来：`looserCaps` 只在 `!(now[cap] <= template[cap])` 才出（`t→now`），`pathExempt`/`codeDocExempt`/`citeExempt` 走 `after !== before`（模板没有就任何值都出）。所以这条的实际工作量是 (a) 减掉 `differences(模板,基线)` 已在 `canonical` 里的行、(b) 文案。
- **要附带定“值变了”指哪一侧**。失败输入：包升级把模板 `card.maxLines` 从 45 改成 60，项目值 90 不动。报告侧被“减 baseline 行”保护（两侧同模板 → 行相同 → 不出，正确）；但 `onboard` 的既有确认行 `{45,90}` 因 `template` 字段变了转 pending，而 `research/迭代方案.md:114` 写的是“模板升级而该项没变，都不用”。要么写明“值指项目侧的值，模板侧变化不触发重新确认”（那比对就要忽略 `template` 字段），要么改那句。这是老问题，但本轮把它写成规则了，必须一并定，否则每次升级都刷一批 pending。

**第 2 条（`autonomy` 同批加进 `src/profile.mjs` 的 SCHEMA 与 KINDS）：同意，写法要写准。** SCHEMA 的字段值只能是 KINDS 的键名（`validate` 里 `isString(kind)` → `KINDS[kind]`），KINDS 里没有“取值枚举”这类。所以不能写“SCHEMA 加 `autonomy`”就算完：
- 失败输入：照字面写 `autonomy: "string"`，`"delegated"` 通过、`"Delegated"`/`"delegate"` 也通过 → 底线全部按“值是 `delegated`”判 → 拼错就静默退回直管。
- 修法：KINDS 加一个 `mode: [(v) => v === "direct" || v === "delegated", 'a string, "direct" or "delegated"']`，SCHEMA 写 `autonomy: "mode"`（可选键；模板不带，`templateProfile` 不写）。附带一条要写进发布说明：旧版本 docaxioms 见到 `autonomy` 会报 `profile-invalid`（`check.mjs:364-368`，gate），不会静默——同一次 `core.version` 前进里发，方向对。

结论：有条件一致（条件：① 回退循环的“路径不在树里”要用 `rev-parse --verify --quiet <rev>:./docaxioms.json`（或 `ls-tree`）判，`git show` 缺失时退 128 且 stderr 非空，按现在的写法会抛；② id 字面匹配不用 `\b<id>\b`，改用本仓已定的 `(?<![\w-])<escaped>(?![\w-])`（`decisions.id` 可以是 `#` 前缀，`\b#16\b` 不匹配），并同步 `src/relaxations.mjs:141`；③ §3 排除集里“git 在基线上判为忽略”收窄成“基线时未跟踪且被忽略”，并把基线 `profile.ignore` 写进临时 `GIT_DIR` 的 `info/exclude`（否则 `-c core.excludesFile=/dev/null` 后它没有来源，vendor 类路径每批假红）；④ §3 落地补三点：临时库用 `--object-format=$(git rev-parse --show-object-format)`、`check-ignore` 必须以 `<tmp>/tree` 为 cwd（`show-prefix` 与工作树同基准）、不用 `/dev/null` 改空临时文件；⑤ §5 明确“值变了”指项目侧的值，模板值变化不触发重新确认（否则与 `迭代方案:114`“模板升级而该项没变，都不用”冲突，且每次升级刷 pending）；⑥ `autonomy` 是在 KINDS 里加一个只认 `direct`/`delegated` 的 `mode` 再在 SCHEMA 引用（写 `autonomy: "string"` 会放过拼错）；另三条建议同批写进正文而非法条：By 记“谁决定”而非“谁敲”（直管批次 agent 落笔写 `By: owner`）、正则改窄判 FAIL 是有意保守、`recorded()` 的 note 需把 `:132-135` 的读取提到 `:131` 之前）
