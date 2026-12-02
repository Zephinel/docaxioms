核对依据：`/Users/rexxin/Development/docaxioms-guide-links`（`modes-plan` 最新提交）下的 `research/design/mode-agreed.md`（含已更新的 §7）、`research/迭代方案.md`、`bin/docaxioms.mjs:203-255`、`src/manage.mjs`、`src/profile.mjs`、`src/relaxations.mjs`、`src/onboard.mjs`、`core/GUIDE.md`、`templates/AGENTS.md`、`src/onboarding.md`、`package.json`、`test/docaxioms.test.mjs`、`test/check.test.mjs`（只读，未改任何仓库文件）。

---

## 1. `balanced` 的定位与语义：初稿分层在哪里会失守，以及怎样改

初稿“人管产品意图＋架构＋放宽，agent 管局部实现”的大方向是对的，贴合“有工程老本、跨到陌生技术栈”的画像；但按**话题清单（技术栈、新增依赖、模块边界）**切“架构级 vs 实现级”，再配“实现级写 `By: agent (D-x)`”，在真实项目里会撞上 5 类具体失败输入：

### 1.1 五个会失败的具体输入

1. **借“实现级”静默锁死不可逆契约（问得太少 / 绕过）**
   - **输入**：owner 已拍板 `D-2`（“桌面端用 Tauri + SQLite，`By: owner`”）。随后做全文检索时，agent 把“用 SQLite FTS5 + `unicode61` 分词器 + 自定义迁移版本号表结构”当成“SQLite 定下后的局部实现选择”，自己写成 `By: agent (D-1)`（甚至只写进代码和 K3 描述）。上线攒了用户数据后，owner 发现中文分词效果不对，要换方案时磁盘 schema 与迁移链已经锁死。同理还有：在已定后端框架内，agent 自定“进程内内存 Map 存会话/限流状态”，单机测试全过，多实例部署直接坏掉。
   - **根因**：决定是不是架构级，看的不是“发生在技术栈选定前还是选定后”，而是**推翻它的替换成本是否跨模块、跨版本或涉及持久化数据/外部契约**。

2. **按“新增依赖 / 模块边界”字面硬切导致审批轰炸（问得太多，违背 A7）**
   - **输入**：初稿把“新增依赖、模块边界与公共接口”全归入必停下问人的架构级。跨平台全栈开发里，agent 加一个零传递依赖的开发期测试辅助包，或在 `src/` 内部把长文件拆成 `src/sync/retry.ts`（改动了内部模块边界与导出接口），按字面每次都要停下给 2–3 个选项等拍板，体验退化成比 `direct` 还碎的审批流；反过来，**一分钱依赖没加**，agent 自己手搓了一套非标跨端 IPC 消息格式或启用了带最低系统版本门槛的实验 API（如 Chrome 116+ 专属能力），按“没加依赖”反而漏过了。

3. **“实现级决定写 `By: agent (D-x)`”与 §2 的入表门槛互相挤压**
   - **输入**：`mode-agreed.md` §2（`:24`）规定 `By: agent` 行“只记跨会话约束后续实现、排除了合理备选的技术决定”。若把所有跨会话约束都划归“架构级（`By: owner`）”，剩下的单文件局部写法本来就不该进 `decisions.md`，`By: agent` 要么变成空集，要么把单函数实现细节塞满决策表。

4. **冷启动 agent 不知道 owner 的“老本”是什么（撞 A3）**
   - **输入**：初稿写“用人已懂的概念讲（例如类比 owner 熟悉的平台）”。按 A3（每个读者冷启动只拥有从入口可达的文本），若仓库里没有任何地方写明 owner 熟悉什么，新开会话的 agent 只能瞎猜（拿 Spring 类比给前 iOS 工程师看）；而若把“类比 iOS/移动端”写进 `core/GUIDE.md`，又违背 `core/` 跨项目通用与禁词原则（AD-2）。

5. **漏切“文档家务归谁”，接入与日常维护仍拿琐事烦人**
   - **输入**：复盘 `Dex-trial` 直管试跑（`trial-pause1.txt`），agent 停下来问的 6 组问题里，一半是纯文档整理家务（56 份已标 CLOSED 的旧阶段文档退不退 `history/`、`i18n_plan.md` 迁不迁 `docs/i18n.md`、过时的 Chrome 88+ 描述改不改成现行代码的 116）。如果 `balanced` 只说“放宽同 `direct`”，没写明**不放宽规则的文档维护归谁**，agent 保守起见仍会每退一份旧文档就停下问一次。

