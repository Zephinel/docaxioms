已读 `bal-brief1.md`、`bal-brief2.md`、`codex-bal1.md`、`agy-bal1.md`，对照仓库源码与 `mode-agreed.md` 核对完毕（只读，未改任何仓库文件）。

---

## 一、已一致部分（1–11）核对

**1–5、8–11 全部同意**。

**第 6、7 条之间有一处交界条件需在正文写死（否则切换模式会误报 FAIL）**：
- **失败输入**：项目原为 `delegated`（`D-1` 为 `By: owner`），期间 `D-4`（`By: agent (D-1)`，`Status: active`）在落点节 `docs/architecture.md#vendor` 收下了 `{"now":"vendor","set":"ignore"}`。随后 owner 切到 `balanced`（新增 `D-8` 收下 `"balanced"`，把 `D-1` 标 `superseded`）。按第 7 条，历史 `D-4` 行保持 `Status: active` 仍合法，旧允许行退回 `pending`；但如果第 6 条（“`balanced` 下 `By` 为 `agent` 的行收下任何允许行即 FAIL”）按字面扫全表所有 `active` 的 `By: agent` 行及其落点块，历史留存的 `D-4` 会当场触发第 6 条 **FAIL**，且若 owner 在同一小节新增 `By: owner` 的 `D-9` 重新确认该行，还会撞上 `mode-agreed.md:60`“任一 `By` 为 `agent` 就算 `agent` 名下”。
- **写死口径**：一条 `By: agent (D-x)` 行只有在其引用的 **`D-x` 此刻仍 `active` 且有效**时，才参与 `docaxioms-allow` 的归属（`recorded` 与 `agent` 名下判定）；一旦 `D-x` 被 `superseded`，历史 `D-4` 行不再收下任何允许行——这样在 `balanced` 下，第 6 条 FAIL 只拦“引用当前有效 `balanced` 委托行（或本批新增/改动）的 `By: agent` 行收允许行”，`delegated → balanced` 切换时的历史 `agent` 行既不误报 FAIL，也不会污染后续 `By: owner` 对同一块的重新确认。

---

## 二、分歧逐条表态（D1–D5）

### D1 选择器用 `@inquirer/select` 4.x 锁大版本：**同意（附 3 条调用侧防呆）**

同意你的取舍：终端宽字符折行宽度、窗口缩放重绘行数的计算与手写 HTML 解析确实同类，锁 `@inquirer/select` `4.x`（`engines: >=18`，兼容本包 `>=22.0.0`）加现有 `readline` 问目录更稳。核对了你点名的三类潜在失败输入，都在调用侧用十余行胶水即可兜住，不构成选型阻碍：

1. **`TERM=dumb` 不会由库自动降级（会打满屏 ANSI 码）**：`@inquirer/select` 内部固定发 `\x1b[?25l` 与擦除序列。调用前加一行分流：`process.env.TERM === "dumb"` 时不进 `select()`，直接走 10 行代码的编号列表＋现有 `readline` 行输入，即可兑现已一致第 9 条。`NO_COLOR` 则已由其底层 `yoctocolors-cjs` 原生支持，传 `theme: { icon: { cursor: ">" } }` 即可固定可见的 ASCII `>` 光标。
2. **Ctrl-C 与流关闭（EOF）的退出码**：用户按 Ctrl-C 或输入流提前关闭时，`@inquirer/select` 不会退出 `130`，而是 reject `ExitPromptError`；若落入 `bin/docaxioms.mjs:257` 现有外层 `catch`，会打错误文案并退出 `1`。需在调用处捕获 `ExitPromptError`：SIGINT 映射为退出码 `130`，EOF 映射为非零退出（`1`），且绝不继续执行第二问 `readline`。
3. **与第二问 `readline` 共用 `stdin` 及测试注入**：`@inquirer/core` 结束时会调内部 `rl.close()`（复位 `setRawMode(false)` 并 `pause` `stdin`），紧接着第二问 `readline/promises` 的 `createInterface` 会重新 `resume()` `stdin`，真人分两次按键在 POSIX 与 Windows 下正常；唯一要注意的是单测不要把两问的按键塞进同一个同步 `chunk` 一次推入（第一问的 `rl` 读走整块缓冲会吞掉同一 chunk 尾部字节），分步喂事件即可。组件测试直接用 `@inquirer/select(config, { input, output })` 原生支持的第 2 个 `context` 参数注入流，无需引入 `node-pty`（若不装 `@inquirer/testing` 也完全可测）。

