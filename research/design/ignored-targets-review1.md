# 缺陷 13、30 实现复审第 1 轮（新的 codex 会话与 Pi，都是 0 个 P0/P1）

处理：换目录的提示、排查命令的目录、测试快照里的目录名已改；符号链接的三种写法与缺口多时的耗时记为已知边界。

## codex

## 发现

### P2 · 符号链接解析可能漏报

**`src/check.mjs:370`**

输入如下，`alias` 和 `real.md` 已跟踪，`local/` 被忽略且仅本机存在。

```text
alias -> local/../real.md
```

文档链接 `[x](alias)` 在本机可读。`resolve()` 提前消掉 `local/..`，随后只检查 `real.md`，因此通过。干净检出缺少 `local/`，操作系统无法解析该符号链接。

最小修复是逐段检查链接目标，在消去 `..` 前确认经过的目录也存在于清单中。按给定尺度，这属于特殊链接的 P2。

### P2 · Git 读取缺口被逐条引用重复扫描

**`src/check.mjs:360–362`**

例如大型仓库有 2,000 个 Git 未能读取的目录，另有 50,000 个不相关的链接。每次 `inCheckout()` 都遍历全部缺口，单这一处就可能产生一亿次循环，符号链接还会重复执行。

最小修复是建立清单索引时，同时保存缺口及其祖先的集合。查询时检查目标的各级前缀，以及目标是否为缺口的祖先。无法定位的警告单独保留一个标志。

正常没有读取缺口时，不存在这个扫描成本。

### P2 · `init` 的排查命令缺少执行目录

**`src/manage.mjs:418`**

从仓库根目录执行 `docaxioms init packages/app -d`，若 `packages/app/.gitignore` 排除了 `CLAUDE.md`，报错列出的是 `CLAUDE.md`。用户在原目录照提示执行 `git check-ignore -v CLAUDE.md`，检查的是仓库根目录的文件，可能没有输出，或显示另一条规则。

最小修复是在提示中明确要求从初始化目标目录执行该命令。

### P2 · 拒绝写入的测试无法发现遗留空目录

**`test/docaxioms.test.mjs:61–66, 873–881, 889–895`**

`files()` 只收集文件和符号链接。假如实现先创建空的 `docaxioms/`，再因 `CLAUDE.md` 被忽略而拒绝，前后快照依然相等。这会漏掉违反写入前预检约定的回归，而且下一次 `init` 会因目录已存在而失败。

最小修复是让这两组测试的快照也包含目录名。

## 已检查

- 已跟踪但匹配忽略规则的文件、新文件、否定规则、profile 过滤、子模块、稀疏检出、子目录项目、非 Git、上级忽略、大小写和 Git 部分读取的判定路径。
- 链接、图片、目录锚点实际使用的 README、决策落点，以及两种路径提示的分级。
- 两类 pin 的 `missing` 状态及其在 `impact`、`pin --write`、`retire` 和仓库自检中的消费路径。未发现额外的状态回归。
- `init` 的提问顺序、保留文件、改名前后名称、模板、core、属性文件和 profile。实际写入位于批量检查之后。
- 性能方面，正常路径复用现有 Git 清单，未增加逐链接 Git 调用。
- 新增测试与旧实现的差异。`test/docaxioms.test.mjs:898` 的保留日志及已跟踪入口用例在旧实现也能通过，但它是合理的兼容性对照。
- GUIDE、决策记录及相关说明，未发现其他明确失实之处。

## 未验证

严格按只读要求进行静态审查，未编辑、构建、运行测试或创建临时目录。未实测不同平台的 Git 行为、大仓库耗时及 Dex 副本的 33 处预期发现。

**P0：0，P1：0**

## Pi

## 发现

