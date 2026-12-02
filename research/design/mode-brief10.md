调研第 10 轮：委托模式定稿确认（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief9.md（第 9 轮稿）、pi-mode9.md、agy-mode9.md（两方第 9 轮答复）。agy 只剩底线 4、6 的集合写法；Pi 另有 7 组条件。下面逐条并入，只列相对第 9 轮稿的改动。请只核对这些改动：同意，或给出会失败的具体输入。

## §0
- 改 core/GUIDE.md（By 列措辞等）与改 core/GARDEN.md（下文 Garden: 行格式）随一次 core.version 前进发布；“CI 的 `--require-base` 是硬门禁”在它实现前写成将来时（Pi）。

## §2 By 列与模式
- “委托有效”一律按现在时读：此刻是否存在有效委托（Pi）。撤回后，agent 名下的放宽回 pending。
- 模式的来源与改动归属（Pi 失败输入 6）：
  - 底线看 profile 的 `autonomy` 值：值为 delegated 就生效，不看确认行（底线只收紧，不需要授权）。
  - agent 的权限看确认：By 为 agent 的新行与放宽，要求 D-x 此刻 active、By 为 owner、其落地节收着 autonomy 确认行；删掉那行 → agent 的新行与放宽立即失效（FAIL / pending），不会让底线失效。
  - 把 `autonomy` 从 delegated 改成别的值（或删键），要求 base..HEAD 里有一条新增的 By 为 owner 的决定行把旧委托标 superseded；否则 FAIL（写时 gate）。
- AD-16 那一行（确认是 active 决定）并入同一条 owner 决定一起改：确认行的 By 为 agent 时，只在此刻有效委托下、且不在底线内的放宽才算 recorded（Pi）。

## §3 底线
- 底线 4：`reachable`、`entries`、`pathPrefixes`：基线（首次接入取模板）在基线树上的覆盖集不得缩小，三项各写一句方向。`log`：基线（首次接入取模板）原有的 log 文件不得移出 log（保住 3b 日志防改写）（agy）。
- 底线 6（在与 ignore 无关的枚举上，沿用 walk() 跳符号链接与 .DS_Store 的守卫；Pi）：
  - 受保护集合 P＝匹配 reachable 的 .md ∪ entries ∪ 角色文件（decisions.file、card.file、research.dir 下、research.items、history.dir 下、log 原有文件）∪ 过渡文件（init.replaced）∪ 任何大小写的 AGENTS.md / CLAUDE.md（两方）。
  - ignore（含 .gitignore）不得命中 P 的任何文件（两方）。
  - log 允许 glob，按展开判：新增的 log 文件（基线 / 模板原有之外）不得命中 P（agy；Pi 指出 glob 是已测试的能力，删去“log 不许用 glob”）。根 CHANGELOG.md 这类不在 P 里的文件可以由 By: agent 收下。
  - 模式：delegated 下是 gate；direct 下同一判据作 aid（首次接入多半是 direct，onboard 的 uncovered 建议里有“或放进 ignore”）（Pi）。那行“被 ignore 排除、无检查读的 .md”aid 两种模式都跑。
- 底线 7 允许集加 `core.source` 从缺失或 null 变成包常量（`update` 恒写它）（Pi）。
- 不变量 A：profile 没有 history 时退役判定无对象，只出 note（Pi）。

## §4
- `--require-base`：需要基线的检查在结果里返回结构化的 `{ base, degraded }`，`--require-base` 只看这个字段，不匹配 note 文本（Pi）。
- garden 第一阈值的锚：日志最新一条 `Garden:` 行之后；没有这样的行时，从仓库第一个提交起算（老仓库接入后会立刻触发第一次 garden，这是想要的）。`Garden:` 行的格式写进 core/GARDEN.md（随 §0 的版本前进）（Pi）。

## §5 验收单
- onboard 输出 recorded 的逐行内容（不只数量与决定 id），第 5 行照抄；治理报告与第 5 行列的来源一致：relaxations 的 pending / recorded、gonePaths 新增、codeExtensions 变化、core.* 变化、By: agent 名下的放宽（Pi）。

## §6 / §7
- 第 3 阶段交付“验收清单文字 + 一句指向收尾命令（待第 5 阶段）”；第 5 阶段把 accept 步序搬进命令（Pi）。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