---

### D2 `init` 选非 `direct` 只写 profile，且首次接入把底线 1 降为报告：**同意“只写 profile”，但反对“首次接入把底线 1 降为报告”（真有绕过口与次轮炸弹）**

同意采用 Codex 的 **`init` 只写 `docaxioms.json` 的 `"autonomy"`、不自动代写 `By: owner` 决定行**（不碰存量表、不替人落记录，契合 A0/A6）；但**把底线 1 在“没有基线 profile（首次接入）”时降为报告，会造出两个确定性故障**：

1. **失败输入 D2-1（你问的“首个 PR 直接带 `autonomy` 进 `main`”——确实一路全绿合入，并在下一个 PR 炸穿 `main`）**：
   - 复现：首个接入 PR 在 `docaxioms.json` 写 `"autonomy": "delegated"`（或 `"balanced"`），**不写任何 `D-1` 决定行**。此时 `origin/main` 尚无 `docaxioms.json`，属“没有基线 profile（首次接入）”：
     - 若底线 1 降为报告，CI 跑 `docaxioms check --require-base` **退出 0（绿）**；
     - 本地或 CI 跑 `docaxioms onboard`：`onboard` 只把 `level !== "aid"` 的检查计入 `failing`（`src/onboard.mjs:373`），而 `pending` 里的 `{"now":"delegated","set":"autonomy"}` **从不影响退出码**（`bin/docaxioms.mjs:186`），所以 `onboard` **也退出 0（绿）**！
   - 后果：未获任何 `By: owner` 记录的 `delegated` 配置全绿合入 `main`（期间其他首次接入降级项也只作了报告）。更糟的是，**合入 `main` 的下一秒**，`origin/main` 就有了合法的 `docaxioms.json`；此后任何人在新分支提第 2 个普通 PR，不再属于首次接入，底线 1 恢复为硬 gate 并当场 **FAIL**，整条 `main` 被前一个绿 PR 埋下的雷锁死。

2. **失败输入 D2-2（全新空项目首跑全绿、推上 `main` 后第一次拉分支必崩）**：
   - 复现：用户在全新空仓库跑交互式 `init` 选 `balanced` → 跑 `check`（因无基线 profile，底线 1 只报告，退出 0）→ 跑 `onboard`（无过渡文件，`pending` 不阻断，退出 0）→ 用户以为全部办妥，`git commit && git push -u origin main`。随后拉 `feat/a` 改一行文档跑 `check`，此时 `origin/main` 已有 `docaxioms.json`，底线 1 突然报 **FAIL**。

- **修法（既不让 `init` 伪造记录，又彻底堵死绕过口）**：
  1. **底线 1 全程保持硬 `gate`（即使没有基线 profile 或拿不到基线也照判，维持 `mode-agreed.md:37` 原文“底线 1、5、7 照判”不动！）**：这样未补 `D-1` 的非 `direct` 项目既过不了 `check`（含首个 PR 的 CI），也过不了 `onboard`（因 `onboard` 汇总所有 gate 失败），绝不可能带病合入 `main`。
  2. **消掉“`init` 完立刻跑 `check` 当场红”的惊讶感，靠 `init` 结束语分流即可**：在 `bin/docaxioms.mjs:245`，当所选模式为 `direct` 时照旧印 `run: npx --no-install docaxioms check`；当所选模式为 `balanced` 或 `delegated` 时，明确印出：
     `mode: <balanced|delegated> written to docaxioms.json (not active until an owner decision records it; follow ... onboard --guide)`
     同时在 `src/onboarding.md` 写明：若用户在本次会话或刚跑的交互式 `init` 中已明确选定模式，agent 按该决定落一条 `By: owner` 的 `D-1` 与允许块即可，不必再停下重问一次；在 `迭代方案.md:304` 注明“缺省 `direct` 且无改名文件的 `init` 后 `onboard` 直接通过；非 `direct` 需先记录委托决定行”。

---

### D3 非 `direct` 且有基线 profile 时，本批新增未登记放宽判 FAIL：**同意（5 处衔接全部成立，补 1 个小守卫）**

逐项核对你点名的 5 处衔接：

