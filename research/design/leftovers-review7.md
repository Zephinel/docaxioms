复审第 6 轮（确认轮；只读，不要改仓库文件）。工作树 /Users/rexxin/Development/docaxioms-leftovers，分支 leftovers，最新提交 3dd95d7；本轮改动：`git diff c735c99 HEAD`（三个提交）。

agy 第 5 轮（同目录 agy-lo5.md）：无 P0–P2，2 条 P3。本轮处理：
1. 464fe24：owner 批准把 #23 的规则记为 AD-18（GUIDE 的二级标题是项目入口的锚点，改名是破坏性变更），落点为 research/迭代方案.md 的“接入链收尾”一节，并在那一段写了 AD-18。
2. agy P3-1：AGENTS.md 加一行 AD-18（1914/2000 字符）。
3. agy P3-2：init 记录里除 docs 外任何无效或未知的键（如把 replaced 拼成 replace）都让“替换记录”成为未知；`files replaced at init` 的读取改为 `[["init"], ["ignore"], ["history","dir"]]`，unless 排除 `init.docs`。测试加了 `init: { docs, replace: {...} }` 一例（旧代码失败、新代码通过）。
npm run check：419 个测试，418 通过、0 失败、1 跳过。

请一次扫完本轮改动，列出全部问题，按 P0–P3 分级，每条给位置、复现、改法。中文。最后一行“结论：……”，写明有没有 P1 及以上。
