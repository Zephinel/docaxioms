已读 `mode-brief16.md`、`agy-mode16.md`、`pi-mode16.md`、`mode-brief17.md` 与 `mode-agreed.md`，并对照 `main` 分支源码（`src/git.mjs`、`src/check.mjs`、`src/relaxations.mjs`、`test/check.test.mjs`）逐条核对完毕。**“有没有基线”与 §5 全部同意**；在 **§2 第 4 条（底线 2、3 参照物未指明基线导致切回委托即死锁）** 和 **§3 第 1 条（`git worktree add` 写 `.git/worktrees` 在只读环境崩溃且在 monorepo 子目录错位）** 上各有一处具体失败输入。

---

## 逐节核对

- **有没有基线**：**同意**（Pi 关于坏 JSON 进 `main` 后不锁死修复 PR 的取舍完全成立；实现 `rev-parse --verify --quiet <base>:./<path>` 时沿用 `src/git.mjs:72` 的 `if (found.err.trim()) throw`，以区分“路径不存在”与底层对象损坏）。
- **§2**：**第 1、2、3、5 条同意；第 4 条（离开委托或在直管下按 AD-16 放宽底线 2、3）需同步写明底线 2、3 在有基线 profile 时对照基线 profile，否则该出路无法进入或回到委托**：
  - **失败输入**：项目按第 4 条在 `direct` 下（或离开委托的那一批）由 owner 用 AD-16 合法确认了 `card.maxLines: 80` 或 `pathExempt: "^legacy/"` 并合入 `main`；下一批切入（或切回）`"autonomy": "delegated"`，`card.maxLines: 80` 原封未动。`mode-agreed.md` §3 第 26 行目前只写了底线 4、6、8 用基线，未写底线 2、3 用基线——若底线 2、3 仍对照**模板**（`45`）判，切入 `delegated` 当场触发底线 2/3 **FAIL**，导致任何直管期合法放宽过上限或豁免的项目永远进不了委托模式。
  - **修法**：补半句写明**有基线 profile 时，底线 2、3 同样以基线 profile 为参照判“是否进一步放宽”**（上限不得高于基线或被删、`budgets.exempt`/`garden.exempt` 不得新增条目、正则豁免字符串不得新设或改写；无基线 profile 时对照模板）。
- **§3**：**第 2 条同意；第 1 条用真 git 判“基线已忽略”的方向同意，但写死 `git worktree add --detach <临时目录> <base>` 在两个具体输入下会失败**：
  - **失败输入 A（只读环境 / 只读 `.git` 下 `docaxioms check` 直接报错崩溃）**：`check` 是只读检查，但 `git worktree add` 必须往目标仓库的 **`.git/worktrees/` 创建目录并写锁文件**。在只读沙盒（如 `codex exec -s read-only`、只读复审会话、容器 `:ro` 挂载）或同一仓库并发跑测试时，`.git/worktrees` 不可写或锁冲突，`git worktree add` 失败抛错（`src/git.mjs:28`），整次 `check` 直接挂掉；此外全量检出还会把大仓库整棵基线树写盘并触发 `git-lfs` smudge 过滤器与 `post-checkout` 钩子。
  - **失败输入 B（monorepo 子目录项目路径错位）**：当项目位于大仓库子目录 `root = <outer>/sub`（见 `test/check.test.mjs:872`）时，`git -C <outer>/sub worktree add <tmp> <base>` 在 `<tmp>` 检出的是外层仓库根 `<outer>`；直接在 `<tmp>` 里跑 `git check-ignore -q -- <path>` 查的是 `<outer>/<path>` 而非 `<outer>/sub/<path>`。
  - **修法（同样 100% 走真 git、零自写匹配器、对仓库与 `.git/` 完全只读）**：不调 `git worktree add`；在临时目录里用 **`GIT_INDEX_FILE=<tmp>/index git -C <repoTop> read-tree <base>`** 载入基线索引（保证基线已跟踪的 `legacy/AGENTS.md` 在索引内不算忽略），仅将 `<base>` 树中的 **`.gitignore` 文件**提取到 `<tmp>/tree`，再执行 **`GIT_INDEX_FILE=<tmp>/index git -C <repoTop> --work-tree=<tmp>/tree check-ignore -q -- <prefix><path>`**（`<prefix>` 取 `rev-parse --show-prefix`，walk 判目录时末尾带 `/`；`src/git.mjs:18` 给内部调用放行 `GIT_INDEX_FILE` 即可）。一次满足 C2/C3 全部条件，且不碰 `.git/worktrees`、不检出业务文件、支持子目录项目。
- **§5**：**同意**。

结论：有条件一致（条件：① §2 第 4 条配套写明有基线 profile 时底线 2、3 对照基线 profile 判是否进一步放宽（无基线 profile 时对照模板），否则直管下按 AD-16 合法放宽过的项目切入或切回 `delegated` 会被底线 2、3 当场拦死；② §3 第 1 条不写死会写 `.git/worktrees` 的 `git worktree add`，改用只读等价做法 `GIT_INDEX_FILE=<tmp>/index read-tree <base>` + `--work-tree=<tmp>/tree`（仅写基线 `.gitignore`）+ 带 `show-prefix` 调 `git check-ignore`（目录路径末尾带 `/`），以免只读环境崩溃和 monorepo 子目录路径错位）
