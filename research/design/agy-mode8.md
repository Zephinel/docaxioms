已读 `mode-brief7.md`、`pi-mode7.md`、`agy-mode7.md` 与 `mode-brief8.md`，并在 `main` 分支源码（`src/check.mjs:69-80,374-415`、`src/manage.mjs:73-79`、`docaxioms.json`、`test/check.test.mjs:43`）上做了最后一遍核对。本版几乎所有分歧都已闭合，我接受同批规则保留为 `gate`，只在第 3 节（及第 2 节一处措辞）抓出 **2 个在现有代码上会直接触发误判的具体输入**，补上那两句限定即可直接定稿。

---

## 1. 第 0–7 节逐条表态

- **第 0 节（钩子授权边界）**：**同意**。委托下由 agent 装、不覆盖已有，直管维持只给示例，清晰明确。
- **第 1 节（角色、M1 衔接、散文判据、必问清单）**：**同意**。在 `GUIDE.md` 写明“agent 行是委托决定 `D-x` 的应用，权威仍源于那条 owner 决定”，精准扣住 M1 原文；写入 `templates/AGENTS.md` 时写成条件句（“Even when autonomy is delegated…”），不干扰默认的 `direct` 项目，且放在首段之后以免触碰 `test/docaxioms.test.mjs:640` 的首段链接断言。
- **第 2 节（`By` 列与读写分离门禁）**：**同意**（附一处字面防歧义提醒）。
  - 读时查存在与 `By=owner`、写时对 `base..HEAD` 新增行及放宽效力查 active、按 `profile.decisions.id` 解析前缀、`owner` 行只能被 `owner` 行 supersede、日志同现只对新增行作 `aid`、5 处文字同批走一条 owner 决定——全部严密。
  - *字面防歧义*：第 17 行写“模式切换＝新增一条 `By` 为 `owner` 的 autonomy 行，旧的标 superseded”。这里的“autonomy 行”指**决策表里的决定行**（而非 `docaxioms-allow` 块里的 JSON 行）：因为从 `delegated` 切回 `direct` 时，按第 4 轮已定的 A 条，profile 改回 `"direct"` 或删键**不产生** `docaxioms-allow` 差异行（只需新写一条 `By: owner` 决定行说明切回直管、把旧委托决定标 `superseded`、并删掉旧的 `docaxioms-allow` 行）；只有再次开启/更换委托时才有新的 `docaxioms-allow` 行。写明是“决策行”即可避免误解。
- **第 3 节（底线 1–8、不变量 A、同批、版本）**：**有条件同意**。整体结构完全赞同，但第 5 条和第 7 条在现有源码上有 **2 个必现失败输入**，另加 1 条无基线兜底口径，必须修清：
  1. **底线第 5 条漏掉了字面 `"HEAD"`（具体失败输入）**：
     - *输入*：agent 把 `history.base` 设为 `"HEAD"`（或 `"@"`）。
     - *会发生什么*：看 `src/check.mjs:74-79`，`commitOf(root, "HEAD")` 返回当前 SHA，`git merge-base HEAD HEAD` 退出码为 `0` 且 `degraded: null`——也就是说 **`"HEAD"` 完全“能解析”，连 `unverified` 都不会打**！但它会让每次提交后的 `git diff HEAD` 永远为空，直接关掉已提交改动的 `history-changed` 和 `codeToDocs`！
     - *修法*：写成 **`history.base` 必须能解析，且解析出的比较基线不能恒指 `HEAD` 自身（禁 `"HEAD"`、`"@" ` 等指向自身的写法；允许固定提交 SHA）**。
  2. **底线第 7 条与第 7 节第 2 阶段的 `core.*` / `core.version` 会撞上 `docaxioms update` 和无 `core.version` 的可移植夹具（两个具体失败输入）**：
     - *输入 A（合法升级 `docaxioms update`）*：委托项目运行 `docaxioms update` 从 `0.1.0` 升到 `0.2.0`（公理未变，`GUIDE.md` 更新）。`src/manage.mjs:73-79` 会同时更新 `core.version`、**`core.commit` 以及 `core.files` 里 `GUIDE.md`/`GARDEN.md` 的 SHA-256**！若按第 29 行字面“除 `core.version` 前进外 `core.*` 不许改”，任何带 `GUIDE.md` 或 commit 变化的正常 `docaxioms update` 都会直接撞死在底线第 7 条上！
     - *输入 B（第 2 阶段“两种模式都用：版本存在且不降”）*：`test/check.test.mjs:43` 的独立核心夹具（`core: { dir: "law", files: { "LAW.md": "..." } }`）以及本仓库自身的 `docaxioms.json:2` 都**没有 `core.version` 字段**。若日常 `check` 对所有直管项目无条件强制 `core.version` 存在，`check.test.mjs:84` 当场变红。
     - *修法*：① 底线第 7 条写准为：**`core.dir`、`core.source` 不许改，`core.files["AXIOMS.lock.md"]` 不许在委托下改（改公理必回人），`core.version` 必须存在且按 SemVer 不减**（其余 `core.files` 哈希与 `core.commit` 允许随版本前进同步更新，其合法性已由 `check.mjs:374` 的 `core files are the pinned version` 门禁字节级锁死）；② 在第 2 阶段的通用 `check` 里，规则定为**“基线已有 `core.version` 时不得删除或降低；`onboard`（已有 `core-unpinned`）与有效 `delegated` 模式下 `core.version` 必须存在”**——既彻底堵死删键绕过，又不误伤自定义 `core` 的直管测试夹具。
  3. **首次接入无基线时的集合比较参照物（底线第 4、8 条与同批规则）**：当 `base` 不存在或 `<base>:docaxioms.json` 尚不存在（首次接入 PR）时，底线第 4 条（`reachable`/`entries`/`pathPrefixes`/`log` 覆盖集不缩小）以**模板默认配置在当前树上的覆盖集**为基准比较，底线第 8 条与同批规则同不变量 A 一样只在 `<base>:docaxioms.json` 存在时启用（首次接入期间靠底线第 6 条和连线 `aid` 把关）。
