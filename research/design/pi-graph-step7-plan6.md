1. **原因与修法**
- **原因 1 成立**：`unreadPlaces` 只认两种文字（`src/git.mjs:86-99`），`uncommitted` 的 `status` 警告因此被当成读全（`src/git.mjs:238-252`）。但默认严格若只限 `status`、`diff`、`ls-files`，不覆盖整个类：`garden` 的 `blame`（`src/garden.mjs:82`）和 `onboard` 的 `hash-object --stdin-paths`（`src/onboard.mjs:402`）也读工作树；`blame --no-textconv` 读的就是工作树文件。应覆盖所有读工作树的只读命令，或逐个写明它不会部分读。
- **原因 2 成立**：`listed.split` 未去重，冲突文件进 `all` 三次（`src/check.mjs:277-283`）；`inspectAnchor` 用 `currentDocs.includes` 判“不是当前文档”（`src/pins.mjs:144`）；`unsearched` 借用全局 `missed()`（`src/check.mjs:304-308`、`src/pins.mjs:357`）。单路径判定要同时保留 `profile.ignore` 为“已知不是当前文档”，不是缺口；并且新函数产生的“无法查看”要记入 `places`，否则 `p.missed` 不包含它。
- **原因 3 成立**：预算说明在 `p.asRead` 里读 `p.missed`（`src/check.mjs:551`），而 `walkAll` 到后面的 floor 检查才用 `p.namesIn` 补缺口（`src/floors.mjs:361`），并改写 `places`。在 `check` 开始前一次走完、`hiddenIn` 复用结果可行；还要确认检查期间没有别的懒加载 `seen` 再添缺口。
- **原因 4 成立**：`mentionsStart` 中 `files.isFile(file)` 对指向项目外的链接、坏链接或文件夹返回 false，短路后当成“不存在”（`src/manage.mjs:472-474`）。三态检查要放在 `projectFiles` 或 `update` 里，先在本项目内 `lstat` 路径本身，不跟随到外面；只要路径在那里但读不了（包括是链接、是文件夹），就归入“读不了”。

2. **新默认会否误报**
会，只要无害表漏一项，或先按路径解析再判无害。`LC_ALL=C` 已在 `run` 设置（`src/git.mjs:34`），无害表至少要有：
- 换行转换：`warning: in the working copy of '<path>', LF will be replaced by CRLF the next time Git touches it`，以及 CRLF→LF 的对应句；旧式的 `warning: CRLF will be replaced by LF in <path>` 和下一行 `The file will have its original line endings in your working directory`（这一行没有路径，要单独认）。
- 重命名检测上限：`exhaustive rename detection was skipped due to too many files`、提示设置 `diff.renameLimit` 的那行，以及 inexact rename 跳过时的警告（diffcore-rename）。命令已设 `status.renames=true`，`status` 可能触发。
- `warning: unable to access '...': Permission denied`、`Operation not permitted`、`could not open directory` 都**不是**无害。其他未见过的 stderr 行按缺口处理，正是契约要求。

3. **是否超出所需**
- 小项必要，但按现写法会改文本：`impact.mjs:148` 现在用 `baseOnly` 压掉 `reason`；若填上，`formatImpact`（`src/impact.mjs:210-212`）和 `start`（`src/start.mjs:109`）会从显示 notes 变成“not compared: …”，或重复原因。要保留 `baseOnly` 供文本分支使用，只在 JSON 暴露 `reason`。
- 其余不多；无害表集中放在 `git.mjs`，不要分散到调用方。

**DISAGREE**：两点必须先改——(a) 第 1 节默认严格不限于 `status`、`diff`、`ls-files`，`blame`、`hash-object` 等读工作树的命令一并纳入或逐条说明理由；(b) 小项写明 `baseOnly` 如何处理，保证 `impact` 文本不变且 `start` 不被连带改变。其余原因与修法同意。
