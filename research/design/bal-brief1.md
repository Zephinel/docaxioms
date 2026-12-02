调研第 1 轮：第三种模式 balanced，与交互式 init（只读，不改任何仓库文件）。

仓库：/Users/rexxin/Development/docaxioms-guide-links（分支 modes-plan，最新提交）。必读：research/design/mode-agreed.md（direct / delegated 两种模式的三方定稿，§0–§8）、research/迭代方案.md 的“总次序”一节、bin/docaxioms.mjs 的 init 分支（约 203–250 行）、src/manage.mjs 的 init、src/profile.mjs、src/relaxations.mjs、core/GUIDE.md、templates/AGENTS.md、src/onboarding.md。

## owner 的新需求（2026-12-02，原话大意）
1. 新增第三种模式 balanced。场景：owner 以前做 iOS，熟悉移动端；现在做跨平台、基本涉及全栈，原有经验不够用，很多时候需要 agent 辅助决策；但有老本——基本概念、架构知识比完全的小白强。balanced 专为这类人设计：介于 direct（人是技术与文档 owner，agent 执行）和 delegated（人只提需求、验收成果，agent 是技术与文档 owner）之间。
2. init 改为交互式：执行 init 后先问用哪种模式，列出三个模式；光标移到某个选项时显示它的详细解释和适用情况。选好模式后，再问原有的文档目录。目前只做这两项，后续按需加。

## 我的初稿（供批驳，不是定论）
A. balanced 的语义（按“谁决定什么”分层）：
- 产品意图、必问清单（§1）上的事：同 delegated，回到人。
- 架构级技术决定（技术栈与框架、新增依赖、数据模型与存储、模块边界与公共接口、跨平台取舍）：agent 不自己定，给 2–3 个选项、取舍、推荐，并用人已懂的概念讲（例如类比 owner 熟悉的平台）；人选定后写 `By: owner` 的行（第 3 列记 agent 给过的选项与理由）。
- 实现级技术决定（架构定下之后的局部选择）：agent 依据一条委托决定 D-x 自己定，写 `By: agent (D-x)`，同 delegated。
- 文档治理的放宽：同 direct——agent 不能自己放宽，放宽由人按 AD-16 确认（因此 By 为 agent 的行不得收下放宽允许行）。
- 底线：同 delegated 全开（底线 1–8、同批规则）？还是只开一部分？请判断。
- 验收单：同 delegated 的 6 行，第 4 行改为“我替你定的实现细节”；另加一行“需要你选的架构决定”？还是并进第 6 行？
B. 机制：`autonomy` 加第三个值 `"balanced"`，按 profile 同一键；“哪些技术决定算架构级”是散文判据（写进 GUIDE / AGENTS.md 的条件句），工具只做能机械判的：balanced 下 By 为 agent 的行不得收下任何允许行；进入 / 离开 balanced 与 delegated 同样要 owner 行收下 `{"set":"autonomy","now":"balanced"}`。§2 的两套作用域把“delegated”换成“非 direct”，再在差异处单列。
C. 交互式 init：
- 终端里：先选模式（上下键移动、回车选定，光标所在项下方显示详细解释与适用情况，默认高亮 direct），再问文档目录（现有那一问）。实现用 node:readline 的 keypress 自写，还是加一个依赖（@inquirer/prompts、@clack/prompts 等）？本包现有依赖见 package.json。
- 非终端（agent 调 init、CI）：不问；`--mode <direct|balanced|delegated>` 指定，缺省 direct 并打印一句怎样选别的；`-d` 取全部默认。模式是治理决定，只能来自人：agent 不得替人选，非 direct 的模式要人当场选或明确给出。
- init 写什么：profile 的 `autonomy`；非 direct 时同时在决策表写一条 `By: owner` 的委托行并在其落地节写 autonomy 允许行（人在终端里选定，就是 owner 的决定）？还是只写 profile、让 onboard 把它列为 pending、由接入时补确认？
- 排期：交互式 init 依赖 `autonomy` 键（总次序第 3 阶段）；模式选择是否随第 3 阶段同批，还是“文档目录那一问改成选择器”可以先做？

## 请回答（中文，尽量一次列全，不要只挑几条）
1. balanced 的定位与语义：上面分层是否对、边界会在哪里失败（给具体输入：哪类决定会被错分、agent 怎样借“实现级”绕过、人怎样被问得太多或太少）；你会怎样改。
2. 和 delegated 的每一处差异：By 规则、底线 1–8、同批规则、验收单、必问清单、钩子、garden、两段式交付验收——逐项写 balanced 取哪边、为什么。哪些能机械判，哪些只能是散文。
3. 机制：第三个 autonomy 值，还是 delegated 加一个范围参数、或别的写法；对 mode-agreed.md 现有条文要改哪些（列条目）。
4. 交互式 init：交互细节（三段解释各写什么、默认项、窄终端与无色终端、Ctrl-C、Windows 终端）、实现选型（自写 vs 依赖，各自风险）、非终端行为与旗标、init 落盘写什么、和 onboard / AD-16 如何衔接、测试怎么写（伪终端还是注入输入）。
5. 排进总次序的位置与理由。
6. 你认为 owner 需要拍板的问题（≤5 条，带推荐答案）。

最后一行“结论：……”，写明你对方向的总体判断。
