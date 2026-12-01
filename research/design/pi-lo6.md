读完后按本轮三处改动逐条核对（只读；本机无 shell，测试未实跑，靠读码与读文档判断）。

## 本轮改动的核对

1. **464fe24 AD-18 落点** — `docs/decisions.md:23` 行落点 `../research/迭代方案.md#接入链收尾`。该锚点是 `research/迭代方案.md:41` 的 `### 接入链收尾`（下一同级标题在 52），切片含第 2 条（44 行），该条末尾有“改 GUIDE 二级标题按破坏性变更对待（AD-18）”，落点提到决策号，`a decision links to where it landed` 可过。行内“`link-anchor-missing`”“`update` 不改项目自己的入口”“测试守住”三处说法与 `src/check.mjs:480`、`test/docaxioms.test.mjs:621`、`src/manage.mjs` 一致。✅
2. **AGENTS.md:10** — 位于 AD-15 与 AD-7 之间，格式与其它行一致，引 `AD-18` 行存在，`core/GUIDE.md` 前缀在本仓正确。✅
3. **src/onboard.mjs:418–421 + test/onboard.test.mjs:304** — `reads` 改为 `[["init"], ["ignore"], ["history","dir"]]`，`unless` 只放过 `init.docs`。
   - `covers()` 按逐键相等比较（`src/onboard.mjs:406`），`["init"]` 覆盖 `["init","replace"]`，且不会连带覆盖 `["initiate"]` 之类同前缀键。
   - `transitions()`（`src/onboard.mjs:122`）实际只读 `profile.init.replaced`、`p.all`（依赖 `ignore`+git）、`history.dir`、`p.at`，不含 `init.docs`，所以豁免 `init.docs` 不漏读；`init.docs` 由 `relaxations`（`src/relaxations.mjs:21`）读，那一步 `reads=[[]]`，仍会自行判未知。
   - `init` 非对象 → 路径 `["init"]`，`path[1]` 为 undefined，不被豁免，仍跳过；`init.replaced` 值坏 → `["init","replaced"]`，同样跳过。
   - `moved` 为 null 时 `moved.moving` 不会抛：`needsInit && replaced === null` 先跳过（`:411` → `:423`）。
   - 旧代码下该用例确实失败：旧 `reads` 含 `["init","replaced"]`，`["init","replace"]` 与它不是前缀关系，步骤会跑出 `replaced: []`，`:304` 用例的 `[null,null,null]` 与“`files replaced at init` 未运行”两条断言都会挂。✅

## P0

无。

## P1

无。

## P2

无。

## P3

### P3-1 `AGENTS.md:10` 与 `docs/decisions.md:23` 把“入口链到二级标题”说成全称，`onboard` 允许只链整份 GUIDE

- **位置**：`AGENTS.md:10`、`docs/decisions.md:23`；反证在 `src/onboard.mjs:192-193`（`reached.size` 为空则不查）与 `research/迭代方案.md:44`（“只链整份 GUIDE 也行”）。
- **复现**：项目入口只写 `[GUIDE](docaxioms/GUIDE.md)`，不链任何锚点 → `onboard` 通过；此时改 GUIDE 任一二级标题，该项目 `check` 不报 `link-anchor-missing`。“renaming one is a breaking change” 对这类项目不成立；AD-18 同一行后半句自己也写了“or only the whole guide”，与前半句相抵。
- **改法**：加限定，如 “The second-level titles of `core/GUIDE.md` are anchors that project entries which link a part of the guide rely on, so renaming one is a breaking change (AD-18).”；决策行同样改为“a project's entry that links parts of the guide…”。

### P3-2 新增的“未知键也算未知”没有写进 `src/onboarding.md:21` 的 unknown 成因

- **位置**：`src/onboarding.md:21`；改动在 `src/onboard.mjs:418-421`。
- **复现**：`docaxioms.json` 写 `"init": {"docs": "docs", "replace": {"AGENTS.md": "AGENTS.project.md"}}` → 首行 `replaced at init: unknown`，但该段列的三种成因（它读的设置无效、profile 不是 JSON 对象、仓库某处读不到）都不成立；读者按指南排查会找不到方向，只有 `FAIL` 行里的 `(init.replace)` 能指出来。
- **改法**：句中补一项，如 “a setting in the profile that it reads is not valid, the record of `init` holds a key docaxioms does not know (a misspelt `replaced`), the profile is not a JSON object, …”。

### P3-3 AD-18 的操作性句子落在 `AGENTS.md`，决策行的落点只指研究方案，与 AD-14/15/17 的记法不一致

- **位置**：`docs/decisions.md:23`（Landing 列）、`AGENTS.md:10`。
- **复现**：冷启动 agent 只按 `AGENTS.md:3` 读公理与 README，不会读 `research/迭代方案.md`，规则事实上靠 `AGENTS.md:10` 生效；而 AD-14、AD-15、AD-17 的落点都写 `../AGENTS.md`。两处同述一句规则、无 pin 互指，后续任一改动易漂移。
- **改法**：Landing 改 `[AGENTS.md](../AGENTS.md)`（细则仍在方案第二节第 2 条），或写成两处并列出；不阻断。

### P3-4 方案同一句末尾的复审计数已过期（是否本轮引入无法确认）

- **位置**：`research/迭代方案.md:44` 末句“四轮复审（Pi 四轮、agy 三轮）”。
- **复现**：按 `agy-lo5.md` 自述已是 agy 第 5 轮，本轮又是第 6 轮，计数与实际不符；该句与 AD-18 的落点同段，落点被引用时读者会一并读到。
- **改法**：改成不含具体轮数的写法（“逐轮简报和报告从 design/read-on-demand-brief1.md 起”），或本轮一并更新。

## 未能验证

- `npm run check` 的 419/418/1 与本仓 `check --report` 只剩 1 条 `codeToDocs` aid：无 shell，未实跑，按报告采信。
- `AGENTS.md` 1914/2000 字符：无 wc，未独立复核。提醒一点：本仓预算只是报告（AD-7），超了不会让 `npm run check` 失败，只会多一条 finding，所以别把“测试全过”当预算没超的证据。

结论：无 P1 及以上（P0 0 条、P1 0 条、P2 0 条、P3 4 条，均不阻断合并）。
