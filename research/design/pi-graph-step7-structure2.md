1. 第1点未完全处理完：`src/git.mjs:61` 的 `show: any` 会放行 `--output` 这类可写参数；`src/git.mjs:65` 只挡精确的 `-d`/`--delete`，`symbolic-ref --del HEAD` 仍可通过；`src/git.mjs:73-88` 允许调用者用 `-c` 覆盖公共只读设置。第2至5点均已处理：`missed` 由 `project()` 携带，`src/check.mjs:501-523` 将其纳入 `mappingOutcome` 输出，`src/impact.mjs:139-148` 将依赖改动文件的列标为未比较，`src/start.mjs:63-76` 按字段阻止无效设置回退默认值，测试已补正向断言与无 base 用例。
2. 新 P1：无。仅有小问题：`src/impact.mjs:190` 的 `unregistered` 在 `missed` 时只印 `not compared`，仍丢掉已找到项（`maintenance` 已保留）；`src/start.mjs:99-102` 不打印 `header.missed`。
3. 接受三项遗留。文件系统错误不会静默当作“没有”，不可读目录会被各命令点名；重复查询 git 不产生错误结果；含换行的候选名属于罕见情况。均不构成普通场景误导。
4. 小修：收窄 `show` 的参数检查，检查并拒绝 `symbolic-ref` 的删除选项缩写，禁止调用者通过 `-c` 覆盖公共只读设置。

AGREE
