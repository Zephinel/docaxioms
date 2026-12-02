已读 `mode-brief6.md`（含补充）、`pi-mode6.md`、`agy-mode6.md` 与 `mode-brief7.md`，并对照 `main` 分支源码（`src/check.mjs`、`src/onboard.mjs`、`src/relaxations.mjs`、`bin/docaxioms.mjs`、`package.json`）逐项核对。本版整体框架已经非常清晰紧凑；下面逐条表态，重点指出几个在真实 Git / PR 流转中会踩中死锁或误报的精确边界，收口后即可定稿。

---

## 1. 逐条（1–7）表态

- **第 1 条（角色与回人判据）**：**同意**。保留 `core` 中 `owner` 专指人，并用 Pi 的“会不会让 owner 对用户说过的话不再成立”作统一判据，比枚举话题更稳。
- **第 2 条（`By` 列与 agent 决定）**：**有条件同意**。
  - 赞同第 6 列 `By`（空或 `owner` / `agent (D-x)`）、不许转委托、正交保留 `By`、不许 `agent` 行 supersede `owner` 行。
  - **条件（修一个切回 `direct` 时的时间态死锁）**：条文写“gate：`D-x` 存在、`active`、`By` 为 `owner`、且其落地节收下了 `autonomy` 行”。如果对**表里所有存量行**无条件执行后半句（要求 `D-x` 此刻仍 `active` 且仍收着 `autonomy` 行），那么日后一旦人把 `D-1` 标为 `withdrawn`/`superseded` 切回 `direct` 模式，**历史上写下的所有 `By: agent (D-1)` 架构决定行都会瞬间触发 `check` 门禁 `FAIL`**，逼人要么篡改历史 `By` 列（违背 A5/3b），要么把几十条仍在生效的技术架构决定全部作废！
  - **精确切法**：① 静态全表 `gate` 查“`D-x` 存在于决策表、不自指、且 `D-x` 自身的 `By` 为 `owner`”；② “`D-x` 此刻 `active` 且持有有效 `autonomy` 行”只约束 **`base..HEAD` 新增（或状态改回生效）的 `By: agent (D-x)` 行**，以及 **`By: agent (D-x)` 名下 `docaxioms-allow` 块的放宽效力**（`D-1` 一撤回，挂在 `agent (D-1)` 下的 profile 放宽立刻失效回到 `pending`，而历史技术决定行本身保留合法记录不报错）。
  - 关于“日志同现”做 `gate` 还是 `aid`，见下方第 3 问专答（建议不做 `gate`）。
- **第 3 条（底线 + 不变量 A + 同批 + 版本不降）**：**有条件同意**。大方向（底线在 `delegated` 下谁都不能放宽、要放宽先由人切回 `direct`）非常干净，彻底省掉了拿配置题去问新手；但**删掉底线第六条只留不变量 A** 以及 **把同批规则做成无差别硬 `gate`** 会在首次接入、纯本地项目和 `gonePaths` 上直接卡死，具体见下方第 2 问专答。
- **第 4 条（时机、钩子、连线 `aid`、`garden`）**：**有条件同意**。
  - 赞同钩子方案、连线 `aid` 与独立冷会话 `garden`。
  - **两个小条件**：① `check` 目前还没有 `--base` 参数（`bin/docaxioms.mjs:48` 只有 `--root/--report/--strict-aids/--json`，`迭代方案.md:73` 规划了 `--require-base`），需在第 7 节第 2 阶段明确把 `--base <ref>` / `--require-base` 补进 `check`；② “`check` 找不到最近 `Garden:` 记录时出 `note`”**不能在未满阈值的新项目或 `direct` 项目上触发**——否则刚 `init` 的新项目（0 次提交）跑 `check` 就会因为没有 `Garden:` 把 `ok` 翻成 `note`（违背 `GUIDE.md:48`“只有检查少比了东西才打 `note`”及全绿契约）；应定为：**仅在有效 `delegated` 且达到触发阈值（如距上次 `Garden:` 或建仓已满 10 次改码提交 / `codeToDocs` 命中满 3 次）时报 `aid`**，不滥用 `note`。
- **第 5 条（五段式验收单）**：**同意**。写进当天 `log` 条目（K1，不受 `paths`/`commands` 误伤且受 3b 防改写保护）加对话输出、固定带第 5 段“我放宽了哪些检查”、带编号支持“改 2”推翻，简洁实用。
- **第 6 条（交付与验收两段式 + 三路回写）**：**同意**。完全按上轮意图落下。
- **第 7 条（排期：保护层先于委托首版）**：**同意**（补一句模块落位：`src/decisions.mjs` 需从第 3 阶段提至第 2 阶段一开头抽出，因为第 2 阶段的“3b 决策表防改写（含 `By` 列）”和“治理文件变更报告”都要调用它读取全部单元格）。