### 1.2 修改后的三层切分＋文档切分

1. **按“替换成本与外溢面”切成三层，而不是两层**：
   - **第一层：必问边界＋架构级决定 → 事前停下问人，记 `By: owner`**
     除 §1 必问清单（产品意图与 UI/UX、数据存留/导出删除、联网/隐私/账号/付费/发布/不可逆操作、许可证、治理）外，凡满足以下任一条的技术选择都属架构级：**日后推翻需要跨模块重写、迁移持久化数据或外部协议/IPC 契约、更换核心运行时/框架/构建链、引入或替换生产运行时依赖（含体积/原生绑定/供应链面变化）、或改变目标平台最低系统/浏览器门槛**。
     agent 停下给 2–3 个备选、各自代价与明确推荐项，不贴大段代码；人拍板后写 `By: owner`（第 3 列记选定项、排除项与理由，A8）。
   - **第二层：已定架构内的跨会话工程约定 → agent 自定，记 `By: agent (D-x)`，进验收单第 4 行**
     推翻时不伤持久化数据与外部契约、仅在代码库内部生效，但若不记下会让后续会话写出两套风格的选择——如内部目录组织、错误对象/日志字段约定、CSS token 命名、测试夹具与 mock 方式、重试/缓存局部策略、纯开发期工具选型。agent 自己定并记 `By: agent (D-x)`，交付时在验收单第 4 行用结果语言回显，owner 觉得别扭随时推翻。
   - **第三层：单处局部实现 → 不进决策表**
     不约束其他模块或后续会话的局部代码写法，只体现在代码与必要的 K3 描述中。

2. **文档侧切分明写**：
   - **不放宽检查的日常文档治理归 agent 主导**（同 `delegated`）：写/拆 K3 描述、对照现行代码修正失真描述、挂代码 pin 与 `codeToDocs`、把明显已完结的旧文档按规程退役进 `history/`、维护 `CURRENT.md` 与 `log.md`。
   - **两件事必须问人**（同 `direct`）：一是把旧文档里的隐含约束升格为现行 K2 决策行（如 `Dex-trial` 里的安全/兼容性既有约束）；二是任何 `docaxioms.json` 的放宽（`docaxioms-allow`）。

3. **解决 A3 类比锚点**：
   - `core/GUIDE.md` 只写通用规则：“用通用架构概念讲清取舍，不预设读者熟悉目标技术栈的生态黑话；若委托决定落点节写明了 owner 的技术背景，可据此做对照说明。”
   - 在项目自己的委托落点节（如 `AGENTS.md#autonomy`）留一行可选说明（如 `Owner background: experienced in iOS/Swift client architecture; new to web backend and cross-platform tooling`），冷启动会话每次都能读到（A3）。

---

## 2. `balanced` 与 `delegated` 的逐项对比，以及机械判据 vs 散文判据