- **第 4 节（时机、`.githooks` 不覆盖 `core.hooksPath`/已有钩子、`--require-base`、`impact` 降级路径、`garden` 可算阈值）**：**同意**。完全消除了上轮的所有顾虑。
- **第 5 节（6 行编号验收单，第 5 行由工具输出，本仓库按 AD-6 写摘要）**：**同意**。
- **第 6 节（两段式：先删计划再退研究，用 `Not verified` 条数，待决定第 6 项前置）**：**同意**。
- **第 7 节（排期 1–5）**：**同意**。先上保护层（含先抽 `src/decisions.mjs`、`--require-base`、3b），不变量 A 在 `retire` 前作 `aid`、`retire` 后升 `gate`，节奏非常稳妥。

---

## 2. 回答第 2 问：同批规则按 `By: agent` 收窄后，是否仍主张降为 `aid`？

**不再主张降为 `aid`，接受保留为消费项目的 `gate`（本仓库按 AD-7 先作报告）**，只需确认上面提到的一个自然前提：**与不变量 A 一样，同批规则仅在基线已存在 `docaxioms.json`（即已完成接入）时判 `gate`；首次接入（`<base>:docaxioms.json` 不存在）时只报告不阻断**。

理由：本版把同批规则同时做了三层收窄——① 只管 `By: agent`（直管模式和人的决定完全不受多 PR 摩擦困扰）；② 只与基线已存在且在 `base..HEAD` 被改/删的文件求交（单 PR 新增 `vendor/` 配 `ignore` 顺畅通过）；③ 豁免 `gonePaths`（删旧代码目录配 `gonePaths` 死锁已解）。剩下唯独在“首次接入老仓库”时，仓库里原本就有 `CHANGELOG.md`（在基线树里已存在），agent 在接入同一个 PR 里既修 `CHANGELOG.md` 里的旧格式又加 `"log": ["docs/log.md", "CHANGELOG.md"]` 会相交；只要明确首次接入（`<base>:docaxioms.json` 不存在）时同不变量 A 一样不触发阻断，接入后的日常迭代里它作为 `gate` 就能精准抓死“改坏既有文件顺手把它塞进 `ignore`/`log`”的作弊动作，零误伤。

结论：有条件一致（条件：① 底线第 5 条补回禁指 `HEAD`/`@` 自身，因 `resolveBase("HEAD")` 能正常解析且 `degraded: null` 会静默架空历史与 `codeToDocs` 检查；② 底线第 7 条允许 `core.commit` 与非公理 `core.files` 随 `docaxioms update` 版本前进同步更新（锁死 `core.dir`、`core.source` 与公理哈希），且通用 `check` 要求“基线已有 `core.version` 或处于 `delegated`/`onboard` 时 `core.version` 必须存在且不降”以免误伤无 `core.version` 的自定义核心夹具；③ 明确 `<base>:docaxioms.json` 不存在（首次接入）时，底线第 4 条对模板默认覆盖集比对，同批规则与不变量 A 一样只报告不阻断；④ 第 2 节“模式切换新增 autonomy 行”注明指决策表行，切回 `direct` 时无需 `docaxioms-allow` 行）