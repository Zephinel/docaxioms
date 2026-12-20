**判断**

草案的“现在不做、移入候补、写触发条件”正确。计划写明“没有需求的不立项，列进候补”（`research/迭代方案.md` 首段），第 8 步验收明确要在“采用 full 档的项目”上做（第二节依赖图表第 8 步行），且 full 只列在第 5 阶段末尾，不是 0–2、3b、4、5、3 的前置。现在做没有验收对象，也违背“不建空框架”。

**问题 1：事实有无错漏**

有遗漏，且低估了改动面。

- `decisions.file` 的读取不止草案列出的 7 处。除 `src/decisions.mjs:287` 的 `decisionRows` 外，还有：
  - `src/check.mjs:1030`、`:1080`（决策检查、防改写）以及 `src/check.mjs:801` 的 `fileFault`
  - `src/authority.mjs:17,186`（By 列、委托、模式授权）
  - `src/governance.mjs:184-192`（治理报告比较旧决策行）
  - `src/floors.mjs:56,108,199,414,433`（模板推定、底线 4 角色锁）
  - `src/relaxations.mjs:252,270`（AD-16 确认记录）
  - `src/baseline.mjs:103,151-153`（按基线 profile 读基线决策表）
  - `src/garden.mjs:50`（garden 输出）
  - `src/retire.mjs:419-426,457`
  - `src/onboard.mjs:298-302,654,671`
  - `src/profile.mjs:54` 的 `decisions.file: "file!"` schema
- `start` 不直接读 `decisions.file`；它经 `src/start.mjs:80` 调 `impactWithChanges`，由 `src/impact.mjs:40-46` 读取。草案把 `start` 与直接读者并列，不准确。
- 两档不只让检查多一条路径：`core/GUIDE.md:146` 和 `src/floors.mjs:108` 把 `decisions.file` 锁为角色键，balanced/delegated 下不得更换。full 要认目录式来源，必须先在设计上给这条底线开口，否则会被自己判为放宽。
- 旧表冻结也不是小事：防改写按 `decisions.file` 配对基线与当前行（`src/decisions.mjs:263`、`src/check.mjs:1030`）。迁到 full 时旧表必须作为 legacy 整体冻结，且 `authority`/`relaxations`/`governance` 仍要能读到旧确认行和委托行，不能只让 `check` 认两种来源。
- Dex 事实核对无误：决策表 1 行在 `dex-trial/docs/decisions.md:7`，开放条目 3 条在 `dex-trial/docs/plan.md:5-7`（另 `:9` 记 owner 决定保留）。本仓库 33 行按 `docs/decisions.md` 数也对。“没有项目采用 full”只能确认 Dex 与现仓库，仓库外无法证明。

**问题 2：有无现在存在、只有 full 能去掉的故障**

没有。

- 草案列的两个触发条件都是假设，不是已观察故障。Dex 表 1 行、本仓库 33 行，都远未到“一次读不下”；合并冲突也没有实测数据。
- 单文件决策表现有门禁已经覆盖行被删、旧行被改写、状态非法倒退、By 不符（`src/check.mjs:1030`、`src/decisions.mjs:263`）。full 还会新增跨文件 ID 唯一、索引与正文一致、移动文件改链、全目录扫描等问题，不会只减少故障。
- 附录/候补里已把统计类需求明确列为“不做”（`research/迭代方案.md`“不做”），没有实测前不能据此立项。

**问题 3：若 owner 仍要做，最小第一片**

先做决策，不先写代码；顺序应是：

1. 由 owner 选定一个真实采用 full 档的试点项目，并定 `research/迭代方案.md` 第三节第 6 项：ID 格式、GUIDE 两档写法、旧表是否冻结为 legacy、本仓库是否迁移。未定这些，任何实现都在猜契约。
2. 第一片只做“一个决策来源接口 + 一个竖直切片”：先把读取统一到 `src/decisions.mjs` 的单一来源（返回行集，屏蔽单表/目录差异），在 full 下认“每文件一条决策、状态由目录表达”，保留旧表冻结；只实现条目结构检查和生成索引相等两项 gate。先不动 `retire`/`impact`/`start`/`onboard`/底线/确认行，把它们现有调用原样接到接口上，避免一次改十处。
3. 同时明确底线 4 对 `decisions.file` 角色锁的例外、旧确认行与委托行在 full 下的读取方式，以及迁移不重写历史（A5、AD-12）。

所以：现在不建是对的，且不应急着建最小框架；应该等真实需求触发，再由 owner 定第 6 项后按上述切片做。

AGREE