| 维度 | `direct` | `balanced` | `delegated` | `balanced` 取哪边及理由 | 机械判据还是散文 |
|---|---|---|---|---|---|
| 必问清单（§1 产品/数据/外部/治理） | 全归人 | **归人** | **归人** | 同 `delegated`：涉及对用户的承诺与责任（A0） | **散文**（验收单第 4/6 行兜底） |
| 架构级技术决定 | 归人 | **归人（agent 给 2–3 选项＋推荐）** | agent 自定（`By: agent`） | 居中：守住跨栈 owner 看得懂、改起来最贵的骨架 | **散文**（无法从 diff 机械识别“架构 vs 工程约定”，A6、M2） |
| 架构框内跨会话工程约定 | 归人 | **agent 自定（`By: agent (D-x)`）** | agent 自定（`By: agent (D-x)`） | 同 `delegated`：免除跨栈工具链细节打扰，同时留痕防新会话分叉（A3、A8） | 读写结构校验是 **gate**；内容归类是**散文**；见于日志是 **aid** |
| `By` 列与读写时 gate | 可选；空算 owner | **必填；读/写时 gate 开启** | **必填；读/写时 gate 开启** | 同 `delegated`：只要允许写 `By: agent (D-x)`，就必须守住授权链与防冒充 | **机械 gate**（精确谓词） |
| **`docaxioms-allow` 放宽权限** | 只认 `By: owner` | **只认显式 `By: owner`（`By: agent` 收允许行即 FAIL；有基线时新增未确认放宽也 FAIL）** | `By: owner` 或有效 `By: agent (D-x)`（受底线＋同批约束） | **取 `direct` 并加严为 gate**：治理边界归人，且堵住“不写确认行反而过 `check`”的倒挂（见下 2.1） | **机械 gate**（精确谓词） |
| 底线 1–8 | 不开（底线 6 对偶作 aid） | **全开（1–8 全部 gate）** | **全开（1–8 全部 gate）** | **同 `delegated` 全开**（理由见下 2.2） | **机械 gate** |
| 同批规则 | 不开 | 原样保留（因禁 `By: agent` 放宽，恒被更严规则覆盖） | 开启（对 `By: agent` 放宽） | 无需特判，`balanced` 已完全禁止 `By: agent` 放宽 | **机械 gate** |
| 验收单 | 无 | **6 行同构**（第 4 行记工程约定，架构选项并入第 6 行） | **6 行** | **不加第 7 行**（理由见下 2.3） | 格式为**散文规程**；第 5 行集合由**工具机械算出** |
| Git 钩子 | 只给示例，不自动装 | **生效时由 agent 装受跟踪钩子，绝不覆盖已有** | **生效时由 agent 装受跟踪钩子，绝不覆盖已有** | 同 `delegated`：跨栈用户未必熟目标栈钩子工具，不覆盖已有已保护自定义配置 | 安装动作是规程/脚本，不作门禁 |
| `garden` 阈值 aid 与连线 aid | 连线/阈值不开（按需跑） | **开启** | **开启** | 同 `delegated`：日常改码与改 K3 描述仍由 agent 做，需每 10 次改码或 3 处映射变动提醒只读对账 | **机械 aid** |
| 交付与验收两段式（`deliver / accept`） | 单段关闭 | **两段式** | **两段式** | 同 `delegated`：代码是 agent 写的，跑通测试不等于跨端体验验收通过（A1），防提前删计划、封研究进 `history` | 初期散文规程，第 5 阶段进收尾命令 **gate** |

### 2.1 关键漏洞封堵：`balanced` 下不能只判“`By: agent` 不得收允许行”

推演一个具体失败输入：
- 项目已在 `balanced` 下完成接入（基线 `docaxioms.json` 无 `pending`）。某次任务里 agent 往 `docaxioms.json` 加了 `"ignore": ["packages/legacy"]`（假设该路径是新拉进来的目录，没撞底线 6/8），且**故意不写任何决定行收下它**。
- 如果规则只写“`By: agent` 的行不得收下允许行”：agent 写 `By: agent` 会 `FAIL`，**干脆不写决定行反而只进 `onboard` 的 `pending`（不影响退出码），日常 `docaxioms check` 和 CI `check --require-base` 全绿通过**——形成“老实登记报错、不登记过关”的倒挂！
- **改法（精确机械 gate）**：
  1. `balanced` 下，任何 `By: agent` 行的落点节若收下了 `docaxioms-allow` 行（或本批新增允许行只被 `By: agent` 行提到），`check` gate 直接 **FAIL**；
  2. 同时，在 `balanced` **且有基线 profile** 时（首次接入无基线 profile 时照 §3 只作报告，不阻塞 `onboard` 收集待确认项），若 `differences(模板, 当前)` 出现了不在 `differences(模板, 基线)` 里的新差异行，而当前未被显式 `By: owner` 的 `active` 决定行收下（即该新增行仍在 `pending`），`check` gate 直接 **FAIL**！（顺带看：`delegated` 下有基线 profile 时，相对基线新增的差异行若既无 `By: owner` 也无有效 `By: agent` 收下，同样应要求收下，否则 agent 不写确认行就能绕过同批规则！）

### 2.2 为什么 `balanced` 下底线 1–8 要全开，而不是只开一部分

1. **本地无作者身份证明（A6）**：没有远端审批前，agent 物理上能写 `By: owner`（包括误把 owner 一句“文档超长你处理下”理解成“批准把 `AGENTS.md` 预算调到 300 行”）。底线 2–8 锁住的是 docaxioms 自身成立的骨架。
2. **保护跨栈 owner 的注意力（A7）**：owner 懂软件架构，但未必熟 docaxioms 每个豁免键的副作用。底线 1–8 全开，能逼 agent 遇到超预算、断链、未覆盖文档时老老实实拆文档、修链接、退役旧文，**不准把“调高 `budgets` / 加 `pathExempt`”当成选项端给 owner 选**。
3. **合法出路一致**：真要改核心上限或正则豁免时，与 `delegated` 一样，由 owner 同批切回 `direct` 处理即可；实现上底线统一按 `autonomy !== "direct"` 判，零分叉。