1. **与 AD-16（含模板升级与模式降级）的衔接**：
   定义本批新增/改值集合 `Δ = { x ∈ differences(模板, 当前) | canonical(x) ∉ canonical(differences(模板, 基线)) }`（两侧用当前包同一个 `template` 对象）。
   - **模板升级不误伤**：包升级改了模板默认值而项目值未动时，`D_now` 与 `D_base` 同步变化，`Δ` 为空，不会因升级包把既有项目炸红。
   - **`delegated → balanced` 切换不卡死**：切换前由旧 `By: agent` 收下的存量放宽早已在 `D_base` 中，不在 `Δ` 里；切到 `balanced` 那一批旧放宽按第 7 条退回 `pending` 进验收单第 5 行提醒 owner 审视，而不会强迫切换 PR 当场重签所有历史项才能合入。
   - **需补的 1 个小守卫**：`src/relaxations.mjs:21` 用 `profile.init?.docs` 推算 `templateProfile(docs)`；底线 4 应顺手锁住基线已有的 `init.docs` 不许删改，防止篡改 `init.docs` 更换 `D_now` 的模板参照系。
2. **与验收单第 5 行的衔接**：完全同源。`mode-agreed.md:61` 第 5 行有基线时印的正是 `当前 pending ∪ Δ`：未登记时被 D3 gate 挡在提交前；按规程登记后 `check` 放行，该项因属于 `Δ` 仍照常印在验收单第 5 行供人审阅。
3. **与 §3“拿不到基线”及“首次接入”的衔接**：首次接入（基线树无 `docaxioms.json`）与拿不到基线（`degraded` 非空）时均算不出 `D_base`，与底线 2、3、4、6、8 一致降为只作报告（拿不到基线时计入 `degraded`，CI `--require-base` 下硬 FAIL）。（注：首次接入若真有漏在 `pending` 里的普通放宽进了 `main`，只是首轮没被 gate 拦，后续仍在每次 `onboard` 与验收单第 5 行的 `当前 pending` 里持续露面，与现行 AD-16 一致。）
4. **与同批规则的衔接**：正好补上 `delegated` 原有的绕过洞——此前 agent 改 `vendor/x` 同批加 `"ignore": ["vendor"]`，只要故意不写 `By: agent` 确认行就能绕开同批规则；现在不写撞 D3 FAIL，写 `By: agent` 且动了基线文件撞同批规则 FAIL，两头合围。
5. **owner 当面口头批准、agent 落笔**：零误伤。按既有规则（“By 记谁决定，不记谁敲”），agent 同批写一条新增或改动的显式 `By: owner`、`active` 决定行收下该 `Δ` 行即通过。

---

### D4 底线 5 与全新本地仓库：**同意，但必须补防“干净 `main` 上 `origin/main === HEAD` 误败”**

核对通过，对 `balanced` 与 `delegated` 同样适用；但实现底线 5 的“不许指向 `HEAD` 自身”时，有一个必踩的失败输入必须写清：

- **失败输入 D4-1（在干净 `main` 分支或合并后的 `main` CI 上跑 `check`）**：
  项目的 `history.base` 是合法的默认 `"origin/main"`。开发者合并 PR 后在本地 `git checkout main && git pull`，或 CI 在 `push` 到 `main` 事件上跑 `docaxioms check`（见 `README.md:57`：“On the base branch itself, such as a push to `main`, the base is HEAD”）。此时 `commitOf("origin/main") === commitOf("HEAD")`！如果把“不许指向 `HEAD` 自身”写成**比较解析后的提交 SHA 不等于 `HEAD`**，干净 `main` 上的每次 `check` 都会误报底线 5 **FAIL**！同理，刚在当前分支创建的标签或分支起点也会撞上。
- **精确写法（4 条判据，无误伤）**：在当前模式 ∈ `{balanced, delegated}` 下：
  1. 不在 Git 仓库内（`!inGitRepo(root)`）→ **FAIL**（守住“委托/协作模式要求项目在 git 里”）；
  2. `history.base` 配置字符串本身指向 `HEAD` 或 `@`（如 `/^(?:HEAD|@)(?:[~^]0)*$/i`，或等于当前检出的本地分支名？注：本地分支名在特性分支上不等，但禁掉 `HEAD`/`@` 字面自指即可；不按解析后 SHA 相等判 FAIL）→ **FAIL**；
  3. `history.base` 显式改离缺省值 `"origin/main"` 且无法解析或与 `HEAD` 无 `merge-base` → **FAIL**；
  4. `history.base` 保持缺省 `"origin/main"`，而仓库尚无任何提交或尚无 `"origin/main"` 引用 → 普通 `check` 不判 FAIL，走统一的 `degraded` note；`check --require-base` 照旧 **FAIL**。（若 `"origin/main"` 存在但因浅克隆等无 `merge-base`，两边都可判 FAIL 或按 `degraded` 在 `--require-base` 下 FAIL，保持与 `resolveBase` 同口径即可。）

