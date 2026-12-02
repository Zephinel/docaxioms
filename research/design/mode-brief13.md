调研第 13 轮：委托模式定稿确认（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief12.md（第 12 轮稿）、agy-mode12.md（agy：一致）、pi-mode12.md（Pi：有条件一致）。合并后的全文在 /Users/rexxin/Development/docaxioms-guide-links/research/design/mode-agreed.md（modes-plan 分支，未提交；本轮改动会写进去）。下面只列并入 Pi 第 12 轮条件的改动。请只核对这些改动：同意，或给出会失败的具体输入。

## §0
- 改 core/GUIDE.md 的同一提交里重算 docaxioms.json 的 `core.files` 摘要并前进 `core.version`；本仓库 docs/decisions.md 与 templates/docs/decisions.md 的表头、分隔行同时补第 6 格（Pi）。

## §2
- 允许行只在 `now.autonomy === "delegated"` 时出；“无条件”只指对照侧没有这个键也出（Pi：否则 direct 项目出 `{"set":"autonomy"}`，test/onboard.test.mjs:246、:618-619 红）。
- By：基线树里没有的新行必须显式写 By；空 By 只对基线已有的行算 owner。`owner` 去首尾空白、不分大小写；其它值按 GUIDE 的格式判，不合格式的单独报（Pi：空 By 的新行不能代签离开委托或进入委托）。
- 写明：普通 `check` 不是控制点，只有 `--require-base` 是；没有远端或基线解析失败的委托项目，离开委托的 gate 挡不住，GUIDE 照实写（Pi 第 11 轮 3(b)）。
- 验收项：test/onboard.test.mjs:618 那个用例的项目保持 direct（delegated 下 pending 首行是 autonomy 行，指南的静态例子块不等于 pending）（Pi）。

## §3
- 底线 6 的入口文件：仓库根的 AGENTS.md / CLAUDE.md ∪ 树里任何目录的 AGENTS.md / CLAUDE.md，但排除基线 profile 已经 ignore 的路径下的（Pi：新建 `svc/AGENTS.md` 再 ignore `svc` 被挡；`vendor/pkg/AGENTS.md` 在基线已 ignore 的 vendor 下，放行）。这条替代第 12 轮的“根 ∪ 基线树已有”。
- “基线树”一律取 `resolveBase` 的 merge-base，并按项目根相对化（与 check.mjs:87 的 `--relative` 同义；monorepo 子目录项目剥前缀）（Pi）。
- 无 git 时没有基线：底线 6 的 profile.ignore 一半只作报告，walk 收窄到 profile 点名的文件与项目文档目录树（init 的 docs 目录、research.dir、history.dir）；已知边界写明“无基线时不保护子目录入口”（Pi：.venv 里第三方 .md 刷屏）。
- reachable 并集按检查实际用的有效值取（模板写的 `(^|/)docs/` 与代码缺省 `^docs/` 不是同一个字符串，各按其值展开）（Pi）。

## §4
- degraded 列表按 base 字符串去重、顺序稳定；`codeToDocs[].base` 的退化自成一项，不被 `history.base` 正常掩盖（Pi）。

## §5
- 治理报告的行不复用 `difference()` 的 `template` 字段，改用 `from`（值是基线的）；报告不写成 `docaxioms-allow` 栅栏，GUIDE 写明“报告的行不用来抄进确认块”（Pi：抄进去会永久 pending）。
- 对照物分三种：有基线且基线有 docaxioms.json → 基线 profile；有基线但没有 docaxioms.json（首次接入）→ 模板；拿不到基线（degraded）→ 不列本批变化，只写“没有基线，看不出这一批改了什么”，不退回模板（Pi：否则老放宽重列）。
- `codeExtensions` 缩小：delegated 下由底线 8 挡（gate）；direct 下只进治理报告，靠人看（Pi 问它由谁管）。
- 验收单第 5 行的两个集合按 `canonical()` 去重后打印（Pi）。

## §6
- src/onboarding.md 的 `docaxioms-allow` 例子块仍是指南输出里第一个这样的块，仍是一行（test/onboard.test.mjs:616-619 取首个匹配）（Pi）。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