### 2.3 为什么验收单保持 6 行、把架构选项并入第 6 行

架构决定发生在**开工/方案分岔时（事前停下）**，交付验收发生在**做完后（事后收口）**。交付时架构早已定完，若常驻第 7 行“需要你选的架构决定”，绝大多数交付单都会多一行“7. 没有”，白占 `≤10 行` 预算，还破坏了 `balanced` 与 `delegated` 共用的 1–6 行号习惯。
唯一要补的一条细则是：**交付验收单维持 `≤10 行`（第 5 行条目不计）；因“事前架构拍板 / 必问边界”停下时，沿用 1–6 骨架，但第 6 行的备选对比按“每题 ≤8 行（2–3 个选项＋取舍＋推荐）、最多 3 题”单算**，避免为凑 10 行把架构利弊砍成黑话口号。

---

## 3. 机制选型与对 `mode-agreed.md` 的修改条目

### 3.1 选第三个枚举值 `"balanced"`，不拆子参数

推荐在 `autonomy` 同一键取三值枚举 `"direct" | "balanced" | "delegated"`（缺省 `"direct"`），不搞 `delegated` 加 `scope` 子键：
- **无正交碎组合**：机械层只有“`By: agent` 能否确认放宽”一处开关，拆成多键会造出“审架构却允许 agent 自己放宽”等无意义组合，还会让 `differences()` 和确认行格式复杂化。
- **天然防提权（利用 AD-16 `canonical()` 精确匹配）**：进入 `balanced` 收下的是 `{"now":"balanced","set":"autonomy"}`，进入 `delegated` 收下的是 `{"now":"delegated","set":"autonomy"}`。如果 owner 只批了 `balanced`（`D-1` 收着 `"balanced"`），agent 私自把 `docaxioms.json` 改成 `"autonomy": "delegated"`，`D-1` 落点节没有 `"delegated"` 允许行，**底线 1 当场 FAIL**！

### 3.2 三态迁移规则（补齐原 §2 只考虑二态的地方）

设基线有效模式为 `M_base`（无基线 profile 时按 `"direct"`），当前有效模式为 `M_now`（缺省 `"direct"`）：
1. **当前有效委托校验（底线 1，当 `M_now ∈ {"balanced", "delegated"}`）**：全表必须**有且仅有一条** `active`、显式 `By: owner` 的决定行，其落点节收下精确匹配 `{"set":"autonomy","now": M_now}` 的允许行；同时不得有其他 `active` 行收着任何 `autonomy` 允许行。
2. **跨模式切换与离开校验（当 `M_base ∈ {"balanced", "delegated"}` 且 `M_now !== M_base`）**：无论是退回 `direct`，还是在 `balanced` 与 `delegated` 之间升降级，本批都必须**新增一条显式 `By: owner` 决定行，并将基线那条委托决定行标为 `superseded`**（拿不到基线时普通 `check` 出 `note`，`--require-base` 下 `FAIL`）。
   - 特效核验：从 `delegated` 降到 `balanced` 时，旧委托行 `D-1` 被标 `superseded`，此前挂在历史 `By: agent (D-1)` 名下的放宽按既有 §2 规则自动退回 `pending`（验收单第 5 行变长，由 owner 决定转入 `By: owner` 还是删掉），历史 `agent` 技术决定行在读时 gate 下仍合法——完全闭环！

### 3.3 `mode-agreed.md` 需改动的具体条目清单

