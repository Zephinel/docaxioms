## 说明（先讲限制）

- 本会话只有 `read/grep/find/ls`，**没有 shell**：没跑 `git diff main HEAD`、`git diff 536a6d3 HEAD`、`npm run check`，也没法复核“两条改动的测试在 536a6d3 上失败”“已在区分大小写 APFS 卷上跑通”。工作树内容核对为 `.git/worktrees/docaxioms-leftovers/logs/HEAD` 末条 = `c541cd6`，即为本轮 HEAD。以下全部为静态审读 + 逐键对照（`src/onboard.mjs`、`src/profile.mjs`、`src/relaxations.mjs`、`src/check.mjs`、`src/onboarding.md`、`test/onboard.test.mjs`、`research/迭代方案.md`）。

## P0

无。

## P1

无。

## P2

无。理由写在 P3-1 末尾：任何无效设置都至少让 profile 那条 gate FAIL 出现（`profileProblems` 覆盖全部 `drop`），所以不存在假通过；下面这些是“说错话 / 建议错”，不是“漏报”。

## P3

### P3-1 根因只清了两个步骤：其余步骤在自己读的设置被裁掉时仍下确定结论、给错改法

**位置**：`src/onboard.mjs:319-355`（`budgetFailures`）、`:150-160`（`coreFailures`）、`:271-300`（`importFailures`/`archiveFailures` 的 `isLog`/`isRecord`）、`:396-420`（`unread()` 只喂了 `moved` 与 `allowances`）

**复现**（四例，均触发于 profile 有效、只一项写错）：

1. `budgets: [{"files":"**/AGENTS.md","maxLines":0}]`
   实际：规则被 `usableProfile` 丢掉 → `FAIL AGENTS.md: is loaded into every session there, but no budget measures it; add it to "budgets" in docaxioms.json`（budgets 里其实就有这条规则，只是值非法）。
   期望：`budgets: not run: docaxioms.json has an invalid setting (budgets)…`，或消息说“这条规则无效”，不要叫人再“加一条”。
2. `core.version: 5`（只丢 `core.version`）
   实际：`FAIL docaxioms.json: does not pin the whole specification (core.dir, core.version and core.files): restore "core" from git, then run docaxioms update`——`core` 在 git 里就是完整的。
   期望：`not run` 或点名 `core.version`。
3. `log: 5`
   实际：`logFiles` 返回空 → 日志被当现行文档 → `FAIL docs/log.md: leads to docs/history/onboarding/…, which is out of date: … only the log says where things came from`（自相矛盾：它就是日志）。
   期望：`log` 无效时 `archives`/`imports` 的记录豁免不成立，应报 `not run`。
4. `decisions: {"file":"docs/decisions.md"}`（缺 `id` → 整块被裁）
   实际：`oldRows` 恒 `false` → 表里 `withdrawn` 行的 `@history/…` 报 `import-history docs/decisions.md`（对照 `test/onboard.test.mjs:738`：正常时豁免）。
   期望：`not run`。

**改法**：把这几个步骤的“自己读的设置”也写成显式清单，用同一个 `unread()` 求交后 `skip`：`budgets`↔`budgets`；`the specification`↔`core`；`imports`/`archives`↔`log`、`decisions`、`core.dir`；`coverage`↔`entries`、`card.file`、`decisions.file`、`research.items`。或让每个步骤开头先问 `unread([...])`，命中就 `skip` 并说明键名。

（**P2 归因说明**：即便上述四例都“说错”，`check` 的 profile gate 一定同时报 `docaxioms.json: budgets[0] …` 之类的 FAIL，退出码必为 1，故不是假通过；错的是副作用消息与修法。）

### P3-2 `init` 没有记录时，`ignore`/`history.dir` 无效会把首行说成 unknown，而答案本可确定

**位置**：`src/onboard.mjs:405-412`

**复现**：手写 profile（没有 `init` 键，指南第 2 节支持这种写法）+ `ignore: "bad"` → `unknownInit` 命中 → `files replaced at init` 被 skip → 实际 CLI 首行 `replaced at init: unknown (see the FAIL lines)`，并连报 6 条 `not run: it needs what init replaced, which is not known`。
期望：首行 `no record`（`transitions()` 只读 `init.replaced`；没有记录就是“没有可改名的”，`held` 集合此时根本没被用到），下游跳过的理由应是“`ignore` 无效使现行文档清单不可知”，不是“不知道 init 改名了什么”。

**改法**：`unknownInit` 只在 `p.profile.init` 存在时才算；或让 skip 的消息按命中的键分述（`init.replaced` / `history.dir` / `ignore`），并让 `after()` 接受“因为 X 未知”而不是固定一句话。

### P3-3 “磁盘对、git 记录不对”（`git rm --cached` 建议）这一支没有任何测试

