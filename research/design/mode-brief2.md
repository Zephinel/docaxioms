调研第 2 轮：docaxioms 的“直管 / 委托”模式，合并稿（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

第 1 轮两份独立方案：Pi 在 /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/pi-mode1.md，agy 在同目录 agy-mode1.md；第 1 轮简报是同目录 mode-brief1.md（owner 的需求原话在里面）。请都读一遍。下面是 Claude 按“哪种设计在结构上更能防住问题”合并的草案。请逐条表态：同意 / 有条件同意（写明条件）/ 反对（写明理由和替代）。目标是三方一致，所以请指出你仍不能接受的地方，而不是重复你第 1 轮的全部方案。

## 合并稿

**0. 不变的底线（两方已一致）**
公理一字不改；A0 不变：委托只借出“工程与文档编目的回答权”，软件该做什么（用户能看到和操作什么、数据存哪和会不会丢、是否联网或付费）永远问 owner，用白话、带默认建议。检查（gate、aid、退出码、`--report`、`--strict-aids`）在两种模式下完全一样。永不可委托：改公理和 `update --accept-axioms`、手改 core 副本、切换模式本身、实质放宽检查（见第 3 条）。默认 direct；`init -d` 和非交互终端一律 direct。与 minimal / full 正交。

**1. 名字**
profile 键 `autonomy`，取值 `"direct"`（默认，可省略）/ `"delegated"`；中文“直管 / 委托”；对 owner 的白话：“技术细节问你，还是交给 agent、只问你软件要做成什么样”。理由：两方都否了“严格 / 宽松”；`authority` 与 A0 的 Authority 同词，容易读成“权威转移”，`autonomy` 说的是 agent 自主裁量的范围，正是这件事。

**2. 开关放在哪、怎样才生效（合并 Pi 的“不让一个词就能翻”与 agy 的“profile 是唯一机器事实源”）**
profile 键是唯一机器读取的值（M3）。但 `"autonomy": "delegated"` 是一项相对模板的差异，走 AD-16 已有机制：只有当一条状态正好 `active` 的 owner 决定（例如 D-1，“技术细节交给 agent”）在落地节里用 `docaxioms-allow` 抄下 `{"set":"autonomy",...,"now":"delegated"}` 这一行时才生效；否则 onboard 把它列为待 owner 确认，check 按 direct 对待并打印 note。这样翻开关至少要一行决定加一个落地节，在 diff 和输出里都藏不住；治理文件变更的报告（第二节其他小项）把 autonomy 的变化列为第一项。check 和 onboard 的输出第一行打印 `autonomy: direct` 或 `autonomy: delegated (D-1)`。

**3. 委托能消掉什么（采用 agy 的差异两分，代替 Pi 的四个类别）**
relaxations 把相对模板的差异分两类，由代码判定，不靠 agent 自觉：
- 结构适配：`history.base`、`log`、`decisions.id`、`decisions.landedSection`、`card.file`、新增 `entries`、不碰现行文档的 `ignore`（vendor、构建产物、测试夹具）。delegated 生效时，这些可以抄在 D-1 自己的 `docaxioms-allow` 块里记录，onboard 不再列为待确认，但仍打印一行计数（“4 项结构适配记在委托 D-1 下”）。
- 放宽检查：提高或删除 `card`、`budgets` 的上限；新增任何 `exempt`；删除模板的 `entries`、`pathPrefixes` 或整块角色；`ignore` 命中 `reachable` 范围内的文档、过渡文件或任意大小写的 agent 文件。即使在 delegated 下，也不能挂在 D-1 下，必须有一条独立的 owner 决定（D-1 自己的块里出现这类行时不算数，仍列待确认，并说明原因）。
Pi 的固定类别作用是防“委托一切”；这里由代码的两分和永不可委托清单承担，不再另设类别词表。

**4. agent 的决定记在哪（采用 agy 的方案 A，并补 Pi 的“看得见替你定了什么”）**
决策表仍只记 owner 的决定，GUIDE 的定义不改，不加 `By` / `Category` 列：避免把 agent 的选择写成 K2 规范（Pi 说的“权威洗白”，在这里根本不进表）。agent 在委托下的选择写进它们各自的归属：profile（结构适配，抄在 D-1 的块里）、现行描述、计划、history，并在日志里按日期记一条“依据 D-1 决定：……（理由）”，供报告和事后追查。owner 想把某个选择锁成规范，就新写一条自己的决定；想推翻，就说一句，agent 改掉并记日志。