- **标题、前提与 `§0`（`:1, :3, :8-9`）**：“两种模式”改为“三种模式（`direct` / `balanced` / `delegated`，缺省 `direct`）”；钩子规则适用范围改为“非 `direct` 模式（`balanced`、`delegated`）”；同一次发版增列 `autonomy` 的 `"balanced"` 值与交互式 `init`（及 `--mode`）。
- **`§1`（`:12-14`）**：补 `balanced` 角色定义、按替换成本划分的三层决定边界、不放宽文档维护归 agent、以及委托落点节可选的 `Owner background`；`templates/AGENTS.md` 条件句分“非 `direct` 共用必问边界”和“`balanced` 附加架构拍板边界”，生效时按当前模式打印一次。
- **`§2`（`:17-26`）**：
  - `:17` 进入非 `direct`：允许行 `{"set":"autonomy","now":"balanced"}` 或 `"delegated"`；
  - `:18` 两套作用域：底线按 `M_now !== "direct"` 判；`By` 规则按 `M_base !== "direct" || M_now !== "direct"` 判；
  - `:19` 离开委托 → 扩为上面的跨模式切换与离开规则（含 `balanced ↔ delegated` 与退回 `direct`）；
  - `:22-25` 放宽权限分流：`delegated` 下 `By: agent` 可收底线外允许行；`balanced` 下 `By: agent` 收允许行即 gate FAIL，且有基线 profile 时新增未确认差异须同批由显式 `By: owner` 收下（建议 `delegated` 下有基线时新增差异也须同批由 `owner` 或有效 `agent` 收下，防不写确认行绕过同批规则）。
- **`§3`（`:37, :39, :43, :44, :49`）**：底线 1–8 生效条件由 `delegated` 改为 `M_now !== "direct"`；底线 1 匹配当前 `M_now`；底线 5 明确全新未推送仓库的边界（见下 4.4）；底线 6 在 `balanced` 与 `delegated` 下均为 gate。
- **`§4`（`:53, :56`）**：钩子自动安装与 `garden` 阈值 aid 的条件改为有效 `M_now !== "direct"`。
- **`§5`（`:59-61`）**：验收单保持 6 行；注明 `balanced` 下第 4 行记工程约定、第 6 行含事前架构选项，事前停下拍板时第 6 行选项展开不硬挤 10 行。
- **`§6`（`:65`）**：两段式适用于 `balanced` 与 `delegated`。
- **`§7`（`:72`）**：第 3 阶段合入 `balanced` 与交互式 `init`，试点对照扩为 `direct / balanced / delegated`（复用第 1 阶段 `direct` 基线，第 3 阶段实跑 `balanced` 与 `delegated`）。
- **`§8`（`:77`）**：`KINDS.mode` 认 `"direct" | "balanced" | "delegated"`；`differences()` 在 `M_now !== "direct"` 时出 `{"set":"autonomy","now": M_now}`。

---

## 4. 交互式 `init` 设计细节

### 4.1 实现选型：用 Node 22 内置 `node:readline` 自写轻量模块，不加第三方依赖

核对 `package.json:33-45`：当前包只有 Markdown / HTML / glob 解析依赖，零 CLI 交互框架。`init` 目前只需要**一个三选一菜单＋原有的文档目录单行输入**，建议自写 `src/prompt.mjs`（约 70–90 行），不引入 `@inquirer/prompts` 或 `@clack/prompts`：
- **引入外部库的风险**：`@inquirer/prompts` 传递依赖多（`mute-stream`、`wrap-ansi` 等十余个包），升级频繁；`@clack/prompts` 在窄终端下多行说明重绘易留残影，且对非真实 TTY 的流注入测试不够友好。
- **自写的优势与唯一的坑**：零依赖、渲染帧可按字节断言、无需 `node-pty` 即可全平台单测。**必须避开一个 Node 经典坑**：若第一问对 `process.stdin` 开了 `emitKeypressEvents` + `setRawMode(true)`，Windows 终端按回车发送 `\r\n` 时，`\r` 结束第一问，紧随其后的 `\n` 会把新建 `readline/promises` 接口的第二问 `Documents folder (docs):` 直接按空输入秒跳过！**解法**：两问共用同一个 `src/prompt.mjs` 会话（同一个 `readline` 接口或统一的按键状态机：第一问选完切回行输入/行缓冲并吞掉紧跟确认键的配对 `\n`，全部问完再统一 `close()` 并恢复 `setRawMode`）。

### 4.2 交互界面、三段说明文案与终端兼容细节

