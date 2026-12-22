# 五个 agent 的会话开始事件：调研记录

2026-12-22 补：何时运行、dsh 怎么放、“不在会话结束时跑 `check`”这三处，已由 [agent-hooks.md](agent-hooks.md) 取代。文件夹现在叫 `src/agent-hooks/`。

这是记录，2026-12-22 由一个 subagent 写，写在方案之前。做法以[方案](session-settings.md)为准，配置以 `src/session-start/` 为准。调研时的配置原文和指南草稿已由它们取代，这里不留。其中 dsh 的那份不要照抄：它只看有没有 `docaxioms.json`，会在没有人同意的文件夹里运行程序。

产品版本：Claude Code 2.1.355、Codex 0.179.0、agy（Antigravity CLI）1.6.1、Pi 1.11.0、dsh（DeepSeek Harness）0.3.0-rc.4。docaxioms 是 0.1.0-alpha.3，系统是 macOS。

方括号是出处：[C1] 这类见“证据清单”，[实测] 见表的最后一行和最后一节。

## 1. 五个产品，七个问题

| | Claude Code | Codex | agy | Pi | dsh |
|---|---|---|---|---|---|
| 1. 事件和配置 | `SessionStart`，在 `.claude/settings.json` 的 `hooks` 里 [C1] | `SessionStart`，在 `.codex/hooks.json`，或 `config.toml` 的 `[hooks]` [X1] | `SessionStart`，在 `.agents/hooks.json`。顶层的键是钩子名，不用 matcher [G1][G2] | 扩展事件 `session_start`。扩展放在 `.pi/extensions/`，`.ts` 或 `.js` [P1] | 插件事件 `agent/created` [D1]。没有现成的命令钩子：要写一个插件，在 `cordis.patch.yml` 里挂上 [D2] |
| 2. 能否提交，要谁批准 | 能提交。交互会话里，接受信任框之后才跑；`-p` 不问，直接跑 [C1] | 能提交。要批准两次：先信任项目，再在 `/hooks` 里信任这条钩子。钩子一改就要重新批准 [X1] | 能提交 [G1]。CLI 启动时有自己的信任框 [G3]；`-p` 没有问，直接跑了 [实测] | 能提交。项目要先被信任：启动时会问，或用 `/trust`。`-p` 不问，没信任就跳过 [P2] | 不能。只找到个人配置：`~/.dsh/cordis.patch.yml`，或某个 profile 里的同名文件 [D2]。信任询问：没找到 |
| 3. 输出怎样到模型 | 纯文本就行。上限 10,000 字符，超出时存成文件，只给开头最多 2,000 字符。默认超时 600 秒 [C1] | 纯文本就行。上限约 2,500 token，按 4 字节一个算，约 10,000 字节；超出时只给头尾和文件路径。`additionalContextLimit` 可调。默认超时 600 秒 [X1][X2] | 只认规定的 JSON，多一个键就整份作废 [G2]。默认超时 30 秒 [G1]。上限：没找到 | 扩展自己调用 `pi.sendMessage` [P1]。超时写在扩展里。上限：没找到 | 插件自己调用 `agent.inject` [D1]。超时写在插件里。上限：没找到 |
| 4. 何时触发 | `startup`、`resume`、`clear`、`compact`、`fork` [C1] | 同左 [X1] | 新会话开始时一次 [G1]。恢复、清空、压缩：没找到 | `startup`、`new`、`resume`、`fork`、`reload`；压缩是另一个事件 [P1] | 类型里有 `startup`、`resume`、`clear`、`compact` [D1]。源码里只看到前两个被发出 [D3] |
| 5. 在哪个文件夹跑 | 会话当前的文件夹。`$CLAUDE_PROJECT_DIR` 是会话开始的文件夹 [C1]。从子文件夹启动，项目的钩子不加载 [C2][实测] | 会话的文件夹。从子文件夹启动，也会找到仓库根的 `.codex/`。文档建议用 `git rev-parse --show-toplevel` [X1]。专用变量：没找到 | `hooks.json` 所在的文件夹，所以先 `cd ..` [G2]。从子文件夹启动也有效 [实测]。专用变量：没找到，stdin 里有 `cwd` 和 `workspacePaths` [G1] | 用 `ctx.cwd`。`.pi/extensions/` 只在启动的文件夹里找，所以从子文件夹启动不加载 [P3] | 用 `ctx.workingDirectory.get(agent.session)`，是会话的文件夹 [D5]。当前文件夹没有 `docaxioms.json` 时，这份插件不跑 [实测] |
| 6. 失败或没装 docaxioms | 会话照常。错误只给人看，模型看不到 [C1] | 会话照常，标成失败 [X3]。本机另一条失败的钩子就是这样 [实测]。模型看不到错误 [X3] | 会话照常，错误写进日志 [G1]。`-p` 时屏幕上没有提示，模型也看不到 [实测] | 由扩展决定。这份会给人一条警告，模型看不到 [实测，RPC 模式] | 由插件决定。事件处理里抛错会让会话建不起来 [D1]，所以这份接住了错误。会话照常，人和模型都看不到 [实测] |
| 7. 自己读 `AGENTS.md` 吗 | 没有 `CLAUDE.md` 时读。有的话，靠 `CLAUDE.md` 里的 `@AGENTS.md` [C3] | 读，从项目根到当前文件夹，合计 32 KiB [X4] | 读，从当前文件夹到仓库根，每个文件 24,000 字节 [G4] | 读，不用先信任项目 [P2] | 读，从项目根到当前文件夹，合计 65,536 字节 [D4] |
| **实测结果** | 正例对，反例 `NONE`。没装 docaxioms：退出码 1，会话照常 | **正例没试成**，要本人先信任项目，再在 `/hooks` 里信任这条钩子。钩子放着、没批准：`NONE`，并警告项目未受信任。本机一条早已批准的会话钩子，内容到了模型 | 正例对，根和子文件夹都对；反例 `NONE`。没装 docaxioms：会话照常 | 正例对（用 `-e` 载入），反例 `NONE`。没信任的项目：自动发现不加载，也不提示 | 正例对（用 `--patch` 载入），反例 `NONE`。没装 docaxioms：会话照常 |

