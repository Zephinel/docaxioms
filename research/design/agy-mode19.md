已读 `mode-brief18.md`、`agy-mode18.md`、`pi-mode18.md`、`mode-brief19.md` 与 `mode-agreed.md`，并对照 `main` 分支源码（`templates/docaxioms.json`、`src/profile.mjs`、`src/relaxations.mjs:128-135`、`src/git.mjs`）逐条核对完毕。**§5 全部同意**；**“有没有基线”第 4 条会引发 3 个具体失败输入（因第 1–2 条已根治坏键 drop，第 4 条应删去）**，另在 **§2 第 5 条实现注**与 **§3 第 2 条 alternates 路径**上各有一处防崩细节须写准。

---

## 逐节核对

- **有没有基线**：**第 1、2、3 条同意**（第 1 条判完 `profileProblems()` 为空后照常过 `withoutNulls()` 归一化显式 `null` 键）；**第 4 条（“基线 profile 里某个键缺失（未设或被删）时，底线 2、3 与 §5 对这个键按模板值判，并出 note”）在合法基线下会出错，应整条删去**：
  - **背景**：Pi 在第 18 轮提这条是为了防 `usableProfile()` 把 `{"card":"x"}` 删成缺失键；现第 1–2 条已定死 **`profileProblems()` 为空才算可用**（坏键基线会沿 `git log` 回退到好版本；历史一版都没有则走“没有基线 profile”，此时底线 2、3 本来就对照模板），坏键被静默 drop 的前提已不存在。而在合法基线里加第 4 条会产生三个失败输入：
  - **失败输入 A（所有默认项目每次 `check` 刷无故 `note`）**：`templates/docaxioms.json` 默认就未设 `pathExempt`、`codeDocExempt`、`decisions.citeExempt`、`budgets[0].exempt`；按第 4 条，任何标准委托项目每跑必对这些未设键出 `note`。
  - **失败输入 B（直管期按 AD-16 删过上限的项目切入委托永久 FAIL，且验收单第 5 行每批重印旧项）**：owner 在 `direct` 下把 `card.maxLines` 设为 `null`/删键并确认了 `{"set":"card.maxLines","template":45,"now":null}`，合入 `main` 后切入 `delegated`。后续任意不改配置的 PR 里，因基线缺失 `card.maxLines`，第 4 条拿模板 `45` 代入基线判底线 2 → 当前无上限高于 `45` **永久 FAIL**；同时 §5 里 `differences(模板, 基线)` 因基线被代成 `45` 不再含 `{45, null}`，导致 `differences(模板, 当前)` 的 `{45, null}` 减不掉，**后续每个无关 PR 的第 5 行都重复报出这条陈年确认**。
  - **失败输入 C（基线删掉 `garden.exempt` 收紧后被放回模板豁免）**：模板默认有 `"garden": { "exempt": ["CLAUDE.md"] }`；若项目在基线里删掉 `garden` 键以收紧检查，第 4 条对缺失键按模板 `["CLAUDE.md"]` 判底线 3，agent 重新加上 `"exempt": ["CLAUDE.md"]` 就会被底线 3 **静默放过**。
  - **修法**：**删去第 4 条**。合法基线里豁免键未设本就是空集 `∅`（新设即触发底线 3），上限键未设本就是基线已无该上限，`looserCaps`/`looserBudgets` 与 §5 的集合差原生即可精确处理。
- **§2**：**第 1–4 条同意；第 5 条实现注（插到 `src/relaxations.mjs:131` 之前）须补 `isFile` 与 `.md` 前置守卫**：
  - **失败输入**：看 `src/relaxations.mjs:129-133`——原代码第 131 行是 `if (!current.has(path) || moving.has(path)) continue;`，而 **`if (!p.isFile(where.path)) continue;` 在第 132 行**（且 `.md` 后缀原本靠 `current` 保证）！若把判 note 直接插到第 131 行之前而不先判 `where.path.endsWith(".md") && p.isFile(where.path)`，当基线行落点指向不存在的文件（如 `docs/gone.md#h`）或目录时，`p.markdown(where.path)` 会直接 `readFileSync` 抛异常炸掉 `onboard()`。
  - **修法**：写明在 `!where?.anchor || where.outside || !where.path.endsWith(".md") || !p.isFile(where.path)` 之后、`!current.has(path) || moving.has(path)` 之前判这条 note。
- **§3**：**两条方向均同意，补一处 git worktree 下的 alternates 路径输入**：
  - **失败输入**：在 `git worktree` 工作树（例如存放 `mode-agreed.md` 的 `docaxioms-guide-links`）或 submodule 里，`<top>/.git` 是一个文本文件而非目录，`<top>/.git/objects` 根本不存在；若 alternates 硬拼 `<top>/.git/objects`，在任何 worktree 上都会每跑必失败退化为“不排除任何路径”（然后扫进 `.venv`/`target` 假红）。
  - **修法**：写明对象目录通过 `git rev-parse --git-common-dir` 解析出 `<commonGitDir>/objects` 再写入临时 `GIT_DIR` 的 `objects/info/alternates`（或 `GIT_ALTERNATE_OBJECT_DIRECTORIES`）。
- **§5**：**同意**。

结论：有条件一致（条件：① 删去“有没有基线”第 4 条——第 1–2 条已保证合法基线不会因坏键被 drop，保留第 4 条会让标准模板项目每跑刷 `note`、让直管期删过上限的项目进委托后底线 2 永久 FAIL 且第 5 行重复印旧项、并让删过 `garden.exempt` 的项目被放回模板豁免；② §2 第 5 条插在 `:131` 之前判 note 时，必须先守卫 `where.path.endsWith(".md") && p.isFile(where.path)` 以防断链抛异常；③ §3 第 2 条临时 `GIT_DIR` 的 alternates 用 `rev-parse --git-common-dir` 下的 `objects`，以兼容 git worktree 与 submodule）
