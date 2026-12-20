## 审查结论

A、B、C、E 已完成，D 仍有一处边界未守住。五项缺失测试均已补齐。未发现本轮新增的 P0 或 P1。

## A–E 逐项核对

| 项目 | 结论 | 实现及测试 |
|---|---|---|
| A | done | `src/check.mjs:294–295,319–350` 统一排除顺序，保留索引中的全部 gitlink。`src/pins.mjs:187–195` 让锚点共用判断。`test/reads.test.mjs:339,666–697` 能捕获原误报，覆盖无关缺口、忽略目录、链接、存在及删除的子模块。 |
| B | done | `src/check.mjs:570–573,588,612–617` 使用本次比较的 `places`，缺口覆盖时跳过该文档。`test/reads.test.mjs:699–711` 同时检查 finding、reported 和原因，能捕获原故障。 |
| C | done | `src/impact.mjs:144,167–168` 单独传递 `dirtyReason`。`test/reads.test.mjs:713–731` 覆盖 unknown、yes、恢复正常及 `missed` 不受污染。 |
| D | not done | `src/manage.mjs:470–482` 的 update 已完成。`src/onboard.mjs:119–137` 修复了可判定的外链，但吞掉了一种无法判定的情况，见下。`test/reads.test.mjs:733–754` 能捕获原故障，未覆盖该遗漏。 |
| E | done | `src/git.mjs:16–20`、`research/design/graph-step7.md:91` 均说明了过滤器自身写入的例外，范围不限于 LFS。按计划无需行为测试。 |

A 的测试还有一个局限：删除 `gitlinks` 判断后，仅靠吞掉 `check-ignore` 的拒绝及后续文件判断，子模块用例仍可能通过。它能捕获原故障，不能独立证明排除顺序。

## 五项缺失测试

| 项目 | 结论 | 测试及故障辨识能力 |
|---|---|---|
| 临时索引残留 | done | `test/reads.test.mjs:756–768`，确认实际发生比较并检查临时目录。删掉 `src/git.mjs:172` 的清理会被发现。 |
| `source` 不停止 | done | `test/reads.test.mjs:770–778`，先恢复干净工作树，再断言具体异常。能捕获 `src/manage.mjs:40` 失效。 |
| ENAMETOOLONG | done | `test/reads.test.mjs:780–786`，要求断链且排除读取错误，能捕获 `src/check.mjs:119` 的分类退化。 |
| 根目录 `.git/info/exclude` 拒读 | done | `test/reads.test.mjs:788–797`，模拟漏列真实文件并断言 unreadable 和原因，能捕获 `src/git.mjs:119–121` 的错误归属。 |
| `changedSince` 的 `inScope` | done | `test/reads.test.mjs:799–809`，同时证明比较有效且忽略目录未污染结果，能捕获 `src/check.mjs:423` 漏掉过滤。 |

## 遗留问题

**P2，确定，D 的修复不完整。** `src/onboard.mjs:122–123,137`

普通例子：项目把历史目录链接到外部归档盘，原 `README.project.md` 仍在，配置了对应的 `init.replaced`，当前用户没有进入归档目录的权限。

```sh
ln -s ../archive old
chmod 000 ../archive
docaxioms onboard
```

按非 root 用户、`history.dir` 为 `old` 推导：

- 实际会提示 `still to be retired ... move it to old/onboarding/README.project.md`。
- 应保留 `here` 和过渡期导入许可，同时说明无法核实归档目的地，暂不指示移动。
- 原因是 `inside(archive)` 遇到 EACCES 抛错时，因为 `here` 为真，异常被吞掉，`outside` 保持 undefined，随后进入移动提示。
- `test/reads.test.mjs:383–384` 甚至要求目的地拒读时继续提示移动，因此不能发现这个组合。
- main 同样会给出移动提示。本轮没有引入该行为，但 D 仍未完全解决它。

## 核查范围

已阅读仓库约束、锁定公理、README、计划 7、修复差异，并对照 `final.diff` 检查相关调用链，包括 pin、映射、impact/start、update/onboard 和 Git 读取边界。

未发现本轮新增的无依据否定结论、读取命令写入或普通项目崩溃。遵照只读要求，未构建、执行测试、创建临时目录或实际复现；测试辨识能力及上述输出均为静态推导，无法证明测试曾先红后绿。

P1 or worse: 0