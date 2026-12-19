**结论：需要修改。** `core.splitIndex=false` 正确解决了新增共享索引的问题，但尚未完全满足只读承诺。

### P1

1. **子模块索引仍可能被写入。** Git 检查子模块时会清除父仓库的索引环境变量，另行执行 `git status --porcelain=2`，可能刷新真实子模块索引。建议保留副本，同时设置 `GIT_OPTIONAL_LOCKS=0`。[submodule.c](https://github.com/git/git/blob/v2.54.0/submodule.c#L1780-L1789) · [commit.c](https://github.com/git/git/blob/v2.54.0/builtin/commit.c#L1528-L1550)

2. **内置 fsmonitor 可能写入真实 Git 目录。** 查询可启动守护进程，创建目录和临时 cookie 文件。建议给 diff 增加 `-c core.fsmonitor=false`。[fsmonitor-ipc.c](https://github.com/git/git/blob/v2.54.0/fsmonitor-ipc.c#L61) · [fsmonitor--daemon.c](https://github.com/git/git/blob/v2.54.0/builtin/fsmonitor--daemon.c#L1268-L1278)

### 其他判断

- 已分拆索引即使只读也会更新 `sharedindex.*` 的 mtime。现有测试无法发现。若承诺包含元数据，这也需要处理。[read-cache.c](https://github.com/git/git/blob/v2.54.0/read-cache.c#L2248)
- untracked cache、sparse index、linked worktree 未发现独立的额外写入路径。
- 未找到既能删减代码又保持正确结果的替代方案。保留副本及时间戳处理。

本轮仅静态审查，未运行测试。上述计数不含纯时间戳变化。

P1 or worse: 2