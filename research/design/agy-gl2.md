# `guide-links`（`281e32a`）第 2 轮只读复审报告（agy）

复审范围：`/Users/rexxin/Development/docaxioms-guide-links`（分支 `guide-links`，HEAD `281e32a`，复核 `3c15ed3..281e32a` 涉及的 `core/GUIDE.md`、`src/onboarding.md`、`docs/decisions.md`、`research/迭代方案.md`、`test/check.test.mjs` 及关联源码 `src/markdown.mjs`、`src/check.mjs`、`src/onboard.mjs`、`test/self.test.mjs`）。*注：当前沙盒限制跨工作树目录启动子进程（`uv_cwd EPERM`），本轮通过直接读取工作树全部变更文件与 git reflog 静态逐字核验。*

---

## 一、第 1 轮问题收敛核对

1. **`core/GUIDE.md:56`（Pi P2-1）**：已改为 `is an external address and is not checked as a link; a relative path with : in its first part starts with ./`，与后句 `A decision's landing is a document` 及 `src/check.mjs:782` 的 `landing-external` 门禁完全自洽；满足无汉字、`test/check.test.mjs:768` 禁词表、`AD-18` 二级标题不变及纯 LF 约束。
2. **`src/onboarding.md:80`（agy P2-1 / P3-1 / P3-2，Pi P3-1 / P3-2）**：已改为先写明 `#` 片段剥离（`any # fragment dropped`，对应 `src/onboard.mjs:83`），再独立说明三类家目录路径（`@~`、`@~/…`、`@~user/…`）在匹配项目文件前一律判越界报错（对应 `:59`），随后说明不指向项目文件的其余 `@` 词在属于地址或非 `.md` 结尾时不算导入（保留 `a name or a package`），并删去了后句重复括号，逻辑与代码执行顺序完全一致。
3. **`test/check.test.mjs:478-484`（Pi P3-4）**：已在同一测试文档中加入正对照 `[c](./gone.md)` 并断言恰好报出 1 条 `gone.md`，可区分“外站地址被跳过”与“检查未运行”。
4. **`docs/decisions.md:24` 与 `research/迭代方案.md:159`（Pi P3-3 / P3-5，agy P3-3）**：已补录 `AD-19`（摘要格式符合 `AD-6`），落点 `../research/迭代方案.md#四现状缺陷` 锚点解析有效且段落内提及 `AD-19`，文案已同步为“不作为链接检查”并注明 CLI 轴标 `A2, A4` 的原因。

---

## 二、分级发现（P0–P3）

- **P0**：无。
- **P1**：无。
- **P2**：无。

### P3-1：`research/迭代方案.md:159` 同格内对协议长度写了“两个字母”与“两个以上字符”两种口径
- **位置**：`research/迭代方案.md:159`（对照 `src/markdown.mjs:16, 19` 与 `core/GUIDE.md:56`）。
- **复现**：`isAddress`（`src/markdown.mjs:19`：`/^(?:[a-z][a-z0-9+.-]+:|\/\/)/i`）要求首字符为字母、第 2 位起可为数字或 `+.-`（例如 `[x](s3:bucket)`、`[x](v2:doc.md)` 只有 1 个字母加 1 个数字，仍算外站地址跳过）。`core/GUIDE.md:56`（`a scheme of two or more characters`）和 `迭代方案.md:159` 后半句（“带两个以上字符协议”）表述准确，但同格前半句仍写“协议至少两个字母”（`src/markdown.mjs:16` 注释亦写 `two letters or more`），前后口径略不一致。
- **改法（可选）**：将 `research/迭代方案.md:159` 前半句“协议至少两个字母”改为“协议至少两个字符（首字符为字母）”（后续动 `src/markdown.mjs` 时可顺手把第 16 行注释对齐为 `characters`）。

### P3-2：`research/迭代方案.md:277` 第七节导入检查摘要未体现“先认项目文件再认地址”
- **位置**：`research/迭代方案.md:277`（对照同文 `:159` 与 `src/onboarding.md:80`）。
- **复现**：阅读第七节第 3.2 条导入扫描规则，末尾写“`https:`、`//` 这样的地址不算导入”，未像 `:159` 和 `src/onboarding.md:80` 那样限定“不指向仓库内文件时”（若仓库内真有 `notes:draft.md`，写 `@notes:draft.md` 先按仓库内文件认作导入）。
- **改法（可选）**：将该分句微调为“不指向仓库内文件时，`https:`、`//` 这样的地址不算导入”。

结论：本轮确认通过，没有 P1 及以上问题（0 个 P0、0 个 P1、0 个 P2、2 个可选文档措辞 P3），可直接合入。