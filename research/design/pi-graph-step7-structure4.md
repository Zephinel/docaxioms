我已按只读方式核对 `src/`、`bin/`、`test/` 和 `round4.diff`，没有修改文件，也没有运行构建或测试。

## 一、逐行核对本轮改动

| 上一轮问题 | 当前代码 | 判断 |
|---|---|---|
| 链接指向无法查看的路径时，被说成“仓库外”或“不存在” | `projectFiles.inside()` 在 `realpathSync` 返回非 `notThere`、非 `ELOOP` 错误时抛出 `unread(path, error)`；`has/isFile/isFolder/read/bytes/locate/targetOf` 都经过它。普通缺失和循环链接才继续按原规则处理 | 成立 |
| 只有 `EACCES`、`EPERM` 算未知 | `notThere()` 只把 `ENOENT`、`ENOTDIR`、`ENAMETOOLONG`、`EINVAL`、`ERR_INVALID_ARG_VALUE` 当作可证明不存在；其余错误在 `statOf`、`present`、`lstatOf` 和 `onboard.there()` 中都转为错误 | 成立 |
| 文档移入不可读的 history 目录后，被说成“未加入历史” | `current-doc-deleted` 现在检查 `p.missed`：有未读文件时保留“原路径已不存在”这一已证实事实，并明确说明是否已归档未知 | 成立 |
| 空文件列表仍给出确定结论 | `authority.decisionsLogged`、`garden.codeCommits` 的日志，`check` 的 sections、budgets、source code，以及 `pin --write --all` 的空范围，都通过 `p.asRead()` 加上未读原因 | 空列表场景成立；非空列表的残留见下文 |
| `pin --file`、`pin --pin` 指向未读文档时仍说“no pin found” | `syncPins` 把找不到 pin 的 `no-match` 条目交给 `p.isFile()` 复核；不可读时改成 `status: "unreadable"`，错误信息含路径和原因；`bin` 对无 `line` 的条目统一 `ERR` 并退出 1 | 对目录不可读或文档未进入 `currentDocs` 成立；文件本身模式 000 的细节见下文 |
| 不可读 pin 目标在 JSON 中仍为 `missing` | `inspectPin()` 把整个单 pin 判断包在 `try/catch` 中，带错误码的失败返回 `status: "unreadable"`；`pinFindings()` 生成 `pin-unreadable`；`impact` 保留该状态且不影响其他 pin | 成立 |
| `impact` 第 5 栏绕过完整性判断 | `impactWithChanges()` 用 `missed` 和 `mappingBases[].degraded` 计算 `mappings.compared/reason`；没有映射时视为完整并可打印 `none`，文本栏传入 `mappings.reason` | 成立 |
| 多个未读位置只保留第一个 | `project()` 用 `Set` 收集 `gitPartly`、`lstatOf`、`seen` 的全部原因，最后生成 `missed` | 成立 |
| 临时仓库的 `write` 接受任意参数 | `scratchRepository(root, commit)` 内部验证 `commit`、自行执行 `read-tree`，只暴露 `checkout(paths)`，路径走标准输入，没有任意 `write` 入口 | 成立 |

保留项也符合描述：模式 000 的当前文档会令 `impact` 的 pin 部分整体失败，并保留 `start` 的其他部分；链接检查遇到不可读路径时整个检查结束为 ERR；`garden` 在卡片目录不可读时报错并给出路径；brief 3 的三项限制未变。

## 二、正常可读项目是否被破坏

没有发现普通可读路径下现有命令被本轮改动破坏：

- `notThere()` 对正常缺失和不存在的父路径仍返回假；
- `inside()` 对正常路径没有改变返回值；
- `syncPins` 新增复核对正常 `changed/moved/added/updated` 记录，`p.isFile(file)` 正常返回真，不改状态；
- `--file a.mdx` 这类不存在但非当前文档的情况仍是 `no-match`；
- 没有 `codeToDocs` 映射时第 5 栏仍为完整结果和 `none`；
- `scratchRepository(root, commit)` 在 `baseGitignore()` 中的 `read-tree` 和 `checkout` 顺序正确；
- `bin` 把“无 `line` 即 ERR”后，正常 pin 变化都带 `line`，未发现误判为 ERR 的普通路径。

