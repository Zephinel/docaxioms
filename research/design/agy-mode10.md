已读 `mode-brief9.md`、`pi-mode9.md`、`agy-mode9.md` 与 `mode-brief10.md`，并在 `main` 分支源码上复核完毕。§0、§1、§4、§5、§6/§7 全部同意；只在 **§3 底线 6 的全仓无视 `.gitignore` 磁盘遍历**上抓出一个在 Python/Rust 等真实项目上必现的失败输入（外加 §2 第 13 行一处初始提交边界），收紧枚举范围即可定稿。

---

## 逐节核对

- **§0**：**同意**。
- **§2 `By` 列与模式**：**基本同意，补一处无旧委托行时的边界**。
  - “底线看 `profile.autonomy === 'delegated'` 即生效，agent 权限看 `active` 确认行生效”非常漂亮，彻底堵死了删确认行退回 `direct` 绕底线的漏洞。
  - **边界输入（第 13 行）**：用户按接入指南第 1.2 步先把 `init --autonomy=delegated` 的结果做成初始基线提交（此时 `docaxioms.json` 有 `"autonomy": "delegated"`，但 `decisions.md` 里**还没有任何委托决定行**），随后改主意删掉 `"autonomy"` 用回 `direct` → 按第 13 行字面“要求把旧委托标 `superseded`”，因表里根本不存在旧委托行而无解 `FAIL`。
  - **修法**：第 13 行写准为“把 `autonomy` 从 `delegated` 改掉或删键时，要求 `base..HEAD` 新增一条 `By: owner` 决定行（若基线已有委托决定行，须同时将其标 `superseded`）；否则 FAIL”。
- **§3 底线**：**底线 4、底线 7、不变量 A、`log` 允许 glob 按展开判、`direct` 下作 `aid` 全部同意；但底线 6 的“只跳 `.git` 与 `node_modules` 全仓磁盘遍历 + `.gitignore` 不得命中 `P`”有一个必现失败输入**：
  - **失败输入**：一个 Python 项目根目录有 `.venv/`（或 Rust 有 `target/`、Next.js 有 `.next/`、PHP/Go 有构建缓存，均已正常写进 `.gitignore`）。`walk()` 只跳 `.git` 和 `node_modules`，会递归扫进 `.venv/lib/python3.12/site-packages/<pkg>/docs/index.md` 以及第三方包自带的 `AGENTS.md`/`CLAUDE.md`——这些路径全部命中 `P`（匹配 `reachable` `(^|/)docs/` 或任意大小写 agent 文件名），同时又被 `.gitignore` 排除 → **所有带 `.venv` / `target` 的项目在 `delegated` 下直接 `FAIL` 底线 6，在 `direct` 下也会狂扫几万个文件并刷屏误报 `aid`**！
  - **修法（把 `profile.ignore` 与 `.gitignore` 的枚举范围分开，不丢防护力）**：
    1. **查 `profile.ignore` 吞 `P`（及盘上被 `profile.ignore` 排除的 `.md` aid）**：用 `git ls-files -z --cached --others --exclude-standard`（无 git 时走 `walk()`，沿用跳 symlink 与 `.DS_Store`）——**只去掉 `profile.ignore` 过滤，保留 `.gitignore` 过滤**，绝不钻进 `.venv`/`target`；
    2. **查 `.gitignore`（含 `git rm --cached` 后留盘文件）吞 `P`**：**不做全仓盲扫**，只查 `profile` 显式点名的文件（`entries`、各角色文件、`init.replaced`、根 `AGENTS.md`/`CLAUDE.md`）加**项目自己的文档目录树**（`<docs>/`、`research.dir`、`history.dir`，跳 symlink 与 `.DS_Store`）。至于接入后把其他目录里已入库的文档塞进 `.gitignore` + `git rm --cached`，由对比基线树的不变量 A 兜住。
- **§4**：**同意**。
- **§5 验收单**：**同意**。（实现小提示：`onboard()` 返回逐行已记录内容时建议加新字段如 `recordedLines`，保留 `recorded: { count, by }` 原结构以免改动 `test/onboard.test.mjs:355,377,547` 的既有断言。）
- **§6 / §7**：**同意**。

结论：有条件一致（条件：① §3 底线 6 查 `profile.ignore` 时保留 Git 的 `--exclude-standard`（不扫 `.gitignore` 里的 `.venv`/`target`），查 `.gitignore` 吞受保护文件时只扫显式角色/入口/过渡文件与项目文档目录树（`<docs>/`、`research.dir`、`history.dir`），避免第三方虚拟环境里的 `docs/*.md` 或 `AGENTS.md` 触发必现误报；② §2 第 13 行补上“若基线仅有 `autonomy: delegated` 请求尚无委托决定行，新增 `By: owner` 决定行即可，不要求 `superseded` 不存在的旧行”）