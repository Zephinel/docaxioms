# `read-on-demand` 第 4 轮复审报告（`6190ec5`）

复审对象：`/Users/rexxin/Development/docaxioms-review` 分支 `read-on-demand`（`6190ec5`，对比 `main` `dd75a19` 与上轮 `147ff92`）。第 3 轮检出的全部 P1、P2 均已修妥，`core/` 零改动（符合 AD-1 至 AD-4、AD-15）。

---

## P0

无。

---

## P1

无。

---

## P2

无。

---

## P3

### P3-1：`entry-guide-parts` 用 `p.passage()` 文本相等与 `.filter(Boolean)` 判断节覆盖，在“同名同文二级节”与“文件末尾独立空 `<a id>`”两个极端边界下会漏报

- **位置**：`src/onboard.mjs:186-191`，对比 `src/markdown.mjs:154-168, 283-319` 与 `src/check.mjs:430`
- **原因**：
  1. **两节文本相同时**：`p.passage(guide, one.anchor)` 返回 `lines.slice(start, end).join("\n")`（含 `## 标题` 行）。标题不同时切片必然不同；但如果 `GUIDE.md` 日后出现两个标题和正文都相同的顶层二级节（例如两个 `## Notes\n\nSee above.\n`，`github-slugger` 会生成唯一锚点 `#notes` 与 `#notes-1`，`anchors are unique in a document` 允许），两节的 `passage` 字符串完全相同。此时入口只链 `#notes`、漏链 `#notes-1`，`reached.has(p.passage(guide, "notes-1"))` 仍为 `true`，漏报 `#notes-1`。
  2. **文件末尾独立空 `<a id>` 时**：按 `src/markdown.mjs:297`（`if (!next) return { at: block.position.start.offset, passage: "" }`），位于文件末尾且后面无可见块的 `<a id="tail"></a>` 的 `passage` 是空串 `""`。`src/check.mjs:430` 用 `p.passage(doc, anchor) !== undefined` 判定该锚点存在并放行；而 `src/onboard.mjs:188` 用 `.filter(Boolean)` 会把 `""` 当假值丢掉，导致入口写“整份 `GUIDE.md` + `GUIDE.md#tail`”时 `reached.size === 0`，漏报 `entry-guide-parts`。
  3. 其余常见深链情形在当前实现下行为正确：
     - 链到三级标题（`###`）或段内/列表项 `<a id>` 时，`p.passage` 返回子节或单块切片，不等于外层 `##` 节全文且非空，因此单独用子锚点替代二级节会报缺该二级节（合理：只读子节会漏同节其余内容）；
     - 紧贴在 `##` 标题前或写在 `##` 标题内的 `<a id>`，`anchorsOf` 赋予它的 `passage`（和 `at`）就是该 `##` 节本身，因此等价于链到该二级节；
     - 链到一级标题 `#guide` 时，`p.passage` 是整份全文，不等于任何二级节，会报缺全部二级节并提示“链全各节或只链整份 guide”；
     - 当前 `core/GUIDE.md` 的 7 个二级标题互不相同且无末尾空 `<a id>`，现实输入下不会误判。
- **复现**：
  - **输入**：
    1) 在测试项目里把 `GUIDE.md`（并更新 `core.files` 哈希，或测函数本身）加上两个同文顶层二级节 `## Notes\n\nSame.\n`，`AGENTS.md` 链其余各节与 `#notes`，不链 `#notes-1`，运行 `onboard`；
    2) 在 `GUIDE.md` 末尾加 `<a id="tail"></a>`，`AGENTS.md` 只链整份 `GUIDE.md` 和 `GUIDE.md#tail`，运行 `onboard`。
  - **实际**：两种情形下 `onboard` 均未报 `entry-guide-parts`。
  - **期望**：情形 1 报缺 `#notes-1`；情形 2 报缺全部二级节。