- **语言一致性提醒**：现有 CLI 提示（`Documents folder (docs):`、`renamed ...`、`Nothing runs the check...`）全部是英文。为保持公开 npm 包界面统一，交互菜单应使用简明英文（中文解释留在中文设计文档与交流里）：
  - 默认高亮第 1 项 `direct`，支持 `↑`/`↓`（及 `k`/`j`、数字 `1`/`2`/`3`）切换、`Enter` 确认：
    1. **`direct` (default)** — *You own architecture, technical decisions, and check rules; the agent executes. Every decision and looser setting waits for your word. Best when you know this stack well and want full control.*
    2. **`balanced`** — *You own product intent, architecture, and check rules; the agent handles implementation conventions and doc upkeep. Before locking in stack, dependencies, data models, or contracts, it gives 2–3 options with trade-offs for you to pick; it cannot loosen checks without your approval. Best when you know software design well but are working across unfamiliar stacks.*
    3. **`delegated`** — *You state requirements and verify results; the agent owns technical decisions and doc upkeep under hard baselines. Only product intent, user data/privacy/billing/release boundaries, licences, and governance return to you. Best when you want to focus on outcomes end to end.*
  - 选定回车后，将菜单区擦除折叠为单行 `Mode: balanced`，再出第二问 `Documents folder (docs): `。
- **窄终端、无色终端、Ctrl-C、Windows**：
  - **窄终端与重绘**：不用 alternate screen（`\x1b[?1049h`）；按 `Math.min(output.columns || 80, 76)` 先硬算软折行后的**真实物理行数** `N`，重绘时用 `\x1b[${N}A\r\x1b[J`（上移 `N` 行并清到屏底），监听 `output` 的 `resize` 重绘，窄分屏下绝不吞前文或留残影。
  - **无色与哑终端**：选中态主标识用可见前缀 `>`（不单靠颜色）；`NO_COLOR` 存在时不发颜色码；`TERM=dumb` 时降级为一次性打印三项说明＋普通行输入 `Mode (direct / balanced / delegated) [direct]: `。
  - **Ctrl-C / 异常清理**：raw mode 下显式捕获 `\x03`（Ctrl-C）与 `\x04` / `end`；在 `finally` 与 `process.once("exit")` 双兜底恢复光标 `\x1b[?25h`、`setRawMode(false)`、`input.pause()`，清掉半截菜单，**零文件写入**，退出码 `130`。
  - **Windows**：Node >= 22 在 Windows Terminal / PowerShell / cmd 下原生支持 `setRawMode`、`emitKeypressEvents` 与 `\x1b[<N>A` / `\x1b[J`；避开 Unicode 花哨框线，只用 ASCII `>` 和普通空格缩进，编码零乱码。

### 4.3 非终端行为、旗标与校验顺序

- CLI 签名：`docaxioms init <project> [--mode <direct|balanced|delegated>] [--docs <folder>] [--core <folder>] [-d]`
- **先做写前拒绝，再进交互提问**（延续 `bin/docaxioms.mjs:228-230`）：先校验 `--mode` 枚举值、`--core`、已传的 `--docs` 以及 `initRefusal(root, core)`（目标目录不存在、已有 `docaxioms.json`、已有同名 `core` 目录），有问题直接报错退出，不让用户白答两道题。
- **部分传参**：终端下传了 `--mode balanced` 没传 `--docs` → 跳过第 1 问，只问文档目录；传了 `--docs notes` 没传 `--mode` → 只问模式，跳过文档目录；两项都传 → 不提问。
- **`-d` 语义**：与现有 `bin/docaxioms.mjs:215` 一致，`-d` 代表静默取全部默认值（`direct` + `docs/`），与 `--mode`、`--docs` 互斥（传了其一又传 `-d` 报错）；脚本静默指定非 `direct` 用 `docaxioms init . --mode balanced --docs docs`。
- **非终端（无 TTY 且未传 `-d` / `--mode`）**：不提问，取 `direct`，输出：
  `mode: direct (nothing to ask with no terminal; choose at a terminal, or pass --mode <direct|balanced|delegated>)`
  规程上写明模式只能由 owner 决定，agent 调用 `init` 不得擅自传非 `direct` 的 `--mode`。

### 4.4 `init` 落盘写什么，以及与 `onboard` / `check` / AD-16 的两个关键衔接点

这里如果处理不好，会让刚跑完交互式 `init` 的新项目当场报错：