**位置**：`src/onboard.mjs:345-347`；`test/onboard.test.mjs:1044-1081` 只造出“磁盘错、git 是旧/正名”的情形，从未造出“磁盘规范、索引旧名”。

**复现**（大小写不敏感盘，可造）：`init` → `git init && git add -A`（索引 `AGENTS.md`）→ 改名 `agents.md` → `git add -A`（索引 `agents.md`）→ 再改名回 `AGENTS.md` → 运行 onboard，实际打出 `git records it as agents.md; record the name the disk has (git rm --cached agents.md, then git add AGENTS.md)`，但这句没有任何断言锁住（上一轮 Pi P3-4 明确要求补这一支）。

**改法**：在上述 test 里加这一段（同一大小写不敏感环境即可），断言消息含 `git rm --cached agents.md` 且 `file === "AGENTS.md"`。

### P3-4 “目录列不出来”这一支其实可达，且没有测试；正文说“真实运行走不到”不成立

**位置**：`src/onboard.mjs:311-320`、`:337-339`

**复现**（posix、非 root、有 git）：`mkdir sub && echo '# S' > sub/AGENTS.md && git add -A && chmod 111 sub`（有 `x` 无 `r`）→ `all`/`has`/`isFile` 全部成立（`existsSync`/`statSync` 只需 `x`），`check` 不报错，`budgetFailures` 的 `readdirSync(root/sub)` 抛 EACCES → 实际 `FAIL budgets: could not run: the folder of sub/AGENTS.md could not be read, so the name it has on disk is not known`。
只有**无 git**（走 `walk()`）时才会像正文说的那样先整体 `could not run`。

**改法**：补一个 `chmod` 测试（照 `test/onboard.test.mjs:244` 的权限测试写法）；把“只作兜底、没有测试”的说法改成“git 仓库下可达，需测”。

### P3-5 指南第 5 节仍写“rename one written in other letters”，与新码 `agent-file-ambiguous` 冲突，照做会覆盖同名文件

**位置**：`src/onboarding.md:80`（“…… Rename one written in other letters, such as `agents.md`.”）

**复现**：区分大小写盘上 `sub/AGENTS.md` 与 `sub/agents.md` 并存 → onboard 实际报 `agent-file-ambiguous sub/AGENTS.md: sub/AGENTS.md and sub/agents.md: … keep one`（不再建议改名）；指南仍要求改名 → 按指南 `mv agents.md AGENTS.md` 会覆盖 `AGENTS.md`，丢文本（违 A5 "Do not lose text"）。指南全文未提这个新码。

**改法**：改为“写错大小写时改名；若两种写法并存，留一份，把另一份的内容并进来再删”，并在第 5 节给 `agent-file-ambiguous` 一句。

### P3-6 指南第 1 节把首行 unknown 的一种来源写成“a file it could not read”，代码里首行 unknown 只由无效设置产生

**位置**：`src/onboarding.md:21`

**复现**：读不到文件的情形一律走某一步的 `could not run`（`step()` 的 catch），从不产生 `replaced: null`；首行 `unknown` 只有两个来源：`invalidSettings` 命中 `init.replaced`/`history.dir`/`ignore`，或 profile 不是对象（`onboard` 早期返回）。按现文案，agent 会去查文件权限，查不到原因。

**改法**：首行那句只说“设置无效（或 profile 不是 JSON 对象）”，把“读不到的文件”留给 FAIL 行那句（`could not run`）。

### P3-7 指南第 7 节自相矛盾（上一轮 Pi P3-5 只改了一半）

**位置**：`src/onboarding.md:90`

> `onboard` prints one line for each setting that is looser than the template, **or that it cannot compare**. **These lines do not fail**; when the comparison itself cannot run … it says `not run` and **fails** …

前句包含“cannot compare”并断言“这些行不失败”，后句说同一情形会 `not run` 且失败；而实际实现里“不能比较”根本不打印逐条设置行，只打一条 `FAIL settings looser than the template: not run: …`。

**改法**：第一句删掉 “or that it cannot compare” → “prints one line for each setting that is looser than the template. These lines do not fail.”；`not run` 那句保留。

### P3-8 计划没有跟上新码与新例外

**位置**：`research/迭代方案.md:271-272`

- 271 只写“名字大小写不对的另报改名”，没有“两种写法并存时只报一次、要求留一份”（新码 `agent-file-ambiguous`）。
- 272 的例外只写“agent 文件在磁盘上大小写不对时，按上一条报改名”，漏了实现里的第二个条件：该文件必须出现在被检查的 agent 文件清单里（`agent-file-name` 会报它）。文件被 git/`ignore` 忽略、或落在 history/core 时，磁盘名写错仍会报 `profile-path`。

