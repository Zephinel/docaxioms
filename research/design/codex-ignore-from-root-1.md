# codex：缺陷 32 第 1 轮（草稿 1）

**建议采用草案，修改 4(b)。** 根路径语义按 owner 的决定执行。以下基于 `0be6e02` 静态阅读，未修改、构建或运行测试。

### 1. 逐项意见

1. **同意。** 提取单条或多条规则共用的匹配器，复用 `makeMatcher`，匹配路径及其祖先。`ignoredBy` 另加两个固定目录，`reached` 只用单条规则。`walk` 在进入目录前剪枝。
2. **同意。** 为 `ignore` 单独定义类型，沿用 `files` 的数组和 `isPath` 约束，追加禁止开头 `!`。直接改用 `globs` 会放宽现有校验。
3. **同意。** 固定目录保留任意深度的 pathspec，普通条目一律用根相对 `:(exclude,literal)`，包括 `build`。glob 交给已有结果过滤，保留跨边界 rename 的两端判断。
4. **(a) 修改。** `update` 对无 `/` 的普通名字直接提示 `**/` 写法，无须扫描目录。另对含 glob 元字符的旧条目提示复核。后者可能让检查变少，所以不能承诺升级只会更响。保留现有 `start` 提示，不自动改 `ignore`。
   
   **(b) 修改。** 在 `readBaseline` 集中兼容已知旧版本的匹配语义，保留原始配置供 `differences` 比较。不要直接改写 `baseline.profile.ignore`。
5. **同意。** GUIDE 用草案文字，onboarding 补充根路径、任意深度、祖先匹配和字面量例子。一条决定即可。发布时必须推进版本，明确新旧语义分界，避免同一 `alpha.2` 对应两套规则。

### 2. 升级是否卡死

假设 base 有可用 profile，`build` 改成 `**/build`，深层存在对应类别的文件，且没有新决定。**若统一按新语义读取 base**，结果如下。

| 检查 | direct | balanced |
|---|---|---|
| floor 6，深层受保护文档 | aid | gate |
| `md-unread`，其他深层 Markdown | aid | aid |
| floor 8，base 已跟踪且扩展名匹配的深层代码 | aid | gate |
| `difference-unrecorded` | aid | gate，可由新 owner 决定解除 |
| `current-doc-unread`，base 当前文档仍在但被隐藏，且设置了 `history` | **gate** | **gate** |

关键证据在 `check.mjs:1326–1377`。最后一项独立于 floors。普通 Markdown 同样可能触发它。GUIDE 允许 owner 退出 balanced 来越过 floor，但退出模式或补决定都解除不了这道 gate。**保留原有深层排除范围的升级确实可能卡死，direct 也一样。** 没有相应文件时则不会凭空触发文件类检查。

`core.version` 的处理建议如下。

- **已知旧版本**：base 按旧字面规则匹配。上述四类文件检查均不应因等价迁移报警。`differences` 仍按原值比较，`**/build` 是新行，direct 提示，balanced 由 owner 新决定确认。这符合 GUIDE 的 changed value 规则，也避免反过来把未修改的 `build` 判成新差异。
- **没有版本**：仍可能是可用 profile，不能当首次接入。按新语义保守比较，结果同表。确需保留旧范围时，先用旧 CLI 的 `update` 补版本并让它进入 base，再升级。不能把所有无版本 base 永久当作旧版，否则未来无版本项目新增的隐藏范围会漏报。
- **已知新版本**：同表，这是正常的扩大排除范围。

兼容只需保留旧的 `Set` 匹配逻辑，供 base 侧使用。简单给旧名字加 `**/` 无法保留旧 glob 字符的字面含义。

### 3. 其他边界

- **`app/[id]`**：这是常见目录名。当前 picomatch 默认可同时匹配字面 `[id]` 和 `i`、`d`，可能误隐藏兄弟目录。建议坚持统一 glob 语义，文档给出经测试的字面写法，例如 `app/[[]id[]]`。不要根据目录是否存在切换语义。
- **遗漏的读取者**：`impact.mjs:66`、`garden.mjs:125`、`check.mjs:1308` 及 `project.notOwnFile` 已走 `p.ignoredPath`，自动受益。`relaxations.baseDelegations`、floor 4 和当前文档保留检查也必须获得正确的 base 语义。`floors.walkAll` 必须继续按 **base** 剪枝，否则看不到新隐藏的文档。
- **性能**：无 Git 时，`walk` 已知祖先均通过，只需匹配当前路径，避免每个节点重复匹配祖先。Git 列表按完整路径判断，匹配器预编译。巨大目录的实际风险在 `retire` 的 `ls-files --others` 和 `status` 先枚举再过滤，尤其 `**/build`。保留普通路径的优化即可，暂不增加 glob 到 Git 的翻译层。未实测耗时。

### 4. 必测

**今天应失败的回归**

- Git 和无 Git 两条路径分别验证 `build` 只隐藏根目录，`build/**`、`**/build`、`**/build/**` 各自正确生效，含深层文件、点目录和祖先命中。
- `!build` 校验失败；`app/[id]` 与字面转义的匹配范围明确。
- `retire` 能看到 `docs/build` 的未跟踪文件和修改，拒绝 glob 命中的目标；`reached` 正确判断单条规则的 same-batch 范围。
- 旧版 base → 新版的等价迁移，覆盖上表五项；未改 `build` 不产生新差异；`update` 提示且不改配置。

**对照组**：固定目录任意深度、`docs/tmp`、普通文件、空数组、原有非法路径；新版及无版本 base 真正扩大排除范围时仍报警；首次接入沿用现有规则。确认决定只能消除未记录差异，不能解除文件保护。

AGREE WITH CHANGES（旧版 base 保留字面匹配、决策比较保留原值、补 glob 升级提示与字面量说明、明确版本分界）