---

### D5 `balanced` 下的钩子：**同意列给 owner 拍板；已核若不装钩子无其他机制耦合**

已逐节核查 `mode-agreed.md` 与 `迭代方案.md`：没有任何 gate、底线或收尾检查依赖本地钩子是否存在（§0 已定钩子只是本机便利）。
若 owner 拍板 **`balanced` 不自动装钩子**，只需同步收窄两处散文表述，其余条文零影响：
1. **验收单第 3 行（`mode-agreed.md:53, 59`）**：“含钩子没装”只在允许自动装钩子的模式（`delegated`）因检测到已有钩子跳过安装时才写；`balanced` 下不装钩子是常态，不在第 3 行反复报“钩子没装”（防 A7 噪声）。
2. **开工核对规程**：新克隆后检查 `core.hooksPath` 是否丢失的提示只对 `delegated` 生效。
（我们仍推荐 owner 批准把“不覆盖已有钩子的自动安装”扩到 `balanced`。）

---

## 三、需要 owner 拍板的问题（4 条，附推荐答案）

1. **新增 `balanced` 模式及三层决定边界**：`autonomy` 取 `direct | balanced | delegated`；`balanced` 下产品/数据/外部责任与**按替换成本判定的架构级技术决定**（跨模块重写、持久化数据或跨模块/外部契约迁移、换核心栈/构建链、新增长期生产依赖、改平台门槛、推翻既有 owner 决定）由 agent 给推荐与可行备选请人拍板（`By: owner`），已定方向内的跨会话工程约定与不放宽规则的日常文档维护归 agent（`By: agent (D-x)`，进验收单第 4 行）。**推荐：同意。**
2. **`balanced` 的保护层与放宽门禁**：复用全部底线 1–8、6 行验收单、两段式交付验收、`garden` 阈值 aid 与连线 aid；禁止 `By: agent` 确认任何 `docaxioms-allow` 放宽，且非 `direct` 模式有基线 profile 时新增放宽必须同批被有效决定行收下（`balanced` 只认 `By: owner`，`delegated` 认 `owner` 或有效 `agent`）。**推荐：同意。**
3. **钩子自动安装授权是否扩至 `balanced`（D5）**：将已批准的“模式生效时允许 agent 安装受 Git 跟踪的钩子、绝不覆盖已有钩子”同样用于 `balanced`。**推荐：同意**（若不同意，仅把自动装钩子及验收单第 3 行的“钩子没装”提示限缩在 `delegated`）。
4. **交互式 `init` 与只写 profile 策略（D1、D2）**：终端下先用单选菜单选模式（英文界面，默认 `direct`，光标处显示说明与适用场景，锁 `@inquirer/select` 4.x 并配 `TERM=dumb` 降级），再自由输入文档目录；`init` 只在 `docaxioms.json` 写模式，不自动代写 `By: owner` 决策行，委托授权行在接入/启用时补齐（底线 1 全程保持 gate）。**推荐：同意。**

结论：有条件一致（条件：① D2 采纳“`init` 只写 profile”时，底线 1 必须全程保持硬 gate、不能在首次接入降为报告——否则未写 `D-1` 的 PR 可全绿合入 `main` 并在下一个 PR 锁死 `main`，空项目也会首跑绿、推上 `main` 后次轮崩；靠 `init` 在非 `direct` 下打印“待补 `By: owner` 决定行后生效”的提示语化解首跑惊讶；② D4 底线 5“不许指向 `HEAD`”只禁配置字面自指如 `HEAD`/`@`，不按解析后 SHA 等于 `HEAD` 判 FAIL，防干净 `main` 检出或合并后 CI 误败；③ 已一致第 6、7 条交界处写明：旧委托行被 `superseded` 后，历史 `By: agent` 行不再主张允许行，不触发 `balanced` 的第 6 条 FAIL；④ D1 调用 `@inquirer/select` 4.x 前置 `TERM=dumb` 分流，并捕获 `ExitPromptError` 映射 Ctrl-C 退出码 130；⑤ D3 底线 4 顺手锁住基线已有的 `init.docs` 防换模板参照系）
