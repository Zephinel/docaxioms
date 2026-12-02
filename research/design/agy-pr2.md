## 一、合并稿逐条核对

> 注：`principle-brief2.md` 第 4、10 条及排期共有 5 处反引号词（`` `Garden:` ``、`` `garden` ``、`` `init.docs` ``、`` `history.base` ``）被 shell 展开吞空，合入定稿时需补回。

### A 类（1–12）
1. **文档家务**：同意。
2. **开工核对与交付清单**：同意。
3. **代码与文档连线 `aid`**：方向同意；有 2 个会误报的具体输入需写死机械判据：
   - **无源码仓库或刚 `init -d` 尚未写代码**（`p.code` 为空且无候选源码）：无可 pin/映射对象，后半句（描述文档无 pin 且不在 `codeToDocs`）须跳过并出 `note`，否则新建 `docs/design.md` 会常驻无法消除的 `aid`。
   - **`init` 生成的 `AGENTS.md`、`<docs>/README.md` 与 `init.replaced`（`*.project.md`）**：现行 `templates/docaxioms.json` 的 `garden.exempt` 仅含 `CLAUDE.md`，“纯路由入口”不能靠散文猜测（A6），须写死机械排除集（如 `**/AGENTS.md`、`**/CLAUDE.md`、`init.replaced`，以及仅含标题与链接列表的目录索引 `README.md`；含正文说明的根 `README.md` 仍受检）。
4. **`garden` 阈值 `aid` 与 `Garden:` 行格式**：同意（无 git 或零提交时同无 `log` 一样把“提交数”一支降为 `note`）。
5. **两段式交付验收与三路反馈**：同意。
6. **实跑证据、`pending ∪ N` 输出 vs 6 行白话单**：同意（日常 `check` 只按第 9 条检 `N`，存量 `pending` 留在 `onboard`/治理报告与第 5 行输出，不进日常 `check` 的 `aid`）。
7. **新决定在日志里可追溯 `aid`**：有 3 个具体输入需定清边界：
   - **未配 `profile.log`**（如本仓库 `docaxioms.json`）：静默跳过（`checked: 0`），不报 `aid`。
   - **首次接入（无基线 `docaxioms.json`）**：迁入 `decisions.md` 的存量历史决定不算“本批新决定”，否则一次误报整张旧表。
   - **照现行 `GUIDE.md:29` 只改落点与决策表的提交**：现行 `GUIDE.md:29` 未要求更新 `log`，该 `aid` 须放在第 3 阶段与 `GUIDE` 同步补充说明同批上线。
8. **未改动的基线旧行不认领新允许行（`note`）**：同意；“未改动的基线旧行”须与 `mp5.diff` 同口径，包含**只改状态或落点的基线行**（`direct` 下拆文档改 `Landing` 同样保住基线原有允许行、拒收本批新塞入行）。
9. **`N` 进日常 `check`（`direct` 下 `aid`，非 `direct` 下 `gate`）**：同意。
10. **底线 2–8 效果在 `direct` 下作 `aid`**：整体同意；底线 5、7 各有 1 个具体输入需收准：
    - **底线 5**：显式设了 `"base": "origin/develop"` 的项目在无 `.git` 导出目录或零提交库跑 `check` 时，“显式值解析不了”会误升 `aid`——须限定**在 git 且有提交时**显式 `history.base` 解析不了才作 `aid`（`HEAD`/`@` 语法判据不依赖 git，照常 `aid`）。
    - **底线 7**：“公理哈希变而没有**引原话**的决定”无法做机械判定（A6：查引号会误伤无引号原话、放过假引号转述）；应改为 `direct` 下**公理哈希相对基线变化一律出 `aid`**（提示人工核对是否有引述 owner 原话的新增决定行）。另保留“`core.source` 从缺失/null 补成包常量不报”，免得旧项目 `update` 误报。
11. **同批交集**：同意。
12. **检查何时运行 vs 谁装钩子**：同意。

### B 类与模板表头
- **B 类划分**：同意。
- **模板决策表表头统一补第 6 格 `By`**：**同意保持 `mode-agreed` §0 统一 6 格表头**。核对 `src/check.mjs:235`（`remark-gfm`）：格式化工具把 5 格行补成空第 6 格（`| ... |  |`）后，`cells[5]` trim 仍为 `""`，与少一格（`undefined`）同作 `owner`；**唯一需配套写明**：第 2 阶段 3b（决策表旧行防改写）须按解析后单元格比对，将 `undefined` 与 `""` 归一为同一空值，避免 Prettier 补空列被误判为篡改旧行。

### 排期与拍板项（1–6）
- **排期**：同意（注：第 7 条“新决定见日志 `aid`”归入第 3 阶段随 `GUIDE` 同批；首次接入无基线 profile 时，第 10 条依赖基线的 `aid` 不把 `init.docs` 等初始落盘算异动）。
- **拍板项 1–6**：同意（第 6 项“不改 `direct` 的退出行为”指普通 `check` 与 `onboard`，`--strict-aids` 照既有定义处理）。

---

## 二、`mp5.diff` 核对

`agy-mp4.md` 的 3 条 P2 与 1 条 P3 均已修复到位；另有 **1 个会漏拦的具体输入**：
- **裸 `withdrawn` 绕过配对门禁**：现行 `src/check.mjs:726` 允许不带括号的裸 `withdrawn`（`withdrawn( \(\S.*\))?`）。若把基线 `By: owner` 或 `By: agent (D-old)` 行改成裸 `withdrawn`，字面上可绕过“新标为 `withdrawn (…)`”的括号检查。**改法**：门禁按状态以 `withdrawn` 开头判（裸 `withdrawn` 因缺括号内的有效委托或 `by owner` 直接 FAIL，与 AD-12 一致）。

结论：有条件一致（条件：1. 补回合并稿被吞的 5 处反引号词；2. 第 3 条写死无源码跳过的 `note` 与纯路由入口机械排除集；3. 第 7 条跳过无 `log`/首次接入并归入第 3 阶段随 `GUIDE` 同批；4. 第 8 条含只改状态/落点的基线行，3b 将第 6 格 `undefined` 与 `""` 归一；5. 第 10 条底线 5 显式 base 可解析性限有提交的 git 库、底线 7 公理哈希变在 `direct` 一律出 `aid` 并豁免 `core.source` 初次补常量；6. `mp5.diff` 的 `withdrawn` 门禁覆盖无括号裸 `withdrawn`）。
