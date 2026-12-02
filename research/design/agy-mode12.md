已读 `mode-brief11.md`、`pi-mode11.md`、`agy-mode11.md` 与 `mode-brief12.md`，并对照 `main` 分支源码与测试集逐条复核完毕。上轮指出的 §5 对照基准问题及 Pi 的各项边界条件在本版中均已准确合入，彼此无冲突，无新的失败输入。

## 逐节表态

- **§0**：**同意**（`By` 列追加在 `Landing` 之后保持 `cells[3]`/`cells[4]` 兼容；`GUIDE.md` 不增二级节守住 `AD-18` 与 `test/onboard.test.mjs:102`、`test/docaxioms.test.mjs:620`）。
- **§2**：**同意**（`{"set":"autonomy","now":"delegated"}` 无条件出项且不带 `template`、按 `canonical()` 比对、空 `By` 归 `owner`、统一以 `history.base ?? "origin/main"` 作基线 ref、普通 `check` 缺基线打 `note` 而 `--require-base` 下 `FAIL`、`AD-16`“相对模板”保持不变）。
- **§3 底线 6**：**同意**（`AGENTS.md`/`CLAUDE.md` 取根 ∪ 基线树已有、无 git 时用不跳 `profile.ignore` 的枚举、`.gitignore` 半只判不在 `ls-files --cached --others --exclude-standard` 里的未读文件、`reachable` 并集含缺省 `^docs/`）。
- **§4**：**同意**（逐项回报各 `base` 的 `degraded` 列表并同步进 `notes` 打 `note`，任一非空在 `--require-base` 下 `FAIL`）。
- **§5**：**同意**（`onboard` 的 `relaxations()` 保持与模板比以守住 `AD-16`、无远端可见性及撤回委托后回 `pending`；治理报告与 `baseProfile ?? templateProfile` 比；`codeExtensions` 只在有基线时对删减报、`core.*` 只在治理报告列出而不进 `differences()`/`pending`；验收单第 5 行取本批相对基线放宽变化 ∪ 当前 `pending`；`onboard` 另加 `recordedLines`）。
- **§6**：**同意**（保留 `src/onboarding.md` 的 `docaxioms-allow` 示例块，守住 `test/onboard.test.mjs:614-619`）。

结论：一致（可以定稿）