已读 `mode-brief12.md`、`agy-mode12.md`、`pi-mode12.md`、`mode-brief13.md` 及 `/Users/rexxin/Development/docaxioms-guide-links/research/design/mode-agreed.md`，并对照 `main` 分支源码与测试集逐条核对完毕。§3、§4、§6 全部同意；在 **§0（本仓 `docaxioms.json` 结构）** 和 **§2（新行强制显式写 `By` 的作用范围）** 上抓出 2 个会直接打红本仓库自检和现有直管测试的具体输入（另附 §5 无基线时验收单第 5 行一处小补漏），收口这两句即可定稿。

---

## 逐节核对

- **§0**：**后半句（两份 `decisions.md` 表头与分隔行同补第 6 格）同意；前半句“改 `core/GUIDE.md` 的同一提交里重算 `docaxioms.json` 的 `core.files` 摘要并前进 `core.version`”在本仓库会失败**：
  - **失败输入**：本仓库自身的 `docaxioms.json:1-6` 没有 `core.dir`、没有 `core.version`，`core.files` **只钉了 `"core/AXIOMS.lock.md"` 一项**（不含 `core/GUIDE.md` 和 `core/GARDEN.md`）。若按字面往本仓 `docaxioms.json` 写进前进后的 `core.version`（与 `package.json` 不一致）或塞入 `GUIDE.md`，`test/self.test.mjs:13` 的阻断门禁 `core files are the pinned version`（`src/check.mjs:380`）会当场报 `core-version` **FAIL**。
  - **修法**：写准为“改 `core/GUIDE.md`、`core/GARDEN.md` 时（公理未变，本仓 `docaxioms.json` 不动），同一提交或同版前进 **`package.json` 的 `version`**，使消费项目执行 `docaxioms update` 时写入新的 `core.version` 并重算其 `core.files` 摘要”。
- **§2**：**第 9、11、12 行同意；第 10 行“基线树里没有的新行必须显式写 `By`”若对纯 `direct` 项目也生效，会直接打红现有测试并废掉“`By` 列可选”**：
  - **失败输入 A（打红 §2 第 12 行刚点名保护的测试）**：`test/onboard.test.mjs:614-623`（以及 `:341, :503, :541, :592`、`test/docaxioms.test.mjs:663`）在无基线的直管项目里追加 `| D-1 | Limits | Looser | active | [here](allowed.md#limits) |`（5 格，第 6 格 `By` 留空/省略）——`D-1` 不在基线树且 `By` 为空，按第 10 行字面全部 **FAIL**！
  - **失败输入 B（废掉直管项目 5 列表兼容性）**：存量 `direct` 项目的决策表只有 5 列，每次按 `src/onboarding.md:100` 新增一条 5 列决定行都会因无显式 `By` 而报错，等于把“可选第 6 列”变成了全量强制迁移。
  - **修法（同时保住 Pi 防代签与 `direct` 零迁移）**：将“基线树里没有的新行必须显式写非空 `By`”的作用域限定在**涉及委托的项目（`now.autonomy === "delegated"` 或 `baseProfile.autonomy === "delegated"`，即进入委托、委托中、离开委托三种状态）**，且收下 `autonomy` 允许行或标旧委托 `superseded` 的决定行无论何时都必须显式写 `By: owner`；而在两侧均为 `direct` 的项目里，新旧行的空 `By`（含省略第 6 格的 5 列行）一律照旧算 `owner`。
- **§3**：**同意**（子目录入口改为排除基线 profile 已 `ignore` 的路径、基线树取 `resolveBase` 的 merge-base 并按项目根相对化、无 git 时收窄 walk 作报告/`aid`、`reachable` 按两侧实际生效值取并集，均严密成立）。
- **§4**：**同意**。
- **§5**：**基本同意，补一处无远端 `delegated` 项目的第 5 行空洞**：
  - 治理报告改用 `from` 字段且不写 `docaxioms-allow` 栅栏、`degraded` 时治理报告不退回模板重列历史老放宽、`codeExtensions` 缩小在 `delegated` 归底线 8 / 在 `direct` 归报告、按 `canonical()` 去重——全部同意。
  - **失败输入（无远端本地 `delegated` 项目的验收单第 5 行漏报当次 `agent` 放宽）**：本地无远端仓库（`degraded` 非空），agent 刚用 `By: agent (D-1)` 加了 `"ignore": ["vendor"]` 并收进允许块 → 它已变成 `recorded`（不在 `pending`），治理报告又因 `degraded` 不列本批变化 → 验收单第 5 行（`本批变化 ∪ pending`）会打出**“我放宽了哪些检查：没有”**，把刚发生的 `agent` 放宽漏掉。
  - **修法**：在 `degraded`（拿不到基线）时，验收单第 5 行改为列出 **`当前 By: agent 名下生效的 recordedLines ∪ 当前 pending`**（并注明无比较基线），这样既不会重列 `direct` 项目的陈年 `owner` 放宽，又不会在本地单机委托项目里漏报 `agent` 放宽。
- **§6**：**同意**。

结论：有条件一致（条件：① §0 明确前进的是本仓库 `package.json` 的 `version` 而非往本仓 `docaxioms.json` 加 `core.version`/`GUIDE.md` 哈希，以免打红 `self.test.mjs`；② §2“新行必须显式写 `By`”限定在 `now` 或 `base` 的 `autonomy` 为 `delegated`（及委托确认/撤回行）时生效，纯 `direct` 项目新旧行的空 `By`/5 列行仍算 `owner`，保住“可选第 6 列”与 `test/onboard.test.mjs:622` 等既有测试；③ §5 在 `degraded` 无基线时，验收单第 5 行补列当前 `By: agent` 名下的 `recordedLines`，避免单机无远端委托项目的 `agent` 放宽显示为“没有”）