**该在什么时候跑。** 新开、恢复、清空这三种。压缩和分叉不跑：那时活干到一半，报告会把 agent 自己还没提交的改动列成“先处理”，它可能停下来问。这一条是推断，没有实测。

**`docaxioms start` 要在项目文件夹里跑。** 它不往上级找项目。在子文件夹里跑，报告里大多是“`docaxioms.json` could not be read”，退出码还是 0 [实测]。所以每份配置都要指对文件夹。

codex 审方案时补充的两条（同一份官方文档 [X1]）：

- 同一层的 `hooks.json` 和 `config.toml` 都登记了钩子时，两边都会加载，启动时有警告。同一条命令会跑两次。
- 链接的 worktree 里，项目层可以读主检出对应目录的钩子。命令仍在会话的 worktree 里跑。

## 2. 三个方案比较

| | A 只写文档（推荐） | B 命令 `docaxioms hooks --agent <名字>` | C 改输出格式 |
|---|---|---|---|
| 做什么 | 6 个文件加一张表 | 命令把配置写进项目，有东西挡着就什么都不改 | 只有 agy 需要。在它的配置里用一小段 `node -e` 包一下，已实测。不必给 `docaxioms start` 加参数 |
| 产品改了格式 | 改一份文件，随下一版发出。项目里放好的那份要自己改 | 同左。命令还要认得自己写过的旧格式，否则会当成别人的 | 写在配置里：改配置。做成参数：要等 docaxioms 发版 |
| 怎么发现失效 | 不会自动发现，要靠人看到新会话里没有报告。命令出错时谁看得到，见表的第 6 行。后果不重：`AGENTS.md` 那句话还在，agent 会自己跑 | 同左 | 同左 |
| 已有的设置 | agent 添加一项，人看差异 | 照 git 钩子的规则，有文件就不动。README 自己就建议在 `.claude/settings.json` 里写一条 deny 规则，照做的项目，命令会拒绝。要合并，就得改别人的 JSON | 不涉及 |
| 重复报告 | 那句话已经管住。问 Pi 下一步要不要运行 `AGENTS.md` 说的命令：有钩子时答 NO，没有钩子时答 YES [实测] | 同左 | 不涉及 |
| 本仓库能测的 | JSON 能解析；命令在样例项目里打印出报告；agy 的输出是规定的形状；Pi 和 dsh 的代码用替身跑一遍。都已试过，不用装这些产品 | 同左，再加每种格式的“没有、有自己的、有别人的、改过的、是链接” | 输出的形状 |
| 本仓库测不了的 | 产品还认不认这个格式；信任框 | 同左 | 同左 |
| 能不能一次做完 | 不能，批准要本人做 | 也不能，批准还是要本人做。dsh 还要写个人配置，超出了仓库 | 不涉及 |
| 长处 | 最少。人能看到放了什么 | 没有旧文件时，一条命令就放好，不会抄错 | 配置里不用写那段 `node -e` |
| 维护量 | 79 行配置，一组测试 | git 钩子只有一种格式，就用了 127 行代码、350 行测试；复审三轮都找出新问题，换了做法（AD-28）。这里有四种 | 很小 |

