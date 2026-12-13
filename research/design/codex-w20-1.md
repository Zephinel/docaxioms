# W20 Round 1 只读审查报告

**结论：0 P1，1 P2，1 P3。** 三组核心统计、123 个日志文件的丢失、garden 提示矛盾均与副本及源码相符。建议收窄一处抽检结论，明确一处决策归属。

审查对象为 `docaxioms` 的 `w20-trials` 分支，HEAD `dac01a5`，对照本地 `main`。

## Findings

### P2 — delegated 的相对链接结论应限定范围

**位置：** `research/design/dex-w20-record.md:43`

“证据目录连同附件一起搬（695 MB），记录里的相对链接仍可用”容易让读者理解为迁移后的历史记录仍然保有全部有效相对链接。

**证据：**

- delegated 的 `docs/history/onboarding/docs/evidence/` 确实占用约 695M，扫描到的 63 处相对链接均能找到目标。
- 但其他迁移记录中，至少有 8 处原来有效的相对链接在迁移后失效。
  - `docs/history/onboarding/docs/implementation_plan.md:249,252,255` 的三张商店截图。
  - `docs/history/onboarding/docs/repairs/2026-10-31-popup-reload-loop/verification.md:31,34,52,54,400` 的五处源码链接。

例如 `../../../src/shared/utils/popup-entry.js` 在基线位置可以解析到真实源码，迁移后却指向不存在的 `docs/history/onboarding/src/shared/utils/popup-entry.js`。源码本身仍在，且 Git blob 未变。

原句紧接着证据目录，因此按狭义理解成立，不计 P1。

**修正建议：**

> 证据目录连同附件一起搬（约 695 MB），抽检该目录内的相对链接仍可用。其他退役记录中仍有指向目录外的相对链接因迁移而失效。

### P3 — “只有 owner 批的”与 delegated 的实际归属存在措辞冲突

**位置：** `research/design/dex-w20-record.md:25,37`

表格的 delegated 放宽一栏写“同左”，继承了 direct 的“只有 owner 批的 `log` 一行”。第 37 行却明确说明 owner 没有实际决定这一项。

**证据：** delegated 的 `docs/decisions.md` D-3 确实写了 `owner`，但按本次审查给定的问答事实，这是 agent 的归属错误。`core/GUIDE.md:26,46` 也明确区分实际决定者与记录者，并允许 delegated 的 agent 在委托范围内确认放宽。

正文已经揭示该问题，表格单独阅读时容易误解。

**修正建议：** delegated 一栏改为：

> 仅 `log` 加 CHANGELOG（D-3 写 owner，归属见观察 5）；版本说明进 `log` 被底线 6 挡下。

## 核验结果

### 1. 三组基线、提交及决策

| 核验项 | direct | balanced | delegated |
|---|---|---|---|
| init 基线 | `406ce18a` | `ed29f699` | `7e5095c8` |
| HEAD | `a56524cf` | `ffd72609` | `23c04cb4` |
| 基线之后提交数 | 8 | 8 | 9 |
| 决策行数 | 1 | 2 | 5 |
| By | 全部 owner | 全部 owner | 全部 owner |
| 基线受跟踪 `.log` | 682 | 682 | 682 |
| HEAD 受跟踪 `.log` | 682 | 559 | 682 |

三组均从 `259c2482` 经安装、init 两次提交形成基线，各自的 `origin/main` 指向对应 init 提交，本地 origin 配置均为裸仓库。三个 lockfile 均解析到 npm 的 `docaxioms-0.1.0-alpha.2.tgz`。

决策内容与表格一致。三个 profile 的放宽均只有 `log` 增加 `CHANGELOG.md`，其余变化是增加代码扩展名、路径前缀和命令检查。未发现新增 `ignore` 或其他自行放宽。

三组都修改了 `scripts/check-tooling.mjs`，保留运行时依赖为空的要求，并将文档检查接入 `npm test` 的调用链。未发现新增 CI。

### 2. balanced 丢失的 123 个日志

**确认属实。** 除了比较 Git 树数量，还逐个核对了文件内容。

- 123 个文件全部来自原 `docs/reviews/`。
- 搬迁后的 123 个文件仍在本机，被 Git 列为 ignored。
- 逐个计算文件对应的 Git blob 哈希，123 个全部与基线一致。
- `.gitignore:3` 确实为 `*.log`。

`src/check.mjs:1153–1178` 的现行文档退役检查以基线文档集合为对象，不覆盖这些普通日志附件。记录及计划对该问题的判断成立。

### 3. garden 到期提示

**确认属实。**

- `src/check.mjs:1370–1373` 的检查名确实以 `gardening is not due: fewer than 10 commits` 开头，级别为 aid。
- `src/garden.mjs:143,157,171` 的到期明细确实包含 `gardening is due`。
- `bin/docaxioms.mjs:66–69` 先打印检查名，再打印问题明细。

delegated 实际安装的 alpha.2 源码也包含相同文案。记录与两处计划摘要描述准确。

### 4. CHANGELOG、验收单及底线 6

- **direct**：确认新增 `CHANGELOG.md` 的 0.2.1 一节，内容来自原版本说明，根 README 第 119 行改指 CHANGELOG。最低 Chrome 116、默认语言 `en` 与 manifest 相符。隐私政策默认关闭与 `gridPreview: true` 的差异也存在。
- **balanced**：根 README 第 119 行的 0.2.1 链接指向 CHANGELOG，后者没有对应版本章节。`docs/plan.md:10` 已记录缺口。`docs/log.md:12–23` 的验收单确实包含重复询问 hooks 及“看过即接受”的默认答案。
- **delegated**：`docs/log.md:15–22` 有完整六行验收单，第 5 行包含工具输出首行和 JSON，第 4 行明确提及版本说明不能加入 `log`。`core/GUIDE.md:143` 及 `src/floors.mjs:410–459` 支持这一底线判断。第 24 行记录了 owner 对审计和 CI 的答复。

### 5. 交付时检查

| 组别 | 副本中能够核实的记录 |
|---|---|
| direct | `docs/log.md:12` 明记 `onboard`、`check`、`npm test` 均退出 0。 |
| balanced | `docs/log.md:8` 记录运行了三项，`CURRENT.md:15` 明记 `check` 和 `npm test` 通过。未找到 `onboard` 退出 0 的独立记录。 |
| delegated | `docs/log.md:11,16,24` 及提交说明支持三项通过，另有 `check --require-base` 通过的记录。 |

balanced 的证据缺口不构成反证，不计 P1。

## 无法独立核实的部分

按 brief 采信 owner 与 agent 的问答、停顿次数、转述过程及授权经过。副本也不足以独立还原首次 `onboard` 的完整计数、安装前测试、首次本地打包试跑、Claude 复跑结果、npm 发布审批过程和 `/tmp` 彩排副本情况。

本次未编辑文件，未执行写入性 Git 命令，未构建、运行测试或创建临时目录。检查结果仅依据文件、Git 历史、树对象及静态源码。

P1 or worse: 0