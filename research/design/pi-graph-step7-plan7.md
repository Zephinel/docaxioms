我已静态阅读 `src/`、`repair.diff`、相关测试和设计文档；没有运行命令，也没有创建临时仓库。

(a) 各项原因
- A 成立：`documentStatus`（`src/check.mjs:319-336`）判断路径是否在项目外时，没有统一的判断顺序；lstat、git ignore 和 `places`（未读位置记录）各自会在另一些路径上失败。
- B 成立：只有 `mappingOutcome`（`src/check.mjs:589-594`）把“不在变更列表中”当成“未变”；`unregistered` 和 `maintenance` 在 `src/impact.mjs:139-141` 已因 `missed` 整栏停比。
- C 成立：`start`（`src/start.mjs:126,135`）和 `source`（`src/manage.mjs:39-41`）已有原因；只是 `impact` 在 `src/impact.mjs:134,168` 丢弃了 `uncommitted().reason`。
- D 成立，但只修 `update` 没覆盖同类：`src/check.mjs:585-590` 的 `p.has(doc)` 对“经链接到项目外的文档”返回 false，于是报 `mapped-doc-missing`；`src/impact.mjs:46` 对这类 `decisions.file` 报“无当前决策文件”；`src/garden.mjs:35-37` 把这类核心/card 文件当不存在；`src/authority.mjs:17,223` 同样当无决策文件。普通例：`docs` 是指向项目外的符号链接。

(b) A 的顺序与 git
- 先查索引中已确认的链接、子模块，再跑 `check-ignore`，方向正确：git 对这类路径会拒绝，提前判“外”可避误报。
- 但 `check.mjs:291-295` 的 `submodules` 先经 lstat/stat 过滤；父目录不可进入时它为空，`check-ignore` 仍可能拒绝，A 会落到“不可读”而非按索引 gitlink 判“外”。走路应以索引 mode `160000` 为已知子模块来源。
- 步骤 3 的 `check-ignore` 自身拒绝或无答案也应明确“无结论，进步骤 4”，不能直接记不可读；只有步骤 3 明确为忽略才先判“外”。步骤 2/4 的失败才可在步骤 3 未判“外”时给不可读。
- 其余现有行为不乱：profile ignore/history/core/currentDocs 顺序不变，可读链接/子模块仍为外，忽略文档仍优先于不可读，只有真正被忽略的路径不添 gap。这符合不破坏现有限制。

(c) E 是 limit，不是 P1
- 项目配置的 clean filter 在 `git status`/`git diff` 时本来就会运行；LFS 只写内容缓存（如 `.git/lfs`），不改项目文件、索引、refs。
- 普通用户自己跑 `git status` 会做同一件事，没有额外危害；真正任意写是用户配置的过滤器本身，不是 docaxioms 特有。
- 承诺处要说得更宽：不只是“写的是内容缓存”，而是“读取会像 git status 一样运行项目配置的过滤器，过滤器可能写自己的缓存”；`research/design/graph-step7.md` 的验收“`.git/` 其他文件不变”需把过滤器写入列为排除。README `Read-only` 若指不改项目/索引/refs 可保留。

(d) 更简修法
- D 不该只在 `update` 前加一次 `inside`，应有一个共享的路径判断（外/内且无/存在/不可读），上述调用点共用。
- A 没有既保住链接、子模块、不可进入目录又不查索引的更简顺序；B 的 `gapOver` 已是把现有内联规则收成一处。

CHANGE: 1) A 步骤 2 以索引 gitlink 判已知子模块（不依赖可 lstat 的 `submodules`），并明确 `check-ignore` 自身拒绝时退到步骤 4、不提前不可读、不为“外”添 gap；2) D 扩为全类：共享路径状态判断并用于 `manage.mjs` 的 `update`、`check.mjs:585` 的映射文档、`impact.mjs:46`、`garden.mjs:35-37`、`authority.mjs:17,223`，项目外报“外/不可读”而非“不存在/无文件”；3) E 把过滤器可能写任意缓存（如 git status 一样）写入 `SETTINGS` 注释和 `graph-step7.md` 验收排除项，措辞不限定为 `.git/lfs` 或“只是缓存”。
