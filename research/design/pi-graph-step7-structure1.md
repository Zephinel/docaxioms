1. 四种成因（A–D）都成立。计划未覆盖完的地方：**B 仍未覆盖到 start**。`src/profile.mjs:101` 会静默删掉没有 `^` 的无效可选字段，而 `src/start.mjs:46,58-60,71-74` 仍然用 `usableProfile()` 的结果来读取：
   - 例：`history.base: false` 被删掉后，`baseline.mjs:67` 会默认成 `origin/main`，`start` 不报错；`check` 却会报 profile-invalid。
   - 例：`card.maxLines` 无效时会被删掉，然后在 `readCard` 默认成 45/4000。
   - `pi-final` 的 `openUntil` 例子不成立，因为 `text^` 会删掉整个 `research`，`start` 会给出 reason；但上面两个同类问题确实存在。

2. 逐点：
   1. **需改。** 按命令名允许读取不够：`structure.diff:176` 允许 `config`、`symbolic-ref`、`hash-object`，而它们带写参数仍会写。例：`git(root,["config","user.name","x"])` 写 `.git/config`；`git(root,["symbolic-ref","HEAD","refs/heads/x"])` 改分支；`hash-object -w` 写对象。应改成“子命令+参数”的白名单，或只暴露具名只读函数；`gitScratch` 不应无限制导出。
   2. **需改。** `missed` 只识别 `could not open directory` 这一句英文告警，不够结构化。更具体：原型把 `src/check.mjs:261` 改成 `gitPartly` 却丢掉 `missed`，并依赖 floors 来说明未读目录；但 `src/floors.mjs:418-419` 在 `against()` 返回 `done`（无 base 或设置无效）时不会执行 `walkAll`，未读目录就静默消失。无 base 时 `chmod 000` 一个项目目录即可复现。
   3. **需改。** `missed` 没有传到所有使用它的地方。`src/check.mjs:496-519` 只在 `codeToDocs` 循环内加 notes；`codeToDocs` 为空时，`missed` 完全消失。`src/impact.mjs:133,143` 的 maintenance 仍用 partial files 得到“没有”。无 `codeToDocs` 且某个未跟踪目录不可读时，impact 的 pins/links 栏会显示 `none`。应让 `changedFiles` 返回统一的 `{files, missed}`，所有使用处遇到 `missed` 就标明 unknown/skipped（原型只处理了 `unregistered`）。
   4. **需改。** 不只是整份 profile 缺失/非对象才能失败；无效单项设置也要让它影响的栏位各自不知道。否则上面的 `history.base`、`card.maxLines` 仍会显示默认值。impact 拒绝无效 profile 没问题。
   5. **同意。** 属性测试应同时断言“确实读到了内容”和“不可读路径在输出里被报告为 missed”，否则只证明没写。无需删减。

3. `src/` 中剩余的“不知道看起来像没有”及重复询问：
   - `src/profile.mjs:101` + `src/start.mjs:46,58-60,71-74` + `src/baseline.mjs:67`：无效可选设置被删后按默认值展示。
   - `src/check.mjs:261`（原型改 `gitPartly` 丢 `missed`）+ `src/floors.mjs:418-419`：无 base/设置无效时，未读目录不报告。
   - `src/check.mjs:496-519`：`codeToDocs` 为空时 `missed` 不进 notes。
   - `src/impact.mjs:133,143`：maintenance 用不完整文件列表并照常比较。
   - 重复询问 git：`src/onboard.mjs:391,394` 重新查询 `ls-files --stage` / base 的 `ls-tree`，而 `src/check.mjs:261,276` 和 `src/baseline.mjs:166` 已有同类项目文件/基线树查询；可复用，避免两套路径语义。

DISAGREE: 1, 2, 3, 4