---

## 2. 对第 3 节取舍的专项回答

1. **“底线在 `delegated` 下谁都不能放宽，真要放宽只能先由人切回 `direct`”**：**完全接受**，这比前几轮任何“在委托模式下单独请新手批一条 `card.maxLines`”的做法都更诚实、更闭环。
2. **关于“用不变量 A 替代底线第六条”——不接受“替代”，建议改为“底线第六条 + 不变量 A 并存互补”**。会失败的具体输入有两个：
   - **失败输入 A（首次接入 `onboard` 阶段）**：在 Dex 副本上首次运行 `init` 和 `onboard` 时，`origin/main` 上根本没有 `docaxioms.json`（即便先合入了 `init` 提交，迁移未完成前基线也是红的）。按本版第 19 行，“没有基线或基线本身不通过时只出 `note`”——这意味着**在整个首次接入期间，不变量 A 完全不拦截**！如果删了静态的底线第六条，agent 在接入时把 `docs/old-design` 塞进 `ignore` 或把 `docs/spec.md` 塞进 `log`，再用一条 `By: agent (D-1)` 收下，就能一路绿灯通过 `onboard`！
   - **失败输入 B（无远端分支的纯本地 vibe coding 项目）**：新手在本地单机 `git init` 开发、没配 GitHub 远端时，`resolveBase()`（`src/check.mjs:75`）回退到 `HEAD`，`base` 与当前状态恒等，不变量 A 永远算不出差异。
   - **另外一处不变量 A 自身的判据细节**：在正常项目里退役 `docs/a.md` 移入 `docs/history/a.md` 时，必须插入 `Out of date` 横幅并改写相对链接（`AD-13`），文件字节必然变化，所以判“已退役进 `history`”要按 `history` 下存在对应路径/同名带横幅文件，**不能按字节哈希相等**；同时要豁免根 `CLAUDE.md` 的直接删除（`src/onboarding.md:78` 明确允许不用该工具的项目删掉 `CLAUDE.md`）。
   - **修法**：保留静态底线第六条（无基线时也当场拦住 `log`/`ignore` 碰 `reachable`、`entries`、角色、过渡、agent 文件及 `log` 用 glob），同时开启不变量 A（有基线时跨提交拦住删根文档、塞 `.gitignore`、`git rm --cached` 等一切绕过）。
3. **关于“同批规则”做成无差别硬 `gate`——按当前字面写法会在两个常见合法输入上死锁，必须收窄范围或改为治理报告 `aid`**：
   - **死锁输入 1（`gonePaths` 三路全死 Catch-22）**：`docs/arch.md` 里提到了旧目录 `` `src/legacy/` ``，现在删掉 `src/legacy/`。
     - 若先提 PR 只加 `"gonePaths": ["src/legacy/"]` 不删目录 → `src/check.mjs:587` 报 `FAIL gone-path-exists`；
     - 若先提 PR 只删 `src/legacy/` 不加 `gonePaths` → `src/check.mjs:606` 报 `FAIL path-missing`；
     - 若同一 PR 既删 `src/legacy/` 又加 `gonePaths` → `src/legacy/*` 在 `base..HEAD` 改动集里，与 `gonePaths` 影响路径相交，同批规则报 `FAIL`！**没有任何合法提交序列能用 `gonePaths`。**
   - **死锁输入 2（同一功能 PR 引入 `vendor/` 并加 `ignore: ["vendor"]`）**：在 PR CI 里 `base` 是 `origin/main`，就算在分支里拆成两个 commit，`origin/main..HEAD` 依然同时包含新文件 `vendor/README.md` 和 `"ignore": ["vendor"]`，同批规则在 CI 里照样 `FAIL`；而如果先单开一个 PR 只提交 `vendor/README.md` 不加 `ignore`，又会被 `uncovered`/断链检查拦住合不进去！
   - **原因与修法**：在 `delegated` 下，底线 1–6 已经把涨预算、开 `*Exempt`、改角色、`HEAD` 基线全部永久禁死（分几批都不许改）。因此同批规则若保留为 `gate`，**必须满足两条：① 豁免 `gonePaths`；② 只与“`base` 中原本已存在、且在 `base..HEAD` 被修改/删除的文件”求交集**（新引入的 `vendor/`、`CHANGELOG.md` 在 `base` 里不存在，放行单 PR 接入）；或者更简单，直接并入第 2 阶段的“治理文件变更的报告”作为 `aid` 显式点名，既防夹带又不制造多 PR 摩擦（A7）。
4. **关于“版本不降”**：**接受**。提醒一处实现细节：本包当前版本为 `0.1.0-alpha.0`（`package.json:3`），比较器须按 SemVer 2.0 处理预发布号（`0.1.0-alpha.0 < 0.1.0`），不能只按字符串或纯数字段比。

