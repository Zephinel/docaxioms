已按 `main` 核对（`src/relaxations.mjs`、`src/check.mjs`、`src/onboard.mjs`、`src/markdown.mjs`、`src/profile.mjs`、`src/manage.mjs`、`bin/docaxioms.mjs`、`templates/docaxioms.json`、`test/*.test.mjs`）。

## 1. 我第 3 轮的条件

| 条件 | 状态 | 说明 |
|---|---|---|
| A 差异行整行固定；少字段/写错不生效；显式 direct 无差异 | 已落下 | v4 用 `template:"direct"`。我上轮写的 `template:null` 是错的：`difference()` 填的是“检查采用的值”，见 `test/onboard.test.mjs:405` 的 `{"set":"card.maxLines","template":45,"now":60}`。v4 纠正了我，接受 |
| A 枚举 kind、非法值报错并回退 direct | 已落下 | 现有 `SCHEMA`/`KINDS` 机制直接支持 |
| B1 `recorded()` 整行规范化比较不变 | 已落下 | `relaxations.mjs:143-150` 不动 |
| B2 绑定唯一 active 决定；0 或多于 1 → direct + note | 已落下 | 这正是我 B 与 D 的冲突解；`recorded()` 给多 id 时 v4 判 direct，定死了 |
| B3 `autonomy` 键语义是“请求” | 已落下 | 我给了“改名或三处写清”二选一，v4 选后者（GUIDE 表、接入指南、init 节） |
| B4 输出位置、`--json` 数组、不污染 notes | 已落下 | 降级时该项标签会从 `ok` 翻成 `note`（`bin/docaxioms.mjs:62`），这是有意的；J 已证正常态全 `ok` |
| B5 只认 active，note 说清哪一种 | 已落下 | 列表覆盖了 partly superseded、落地节非标题、未提及、过渡文件等 |
| C-1/2/3 `history.base`、`card.file`、`landedSection` 判放宽 | 已落下 | 比我“有条件”的写法更干脆，接受；`history.base=HEAD` 不再静默空转 |
| C-4 log/ignore 按路径范围、log 禁 glob、原始文件集、点名文件 | **写法有问题** | 做法对（`check.mjs:139-159` 确实先按 ignore 过滤，必须在原始集上判），但“受检范围”的清单太窄，见下 (a) |
| C-5 schema 键审计 + 把少读文件的键纳入比较 | 已落下 | 并明确 `codeExtensions`、`research.openUntil` 判放宽 |
| C-6 `gonePaths` 摩擦 | 已落下 | 接受换规则简单 |
| D 同口径 transitions/realpath；落地必须是标题节 | **方向落下，写法有问题** | 落地用 `<docs>/README.md#autonomy` 对（`markdown.mjs:167-178` 只认标题，“一行声明”确实不行）；但模块边界不全，见 (b) |
| E ASCII 前缀、core 只写英文、计数来源 | 已落下 | 补一句：日志是现行文档，见 (e) |
| F 不写具体编号、不改既有表、`-d`/非 TTY、不再问模式 | 已落下 | |
| G 频率、`未验证项` 定义、不进 json、点名 | 已落下 | |
| H 过渡规则、键表补三键、CHANGELOG 并列、机械死锁停下问 | **写法有问题** | 根 CHANGELOG 的结论与本版判据冲突，见 (a) |
| I 排期 | 已落下 | |
| J 测试 | 大部分落下 | 缺 4 条，见 (f) |

### 落下的写法里的三个新问题

**(a) “受检范围”比检查实际读的少。** C 列的是 `reachable`、`entries`、角色文件、`log`、过渡文件、agent 文件；但检查读的是**全部** `currentDocs`：

- `descriptionDocs()` 从 `currentDocs` 过滤，不按 `reachable`（`check.mjs:337-343`），所以“路径/命令存在”“evolutionary”读根目录任何 `.md`；
- `uncovered` 对不在 `reachable` 的每个现行文档报失败（`onboard.mjs:296-303`），根 `CHANGELOG.md` 正落在里面；
- 代码检查读 `p.code`（`check.mjs:165`）。