选 A 的理由：B 多出来的代码，换不来“一次装好”。A 失效时，退回到今天的样子，不会更差。

和公理、已有决定对照：

- A4、M3（一个事实只在一处手工维护）：配置只在包里有一份，指南指向它，测试直接读它。放进项目的是副本，会过时。能接受，因为那句话兜底。
- AD-2 到 AD-4、AD-15：只管 `core/` 和公理。接入指南可以点名产品。
- 计划第八节“适配”已经写了：“各产品读什么、有哪些钩子，写成文档里的一张表，不生成代码（A4）。” 方案 A 就是照它做。
- 依赖图第 7 步的设计写着“不给具体产品写会话钩子配置”。这和方案 A 冲突，所以要 owner 决定。
- 不要放进 `templates/`：`init` 会把那里的文件都抄进项目。

代价：每次开会话多等 1 到 4 秒（7 次计时，机器当时较忙），多一份报告的 token。写脚本调用的审查会话也会收到。

## 3. 证据清单

网页都是 2026-12-22 读的。本地文件随上面的版本安装。

**Claude Code**

- [C1] <https://code.claude.com/docs/en/hooks.md>：SessionStart、Workspace trust、退出码、10,000 字符上限、SessionEnd 的超时
- [C2] <https://code.claude.com/docs/en/settings.md>：共享的 `.claude/settings.json` 只从会话的主文件夹读
- [C3] <https://code.claude.com/docs/en/memory.md#agents-md>

**Codex**

- [X1] <https://learn.chatgpt.com/docs/hooks>（`developers.openai.com/codex/hooks` 转到这里）
- [X2] 源码标签 `rust-v0.179.0`：`codex-rs/hooks/src/output_spill.rs`、`codex-rs/utils/string/src/truncate.rs`
- [X3] 同一标签：`codex-rs/hooks/src/events/session_start.rs`、`codex-rs/hooks/src/engine/discovery.rs`
- [X4] <https://learn.chatgpt.com/docs/agent-configuration/agents-md>
- [X5] 同一标签：`codex-rs/exec/tests/suite/hooks.rs`（官方测试用了绕过信任的参数）

**agy**

- [G1] <https://antigravity.google/docs/hooks/>
- [G2] `~/.gemini/antigravity-cli/builtin/skills/agy-customizations/docs/hooks.md`
- [G3] <https://antigravity.google/docs/workspace-trust/>：限制模式说的是 Antigravity App，CLI 用自己的启动信任框
- [G4] `~/.gemini/antigravity-cli/builtin/skills/agy-customizations/docs/rules.md`

**Pi**（网页和本地自带的文档逐字节相同）