---

## 3. 第 2 节“By 为 agent 的行必须在日志出现”做 gate 还是 aid？

建议：**不做全表 `gate`；要么不设专门检查，若设则只对 `base..HEAD` 新增的 `By: agent` 行做 `aid`**。理由三条：
1. **职责重迭（M3 / A4）**：在前几轮，要求写 `Delegated (D-x):` 进日志是因为 agent 决定不进决策表；现在持久技术决定已经进了 `decisions.md`（写全了问题、决定、排除项、理由与落点），再强制把同一条决定抄一遍进 `log.md` 属于手工维护两份副本。`log.md` 记好“这一步跑了什么、没跑什么”和验收单就够了。
2. **历史归档脆弱性**：如果做成扫全表的 `gate`，将来项目日志变长、按年份把旧 `docs/log-2026.md` 退役进 `history/` 后，旧日志不再属于 `profile.log`，表里所有往年的 `By: agent` 决定行会集体爆红 `FAIL`。
3. **精度与收益（M2 / A7）**：就算漏在 `log.md` 提一次 `D-4` 编号，只要 `decisions.md` 有行、现行文档有落点、`log.md` 有当天验收单，冷启动阅读链一分不少；用 `gate` 阻断合并没有实质收益。若想提醒顺手留痕，只查 `base..HEAD` 新增的 `By: agent` 行作 `aid` 即可。

---

## 4. 本版还会出问题的具体输入汇总

1. **切回 `direct` 模式**：项目曾有 `D-1`（开启委托）和 `D-4`（`By: agent (D-1)`，选用 SQLite）；后人写 `D-10` 撤回 `D-1` 切回 `direct` → 按第 2 节字面 gate，`D-1` 不再 `active`，导致历史遗留的 `D-4` 直接 `FAIL`。（修法：静态只查 `D-x` 存在且 `By = owner`；`D-x` 必须当前有效只约束新增 `agent` 行与 `docaxioms-allow` 效力。）
2. **删旧代码目录配 `gonePaths`**：删 `src/legacy/` 并在 `docaxioms.json` 加 `gonePaths: ["src/legacy/"]` → 分开提败于 `gone-path-exists` / `path-missing`，合并提败于同批规则，彻底死锁。（修法：同批规则排除 `gonePaths` 且只对 `base` 已存在文件求交，或降为 `aid`。）
3. **首次接入或无远端单机项目**：`origin/main` 无通过检查的基线（或无远端 `base = HEAD`），agent 把 `docs/legacy` 塞进 `ignore` → 不变量 A 只出 `note`，若无静态底线第六条则直接漏放。（修法：保留底线第六条与不变量 A 并存。）
4. **正常删根 `CLAUDE.md` 或正常退役加横幅**：不用 Claude Code 的项目按指南删根 `CLAUDE.md`，或把 `docs/old.md` 加横幅移入 `docs/history/old.md`（字节改变）→ 若不变量 A 要求字节相等或未豁免根 `CLAUDE.md` 则误判 `FAIL`。（修法：按路径/同名带横幅归档判定，豁免删根 `CLAUDE.md`。）
5. **全新 `delegated` 项目刚建仓（0 次提交）跑 `check`**：`log.md` 尚无 `Garden:` 行 → 按第 4 节字面打出 `note`，破坏新项目全 `ok`。（修法：仅在满 10 次改码提交或 3 次 `codeToDocs` 阈值时出 `aid`。）
6. **预发布版本号升级**：从 `0.1.0-alpha.0` 升到 `0.1.0` → 朴素字符串比较误判降级。（修法：SemVer 预发布段比较。）

结论：有条件一致（条件：① 第 2 节静态 gate 只查 `D-x` 存在且 `By` 为 `owner`，“`D-x` 当前 active 且持 `autonomy` 行”只约束新增 `agent` 行与 `docaxioms-allow` 放宽效力以免切回 `direct` 时旧行全红，且“agent 行在日志出现”不做全表 gate（至多对新增行做 `aid`）；② 第 3 节保留静态底线第六条与不变量 A 并存以覆盖首次接入和无远端项目，不变量 A 按带横幅归档而非字节相等判定并放行删根 `CLAUDE.md`，同批规则排除 `gonePaths` 且只与 `base` 已存在文件求交（或改做治理报告 `aid`）以消除 `gonePaths`/新增 `vendor` 死锁，版本号按含预发布的 SemVer 比较；③ 第 4/7 节 `Garden:` 仅在满阈值时出 `aid` 而非无记录就出 `note`，并在第 2 阶段先抽出 `src/decisions.mjs` 及补齐 `check --base`/`--require-base`）