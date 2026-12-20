**核对结论**

- 草案的核心事实成立：`scripts/build-content-runtime-modules.mjs:97-113` 确实先比对磁盘字节，相同就不写，`--check` 不等就失败并点名命令；`scripts/build-content-runtime-modules.mjs:117-124` 是入口；`package.json:11,15,19,103` 表明 `npm test` 经 `verify:extension` → `check:chrome-release` → `check:content-module-bundle` 跑到它。
- 但草案说“只找到一个提交进仓库、又由命令生成的文件”不严谨：商店截图资产也由命令生成并提交（`scripts/dev/store-shots/capture.mjs:25,131-138`；`README.md:71,75`），`src/shared/runtime/release-info.js` 也是发布命令改写的元数据（`scripts/release.mjs:4`；`scripts/release-transaction.mjs:189,220`）。它们都不是文档/表格，且前者依赖真实 Chrome 和 ffmpeg，没有字节相等检查，不适合作为第 3 步对象；但草案应写清“没有找到生成的文档/表格”，而不是“只有一个生成文件”。
- `docaxioms` 确实有 `projectChecks` 扩展点：`src/check.mjs:1661-1683` 只在 profile 配了 `projectChecks` 时动态加载模块，格式见 `README.md:51`、`core/GUIDE.md:137`，结果处理见 `src/check.mjs:1560-1565`。不过 Dex 副本的 `docaxioms.json:1-68` 没有 `projectChecks`，所以现在守住生成物的是 Dex 自己的 `npm test`，不是 `docaxioms check`；草案不能让人误以为已接入 docaxioms。
- 第 6.6 节要求登记“命令、输入、输出”，由 `check` 重算并比较（`research/迭代方案.md:270`）；第 3 步的完成标准正是连跑两次第二次不写、手改后点名命令（`:77`）。现有脚本已经做到这些行为，但属于项目脚本，不属于 docaxioms 的生成物机制，也没有输入→生成物边、环检测或 `impact` 联动。

**回答问题 1（事实漏项）**

- 没发现其它由命令生成并提交的**文档或表格**：决策表、索引、日志、locale 表、商店文案都没有生成器；商店截图是图片资产，`release-info.js` 是发布元数据，均不属于第 3 步要的文档生成物。

**回答问题 2（是否同意不单独做）**

- 同意不单独做，前提是把第 8 步的“直接比较内部生成结果”写清楚：那是 docaxioms 自己生成决策索引，不是通用的外部生成物登记；第 6.6 节的 profile 登记规则保留，等出现第一个真实文档生成物或第二个生成物时再实现（`:270` 明确说第二个出现前不抽象通用框架）。
- 草案应改两处：①把“只找到一个生成文件”改成“未找到生成的文档/表格，只有已受项目脚本守护的代码生成物及截图/发布元数据”；②由 owner 确认第 3 步改记为“现有项目脚本已覆盖行为，docaxioms 侧暂不单独实现”，不要写成已经由 `docaxioms check` 守住。
- 若 owner 现在就要让 `docaxioms check` 跑这个相等检查，最小做法是在 Dex 配一个 `projectChecks` 模块调用现有 `--check`（`src/check.mjs:1661-1683`），不需要在 docaxioms 核心新建生成物框架；这不改变“不建空框架”的结论。

AGREE