- [P1] <https://github.com/earendil-works/pi/blob/v1.11.0/packages/coding-agent/docs/extensions.md>
- [P2] <https://github.com/earendil-works/pi/blob/v1.11.0/packages/coding-agent/docs/security.md>
- [P3] `~/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist/core/resource-loader.js`

**dsh**（源码标签 `dsh-v0.3.0-rc.4`）

- [D1] <https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/docs/subsystems/core.md>；`agent.inject` 的说明在安装目录的 `dsh-agent/src/runtime-types.ts`
- [D2] <https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/apps/cli/reference/README.md>、<https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/packages/boot/app-boot/README.md>
- [D3] 安装目录 `/opt/homebrew/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/` 里的 `dsh-agent-loop/src/index.ts`、`dsh-agent/src/index.ts`
- [D4] <https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/packages/context/agent-instructions/README.md>
- [D5] 同一安装目录里的 `dsh-working-directory/README.md`
- [D6] 两个官方桥接包：<https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/packages/experimental/hooks-codex/README.md>、<https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.3.0-rc.4/packages/experimental/hooks-claude-code/README.md>

**本仓库**：`docs/decisions.md`（AD-2、3、4、15、20、26、27、28、32）、`research/迭代方案.md` 第二节和第八节、`research/design/graph-step7.md` 第 5 节和第 8 节、`src/onboarding.md`、`src/hooks.mjs`、`src/manage.mjs`、`test/hooks.test.mjs`、`README.md`。

## 4. 查了什么，没查什么

**试验怎么做的。** 每个产品一个临时项目，阶段卡里放一个随机词，`AGENTS.md` 和 `CLAUDE.md` 里没有这个词。问题里要求不运行命令、不读文件，只答这个词，没有就答 `NONE`。模型调用：Claude Code 3 次、Codex 2 次、agy 5 次、Pi 5 次、dsh 5 次。原定每个约 4 次，后三个多了 1 次：中途发现要加 `--offline`，用最终文字重跑了正例；dsh 另有一次插件没载入，Pi 另有两次用来试重复报告。

**反例和“没装 docaxioms”用的文字。** 反例不放钩子，和文字无关。“没装 docaxioms”一项，Claude Code 和 Pi 用最终文字重跑过；agy 和 dsh 的会话是加 `--offline` 之前跑的，之后只在本地重跑了 agy 的命令和 dsh 的插件（用替身）。

**没有试的：**

- Codex 的正例。要本人批准两次，见表。
- 交互界面。全部试验都是非交互的，信任框只看了文档。
- 恢复、清空、压缩。只试了新开会话，其余按文档写。
- Pi 信任项目之后的自动发现。试的是 `-e` 载入，和“没信任就不加载”。
- dsh 的 `web`，只看了配置，没开会话。两个官方桥接包 [D6] 也没试：它们标为 experimental，要装进个人的 profile，一个进程只读一份钩子文件。
- Windows 和 Linux。`$(…)`、`cd .. &&` 和引号在 Windows 上可能不行。Pi 和 dsh 那两份不经过 shell 直接调用 `npx`，也没在 Windows 上试（最终的 dsh 改为直接运行项目里的 `node_modules/.bin/docaxioms`）。
- 很长的报告。上限按文档和源码写，没有实际撑满。

**没有把握的：**

- Codex 那条旁证没有反例：只问了有钩子的会话里终端叫什么，没有关掉那条钩子再问。
- 钩子比那句话好多少，没有数据。没有量过 agent 会不会漏掉 `AGENTS.md` 里那句话。
- agy 对注入文字的长度有没有上限，恢复会话时跑不跑，都没找到。
- 子 agent 会不会也触发这些钩子，只在 dsh 的插件里排除了，别的没查。
- 没连网时，`npx` 的等待时间会随 npm 的重试设置变。70.6 秒是把源指到一个拒绝连接的地址时量的，只量了一次。

**顺带发现，不在本文范围：** 模板里那句 `npx --no-install docaxioms start` 没有 `--offline`，没装又连不上源时，也会等这么久。
