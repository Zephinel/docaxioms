## 复核结论

**1. 修复是否正确、是否足够**

对 split index，修复正确：复制 index，并用 `-c core.splitIndex=false` 禁止写新的 `sharedindex.*`；已有的 sharedindex 只读，实测表支持这一结论。Pi 的 P1 成立，codex 静态审查漏掉了它。

但若承诺是“仓库目录不新增、不修改文件”，修复仍不够。`git diff` 走临时副本后，仍有两处**已知 Git 行为**会写真实仓库：

- **fsmonitor**：`core.fsmonitor=true` 时，刷新 index 会按需启动内置 daemon，并在 gitdir 写 IPC socket、cookie 等运行文件。与 index 路径无关，临时副本挡不住。这是确定问题，不是猜测。外部 fsmonitor hook 自己写的文件不算 Git 行为。
- **部分克隆的按需取对象**：若缺少 diff 需要的 tree（如 `--filter=tree:0` 克隆），`git diff` 会懒取并写入 `.git/objects/pack/`。默认 `blob:none` 且只输出 `--name-only` 时通常不触发。此条依据 Git 的 promisor/lazy-fetch 机制，未实测。

其余各项：
- untracked cache、sparse index：都存在 index 扩展里，只写临时副本。已知安全。
- 链接工作树：`rev-parse --git-path index` 返回该工作树自己的 index，修复覆盖。已知安全。
- 子模块：现有调用都带 `--name-only --no-renames`，正常不会启动子模块子进程；若某些配置仍触发子进程，只是怀疑，当前看不到路径。

**2. 是否有更简单的办法**

没有只删代码的更简方案。保留副本并加 `-c core.splitIndex=false` 已是针对该问题的最小改动；改用 `diff-files`/`diff-index` 等 plumbing 要重写比较逻辑，还要自行处理 racy 和三种 diff 形态，不更简单，也增加漏报风险。

**3. 最终形态**

**DISAGREE。** 至少要在使用副本的同一路径加 `-c core.fsmonitor=false`，否则开启 fsmonitor 时仍会在真实 gitdir 写文件。对部分克隆的懒取，要么把“对象库可能被 Git 填充”明确排除在承诺外，要么禁止懒取并把缺失对象变成明确失败；不能声称仓库不变而不管它。

P1 or worse: 2
