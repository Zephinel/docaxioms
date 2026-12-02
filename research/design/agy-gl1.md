# `guide-links`（`1b553ec`）第 1 轮只读复审报告（agy）

复审范围：`/Users/rexxin/Development/docaxioms-guide-links`（`leftovers..HEAD`，含 `3c15ed3`、`1b553ec` 两个提交），对照 `src/markdown.mjs`、`src/check.mjs`、`src/onboard.mjs`、`src/manage.mjs`、`src/relaxations.mjs`、`core/AXIOMS.lock.md`、`README.md`、`docs/decisions.md`、`test/check.test.mjs`、`test/onboard.test.mjs` 核验。实跑 `npm run check`：420 个测试（419 通过、0 失败、1 跳过），`docaxioms check --report` 18 项全 `ok`。

---

## 一、专项核对结论

### 1. 两处新句子对代码行为的描述准确性
- **`core/GUIDE.md:56`（准确，无漏判风险）**：
  - `isAddress`（`src/markdown.mjs:19`：`/^(?:[a-z][a-z0-9+.-]+:|\/\/)/i`）按 RFC 3986 的协议语法要求首字符为字母且长度至少 2 个字符，或以 `//` 开头；`targetOf`（`src/check.mjs:218`）对其返回 `undefined`，从而在 `links and anchors resolve`（`:472`）、历史重名锚点检查（`:512`）、可达性遍历 `reachableFrom`（`:398`）、研究条目链接（`:718`）、`onboard` 入口/归档链接检查（`src/onboard.mjs:184, 191, 293`）以及 `init` 改链 `redirected`（`src/manage.mjs:232`）中统一跳过。
  - 第二提交改为 `is not checked as a link`，并紧接原句 `A decision's landing is a document`，与决策落点检查 `landing-external`（`src/check.mjs:782` 仍拒绝外站地址）完全自洽。
  - `; a relative path with : in its first part starts with ./` 覆盖全部需要加 `./` 的情形：不仅覆盖两字符以上协议形状的文件名（`./notes:draft.md`——注意在 CommonMark 中写成 `[x](notes\:draft.md)`、`[x](notes&#58;draft.md)` 或 `[x](<notes:draft.md>)` 解析后 `node.url` 仍是 `notes:draft.md`，照样会被 `isAddress` 跳过，唯有 `./` 能稳定转为相对路径），也顺带覆盖了 POSIX 下单字母加冒号的相对路径（`./a:b.md`，避免落入 `resolveTarget` 第 76 行 `/^(?:[a-z]:|\/\/)/i` 的盘符 `outside` 分支），在根目录（`README.md`）与子目录（`docs/index.md`）下均成立；而冒号在第二段及以后（如 `sub/notes:draft.md`）本就不命中 `isAddress`，与 `in its first part` 精确对应。
- **`src/onboarding.md:80`（主干“先认项目文件、再认地址或非 `.md`”准确，但第二提交新加的 `~` 分句与 `resolveImport` 有两处偏差）**：详见下方 **P2-1**（以及措辞与细节 **P3-1**、**P3-2**）。

### 2. `core/` 约束检查
- **无汉字**：`core/GUIDE.md` 全英文，无 `\p{Script=Han}`。满足。
- **禁用词（`test/check.test.mjs:766-771`）**：不含 `/Users/`、`/home/`、`@x.y`、`http:`/`https:`、外部工具名（`Claude`/`Codex`/`Gemini`/`GPT`/`npm`/`cargo`/`pip`/`git`）、双位数以上编号（`[A-Z]{1,3}\d{2,}`）或 `AD-`；`core/AXIOMS.lock.md` 未改动（符合 `AD-1`、`AD-15`）。满足。
- **`AD-18`（不改二级标题）**：仅修改 `## Accept a change` 下第 4 条列表项（`:56`），7 个二级标题及锚点未变，`templates/AGENTS.md` 无需改动。满足。
- **换行与编码（`AD-9`）**：本次改动涉及及新增的 8 个文件均无 `\r`（纯 LF）、无 BOM。满足。
- **决策记录（`AD-6`）**：`docs/decisions.md:24` 新增 `AD-19`，使用摘要而非引用原话，落点 `../research/迭代方案.md#四现状缺陷` 真实存在且正文提及 `AD-19`。满足。