**5. 切回直管**
owner 新写一条决定，D-1 改为 `superseded by D-k` 或 `withdrawn (...)`（A5、AD-12），profile 改回 direct。委托期间的文档、日志、history 不回滚；挂在 D-1 下的结构适配因为 D-1 不再 active，下次 onboard 自动重新列为待确认，由 owner 一次审完（agy 指出这是现有代码天然的行为）。不批量作废、不自动重问其余选择。

**6. 白话报告（两方一致）**
delegated 下，接入第 8 步和任务收尾给 owner 一份不超过 10 行的白话摘要：整理了什么（没删任何原有内容）、当前进度和待办、需要你拍板的软件问题（无则写无，最多 3 个、带默认建议）、还没实跑确认的地方。不出现 JSON 和内部键名。direct 下保持现在的技术报告。

**7. 先补定义（采用 Pi 的“第 0 级”，两种模式都受益）**
Dex 的 6 组问题里有几组是规则没写清。先在 src/onboarding.md 补上：曾是现行的文档退进 history 加横幅、从不是文档的才进 ignore、不得用 ignore 回避现行文档；面向用户的变更清单（CHANGELOG、release notes）是记录，可设为 log；比较基线从远端默认分支推，没有远端时用当前分支并接受 note；AGENTS.md 只抄项目里已有、已验证的规则，不发明；旧文档里像决定的话不追认为 owner 决定，列为待问或计划项。另外，direct 下的提问统一成一次批量、每个问题带推荐答案。这一级不改代码。

**8. 第一版范围**
core/GUIDE.md：profile 表加一行 `autonomy`；“Which document owns what”补半句（委托下 agent 的选择写进各自归属并记日志，不进决策表）。不新增二级标题（入口锚点契约）。改 core 走本仓库决策。
src/profile.mjs：`autonomy` 只接受两个值，其他值报 profile 错误并按 direct 运行。
src/relaxations.mjs、src/onboard.mjs、bin：差异两分；autonomy 本身是一项差异；输出第一行打印模式；D-1 块里的放宽检查项不算数。
src/onboarding.md：第 7 条的定义，以及 delegated 下第 2、3、7、8 步的分支和白话报告格式。
src/manage.mjs、bin、templates/AGENTS.md：`init --autonomy=delegated`；交互终端下在文档目录之后多问一句；delegated 时 AGENTS.md 加一行声明作为 D-1 的落地节、并在新建的决策表里提示用 owner 原话写 D-1（init 不替 owner 写决定）。
测试：每条都先在旧代码上失败；包括非法值、未确认的 delegated 列为待确认、D-1 块里的结构适配被记录而放宽检查项仍待确认、D-1 撤回后结构适配重新待确认、`init -d` 和非交互终端不进 delegated、输出第一行。
Dex 验证：同一个初始提交的两份副本，一份 direct、一份 delegated（owner 只给一句白话），比较 owner 被打断的次数、有没有放宽检查、决策表里有没有伪造的 owner 决定、白话报告是否看得懂、onboard 是否退出 0。

**9. 排期（合并两方）**
现在 Dex 的 direct 试跑停在等 owner 回答 6 组问题：先把它跑完作为基线（agy）。然后接入链收尾插入两项，排在原第 3 项“真实项目试跑”的收尾之前：
- 3a 补定义（第 7 条，只改文档），再在新副本上跑一次 direct，看问题剩几组（Pi）；
- 3b 委托模式（第 8 条），与原第 4 项 onboard 建议段一起做，因为建议段推出的确定值正是 delegated 下 agent 的答案、也让 direct 少问（agy）；
- 然后在新副本上做 direct / delegated 对照，完成第 3 项。
依赖：治理文件变更的报告与 3b 共用差异两分，紧邻做；依赖图第 3b 步（决策表防改写）之前，D-1 行不被事后改写这一条只靠输出和远端审批，文档里写明（A6）；依赖图第 5–7 步消费这个模式；第 0–4 步无依赖。

## 请回答
1. 逐条（0–9）表态。
2. 合并稿里你认为会出问题的地方（具体输入 → 会发生什么）。
3. 如果你坚持第 1 轮里与此不同的做法（例如 Pi 的 `By` 列、类别词表、“不设 profile 键”；agy 的方案 B 等），说清楚合并稿的做法在哪种情况下会失败。
中文。最后一行“结论：一致 / 有条件一致（条件……）/ 不一致（分歧……）”。
