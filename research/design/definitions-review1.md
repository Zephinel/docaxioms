# 复审简报：补定义（3a），分支 onboarding-definitions，提交 0b87886

仓库：/Users/rexxin/Development/docaxioms（当前检出就是这个分支）。只读，不改文件。

## 背景

总次序第 1 阶段要求先“补定义（只改文档）”，再在新的 Dex 副本上让 agent 跑一次 direct 接入记数据。补定义的内容早先已定，来源：
- `research/design/pi-mode1.md` 开头的表（Dex 首轮 6 组问题里有 4 组是定义缺口）和第 7 节“第 0 级”；
- `research/design/mode-brief4.md` 的 H 条（旧文档过渡规则、第 2 步键表补 log/research/history、CHANGELOG 与 log 并列、接入前就在 history 里没有横幅的旧文件仍停下问 owner）。

改动只在 `src/onboarding.md`（`onboard --guide` 打印的接入指南）和 `research/迭代方案.md`（缺陷 27 与第 1 阶段的说明）。diff 在 /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/f6d0b946-694b-4eab-853b-fd9cde8870a6/scratchpad/def1.diff。

## 请核对

1. 新写法与代码是否一致：
   - `log` 写成数组时，`onboard` 是否把它列给 owner（`src/relaxations.mjs`）；`log` 数组是否保留模板里的 `docs/log.md` 才不算放宽。
   - “文档目录外的 CHANGELOG 不需要设置”是否成立：根目录的 CHANGELOG 会不会被某项检查当成现行文档读（可达性、描述类检查、`codeToDocs` 等）。
   - `history.base` 没有远端时保留 init 写的值，基线类检查是否真的只出 note。
   - 非 init 改名的旧文档按第 4 步 2–4 移到 `<history folder>/<原路径>`、同一提交加横幅和改链，现有检查（横幅、history 防改写、链接、可达）会不会挡住。
2. 与 `core/GUIDE.md`、模板、README 有无矛盾或重复；措辞是否让 agent 有两种读法。
3. 有没有漏掉 brief4 H 条或 pi-mode1 表里定了的内容；有没有写进没定过的规则。
4. 英文是否平实（STE 风格：短句、一词一义，与全文用词一致）。

## 输出

按 P1（会让试跑得出错误结论或误导 agent 违反公理）/ P2（与代码不符、两种读法）/ P3（措辞、遗漏的小项）分级，每条给位置、复现或依据、改法。结尾一句结论：有没有 P1。