### 3. 改 `core/GUIDE.md` 对消费项目的影响是否需要另处说明
- **不需要另处加文档**。消费项目在升级 `docaxioms` 版本（或从新 commit 运行）但尚未执行 `docaxioms update` 时，`check` 的 `core files are the pinned version`（`src/check.mjs:428-456`）会直接给出自解释提示（`run docaxioms update`）；因 `core/AXIOMS.lock.md` 未变，`update`（`src/manage.mjs:448-451`）无需 `--accept-axioms` 即可一键同步 `GUIDE.md` 与 `docaxioms.json` 哈希；且二级标题未变，消费项目的 `AGENTS.md` 无需改链。现有 `README.md:36, 39` 与 `core/GUIDE.md:3, 54, 459` 已完整说明该机制（且 `README.md` 已贴近 8000 字符上限，不宜赘写）。唯一需留意的是发版节奏：下游通过 npm 安装时，要等发布新版本后 `update` 才会拿到新 `GUIDE.md`。

---

## 二、分级发现（P0–P3）

- **P0**：无。
- **P1**：无。

### P2-1：`src/onboarding.md:80` 中 `one that starts with ~ leads to a home folder and is reported either way` 与 `resolveImport` 的真实判定正反两侧均不符
- **位置**：`src/onboarding.md:80` 对照 `src/onboard.mjs:53, 58-69`。
- **原因**：`resolveImport` 第 59 行实际匹配的是 `/^~(?:$|[^/\\\s]*[/\\])/`（即函数注释写的 `~`、`~/`、`~user/` 三种家目录路径形态），且该分支位于第 61 行 `fileAt(p, target)` **之前**；而文档写成了挂在 `An @ word that names no file of the project` 后面的 `; one that starts with ~ leads to a home folder and is reported either way`，产生两处偏差：
  1. **不带 `/`（或 `\`）且非裸 `~` 的 `@~…` 词并不按家目录处理，非 `.md` 时完全不报**：
     - **复现 A**：在现行文档 `docs/notes.md` 写 `See @~alice`（POSIX 中指向用户 `alice` 家目录的写法，无尾斜杠、不以 `.md` 结尾），运行 `docaxioms onboard`。
       - **实际**：`failing` 为 `[]`（静默放过：`~alice` 不命中 `/^~(?:$|[^/\\\s]*[/\\])/`，也不以 `.md` 结尾，`resolveImport` 返回 `undefined`）。
       - **按文档预期**：句称“以 `~` 开头的词指向家目录且无论哪种情况都会报”，作者会误以为 `@~alice` 会被 `onboard` 拦下，或误把正文里的 `@~1`、`@~foo` 当成必报项套反引号。
     - **复现 B**：写 `See @~draft.md`（无斜杠，且项目内无此文件）。
       - **实际**：报 `import-missing`（`imports @~draft.md, which names no file`），而非家目录的 `import-outside`；若项目内真有 `docs/~draft.md`，`@~draft.md` 会作为合法项目文件直接通过。
  2. **带斜杠的 `@~user/…` 在认项目文件之前就固定判 `outside`**：
     - **复现 C**：项目内存在合法文件 `docs/~sub/a.md`（已链入 `docs/README.md`），在 `docs/notes.md` 写 `See @~sub/a.md`。
       - **实际**：报 `import-outside`（第 59 行先于第 61 行 `fileAt` 返回 `outside`；必须写成 `@./~sub/a.md` 才通过）。
       - **按文档预期**：分号后的 `one` 回指 `An @ word that names no file of the project`，字面上意味着“项目里真有该文件时先认文件”，与代码执行顺序相反。
- **改法**：把家目录路径从 `names no file` 的前提里拆出，按 `src/onboard.mjs:53, 59` 写明 `~`、`~/…`、`~user/…` 三种形态（同时可一并消解 P3-1 的同义反复与后句重复括号）：
  ```markdown
  A path from a home folder (`@~`, `@~/…`, `@~user/…`) leads out of the project and is always reported; another `@` word that names no file of the project is not an import — an address (such as `https:` or `//`), a name or a package — when it is an address or does not end in `.md`. No import may lead to a missing file, out of the project, into history, or to a file still to retire.
  ```

### P3-1：`src/onboarding.md:80` 存在同义反复（`is an address ... when it is an address`）、相邻句重复解释家目录，且未像 `GUIDE` 那样点明协议至少两字符
- **位置**：`src/onboarding.md:80` 对照 `core/GUIDE.md:56`、`src/markdown.mjs:19`、`test/onboard.test.mjs:1010-1012`。
- **复现**：
  1. 现句 `An @ word that names no file of the project is an address (such as https: or //), a name or a package, not an import, when it is an address or does not end in .md` 用 `when it is an address` 定义 `is an address`；且下一句仍保留旧文 `out of the project (a home folder is outside)`，与前一句刚说的家目录紧挨重复。
  2. 只读 `docaxioms onboard --guide` 的读者看到 `(such as https: or //)`，看不出为何 `@C:/outside/x.md`（单字母盘符 + `.md`）不算地址而会报 `import-outside`（Windows）或 `import-missing`（POSIX）。
- **改法**：若随 P2-1 一起微调，可在括号内对齐 `GUIDE` 的两字符协议口径，并删去后句重复括号（总词数不增）：
  ```markdown
  A path from a home folder (`@~`, `@~/…`, `@~user/…`) leads out of the project and is always reported; another `@` word that names no file of the project is not an import — an address (`//`, or a scheme of two or more characters such as `https:`), a name or a package — when it is an address or does not end in `.md`. No import may lead to a missing file, out of the project, into history, or to a file still to retire.
  ```

### P3-2：`src/onboarding.md:80` 未提 `@` 词会先剥去 `#` 锚点再判断是否以 `.md` 结尾
- **位置**：`src/onboarding.md:80` 对照 `src/onboard.mjs:72, 83`（`const path = match[1].split("#")[0]`）。
- **复现**：在 `docs/notes.md` 写 `See @missing.md#intro`（空白分隔出的整词以 `#intro` 结尾，字面上“不以 `.md` 结尾”）。
  - **实际**：`importSites` 先去掉 `#intro` 得到 `missing.md`，再判 `\.md$/i` 为真，报 `import-missing: docs/notes.md: imports @missing.md, which names no file`；反之写 `See @pkg#notes.md` 时剥去 `#notes.md` 后剩 `pkg`，不报。
  - **期望**：代码行为本身合理（能抓出带章节锚点的断导入），只是正文首句只写 `@ and a path` 未提剥锚点。
- **改法（可选）**：将该条首句 `for imports as written: \`@\` and a path` 微调为 `for imports as written: \`@\` and a path (any \`#\` fragment dropped)`。

### P3-3：`research/迭代方案.md:159` 第 34 行仍保留第一提交的“不检查”，未同步第二提交的“不作为链接检查”
- **位置**：`research/迭代方案.md:159` 对照 `core/GUIDE.md:56`、`docs/decisions.md:24`（`AD-19`）。
- **复现**：阅读 `research/迭代方案.md` 第四节第 34 行，写的是“`//` 开头或带两个以上字符协议的目标是外站地址，不检查”，而 `1b553ec` 已将 `GUIDE.md:56` 与 `AD-19` 同步收窄为 `is not checked as a link`（因决策落点仍检查并拒绝外站地址），且未顺带记一笔 `src/onboarding.md:80` 的导入顺序同步。
- **改法（可选）**：将“是外站地址，不检查”改为“是外站地址，不作为链接检查（接入指南同步写明导入先认项目文件再认地址）”。

结论：没有 P1 及以上问题（0 个 P0、0 个 P1、1 个 P2、3 个 P3）；`core/GUIDE.md:56` 的新句及 `core/` 各项约束、测试与消费项目升级路径均准确完备，仅建议修正 `src/onboarding.md:80` 中关于 `~` 家目录导入的过宽表述与同义反复（P2-1、P3-1）。
