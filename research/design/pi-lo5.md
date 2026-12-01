## 说明

- 本会话只提供 `read`/`grep`/`find`/`ls`，**没有 shell**：`git diff`、`npm run check`、`node --test` 都跑不了。下面全部结论来自对当前工作树源码/文档的静态核对，每条都给可复现步骤，请在你的终端确认一次。
- `leftovers-review1.md` 在仓库里找不到（`research/design/` 下也没有 `leftovers-*`）。我按你消息里的 5 条描述核对。

---

## 一、第 1 条：各步读取清单逐条核对

`covers(one, other)` 我按两种方向验过，是对的：父路径无效覆盖子读（`["core"]` vs `["core","dir"]`），子路径无效覆盖父读（`["budgets",0,"maxLines"]` vs `["budgets"]`）。`[[]]` 覆盖一切也成立。

| 步骤 | 声明读 | 代码实际读（含经 `p` 的间接依赖） | 结论 |
|---|---|---|---|
| files replaced at init（`transitions`） | `init.replaced` + docs | `init.replaced`、`history.dir`、`ignore`（`p.all`） | **多读 `core.dir`** |
| settings looser than the template | `[[]]` − `notCompared` | 除 `notCompared` **和 `research.openUntil`** 外全部 | **`notCompared` 漏 `openUntil`（即多读）** |
| the specification（`coreFailures`） | `core` | `core.dir`、`core.version`、`core.files` | **多读 `core.source`、`core.commit`** |
| the roles of the profile（`roleFailures`） | 无 | `entries`、`sections[].document`、`commands[].jsonFile/makefile`、`core.dir`、`history.dir`、`research.dir/items`、`decisions.file`、`card.file`、`log` | 漏读，但按批注是有意（见 P3-3） |
| files still to retire | 无 + needsInit | 只用 `replaced`；`history.dir`/`ignore` 已由 moved 的 docs 传递 | ✓ |
| the entry | docs + needsInit | `core.dir`、`ignore`/`history.dir`（经 `currentDocs`/`isRead`）、`replaced` | ✓ |
| imports | docs + `log` + `decisions` | 同左（`decisions.file/id/landedSection`） | ✓（`citeExempt` 略宽） |
| archives | docs + `log` + `decisions` | 同左（`decisions.file`、`log`、`history.dir`） | ✓ |
| coverage | records + `entries` + `reachable` + `card.file` + `research` | 全部命中（`log`、`decisions.file`、`research.items`、`reachableFrom`→`entries`、`replaced`） | ✓ |
| budgets | docs + `budgets` | `budgets` + `ignore`/`core.dir`/`history.dir`（经 `agentFiles`/`inCore`/`inHistory`） | ✓ |

没有发现「漏读导致误报」的步骤。`needsInit` 的传递链也是闭合的（`replaced` 非 null ⇒ moved 跑过 ⇒ `history.dir`、`ignore`、`init.replaced` 都有效）。

---

## 二、问题清单

### P2

**P2-1　`namesOnDisk` 把被 git/`ignore` 忽略的同名文件也算成双胞胎（即 agy P3-2；我的判断：需要改）**

- 位置：`src/onboard.mjs:316-322`（`namesOnDisk` 只过滤 `isFile()/isSymbolicLink()`，不看项目文件集）、`:342-345`。
- 为什么是问题：代码其余各处的边界是「被 git 或 `ignore` 忽略的文件不算项目的一部分」（`check.mjs:177-186`；`src/onboarding.md` 第 5 节也这么写）。唯独这里把忽略文件算成 twin，报 `agent-file-ambiguous` 并进 `failing` → 退出 1，而它给的改法是「留一份，把另一份的内容并进来再删」——照着做就是删掉一个被项目有意忽略的本地文件；不删就永久过不了。
- 复现（需区分大小写的卷，Linux 或区分大小写 APFS）：
  ```
  mktemp -d && cd $_
  npx --no-install docaxioms init . -d
  mkdir sub && printf '# Sub\n' > sub/AGENTS.md
  printf '# local copy\n' > sub/agents.md
  printf 'sub/agents.md\n' >> .gitignore
  git add -A && npx --no-install docaxioms onboard
  ```
  实际：`FAIL sub/AGENTS.md and sub/agents.md: agent files whose names differ only in case …; keep one`，退出 1。期望：无 `agent-file-ambiguous`（`sub/agents.md` 不在 `p.all`/`p.linked` 里，工具按精确名字也找不到歧义）。