1. **落盘策略（受控写入初始 `D-1`，不碰存量记录）**：
   - 选 `direct`：与今天完全相同（`docaxioms.json` 不写 `autonomy` 键，模板零变化，现有全部测试原样通过）。
   - 选 `balanced` 或 `delegated`：
     - **情况 A（项目原本没有 `<docs>/decisions.md`，由 `init` 新建模板表）**：`init` 在 `docaxioms.json` 写入 `"autonomy": "balanced" | "delegated"`；同时在新建的 `AGENTS.md` 末尾追加 `## Autonomy` 一节（写明当前模式并提及 `(D-1)`、附一行可选的 `Owner background` 注释提示、以及三行 `docaxioms-allow` 块 `{"now":"balanced","set":"autonomy"}`——注意放在文件末尾，不动 `AGENTS.md` 首段，确保 `test/docaxioms.test.mjs:631-656` 的入口首段契约测试继续通过！），并在新建的 `<docs>/decisions.md` 写入第 1 行 `D-1`（`Status: active`，`Landing: [AGENTS.md](<相对路径>#autonomy)`，`By: owner`）。
       **为什么必须这样写**：人在终端里亲手选定了模式就是一次真实的 owner 决定（A0）；对于全新空项目（无过渡文件），`迭代方案.md:304` 要求“`init` 之后 `onboard` 应当直接通过”，若不写 `D-1` 与允许块，用户照着 `init` 结束提示跑第一句 `docaxioms check` 就会直接撞**底线 1 FAIL**，逼一个刚选了 `delegated` 的用户手写 JSON 允许块和 6 列表格！
     - **情况 B（项目原本已有存量 `<docs>/decisions.md`）**：存量决策表是记录，**绝不改写**（守住 AD-14 与 `test/docaxioms.test.mjs:48`），也不往 `AGENTS.md` 写悬空的 `(D-1)` 引用；此时 `init` 只往 `docaxioms.json` 写 `"autonomy"`，打印一句提示，交由后续 `onboard` 列入 `pending` 在接入时一并处理。
   - **防无远端静默绕过的可见性**：`onboard` 首行 `replaced at init:` 紧接一行固定打印 `autonomy: <mode> (<recorded in D-1 | pending owner confirmation>)`；首次接入时的治理报告与验收单第 5 行也照常回显 `autonomy` 设置，人看一眼输出或 diff 就能核实。

2. **顺手排掉全新本地项目的“底线 5 首跑即崩”地雷**：
   - 看场景：用户 `mkdir app && cd app && git init`（还没有首个提交，或还没配 `origin/main`），跑 `docaxioms init .` 选了 `balanced` 或 `delegated`，接着照屏幕提示跑 `npx --no-install docaxioms check`。
   - 按 `mode-agreed.md:37, 43` 现文（“拿不到基线时底线 1、5、7 照判；5. `history.base` 必须能解析”），因为此时 `origin/main` 还不存在，**底线 5 会当场 FAIL**（这也让 `:37` 写的“拿不到基线时底线 2/3/4/6/8 只作报告”永远走不到绿灯）！
   - **衔接修法**：把底线 5 精确化为——**`history.base` 不得设为 `HEAD`（或 `@` 等自指引用）；当 `history.base` 被显式改离默认值 `"origin/main"` 时必须能解析；当保持默认 `"origin/main"` 而本地尚无提交或尚无 `origin` 远端时，日常 `check` 走统一的 `degraded` note（不 FAIL），CI 的 `check --require-base` 照旧硬 FAIL**！（若仓库已有 `origin/main` 后被删改，或浅克隆，在 `--require-base` 下均 FAIL；而在本地刚 `init` 完还没推远端时，新项目跑 `check` 不会莫名炸红，只出清晰的 `note`。）

### 4.5 测试怎么写

**采用“流注入单元测试＋子进程非 TTY 集成测试”，不引入 `node-pty`**：
1. **`src/prompt.mjs` 流注入测试（macOS / Linux / Windows 全跑）**：传入带 `isTTY: true` 与 `setRawMode` 桩的 `PassThrough` 输入输出流，逐键测试：默认回车得 `direct`、`↓`/`↑` 回绕、`j`/`k`、`1`/`2`/`3` 快捷键、每次移动时对应说明文本出现、确认后折叠成单行、窄列宽（`columns: 42`）下擦除行数精确等于折行物理行数、`NO_COLOR` 与 `TERM=dumb` 降级、`\x03`（Ctrl-C）必恢复 `setRawMode(false)` 与光标显示且不落盘、以及 **Windows `\r\n` 输入下第一问回车不会吞掉第二问 `Documents folder` 输入**。
2. **`test/docaxioms.test.mjs` 集成测试**：无 TTY 默认 `direct` 并打印提示；`-d` 静默取默认且与 `--mode` 互斥；`--mode balanced` / `--mode delegated` 在空项目与含存量 `decisions.md` 项目上的各自落盘结果，且生成的新项目直接跑 `check` 与 `onboard` 通过。

