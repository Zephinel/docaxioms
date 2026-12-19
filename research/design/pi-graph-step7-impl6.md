已核对两份前次报告列出的确认项：`unreadPlaces` 现在把无法识别的诊断保留为缺口，`project()` 对冲突路径去重，`documentStatus` 统一锚点与 `--file/--pin` 的范围判断，`check` 在检查前收集隐藏目录与 pin 的缺口，`update` 能区分缺失与无法查看的入口，映射基线缺失时 JSON 仍给出 `mappings.reason`（文字按计划保持原样）。这些都在根因处成立。

## P2

### 1. `documentStatus` 先做文件系统检查，后做 Git 忽略判断

- **位置**：`src/check.mjs:323-330`
- **普通例子**：`.gitignore` 明确排除 `private/doc.md`，`private/` 权限为 000。执行 `docaxioms pin --file private/doc.md`。`documentStatus` 先进入 `throughLink(file)`，`lstat("private/doc.md")` 因无法进入目录抛出 EACCES，落入 `catch` 并返回 `unreadable`，报出 “could not be looked at: EACCES”。但计划第 2 节规定的顺序是：先确认已知被 Git 忽略（属于范围外），再判断路径无法查看；`git check-ignore` 不需要进入目录就能证明该路径被忽略，因此应保留 `no-match`。
- **已知/怀疑**：已知（读代码可确定）。
- **修法**：当 `listed && places.size` 时，先执行 `check-ignore`，若为忽略则直接返回 `not-current`；之后再做 `throughLink`、`isFile` 与相关缺口判断。只有在 Git 也无法判断该路径时，才按无法查看处理。

### 2. `update` 把经项目外符号链接目录的缺失目标当作入口缺失

- **位置**：`src/manage.mjs:473-479`
- **普通例子**：项目的 `docs` 是指向项目外 `../shared` 的符号链接，`entries` 为 `["docs/AGENTS.md"]`，但 `../shared/AGENTS.md` 不存在。`there(files.at(file), file)` 用 `lstat` 会沿中间的 `docs` 链走到项目外，目标不存在返回 ENOENT，被 `lookup` 当作“不存在”，于是 `mentionsStart` 直接 `return false`，不加入 `unread`。`update` 随后打印 “No entry names docaxioms start … Add this line near the top of docs/AGENTS.md”，而不是说明这个入口因指向项目外的链接而无法查看；按提示操作还会改写项目外路径。
- **已知/怀疑**：已知（读代码可确定）。
- **修法**：在 `there(...)` 之前先用 `files.inside(file)` 判断路径是否仍在项目内；不在项目内（包括中间经过外部符号链接且目标缺失）就加入 `unread`。只有项目内确实不存在的路径才作为缺失跳过。

P1 or worse: 0
