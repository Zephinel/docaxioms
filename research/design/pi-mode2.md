读完了 4 份材料，并按 `main` 分支核对了 `src/relaxations.mjs`、`src/profile.mjs`、`src/check.mjs`、`src/manage.mjs`、`bin/docaxioms.mjs`、`src/onboarding.md`、`templates/docaxioms.json`、`docs/decisions.md`（AD-7/8/12/13/16）。下面只表明与第 1 轮不同的意见，以及我认为合并稿会出问题的地方。

## 1. 逐条表态

**0. 同意**，但“永不可委托”要补两项，否则清单不完整：
- 改 `decisions.id` 与 `decisions.file`（见第 3 条，它们能让既有 owner 决策行整体不被解析）。
- 其它把文档移出被检查集合的手段（`log` 增量、`ignore`、删 `entries`）——这些正是“实质放宽检查”的现存形态，不能只列“提高上限/加 exempt”。

**1. 同意**。`autonomy` / `direct` / `delegated`、“直管 / 委托”都成立。补一句语义：profile 里这个键是**请求值**，allow 行才是**确认值**；GUIDE 必须写明“键缺失 = direct”（见第 2 条条件）。

**2. 有条件同意**。条件四条：

a) **`templates/docaxioms.json` 不要加 `autonomy` 键**。今天 `differences()` 用 `scope()` 对比模板块（`src/relaxations.mjs:94-97`）：模板有、项目没有 → 差异 `{"set":"autonomy","template":"direct","now":null}`。`update` 不会把这个键写进旧项目，于是**每个旧项目升级后 `onboard` 永久多一条 pending，而且 owner 无法用“同意”消掉**（只能去 profile 里加键）。模板不含键、缺失按 direct，则 `{"set":"autonomy","template":null,"now":"delegated"}` 只在真开了委托时出现，旧项目零噪音。

b) 有效模式必须写成合取式并**在同一行打印**：`requested delegated ∧ 那一行已被 active 决策的记录块收下`，否则 direct。今天 `differences()` 根本不产出 `autonomy`（要新增），而 `recorded()` 要求落地节在**现行**文档里（`src/relaxations.mjs:131-134`），所以模式是算出来的，不是读一个字段。

c) 改“输出第一行”会破现有契约：`src/onboarding.md` 第 1.3 步写着“Its first line names the files init renamed”，`test/onboard.test.mjs:403` 断言 `^replaced at init: no record\n`。要么把这行排第二，要么同步改文档和两条断言——不能只说“第一行打印模式”。

d) `check --json` 的形状不能变。今天 `console.log(JSON.stringify(results, null, 2))`（`bin/docaxioms.mjs:59`），`results` 是数组；塞顶层字段会把数组变对象，消费脚本断。模式行只进文本输出，或并进某个 check 的 `notes`。

**3. 有条件同意——这是我最想改的一条，但方向保留**。差异两分比我的“类别词表”好，理由我认：按**效果**分比按**主题**分更难被绕过。但草稿的分法是“看起来像适配”，判据必须换成“**是否改变被检查的集合、被读的行、或被允许的上限**”，并且**fail closed**：

- 结构适配必须是**白名单**，未列出的键一律按放宽处理。草稿的两串清单漏了 `differences()` 实际会产出的：`gonePaths`、`pathExempt`、`codeDocExempt`、`decisions.citeExempt`、`reachable`、`decisions.file`、`research.dir/items`、`history.dir/banner/erratum`（`src/relaxations.mjs:76-110`）。没定归属，实现时默认会落进“其它 = 结构”，等于 agent 可静默放宽。
- `decisions.id` 必须判**放宽**，不能算结构。`decisionRows()` 的正则是 `^${id}(\d+)$`（`src/check.mjs:224`）；把 `D-` 改成别的，所有既有 `D-*` 行立刻不被解析，landing、编号唯一、引用、home 检查**全部静默跳过**，`onboard` 还会照旧报“已记录”。`decisions.file` 同理（换文件 = 丢掉全部 owner 决策行）。
- `decisions.landedSection` 可留作结构（Dex 那种旧表需要它），但必须打印“受影响行数”，否则它同样能让 landing 不再被解析（`rows.filter(landing !== undefined)`，`src/check.mjs:721`）。
- `log` / `ignore` / `entries` 增量留作结构，但白话报告要**点名被移出检查的文件**（不只给计数）。否则 `log` 是现成的“把 K3 描述改成记录以逃掉漂移检查”的路径。
- 草稿写“由代码判定，不靠 agent 自觉”，会被读成“代码能防住 agent”。准确说法：**代码分的是差异的类别，不是批准人**。一条放宽项另起一条 D-2 仍然能过（A6 不能验证作者）。两分的真实作用是挡住**诚实委托里的空白支票**，不是挡住不诚实的 agent。文档不写清，日后会把这条当成门禁。

