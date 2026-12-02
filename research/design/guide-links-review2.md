复审第 2 轮（确认轮；只读，不要改仓库文件；可以跑测试，探针写临时目录）。工作树 /Users/rexxin/Development/docaxioms-guide-links，分支 guide-links，最新 281e32a；本轮改动：`git diff 3c15ed3 HEAD`（两个提交）。

第 1 轮：Pi（同目录 pi-gl1.md）无 P1，1 条 P2、7 条 P3；agy（agy-gl1.md）无 P1，1 条 P2、3 条 P3。处理：
1. Pi P2-1：GUIDE 那句改为 “is an external address and is not checked as a link”（决策落点写外站地址仍由 landing-external 报）。
2. agy P2-1、P3-1、P3-2，Pi P3-1、P3-2：接入指南第 80 行改为 agy 给的写法——家目录路径（`@~`、`@~/…`、`@~user/…`）总是报，在认项目文件之前；其余不指向项目文件的 `@` 词，是地址或不以 .md 结尾时不算导入（地址、名字或包）；首句写明 `#` 片段先去掉；后句删去重复的家目录括号。
3. Pi P3-4：测试加正对照（同一段里 `./gone.md` 恰好报 1 条）。
4. Pi P3-5：决策表加 AD-19（摘要），落点为迭代方案第四节，那一行写了 AD-19；agy P3-3：那一行改为“不作为链接检查”。
5. Pi P3-3：计划写明 CLI 这条检查标 A2、A4 是有意的（检查名说谓词，GUIDE 说规则）。
未改：Pi P3-6（接入指南补“外站链接要写协议”，可选）、P3-7（isAddress 判未解码目标，只登记）。
npm run check：420 个测试，419 通过、0 失败、1 跳过；本仓 check 无 FAIL。

请一次扫完，列出全部问题，按 P0–P3 分级，每条给位置、复现、改法。中文。最后一行“结论：……”，写明有没有 P1 及以上。
