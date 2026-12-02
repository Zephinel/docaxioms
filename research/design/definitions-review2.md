# 复审第 2 轮：补定义（3a），分支 onboarding-definitions，提交 f058e84

仓库 /Users/rexxin/Development/docaxioms，只读。第 1 轮简报：research/design/definitions-review1.md（背景与核对项照旧）。第 1 轮报告：research/design/codex-def1.md、research/design/pi-def1.md。本轮改动（相对 0b87886）：/private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/def2.diff。

第 1 轮的处理：
- 变更清单（CHANGELOG、release notes）：不论在哪都列进 `log`，与 init 建的日志并列写成数组；在文档目录里的还要从入口能到达的文档链接。删掉“目录外不需要设置”。
- `history.base`：找不到基线时，检查与 HEAD 比较并打 note（采纳 codex 的说法）。
- 其他旧文档的退役落点：改为 `<history folder>/onboarding/<原路径>`，与改名文件同一前缀，所以 `onboard` 的 `archive-linked` 守卫覆盖它；`README.md` 改名为 `README.project.md`，因为横幅与防改写检查跳过 `/README.md`。AD-13 定的是将来 `retire` 命令的落点（只留文件名），接入时的落点一直由接入指南第 4 步定（`onboarding/` 加原路径），所以不改 AD-13。
- 原本就在 history 里的文件不在此列，指回第 3 步末“停下问 owner”。
- 键表 `history.dir` 一格补“`history.banner`、`history.erratum` 保持 init 写的值”。
- 措辞：P3-3、5、6 及 `ignore` 例子去重。

请核对：这些处理是否正确、是否引入新问题；第 1 轮其余条目是否还有未处理而应处理的；全页还有没有 P1/P2。分级与输出格式同第 1 轮，结尾一句：有没有 P1。