自证矛盾：J 要求 `ignore: ["messy"]`（根目录、不在 `reachable`）判**放宽**——按 C 的清单它该是结构适配；H 又说根 `CHANGELOG.md` 加进 `log` 是**结构适配**——实际它同时解除 `uncovered` 失败和三处描述检查。两者不能同时成立。修法：把“受检范围”定义成“任一检查会读到的文件集合”（未应用 ignore 的 `currentDocs` ∪ `code` ∪ history ∪ 角色文件 ∪ 过渡文件 ∪ agent 文件 ∪ `log` 自身），再按此改 H 那句（根 CHANGELOG 也是放宽）。

**(b) 抽 `src/decisions.mjs` 的范围不够。** 模式函数要 `transitions()`（`onboard.mjs:117-129`）和 `identity/actual`（`onboard.mjs:42`），而 `onboard.mjs:5` 已经 import `check.mjs`。只抽“决策行 + allow 块”，`check` 要么 import `onboard`（成环），要么复制状态机（正是 v4 想消掉的分叉）。必须把 transitions（或“哪些 `init.replaced` 还在这里”的只读判定）和 identity 一起搬进新模块。

**(c) pending 公式没写。** v4 D 说“记在那条决定下的结构适配重新待确认”，但没说结构适配要不要抄进 D-x 的块；而 C 又说“D-x 自己的块里出现放宽行不算数”。同一块里两种行的语义不同，代码无从判。建议写成：`pending = 有效 delegated ?（非委托决定记录的放宽行）:（全部未记录行）`；结构适配不进记录、不必抄；委托失效自动回落为“全部未记录”，D 那句不必要求记录。并加一条测试：同一块里既有 `{"set":"autonomy",...}` 又有 `{"set":"reachable",...}`。

**(d) 结构适配没有工具输出。** 现在所有差异都以 `owner to confirm` 列出（`test/onboard.test.mjs:405`）。分类后结构项从该输出消失，只剩 agent 自己写的白话报告，“逐个点名”没有可引用的原始输出（A7）。要求 `onboard`/`check` 打出 structural 行。

**(e) E 的 `D-x` 有陷阱。** 日志是现行文档，`decision-unknown` 扫 `currentDocs`（`check.mjs:496-501`），日志里写一个不存在的编号会 FAIL。要写明 `D-x` 是**委托那条决定**（存在且 active），而不是 agent 自己的编号。

**(f) J 缺 4 条**：`ignore` 覆盖代码（如 `"src/legacy"`）；`entries` 新增的效果（见第 4 节第 4 条）；根 `CHANGELOG.md`；落地文档被退役或被 ignore。

## 2. agy 第 3 轮的条件

1. **只在降级时写 notes、与 onboard 同口径排除过渡文件 + 真实路径归一** — 接受（降级时标签转 `note` 正是他们要求的显示）；但 (b) 的模块问题不修就做不到“同口径”。
2. **原始文件集判 ignore、`entries` 与角色文件进禁区、不得删原 `docs/log.md`、`landedSection` 必须命中真实标题** — 接受，v4 三条都落了。`landedSection` 找不到标题记为缺陷表 + 报发现、不在本项修，也够（结构适配通道已关，风险不再是静默放行）；若“报一条发现”指新增 gate，请单独一条变更与测试，别混进本批。要注意他们的“按范围判”在本版清单下判不出 `"messy"`，见 (a)。
3. **落地必须是 Markdown 标题节、init 不写 `D-1` 字面量** — 接受，v4 D/F 已按他们的推荐做法（`<docs>/README.md#autonomy` + `D-<n>`）。
4. **日志前缀改纯 ASCII** — 接受，`Delegated (D-x):` 与 `test/check.test.mjs:758` 的汉字禁令一致。
5. **子目录开放研究迁根 `research`、CHANGELOG 与 `docs/log.md` 并列** — 接受；“并列不替换”也正好接住 C 的“删原 log 判放宽”。