---

## 5. 排进总次序的位置与理由

- **位置**：并入**总次序第 3 阶段**（把“委托首版”改称“多模式首版（`balanced` / `delegated`）与交互式 `init`”），不单独拆前置阶段，“文档目录那一问”也保持现有单行文本输入（目录名是自由路径而非枚举，不改成选择器，也不提前单发空框架 PR）。
- **理由**：
  1. 第 1 阶段（直管基线）与第 2 阶段（保护层）完全不碰 `autonomy`，推进节奏零受阻；
  2. `balanced` 与 `delegated` 触碰的是同一批文件（`core/GUIDE.md`、决策表第 6 列、`templates/AGENTS.md`、`src/profile.mjs`、`src/relaxations.mjs`、`src/manage.mjs`、`bin/docaxioms.mjs`），合在第 3 阶段同一次发版发布，消费项目只需 `docaxioms update` 一次；
  3. 第 3 阶段末尾的试点对照可直接复用第 1 阶段的 `direct` 基线数据，在新副本上跑 `balanced` 与 `delegated` 两组对照，正好实测 `balanced` 下 agent 的提问是否精准收敛到“既有产品/架构约束＋放宽批准”，不再问纯文档搬家琐事。

---

## 6. 需要 owner 拍板的问题（5 条，附推荐答案）

1. **`balanced` 下“问人 vs agent 自定”的分界线**
   - **推荐**：不背话题名词，按**替换成本**切三层——跨模块重写、持久化数据/外部契约迁移、换核心栈/构建链、加生产运行时依赖、改最低平台门槛的决定事前给 2–3 选项请 owner 选（`By: owner`）；架构框内的跨会话工程约定由 agent 自定（`By: agent (D-x)`，进验收单第 4 行）；不放宽检查的日常文档整理与退役归 agent 主导，放宽检查与把旧文隐含规则升格为 K2 决定归 owner。委托落点节可附一句 `Owner background` 供冷启动类比（A3）。
2. **`balanced` 的机械门禁力度**
   - **推荐**：底线 1–8、不覆盖已有钩子的自动安装、`garden` 阈值 aid、连线 aid、两段式交付验收与 `delegated` **同样全开**；机械差异收敛在放宽权——`balanced` 下 `By: agent` 不得收任何 `docaxioms-allow` 行（gate），且有基线 profile 时新增的待确认放宽必须同批由显式 `By: owner` 决定行收下（gate）。
3. **交互式 `init` 选非 `direct` 时的落盘范围与全新未推送仓库的底线 5**
   - **推荐**：当项目原本无 `<docs>/decisions.md` 时，`init` 一并写入 `docaxioms.json` 的 `"autonomy"`、`AGENTS.md#autonomy` 的允许块及 `<docs>/decisions.md` 的 `D-1`（`By: owner`），让新项目 `init` 后立即可用；已有存量 `decisions.md` 时原封不动，只写 `docaxioms.json` 交 `onboard` 确认。配套规定：默认 `"origin/main"` 在尚无提交或尚无 `origin` 的本地新库上走 `degraded` note（CI `--require-base` 仍 FAIL），仅显式改坏 `history.base` 或设成 `HEAD` 时本地直接 FAIL。
4. **验收单行数与结构**
   - **推荐**：保持与 `delegated` 一致的 **6 行固定编号**，不加第 7 行；架构选项在事前停下时放第 6 行（事前拍板时第 6 行选项按每题 ≤8 行展开，交付验收单仍守 ≤10 行）。
5. **交互式 `init` 的语言与依赖**
   - **推荐**：界面文案与现有 CLI 一致用**简明英文**，基于 Node 22 内置 `node:readline` 自写选择器（零新增依赖）；`-d` 维持“取全部默认（`direct` + `docs/`）”且与 `--mode`/`--docs` 互斥。

结论：方向完全可行且与现有两模式骨架高度同构——把 `balanced` 收敛为单键第三个枚举值 `"balanced"`，机械层复用整套底线 1–8 与 `By` 授权链、仅收紧 `By: agent` 的放宽确认权（并堵上未登记放宽过 `check` 的倒挂），散文层按“替换成本三层切分＋不放宽文档家务归 agent”划界，再配合自写零依赖交互式 `init`（新表同写 `D-1`、存量表不动）并入总次序第 3 阶段同批发布，改动小而闭环严密。