**4. 同意**，并且撤回我第 1 轮的 `By` 列——合并稿把 agent 的选择整条挡在决策表外，`By` 就没用了，“权威洗白”从根上消失，比我的方案干净。条件两条：
- log 行格式固定可检索（`依据 D-x 决定：…（理由）`），否则事后追查全靠人记。
- `onboard` 与收尾报告要给“依据 D-x 记了 N 条”的**计数**（今天只给 `recorded.count` 与决策 id，`src/relaxations.mjs:161-178`），否则 owner 没有任何入口去看“你替我定了什么”。

**5. 有条件同意**。草稿只写了 `superseded` / `withdrawn`，代码还有第三个洞：`recorded()` 只认 `status === "active"`（`src/relaxations.mjs:126`），而 `partly superseded (<what> by <id>)` 是合法状态（`src/check.mjs:727`）。**只部分撤回 D-1，也会让全部结构适配回到 pending、模式回 direct**。要么写明，要么 `check` 给一条 note。另一个同类洞：D-1 的落地节所在文档被第 4 步退役进 history，`recorded()` 只读现行文档 → 委托与全部记录**静默失效**。所以第 8 条要加一句硬规则：**D-1 的落地节必须放在长期现行文档**（本仓就是 `AGENTS.md`），`onboard` 见到“请求 delegated 但记录不可读”时打印可操作的 note。

**6. 同意**。补一条边界：不只在第 8 步和任务收尾出，**只在“接入完成 / 任务收尾 / 有未验证项”时出**；“每次小改动都弹摘要”会让 owner 三次之后盲过（A7 的疲劳机制，agy 的理由成立）。

**7. 有条件同意——第 0 级方向对，但有两个具体缺口，现在写出来会自相矛盾**：

- 缺口一：`src/onboarding.md` 第 2 步**现在就写着**“Use `ignore` also for an archive or research folder in a subfolder”。而第 7 条新规则说“曾是现行的文档 → history + 横幅，不得用 ignore 回避”。旧归档文档正是这两种说法的交叉点。而 `retire` 命令**还没落地**（`bin` 里没有该命令，`src` 无 `retire` 导出），agent 没有机械动作把“非 `init` 改名的旧文档”搬进 history。必须给过渡规则，否则 agent 会各按一半办，差异分类也会打架：`docs/` 下的归档 ignore 命中 `reachable` → 判放宽 → 待 owner → 又回到 Dex 那 6 组问题。
- 缺口二：第 2 步的键表（`src/onboarding.md:30-38`）**没有 `log`、`research`、`history`**。而 Dex 的 “CHANGELOG 算不算 log” 正是 `log` 的取值。定义的修法必须落到键表里，不能只写一句散文。

其余五条（比较基线、AGENTS.md 只抄已验证规则、旧文档里像决定的话不追认、一次批量带推荐答案）同意。

**8. 有条件同意**，补六条测试与一个实现成本：
- 测试：模板不含 `autonomy` 时旧项目不多出 pending（防条件 2a 回归）；`partly superseded` D-1 后结构适配全部回 pending 并有 note；`decisions.id` 改动被判放宽；`check --json` 形状不变；`init --autonomy=delegated` 后第一轮 onboard 不重复问模式（见第 2 题第 6 例）；`log` 增量的白话报告点名文件。
- `src/profile.mjs` 现在只有类型校验（`KINDS`/`SCHEMA`，`:25-85`），“只接受两个值”需要新增一种枚举 kind，错误文案要列允许值。
- 实现成本：`check` 要算有效模式就得读 `recorded()`，而 `relaxations.mjs` 今天从 `check.mjs` 和 `manage.mjs` 导入（`:4-5`），`manage.mjs` 又从 `check.mjs` 导入（`resolveTarget`）。要么接受循环（ESM 可行，模块级没有调用），要么把 `decisionRows` + 块读取抽成不依赖 check 的模块。这是成本，不是阻断，但排期里要算进去。