## 3. 不采纳 agy“先按委托做完再请 owner 确认”

**接受这个不采纳。** 记录落下前有效模式就是 direct，按委托规则先做等于让一个未生效的请求产生已批准的后果；而且先做完再问，owner 面对的是既成事实，把 A0/A6 的“决定先于行动”倒置了。成本理由也站得住：直管下要问的只有 `differences()` 的待确认项，不是每件事都问。

补一句：这次询问本身要留痕（写进日志或报告，例如“asked owner: delegation not recorded”），否则 owner 一沉默，接入就停在那里没人知道。

## 4. 本版还会出问题的具体输入

1. `ignore: ["messy"]`（根目录，`messy/spec.md` 存在）→ 按 C 清单判结构适配，按 J 要求判放宽；两种实现都能过自己的测试。
2. 根 `CHANGELOG.md` 加进 `log` → 按 v4 判结构；实际同时解除 `uncovered` 失败（`onboard.mjs:296-303`）和三处描述检查（`check.mjs:337-343`）。
3. `ignore: ["src/legacy"]` → 这些 `.mjs` 退出 `p.code`（`check.mjs:165`），codeToDocs、code pins、“documents named in code”少读；C 清单不含 code → 误判结构。
4. `entries += "docs/old/README.md"` → 该文件不再需要被链到（`placed` 含 entries），它链到的孤儿文档也算“可达”；这是结构适配里唯一能放宽 gate 的一类，至少写进报告并加测试。
5. 同一 allow 块里既有 `{"set":"autonomy","template":"direct","now":"delegated"}` 又有 `{"set":"reachable",...}` → `recorded()` 按块取行（`relaxations.mjs:150`），两层语义没有写法，代码行为未定。
6. 按 v4 字面只抽“决策行 + allow 块” → `check` 拿不到 `moving`/identity：要么 `check → onboard` 成环，要么两份状态机。
7. 日志写 `Delegated (D-9): …` 而表里没有 D-9 → `FAIL decision-unknown`（日志在 `currentDocs` 里）。
8. 新项目 `## Autonomy` 有块、有编号但没有写出决定编号 → `recorded()` 要求该节文本提到 D-x（`relaxations.mjs:139-141`），模式回 direct + note；init 的提示文字要包含“这一节里写出编号”。
9. 落地文档被退役或加进 `ignore` → B 的 note 覆盖，但 J 没测。
10. 新写的提示文字里，内联代码若以 `docs/` 开头且文件不存在 → “paths named in current documents exist”直接 FAIL（`check.mjs:577-604` 按 `pathPrefixes` 匹配内联代码）。

## 结论

第 3 版的每条硬条件都落了，我上轮的 `template:null` 被纠正；本版只剩“范围/模块/公式/输出”四处写法问题，不改判据。

结论：有条件一致（条件：① “受检范围”改为“任一检查实际读到的文件集合”（未应用 ignore 的 `currentDocs` ∪ `code` ∪ history ∪ 角色 ∪ 过渡 ∪ agent ∪ `log`），并据此把 H 的根 CHANGELOG 改判放宽、让 J 的 `"messy"` 例自洽；② `src/decisions.mjs` 一并收 `transitions` 与 `identity/actual`，否则 check 成环或复制状态机；③ 写明 pending 公式与“委托决定的块里放宽行不算数、结构适配不必抄进块”的按行规则，并补“同块两行”测试；④ 结构适配要有 `onboard`/`check` 的输出行，供白话报告点名；⑤ J 补 `ignore` 覆盖代码、`entries` 新增、根 CHANGELOG、落地文档被退役四条测试，E 里写明 `D-x` 指委托那条决定）。
