1. **同意。** 所有由 `src/git.mjs` 启动的 git 命令都使用 `options()`，因此这些设置也会传给子模块子进程。子模块例子：普通仓库包含子模块，运行 `start` 或 `check`；如果未设置 `GIT_OPTIONAL_LOCKS=0`，Git 会刷新子模块真实的 index，设置后则不会写入。fsmonitor 例子：普通仓库设置 `core.fsmonitor=true`，`start` 中的 `status` 会启动 daemon，并在 `.git` 写入 socket 和 cookie 文件；设置 `core.fsmonitor=false` 后不会启动。以上两项均已复现，因此属于已知。`core.splitIndex=false` 也补上了此前 `-c` 只作用于 `diff` 的缺口；`diff` 仍保留 index 副本，稳妥。

2. **同意。** 承诺范围应限定为不改工作树、index 和 `.git` 其余文件的内容，也不启动 git 后台进程，并明确排除文件时间和 partial clone 懒取对象。例如，以只读方式读取共享索引可能改变 `sharedindex.*` 的修改时间；缺 tree 的 partial clone 运行 `check` 或 `diff` 时，会取对象包并写入 `objects`。前者已知，后者未实测，属于合理怀疑。禁止懒取会把本来可用的 `check` 变成失败，因此排除它是对的。

3. **同意。** 为子模块和 fsmonitor 各加一个测试，并让每个测试在去掉对应设置时失败，就能锁住这两类回归；保留现有 splitIndex 测试即可，不必再扩大排查范围。

调用者不受损害：`hooks` 的 `config --list` 会多看到这两条注入配置，但该命令只在写入前后比较，结果仍一致；`config --get core.hooksPath` 不受影响。`floors` 的临时仓库执行 `init`、`read-tree`、`checkout-index` 时，仍会获取所需的锁，`GIT_OPTIONAL_LOCKS=0` 只跳过可选锁；`core.fsmonitor=false` 和 `core.splitIndex=false` 不会改变其行为。`init`、`garden`、`onboard` 都是只读操作，或使用已有 `-c` 的不同键，不会冲突。以上未实跑，按已确认的 Git 语义判断。

AGREE