### P2 — 绝对符号链接目标在 root 自身经过符号链接时判成“不判断”，被忽略目标可以漏过
- **位置**：`src/check.mjs:368-370`
- **输入**：项目经带符号链接的路径访问，例如 macOS 上 `root = /var/folders/.../p`（真实路径 `/private/var/.../p`）；仓库有已跟踪符号链接 `link -> /private/var/.../p/local.txt`，`local.txt` 被 `.gitignore` 忽略；文档链接 `[x](link)`。
- **错误结果**：`resolve(dirname(at(link)), readlinkSync(...), ...)` 得到 `/private/var/.../p/local.txt`，而 `relative(root, target)` 是字典上的 `../../../../private/var/...`，命中 `file.startsWith("../")` 后返回 `undefined`，于是 `link-unlisted` 不报，`check` 通过；干净检出中 `local.txt` 并不存在。
- **最小修复**：把相对路径同时相对 `root` 和 `realpathSync.native(root)` 计算，只有两者都落在仓库外时才返回 `undefined`。

### P2 — 符号链接按工作树内容而不是索引内容跟随，未提交的链接改动会给出与干净检出相反的结果
- **位置**：`src/check.mjs:366-368`
- **输入**：已跟踪 `alias -> good/a.txt`（`good/a.txt` 已跟踪）；本地未提交地把 `alias` 改成指向被忽略的 `private/a.txt`；链接 `[x](alias)`（`private/a.txt` 存在）。
- **错误结果**：`inCheckout` 用工作树的 `readlinkSync` 跟到 `private/a.txt`，报 `link-unlisted`；干净检出里 `alias` 仍指向 `good/a.txt`，目标存在。反向修改（提交时指向忽略文件、本地改成指向已跟踪文件）则会漏报。
- **最小修复**：对索引中已跟踪的符号链接，按索引里的 blob 内容解析目标（或至少发现工作树 link 内容与索引不一致时返回 `undefined`，不判断）。

### P3 — 目录#锚点在目录无已列出文件时说明指向目录，而不是实际读取的 README.md
- **位置**：`src/check.mjs:785-789`
- **输入**：`.gitignore` 只有 `book/README.md`，`book/` 下没有其他已列出文件；链接 `[b](book#here)`。
- **错误结果**：先在 `p.inCheckout(path)` 处返回，说明写成 `book exists here ...`；方案第 2 条写明“链接是‘目录#锚点’时，判的是实际读的 `README.md`”，而这里没有点名 `book/README.md`。
- **最小修复**：有锚点且目录存在时，先算 `doc`，对 `p.isFile(doc)` 的 `doc` 做 `inCheckout` 判定，再回退到目录本身。

### P3 — `--docs` / `--core` 提示对不带斜杠的忽略规则会循环误导
- **位置**：`src/manage.mjs:416-418`
- **输入**：`.gitignore` 写 `README.md`；`init` 命中 `docs/README.md` 等，全部以 `docs/` 开头。
- **错误结果**：报错附 “Or choose another folder with --docs.”；用户按提示改 `--docs notes` 后，`notes/README.md` 仍被同名规则忽略，再次拒绝并再次给同一提示。
- **最小修复**：仅在忽略规则确实只覆盖该目录路径时提示，或直接删去这两句目录切换提示（提示 `Change the ignore rules` 已足够）。注：该条件本身是方案写定的，可视为方案级别的措辞取舍。

## 已检查
- 逐条对照 `research/design/ignored-targets.md`：清单来源、profile `ignore` 过滤前、嵌套仓库尾斜杠、空目录、符号链接、子模块、稀疏检出/`skip-worktree`、已跟踪但匹配忽略、新文件、子目录项目、大小写、缺口、pin 状态 `missing`、`retire` 视图无 `inCheckout`、auth/landing/link 三个 gate 的插入位置、aid 检查复用 `pathsInDocuments`/`pathsInCode`。
- 检查了 `init`：写入列表是否只包含实际写入的文件、改名前后两个名字、已跟踪文件不经 `--no-index`、父目录被忽略时跳过、检查发生在任何写入之前、提示条件。
- 检查了新测试是否在旧代码上失败；控制用例（保留 ignored log、父目录忽略控制）按验收要求属于预期通过项。
- 检查了文档更新范围（GUIDE、AD-37、迭代方案、方案文件、defect 表）。

## 未能验证
- 未运行任何构建、测试或 git 命令，因此 Git 对 `ls-files --others`、`check-ignore --stdin -z`、子目录路径、Windows 平台的具体行为及 Dex 副本的 33 处结果均未实测。
- 未验证绝对符号链接和未提交链接修改在真实 macOS `/var`→`/private/var` 环境中的具体输出。

P0: 0，P1: 0