**9. 同意**排期与依赖（3a 先、3b 与建议段同批、对照在 3 之后）。补一条门控：3a 跑完**先数剩几组**；若剩 0–1 组，3b 降级为可选、进候补。这是我第 1 轮的结论，不当作拦截，只当作“别在需求消失后还建常驻机制”。

## 2. 会出问题的具体输入

1. **模板加了 `"autonomy":"direct"`** → 旧项目 `update` 后每次 `onboard` 多一条 `{"set":"autonomy","template":"direct","now":null}`，永久 pending，owner 无“同意”可点。
2. **profile 写 `delegated`，D-1 块里只有结构适配行、没抄 autonomy 行** → 有效模式仍 direct，但 pending 只列那一行；agent 读到 profile 就按“已委托”行事、不再问 owner，工具按 direct 报告 → 双方假设静默分叉。
3. **`decisions.id` 由 `D-` 改为 `DE-`，记在 D-1 下（结构适配）** → 所有 `D-*` 行不被解析（`src/check.mjs:224`），landing/编号/引用检查全跳过，`onboard` 报“已记录”，`grep` 找不到委托范围。
4. **D-1 写成 `partly superseded (scope by D-2)`** → 全部结构适配回 pending、模式回 direct（`:126` 只认 active）。owner 以为只改了一点。
5. **D-1 落地节在 `docs/notes.md`，该文档按第 4 步退役** → 委托与全部记录静默失效，下一次 onboard 突然列 4 条 pending，agent 可能把它们当新差异重记一遍。
6. **`init --autonomy=delegated` 后第一轮 onboard** → init 不写 D-1，于是模式 direct + 1 条 pending；agent 要么把 owner 在 init 已回答过的模式再问一遍，要么自己写 D-1 但不引用 owner 原话。必须写明：“init 的 delegated 选择本身是 owner 的决定，第一步照原话补 D-1 的行和块。”
7. **`docs/` 下的旧归档文档** → 按第 7 条要进 history，但无 `retire` 命令；按第 2 步现有文字要进 `ignore`，而 `docs/` 命中 `reachable` → 判放宽 → 待 owner。两条规则互相抵消。
8. **`check --json` 塞模式字段** → 顶层数组变对象，现有消费脚本断。
9. **白话报告只写“4 项结构适配记在 D-1 下”** → owner 不知道哪几份旧文档去哪了，等于没告知。要点名。

## 3. 我坚持改的地方（及合并稿在什么情况下会失败）

- **`By` 列**：放弃，合并稿的做法在 `decisions.md` 只记 owner 决定这一点上更符合 `GUIDE.md` 原文。它的失效场景是“agent 的技术选择散落在 log 里，三个月后没人能一次列全”——用固定格式 log 行 + 计数报告兜住即可。
- **类别词表**：放弃。失效场景：词表只约束“问题属于哪类”，不约束“这次改动让多少东西不再被检查”，而后者才是滥用入口。
- **“不设 profile 键”**：部分放弃。接受“请求值 + 确认行”，因为键单独不生效。失效场景是条件 2b 没做到时（键在、行不在、输出不说清），模式会变成 agent 单方面的假设。
- **agy 的方案 B（`provisional` 状态）**：反对。它在状态白名单（`src/check.mjs:727`）里加词，而 `recorded()` 只认 `active`，两者会立刻不一致；方案 A 已足够。
- **合并稿里我仍不能接受的一处**：第 3 条把 `decisions.id` 当结构适配、以及对清单外键没有默认归属。这两点任一条留着，委托都能把既有的 owner 决策与检查**静默移出视野**，而输出一切正常。

结论：有条件一致（条件：①模板不加 `autonomy` 键，缺失即 direct；②有效模式原样打印为“请求 delegated 且该行已被 active 决策记录”，不符即 direct + note；③差异两分改为“是否缩小被检查集合/上限”的白名单判据，清单外一律按放宽，`decisions.id` 与 `decisions.file` 判放宽，`landedSection` 结构但报受影响行数，`log`/`ignore` 结构但点名文件；④写明 `partly superseded` 与落地节被退役都会让委托静默失效，且 `check --json` 形状不变；⑤第 0 级补齐“非 init 改名的旧文档”过渡规则与第 2 步键表的 `log`/`research`/`history`；⑥3a 之后先数剩余问题组数，再决定 3b 是否可降为候补）