因此没有 P1。

## 三、仍残留的同类边界问题

以下问题都只在存在不可读路径或特殊文件权限时出现；按本 brief 的定义，它们都不是 P1。

1. **P2：非空日志列表加未读目录时，`decisionsLogged` 仍可能绝对地说“no log names it”。**  
   `src/authority.mjs` 的 `logs = p.all.filter(logFiles(p))` 只检查了“空列表”分支是否经过 `p.asRead()`。如果 `logs` 非空但 `p.missed` 为真，不可读目录中仍可能藏有另一个匹配 `log` 的文件，而当前 findings 仍输出无条件的 `no log names it`。应在这时说明“已读的日志中没有”，并补充未读原因，或将其记为未知。

2. **P2/P3：`garden` 的提交计数仍直接基于不完整日志列表。**  
   `src/garden.mjs` 的 `codeCommits()` 在 `logs` 非空时不检查 `p.missed`，可能基于部分日志算出提交数，从而得出“无需园艺”或“到期”的完整结论。`gardenManifest()` 的描述文档数量 `0` 以及 `bin` 打印的 `0 K3 description documents` 也来自不完整的 `p.currentDocs`；虽然文本会先打印 `Not everything was read`，但计数值本身仍可能误导，JSON 也只有 `missed` 字段作为补偿。

3. **P3：`onboard` 的 `suggestions: 0` 及其他建议来自不完整清单。**  
   `onboard` 的 `codeExtensionSuggestions`、`pathPrefixSuggestions`、`entrySuggestions` 等都使用 `p.all` 和 `p.currentDocs`。有不可读目录时，这些建议可能漏掉，但命令行仍显示 `suggestions: 0`。`check` 的 `notes` 通常会带上 `p.missed`，但建议数量本身没有标明不完整。

4. **P3：`pin --file`、`pin --pin` 指向存在但本身模式 000 的当前文档时，没有走到单文档 `unreadable` 结果。**  
   文档在 `p.currentDocs` 中时，`inspect()` 会在 `p.markdown(file)` 读取文档本身时直接抛错，命令顶层捕获后退出 1，并打印路径和 `EACCES`；它不会像“目录不可读而文档未进入 `currentDocs`”那样生成一条 `status: "unreadable"` 的变化记录。它没有重新变成 `no pin found`，但与本行要求的“status unreadable”并不完全一致。

5. **P3：依赖 `p.all`、`p.currentDocs` 的若干 check 仍可能直接打印 `ok`。**  
   例如锚点唯一性、决策引用、pin gate、当前文档可达性、代码中命名文档存在性等，在目录不可读时会跳过其中的文件并返回 `ok`。`check` 命令行整体上只有 floor 6 的 `note` 会显示 `p.missed`，其余检查本身没有标注其结论基于不完整清单。这不会再产生 `none`、`0` 文本，但严格按“否定必须由证据证明”的约定，仍可加一条 `p.missed` 说明，或在检查层标记该检查不完整。

6. **P3：`syncPins` 的复核循环会对所有变化取 `file`，不只 `no-match`。**  
   对 `--pin` 且文档名含冒号的普通记录，`change.file.replace(/:[^:]*$/, "")` 会剥掉文件名中的最后一段；正常可读目录下这通常无害，但在含不可读父目录等边界下，可能把已找到的 pin 记录误标为 `unreadable`。建议只复核 `no-match` 条目，并保留 `--pin` 的明确路径来源。

以上均为边界状态下的残留，不需要否定本轮方案；补上针对“非空日志加未读目录”“`pin` 指向模式 000 文档”和 `garden` 计数的回归测试即可。

AGREE
