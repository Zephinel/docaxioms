已读 `mode-brief8.md`、`pi-mode8.md`、`agy-mode8.md` 与 `mode-brief9.md`，对照 `main` 分支源码核对完毕。§0、§1、§2、§4、§5、§6、§7 全部准确无冲突；唯独 **§3 的底线 4 与底线 6 在合并集合公式时产生了一处代数自相消与方向反转**（会让根 `CHANGELOG` 被禁、删 `docs/log.md` 被放行、`docs/architecture.md` 进 `log` 自我减免），修掉这两句集合表达式即可直接定稿。

---

## 逐节核对

- **§0 钩子**：**同意**。
- **§1 角色**：**同意**。
- **§2 `By` 列**：**同意**。（实现小提示：检查表头与行格数一致性时，在 `markdown.mjs` 已有的 `withoutCode` 文本上按未转义 `|` 数格，避免决策正文行内代码里的 `` `a | b` `` 被误算成多出一列。）
- **§3 底线、不变量、同批、版本**：**底线 5、7、首次接入边界、同批规则、不变量 A、底线进 `check` 的惰性读取全部同意；但底线 4（第 21 行）与底线 6（第 23 行）合并后有 3 个会直接失败的具体输入**：
  1. **失败输入 1（底线 4 写“`log` 覆盖的文件集不得扩大”撞死根 `CHANGELOG.md`，同时放行删掉 `docs/log.md`）**：
     - *输入 A*：委托模式下把根 `CHANGELOG.md` 加进 `log`（`["docs/log.md", "CHANGELOG.md"]`）。`log` 覆盖集从 1 个文件扩大到 2 个 → 按第 21 行“不得扩大”直接违反底线 4（首次接入按第 25 行对比模板同样违反），与第 7 轮已定的“根 `CHANGELOG` 进 `log` 允许由 `By: agent` 收下”正面冲突。
     - *输入 B*：把 `log` 改成 `[]`（删掉模板原有的 `docs/log.md`）。`log` 覆盖集从 1 缩小到 0，**没有“扩大”** → 底线 4 放行，导致 `docs/log.md` 脱离第 2 阶段的 3b 日志防改写保护！
  2. **失败输入 2（底线 6 写“减去 profile 点名的角色文件（含 `log` 命中）”导致 `log` 自我豁免）**：
     - *输入*：agent 把 `"log"` 设为 `["docs/log.md", "docs/architecture.md"]`。
     - *会发生什么*：按第 23 行公式，受保护集合＝匹配 `reachable` 的文件 **减去当前 profile 的 `log` 命中**——`"docs/architecture.md"` 先作为 `log` 命中被减掉了，随后再查 `log` 有没有吞受保护集合时，它已经不在集合里，静默放行！
  3. **失败输入 3（底线 6 把角色文件减掉、且只从 `reachable` 起算，导致 `ignore` 可吞角色与根入口）**：
     - *输入*：agent 写 `"ignore": ["docs/decisions.md"]`、`"ignore": ["CURRENT.md"]`、`"ignore": ["README.md"]` 或 `"ignore": ["sub/AGENTS.md"]`。
     - *会发生什么*：`docs/decisions.md` 被第 23 行减掉了，其余三个根本不匹配 `reachable`（`(^|/)docs/`）——全部逃过底线 6，退出 `currentDocs` 的断链、锚点、pin、预算和导入检查！
  - **两句话精确修法（把 `ignore` 和 `log` 分开写，不混用同一个减法集合）**：
    - **底线 4**：`reachable`、`entries`、`pathPrefixes` **与 `log` 原有文件集**均用“基线（首次接入取模板）覆盖集不得缩小”（保住 `docs/log.md` 不脱离 3b 防改写）；`log` 的非法扩大交给底线 6 拦截。
    - **底线 6**（在无视 `ignore`/`.gitignore` 的枚举集上）：① **`ignore`（含 `.gitignore`）** 不得命中任何匹配 `reachable` 的 `.md`、任何 `entries`、任何角色文件（`decisions.file`、`card.file`、`research.dir` 下、`research.items`、`history.dir` 下、`log`）、任何过渡文件（`init.replaced`）、或任何大小写的 `AGENTS.md`/`CLAUDE.md`；② **`log`** 不许用 glob，且**除基线（首次接入取模板）原有的 `log` 文件外，新增的 `log` 文件**不得命中上述任一受保护集合（匹配 `reachable` 的 `.md`、`entries`、其余角色文件、过渡文件、agent 文件）。——这样模板自带的 `docs/log.md` 与 `docs/research/*` 零误报，根 `CHANGELOG.md` 正常由 `By: agent` 收下，而 `log` 吞 `docs/architecture.md` 或 `ignore` 吞 `CURRENT.md`/`decisions.md`/`sub/AGENTS.md` 全部精准拦死。第 23 行末尾关于“被 `ignore` 排除的盘上其余 `.md` 打一行 `aid`”完全保留。
- **§4 时机**：**同意**。
- **§5 验收单**：**同意**。
- **§6 两段式**：**同意**。
- **§7 排期**：**同意**。

结论：有条件一致（条件：仅需修正 §3 底线 4 与底线 6 的 `log`/`ignore` 集合写法——底线 4 要求基线/模板原有的 `log` 文件不得移出而非禁扩大；底线 6 不从 `ignore` 禁区里减去角色文件并补回 `entries`/角色/过渡/agent 文件，对 `log` 则仅豁免基线/模板原有的 `log` 文件而禁止**新增 `log` 项**命中 `reachable`/入口/角色/过渡/agent 文件，修复 `CHANGELOG.md` 被误杀及 `log` 自我减免两个漏洞）