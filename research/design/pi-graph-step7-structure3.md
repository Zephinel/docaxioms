原因判断正确：多个读取方各自查看 `missed`，每个输出列各自决定是否显示，确实造成了“未读变没有”。修改 1–6 的方向正确，但 1、2、5 尚未闭合，4 的保证也不完全成立。

1. **未读仍会变成“没有”的部分**
   - `src/check.mjs:191-225`：`inside()` 在 `realpathSync` 遇到 EACCES 时，如果路径是符号链接，直接返回 `false`。之后 `has/isFile/isFolder` 返回“否”，而不是抛出错误。例：`s.md` 是仓库内指向无权限目录中文件的链接。映射文档会报 `mapped-doc-missing ... does not exist`；决策文件会报 `no current decisions file`；pin/link 会报“位于仓库外”。应先区分 `unseen(error)` 并抛出，不能把读不了的链接当成仓库外或不存在。
   - `src/check.mjs` 的多个检查仍直接根据 `p.all/p.currentDocs/p.code/p.agentFiles` 得出空结果，不看 `p.missed`。例：无权限目录里有唯一 `.js` 文件，`code and descriptions are wired` 仍输出 `there is no source code the checks read (none at all...)`（`check.mjs:1293`）；同类还有 `section files ... match no code file`（`:762`）、`budget files ... match no current document`（`:1131`），以及 `authority.mjs:249` 的 `no file matches log`。仅修 `mappingOutcome` 不够；依赖这些集合的检查都必须把 `p.missed` 视为未知，不能输出空结论或 `ok`。

2. **第 5 条的单路径隔离仍不完整**
   - `src/pins.mjs:190-200` 只捕获 `p.has`。若 pin 目标文件元数据可 stat、内容不可读（例如文件权限 000），`p.read` 抛 EACCES 会中断整个 `inspectPins`，使 `impact` 的全部 pin 和其他栏一起失败，未做到“一个 pin 出错只影响该 pin 并点名”。
   - `src/impact.mjs:45-49` 只捕获 `p.isFile`；随后 `decisionRows(p)` 读取失败同样会打断整个 `impact`。
   - 无权限时 `inspectPin` 仍返回 `status: "missing"`，只是 `detail` 带 EACCES；JSON 中仍与真正不存在共用“missing”。
   - `src/onboard.mjs:25-27` 把原先“只有 ENOENT/ENOTDIR 才是不存在”改成“只有 EACCES/EPERM 才抛错”。EIO、ELOOP 等错误现在会变成“不存在/已消失”。

3. **第 4 条**
   `scratchRepository` 取消了传入任意目录的写入口，这点成立；但 `write()` 仍允许对这些命令传任意参数。`init --separate-git-dir=...`、`checkout-index --prefix=...` 仍可写到临时目录之外。若要求“git 只能写这个临时仓库”，还需限制允许的参数形式，而不只是命令名。

4. **普通使用是否被破坏**
   未发现健康仓库上的普通命令出现新的失败；强制 `status`/`diff` 设置造成的结果变化是预期的。不兼容只发生在确实无法读取路径时，方向正确，但第 1–3 条的漏判仍在。

5. **`Left`**
   三条描述本身成立，在普通用法下没有发现写错：链接检查整体 ERR 符合检查级失败；嵌套子模块的局部 `ignore` 确实受 Git 规则影响；`assume-unchanged/skip-worktree` 是用户明确让 Git 不看。但它们不能解释或覆盖上面的符号链接、检查空结论和单 pin 读取失败。

DISAGREE: 必须修 `inside()` 对 EACCES 的吞错、`check` 各检查对 `p.missed` 的空断言、pin/decisions 读取的单路径隔离与 `missing` 状态、`onboard` 的 `there` 错误分类；同时收紧 `scratch write` 的参数或明确该保证不包含参数逃逸。
