复审第 1 轮（只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 /Users/rexxin/Development/docaxioms-guide-links，分支 guide-links（基于 leftovers，即 PR #24），本轮改动：`git diff leftovers HEAD`（两个提交，最新 1b553ec）。

内容：owner 批准了两方关于缺陷 33、34 的方案（同目录 guide3334-brief1.md、pi-g3334-1.md、agy-g3334-1.md，仓库里也拷在 research/design/）：
1. core/GUIDE.md `## Accept a change` 链接那一条加一句：“A target starting with `//`, or with a scheme of two or more characters, is an external address and is not checked; a relative path with `:` in its first part starts with `./`.”，轴从 (A2, A4) 改为 (A2, A4, A6)。33 的行为与盘符一条不写。
2. src/onboarding.md 第 80 行导入一句改为 agy 的写法：“An `@` word that names no file of the project is not an import when it is an address (such as `https:` or `//`) or does not end in `.md`.”
3. test/check.test.mjs 加一条测试，守住 GUIDE 这句话描述的行为（`//`、`notes:` 不检查；`./notes:missing.md` 报缺）。
4. research/迭代方案.md 第三节 34 行记下这一决定。
第二个提交按 Pi 第 1 轮（同目录 pi-gl1.md）修了：GUIDE 那句改为 “is not checked as a link”（决策落点写外站地址仍报错）；导入句保留“名字或包”并写明 `~` 开头的照样报；测试加正对照；决策表加 AD-19；计划写明 CLI 的轴与 GUIDE 不同是有意的。
npm run check：420 个测试，419 通过、0 失败、1 跳过。

请核对：这两句话对代码的描述是否准确（看 src/markdown.mjs 的 isAddress、src/check.mjs 的链接检查、src/onboard.mjs 的导入检查），有没有说错或漏掉会让读者写错的情况；core 的约束（无汉字、test/check.test.mjs:760 的禁用词、AD-18 不改二级标题）是否满足；改 GUIDE 对消费项目的影响（钉住副本、update）是否需要在别处写明。按 P0–P3 分级，每条给位置、复现、改法。中文。最后一行“结论：……”，写明有没有 P1 及以上。