- 改法：在 `namesOnDisk` 里只保留「确实指向项目文件」的条目，例如按 `node()`（`dev:ino`）与 `p.all`/`p.linked` 中该目录下的路径对齐，或对每个名字走一次 `lstat`/`realPath` 比对；两个真·项目文件并存时仍报歧义。加一条测试：tracked `sub/AGENTS.md` + gitignored `sub/agents.md` → 无 `agent-file-ambiguous`；两个都 `git add` → 有。

### P3

**P3-1　`notCompared` 漏了 `research.openUntil`，而比较根本不读它**

- 位置：`src/relaxations.mjs:68-69`；`differences` 里 `role("research", ["dir","items"])`（`:120`）。
- 复现：`{"research":{"dir":"docs/research","items":"docs/plan.md","openUntil":5}}` → 实际多出 `FAIL settings looser than the template: not run: docaxioms.json has an invalid setting (research.openUntil)`，`pending`/`recorded` 变 null。期望：比较照常跑（`test/onboard.test.mjs:365-371` 已经断言有效的 `openUntil` 不产生 pending，说明本意就是不比）。
- 附带确认：我核过 `check.mjs:712-720`，`openUntil` 只会把开放区间**收窄**，永远只会更严，所以不需要给它加比较规则，加进 `notCompared` 即可。
- 改法：`notCompared` 加 `path[0] === "research" && path[1] === "openUntil"`；补一条测试：`openUntil` 无效时比较仍运行、`pending` 是数组。

**P3-2　测试里 `core-pin` 这个 code 不存在，断言是空的**

- 位置：`test/onboard.test.mjs:326`：`[{ core: { ...profile.core, version: 5 } }, "the specification", "core-pin"]`；真实 code 是 `core-unpinned`（`src/onboard.mjs:152`）。
- 影响：`assert.ok(!out.failing.some(one => one.code === "core-pin"))` 恒真，`core.version` 这条复现其实没验证「不出现错误的改法」——正是第 4 条点名要验的东西。
- 改法：改成 `"core-unpinned"`。

**P3-3　多读：moved 读了 `core.dir`，specification 读了 `core.source/commit`**

- 位置：`src/onboard.mjs:412`（`[["init","replaced"], ...docs]`）、`:421`（`[["core"]]`）。
- 复现 1：`{"core": {"dir": 5}}`（`dir` 是 `dir^`，整对象被丢）→ 实际首行 `replaced at init: unknown`，`files replaced at init: not run: … (core)`；但 `transitions` 只读 `init.replaced`/`ignore`/`history.dir`，完全可以跑。
- 复现 2：`"core": { …, "source": 5 }` → `FAIL the specification: not run: … (core.source)`，而 `coreFailures` 不读 `source`。
- 改法：moved → `[["init","replaced"],["ignore"],["history","dir"]]`；specification → `[["core","dir"],["core","version"],["core","files"]]`。
- 同类（更宽，可只记录不改）：整对象声明会让**无关的兄弟键**无效时也跳过。如 `{"decisions":{"file":"docs/decisions.md","id":"D-","landing":5}}`（未知键）→ `imports`/`archives`/`coverage`/比较全部 `not run`，但未知键对它们无影响。若想收窄：`["decisions","file"]`、`["decisions","id"]`、`["decisions","landedSection"]`。

**P3-4　「the roles of the profile」声明「无」，实际读十处设置**

- 位置：`src/onboard.mjs:422` vs `roleFailures`（`:82-111`）。
- 判断：我认同批注的理由——被丢掉的角色本来就没有可比的路径，且 profile 检查（gate）已经把退出码压成 1，不会静默通过。所以**不改行为**，但注释（`:395-397`）说「每一步声明自己读的设置」在这里不成立，建议在 `:422` 旁写一句为何是空集（否则下一轮会被再报一次）。
- 反向自查：我逐个看了 `roleFailures` 读的 10 处，没有别的步骤依赖它们（`research.dir` 只在这里读，`card.file` 也由 coverage 声明）。