**改法**：271 补 ambiguous 一行；272 括号补“且该文件是 `agent-file-name` 会报的那一个；被忽略的仍报本条”。

### P3-9 `stricterOnly` 是手写清单，与 `relaxations` 实际读的键没有机械联系（不安全方向）

**位置**：`src/onboard.mjs:414-417` 对照 `src/relaxations.mjs:34-38`、`:84-131`

**现状核对**（我逐键对过）：今天这份清单**正好**等于 `relaxations` 非读集合（`commands`、`codeExtensions`、`sections`、`codeToDocs`、`evolutionary`、`projectChecks`、`core.*` 除 `dir`），而 `relaxations` 读的 `card/budgets/ignore/gonePaths/garden.exempt/pathExempt/codeDocExempt/decisions.*/entries/pathPrefixes/reachable/log/research/history/init.docs/core.dir` 都在清单外，所以当前没有“把未知说成已知”。
**风险**：将来 `relaxations` 多读一个键（例如 baseline 里用上 `projectChecks`、或 `recorded` 用上 `core.files`），这里会沉默地把被裁掉的设置当“未设置”，比较结果从“未知”变“已知”——正是本轮在修的那个方向。清单也没有测试锁住。

**改法**：让 `relaxations()` 返回它读到的设置路径（`reads: string[][]`），`unread(reads)` 与之求交；或至少把这份集合定义在 `relaxations.mjs` 顶部导出，两处共用，并加一条“清单与 reads 一致”的测试。

## NIT

1. `names.length === 0` 时静默退回 git 名（`src/onboard.mjs:334-336`）：这是“不猜”之后残余的猜。建议同 `undefined` 处理或报 `could not run`。
2. `namesOnDisk` 不过滤目录（`src/onboard.mjs:313-318`）：目录名恰为 `agents.md` 并与 `AGENTS.md` 并排时会误报 `agent-file-ambiguous`。用 `withFileTypes` 或 `lstat` 过滤。
3. `where` 取自 git 的拼写（`src/onboard.mjs:327-331`）：git 记 `Docs/agents.md`、磁盘是 `docs/AGENTS.md` 时，消息里的路径与 `git add` 参数是 `Docs/AGENTS.md`；`identity(p, file)` 才是磁盘真名（仅大小写不敏感盘可见，`git add` 仍能工作）。
4. `test/onboard.test.mjs:1072` 用了无用的标签块 `write: { … }`，读起来像函数调用；`:1077` 的 `profile-path` 只断言 `.some`，未断言消息里是 `agents.md as entries`（其他 profile 路径写错也会让它通过）。
5. `test/onboard.test.mjs:314` 的 `assert.ok(!out.failing.some(code === "uncovered"))` 在四个用例里恒真（coverage 均被跳过），是空转断言；同处也没断言 `out.recorded === null`（上一轮 agy P3-4 的建议只做了一半）。
6. 空键名 `("")` 的修复没有测试（agy P3-1 第 3 点）：`docaxioms.json` 含 `{"":1}` 时应打印 `docaxioms.json has an invalid setting ("")`；现在代码对，但没有一处锁住。
7. `check-not-run` 被当单文件级 finding 复用（`budgets: could not run`），但同一次调用里其它文件照常出发现，措辞读起来像“整步没跑”。建议码或消息区分“这一步的某一个文件”。
8. 已声明不改的三条仍在：多个 BOM（`src/markdown.mjs:412` 只跳一个）、`moving` 三处重算、`README.md:37` 未提 `not run`（仍写 “left or could not run”，且只剩 1 字符预算）。并入 NIT 时注意 README 的 8000 字符上限。
9. 我无法复核“两条改动的测试在 536a6d3 上失败”，也无法确认 `npm run check` 全绿；本轮结论只在 `c541cd6` 的静态代码上成立。

## 对第 3 轮 P2 的两条核验（供收尾）

- **`roleFailures` 方向**：已修对。`wrongOnDisk` 现在只在“磁盘 basename 本身不是规范名 + 该文件在 `p.agentFiles`”时跳过，且 `agent-file-name` 在该情形必然报（同名并存则报 `agent-file-ambiguous`），所以不会既跳 `profile-path` 又不报任何发现——没有假通过。profile 写错、磁盘正确 → `profile-path` 成立（`test:1077` 锁住）。
- **`invalidSettings` 粒度**：对 `files replaced at init`（读 `init.replaced`/`history.dir`/`ignore`）与 `settings looser than the template`（读除 stricter-only 外全部）都精确，`covers` 的“双向前缀”判断也让 `init: "bad"`（drop `["init"]`）命中 `["init","replaced"]`。问题不在它们，而在别的步骤（P3-1）。

结论：没有 P1 及以上（0 条 P0、0 条 P1、0 条 P2；9 条 P3、9 条 NIT）。