- **改法**：`src/markdown.mjs:284, 311` 已经在每个锚点上算好了目标起始偏移 `at`（注释明确写明 `at is where its passage starts, so that two names for one place can be told from one name for two places`，`under()` 与 `clash()` 均用 `at === one.node.position.start.offset` 判同一位置）。在 `parseMarkdown` / `project` 上暴露 `anchorAt: (anchor) => named(anchor)[0]?.at`，`src/onboard.mjs` 改为收集 `at !== undefined` 的偏移量并与 `one.node.position.start.offset` 比对：
  ```js
  const reached = new Set(p.isFile(guide) ? p.links(AGENTS)
    .filter((link) => !link.outside && !link.image && link.anchor && identity(p, link.path) === identity(p, guide))
    .map((link) => p.anchorAt(guide, link.anchor)).filter((at) => at !== undefined) : []);
  const unnamed = reached.size
    ? p.sections(guide).filter((one) => one.top && one.level === 2 && !reached.has(one.node.position.start.offset)).map((one) => `#${one.anchor}`)
    : [];
  ```

### P3-2：`test/onboard.test.mjs` 新增的 `symlinkSync` 未加 Windows 平台守卫

- **位置**：`test/onboard.test.mjs:118`（对比同文件 `:207, :419, :439, :521, :627, :905`）
- **原因**：`test/onboard.test.mjs` 其余全部 6 处 `symlinkSync` 都加了 `process.platform !== "win32"` 守卫（Windows 默认无管理员/开发者模式符号链接权限会抛 `EPERM`），而本轮第 118 行直接无条件执行 `symlinkSync(join(tmpdir(), "nowhere.md"), join(root, "docaxioms/GUIDE.md"))`，且位于主测试用例中段，在无权限的 Windows 机器上会直接中断整条测试。
- **复现**：
  - **输入**：在未开启 `SeCreateSymbolicLinkPrivilege` 的 Windows 环境运行 `node --test test/onboard.test.mjs`。
  - **实际**：`the entry leads to the specification...` 在第 120 行 `make()` 抛 `EPERM`。
  - **期望**：Windows 上至少跑完 `mkdirSync` 分支及后续断言，不因符号链接权限中断。
- **改法**：第 118 行改为：
  ```js
  for (const make of [
    () => mkdirSync(join(root, "docaxioms/GUIDE.md")),
    ...(process.platform !== "win32" ? [() => symlinkSync(join(tmpdir(), "nowhere.md"), join(root, "docaxioms/GUIDE.md"))] : []),
  ]) {
  ```

### P3-3：`test/docaxioms.test.mjs` 模板测试的“首段之后”切片包含了标题节点，且链接路径/锚点归一仍未复用引擎规则

- **位置**：`test/docaxioms.test.mjs:626-647`
- **原因**：
  1. 第 626-627 行已锁住 `[title, first]` 为 `["heading", "paragraph"]`，但第 635 行写的是 `entry.tree.children.filter((one) => one !== first)`，把位于 `first` **之前**的 `title`（`# For agents`）也算进了非首段集合。若误在标题行里写 `# For agents ([guide](docaxioms/GUIDE.md))` 并删掉第 5 行的整份链接，测试仍通过，与第 641 行注释 `after that` 不符。
  2. 第 631 行仍用 `url.replace(/^(\.\/)+/, "").split("#")`（未处理前导 `/`、`docaxioms/./GUIDE.md`、`?query`），第 645-646 行仍用区分大小写且未做百分号解码的 `parts.has(anchor)` / `one.name === anchor`，未与 `resolveTarget` 和 `guideText.passage` 对齐。
- **复现**：
  - **输入**：把 `templates/AGENTS.md` 第 1 行改为 `# For agents ([docaxioms/GUIDE.md](docaxioms/GUIDE.md))`，第 5 行改为行内代码 `` `docaxioms/GUIDE.md` ``，运行测试。
  - **实际**：模板测试通过。
  - **期望**：测试失败，标题不含链接，整份 `GUIDE.md` 链接只能在首段之后。
- **改法**：断言 `assert.deepEqual(entry.linksIn(title), [])`，第 635 行改为 `entry.tree.children.slice(2)`；路径与锚点直接用 `resolveTarget("AGENTS.md", ...)` 和 `guideText.passage(anchor) !== undefined`（二级节按解码后的小写名查 `parts`）。

---

## 其余核查项确认（均通过）

- **第 3 轮修复核验**：
  1. **`entry-guide-parts` 安全性与锚点解析**：`p.isFile(guide)` 先经 `p.inside(guide)` 守住仓库边界，再经 `statSync(...).isFile()` 排除目录、悬空链接与管道，不会越界探测、抛异常或挂起；`!link.outside && !link.image` 已过滤外部链接与图片；大小写、百分号编码、引用式链接、`./` 前缀均与 `links and anchors resolve` 对齐。
  2. **报错与文档一致性**：报错已补 `or link only the whole guide`；`src/onboarding.md:77` 与 `research/迭代方案.md:42, 265` 均已写明“整份 + 部分节会失败，需链全或去掉部分节”以及“只由 `onboard` 守，`check` 不守”。
  3. **新入口对首次进项目 agent 的完备性与一致性**：`templates/AGENTS.md` 各条按事件触发覆盖了 `GUIDE.md` 全部二级节及 `Which document owns what` 全部 10 行；`Code pins, review aids, and gardening` 覆盖了写依赖具体代码的段落、改被钉住的代码、以及 `check` 打印 `aid`/`note`；`The profile` 覆盖了改 `docaxioms.json` 与查某键对文档的要求；`Accept a change` 与第 15 行恢复 `before a documentation commit` 并改为 `finish a change`，与 `core/GUIDE.md:53` 和 `README.md:59` 完全一致，只读任务不再误触发。
  4. **测试与预算**：`test/onboard.test.mjs` 改用独立最小入口，不再绑模板句式；`templates/AGENTS.md` 共 16 行（约 1976 字符），预算余量充裕；`core/` 完全未改动。

结论：没有 P1 及以上问题（0 个 P0，0 个 P1，0 个 P2，3 个 P3），可以合入。
