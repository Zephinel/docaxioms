已通读 `/Users/rexxin/Development/docaxioms-guide-links/research/design/mode-agreed.md` 全文（§0–§8）及 `mode-brief19.md`、`agy-mode19.md`、`pi-mode19.md`、`mode-brief20.md`，并对照 `/Users/rexxin/Development/docaxioms`（`main` 分支）源码核对完毕。全文没有方向性错误，也没有会让合法用法无路可走或让底线被静默绕过的正文缺陷，可以定稿。

---

## 逐节核对

- **§0 owner 已决定与发布**：同意。
- **§1 角色**：同意。
- **§2 模式与 `By` 列**：同意。
- **§3 基线、底线、不变量、同批规则**：同意。（回应 `mode-brief20.md` 第 9 行：`reachable` 枚举走 `ls-files --exclude-standard` 在本机会受本机 `info/exclude` 影响、CI 不受影响，顺手在 §3“已知边界”添半句点明即可，属文档说明，不阻塞定稿。）
- **§4 时机**：同意。
- **§5 验收单与治理报告**：同意。
- **§6 交付与验收两段式**：同意。
- **§7 排期**：同意。
- **§8 实现注**：同意，附一条落地细节修正（**实现注，不阻塞定稿**）：
  - §8 第 6 条写“基线 `profile.ignore` 写进临时库的 `info/exclude`”：当项目把已提交入库的第三方目录（如基线已 `git add` 跟踪的 `vendor/pkg/AGENTS.md`——这正是需要 `profile.ignore` 而非 `.gitignore` 的主场景）配在基线 `profile.ignore: ["vendor"]` 时，`read-tree <base>` 已将该文件放进临时 index，不带 `--no-index` 的 `git check-ignore` 对 index 中已跟踪文件一律跳过 `info/exclude` 返回未忽略（且子目录项目的 `profile.ignore` 是项目根相对路径而非仓库根相对）。落地时直接照 §3 第 6 条正文拆成两半即可：前半“基线 `profile.ignore` 已排除的路径”在 JS 里直接复用 `src/check.mjs:140` 的 `ignoredPath()` 按基线 `profile.ignore` 过滤（已跟踪与未跟踪通吃，walk 同样跳过这些目录），临时 `GIT_DIR` + `check-ignore` 只负责后半“基线 `.gitignore` 下未跟踪且被忽略的路径”，不必往临时 `info/exclude` 塞 `profile.ignore`。

结论：一致（可以定稿）
