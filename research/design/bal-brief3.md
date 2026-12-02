调研第 3 轮：balanced 与交互式 init 定稿确认（只读，不改仓库文件）。

同目录：bal-brief2.md（第 2 轮合并稿）、codex-bal2.md、agy-bal2.md（两方第 2 轮答复，都是有条件一致）。下面只列并入两方第 2 轮条件后的改动；第 2 轮“已一致 1–11”其余不变。请只核对这些改动：同意，或给出会失败的具体输入。

## 已一致 6、7 的交界（两方同一条件）
- balanced 不承认 agent 的允许行确认。一条 `By: agent (D-x)` 行只在 D-x 此刻 active 且是当前模式的有效委托行时才参与允许行归属（recorded 与“agent 名下”）；D-x 被 superseded 后，它的历史 agent 行只是证据，不计有效 recorded，也不触发 balanced 的 FAIL。balanced 下 FAIL 的是：本批新增或改动的 agent 行收下允许行。不改写旧 By，不要求删旧允许块。往旧落点新增允许行，仍按写时规则与 D3 拦。owner 在同一节新增 `By: owner` 行重新确认时，失效的 agent 行不再让它算“agent 名下”。

## D1 选择器（两方同意）
- 用 `@inquirer/select` 4.x（锁大版本，选经 Node 22.0.0 实测的发行版；顶层 engines 不代替依赖树与实测）；目录继续用 readline。
- 调用侧：`TERM=dumb` 不进 select，走编号列表加行输入；`theme` 固定可见的 `>` 光标，NO_COLOR 由库处理；捕获 `ExitPromptError`：Ctrl-C 退出 130、EOF 非零，都不进第二问、不写文件。第二问的 readline 同样显式处理 Ctrl-C 与 EOF（codex 探针：现有目录问答收到 Ctrl-C 退出 13，不是 130）。第一问清理完再建第二问。
- 验收：`\r\n` 同块与分块输入不误答第二问；两问各自 Ctrl-C / EOF；注入流（select 的第 2 个 context 参数）、窄窗口、resize、NO_COLOR、TERM=dumb；Node 22.0.0 与真实 Windows 终端。

## D2 init 写什么（取 agy 的写法；codex 第 2 轮已列为可接受的另一支）
- init 只写 profile 的 `autonomy`（direct 不写键），不代写 owner 决定行、不动决策表、不装钩子。
- 底线 1 全程照判，不因首次接入降为报告；§3“拿不到基线时底线 1、5、7 照判”原文不动。理由（agy D2-1/D2-2、codex 的同一输入）：首次接入降级会让缺授权的首个 PR 合入 main，下一个 PR 才 FAIL。不改 `--require-base` 的契约。
- init 选非 direct 时结束语不印“run: … check”，改印：`mode: <m> written to docaxioms.json; it takes effect once an owner decision records it (the onboarding guide says how): <onboard --guide 命令>`。接入指南写明：本次会话里人已明确选了模式（含刚在交互式 init 里选），agent 照记一条 `By: owner` 的决定行与 autonomy 允许行，不再重问；只有 agent 自己传的 `--mode` 不算人的选择。授权补齐前 check 因底线 1 失败是预期，接入指南写明。
- 迭代方案里“init 之后 onboard 应当直接通过”注明只对 direct（无改名文件）成立。
- 缺有效授权时，agent 不得据此新增委托决定、确认放宽或装钩子（底线 1 FAIL 本身就挡住了 agent 行的写时 gate）。

## D3 新增未登记差异（两方同意，并入条件）
- N = differences(T, 当前) − differences(T, 基线)，canonical 比较，同一模板对象 T。有可用基线 profile、当前 ∈ {balanced, delegated} 时，N 中每行都须被当前有效的确认收下（balanced 只认 `By: owner`；delegated 认 owner 或当前有效委托下的 agent），按 §2 的有效 recorded 判据——未改动的旧行不认领本批新塞进它落点的允许行。收下后仍过底线与同批规则。
- 不把存量 pending 升成 FAIL：原有 pending、撤回授权后回到 pending 的行照旧报告。首次接入与基线无可用旧版本时只报告；拿不到基线时明报算不出 N，计 degraded（`--require-base` FAIL）。验收单第 5 行仍是 pending ∪ N。
- 底线 4 加锁：基线已有的 `init.docs` 不许删改（agy：它决定模板参照系）。
- 保证范围写明：有基线时，新增的模板差异不能不登记就通过；不追溯存量 pending；`By: owner` 是声明不是证明。
- 这改变了 AD-16“pending 不失败”的退出行为（只在两种非 direct 模式、有基线时），列为 owner 拍板项，同步接入指南。

## D4 底线 5 与新仓库（并入两方条件）
- 不在 git 仓库：非 direct 下 FAIL。
- `history.base` 配置字面是 `HEAD`、`@` 或等价自指（如 `HEAD~0`、`@^0`）：FAIL。不按“解析后提交等于 HEAD”判（干净 main、合并后 main 上的 CI 正常相等）。
- `history.base` 为缺省 `origin/main` 而它不存在或求不出 merge-base（零提交、无 origin、空远端、未 fetch、浅克隆）：普通 check 出 degraded note，`--require-base` FAIL。显式改离缺省值时 ref 与 merge-base 都须可用，否则 FAIL。git 本身执行出错照报错。固定提交允许。

## D5 钩子
- 列为 owner 拍板项，推荐扩到 balanced（委托生效后安装，不覆盖已有）。若不扩：balanced 不装钩子，验收单第 3 行不提钩子（不装是常态，不制造噪声）；其余条文不依赖钩子。

## owner 拍板项（拟）
1. 新增 balanced 及三层边界（按替换成本判架构级）。
2. balanced 复用全部保护；By 为 agent 不得确认任何放宽。
3. 非 direct 且有基线时，新增未登记的放宽让 check 失败（改 AD-16 的退出行为）。
4. 交互式 init：先选模式再问目录；只写 profile；加 `@inquirer/select` 4.x 依赖。
5. 钩子安装授权扩到 balanced。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