**P3-5　`init: null` 被当成「有记录但没改名」，与第 2 条规则和 `withoutNulls` 不一致**

- 位置：`src/onboard.mjs:412`（`given?.init === undefined`）、`:435`；`profile.mjs:14` 的 null 语义 + `withoutNulls`。
- 复现：`{"init": null}` → `out.replaced` 是 `[]`，CLI 首行 `replaced at init: nothing`（期望 `undefined` / `no record`）。`{"init": null, "ignore": "bad"}` → 实际 `replaced: null` + `unknown`；把 `init` 键删掉则是 `undefined`。同一语义两种结果，正好违反第 2 条「没有 init 记录就不受其它无效设置影响」。
- 改法：判定改成 `given?.init == null`（或直接看 `p.profile.init === undefined`），输出映射同步。

**P3-6　接入指南第 1 步的「unknown 只来自…」不完整**

- 位置：`src/onboarding.md:21`（"If it says unknown, a setting in the profile that it reads is not valid, or the profile is not a JSON object"）。
- 第三种来源：`onboard` 里 `project()` 抛错时提前返回 `replaced: null`（`src/onboard.mjs:373-379`），首行同样打印 `unknown`。例如不是 git 仓库的项目里有个读不到的目录：`docaxioms init p -d`（不 `git init`）→ `mkdir p/sub; chmod 000 p/sub` → `docaxioms onboard --root p` → 首行 `unknown`，FAIL 行是 `<check>: could not run: EACCES …`，没有任何「设置无效」的 FAIL 行。
- 改法：加一句「or a part of the repository that could not be read (a `could not run` FAIL line names it)」。

---

## 三、已核对、未发现问题的部分

- **第 2 条**：`given?.init === undefined` 分支确实绕开了所有无效设置（`test:337-341` 覆盖）；只有 `init: null` 这个边角例外（P3-5）。
- **第 3 条**：`namesOnDisk` 只算 `isFile()/isSymbolicLink()`（目录不算）；`found.length ? found : undefined`，不退回 git 名字；`budgets` 报 `could not run: the folder of …`（与测试 `:1138` 一致）。唯一残留是 P2-1 的「哪些文件算」。
- **第 4 条**：四个复现、空键名、无 init→`undefined`、无效设置→`recorded: null`、`profile-path` 消息、`git rm --cached … then git add …` + `file` 为磁盘名，都在；`git rm --cached` + `git add` 造索引小写的顺序是对的（`test:1097-1100`）。测试的 skip 条件我推了一遍：区分大小写卷上正是 1 个 skip（`test:1112` 的 twin 测试），不区分大小写卷上也是 1 个（`test:1066`），与你报的 58/1 相符——但我没能实跑。
- **第 5 条**：指南第 1 步（内容见 P3-6）、第 5 节「留一份、并进来再删」、第 7 节已无 "cannot compare"、计划第七节的 `agent-file-ambiguous` 描述与「且它是被检查的 agent 文件」都在（`research/迭代方案.md:271-272`）。
- 消息格式、`step`/`skip` 的 `code: check-not-run`、`needsInit` 传递、`[[]]`+`unless` 的用法、`unread` 的名字拼接（空键 → `""`，索引不会残留数字）都对。

## 四、确认仍未改（同意保留）

Pi NIT 3（`where` 取 git 的目录大小写：窄场景下 `git rm --cached Docs/...` 报的是 git 的目录名）、NIT 7（单文件级 wording）、多 BOM、moving 重算、README 1 字符预算——均维持原状，不新增问题。

结论：无 P1 及以上；1 条 P2（`namesOnDisk` 把被忽略的同名文件算成 `agent-file-ambiguous`，需在 `namesOnDisk` 按项目文件集过滤并补测试），5 条 P3（`notCompared` 漏 `research.openUntil`、测试 `core-pin`→`core-unpinned`、moved/specification 多读、roles 声明写清理由、`init: null` 语义、指南第 1 步 unknown 的第三种来源）。
