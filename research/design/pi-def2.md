## 复审：补定义（3a）@ `f058e84`（相对 `0b87886`）

### 已核对通过的处理

1. **根 CHANGELOG 进 `log` 后确实免检**：`isLog` 在 `coverageFailures`（`onboard.mjs:322-323`）和 `descriptionDocs`（`check.mjs:386`）都跳过；`logFiles`（`check.mjs:364-369`）对已存在的文件名走 `logs.includes(file)`。根 CHANGELOG 不在模板 `reachable`（`templates/docaxioms.json`：`(^|/)docs/`）内，`unreachable`（`check.mjs:752-756`）只取匹配 `reachable` 的文档，所以也不需要链接。P1-1 已消除。
2. **文档目录内的变更清单**：`unreachable` 不看 `log`，所以第 49 行新增的那句是必需的，且说法与代码一致。
3. **`history.base` 新写法准确**：`resolveBase`（`check.mjs:89-100`）取不到基线时退到 HEAD，degraded 文案是“so HEAD was used instead (committed changes were not compared)”，历史检查只把它当 note（`check.mjs:851-853`）。“compare with HEAD and print a note”比第 1 轮的“only print a note”准确；codex 第 1 轮的反对已消解。
4. **`README.project.md` 改名避开两处豁免**：横幅跳过 `name.endsWith("/README.md")`（`check.mjs:732`），防改写过滤同一后缀（`check.mjs:861`）；改名后两条都生效。
5. **退役落点受守卫**：`archiveFailures` 的守卫范围是 `${history}/onboarding`（`onboard.mjs:301-313`），第 78 行把其他旧文档也放进同一前缀，所以第 1 轮 P2-2 已修；导入进 history 另有 `importFailures`。
6. **第 1 轮 P2-1、P2-4、P2-5 与 P3-1/3/4/5/6/7 已处理**；`log` 加项对照模板是整项比较（`relaxations.mjs:116`，`unique` 排序），是“一条待确认行”，与指南第 7 步、第 2 步一致。

### P2

**P2-1 退役“其他旧文档”时漏了“先把还成立的事实搬给所有者” —— `src/onboarding.md:78`**
第 4 节的前提“When all it holds has an owner:”只写在本节开头，是为被 `init` 改名的文件写的；第 78 行只说“with steps 2 to 4 too”，而 2–4 是“移动、加横幅、改指向旧处的链接”三件机械事。读法 A：先搬事实再归档（GUIDE“Retire a document”如此）；读法 B：旧文档直接搬进 history。读法 B 违反 A5 的“不丢文字”，也正是试跑要抓的行为。
改法：第 78 行加一句“Move what is still true to its owner first, as `GUIDE.md` says under “Retire a document”; then …”。

**P2-2 与 AD-13 第 6 条的字面冲突仍在 —— `src/onboarding.md:78` vs `research/退役与写入协议.md:72`、`docs/decisions.md` AD-13**
已定条文是“子目录里的文档移进 history 时只保留文件名，重名就拒绝”，没有限定主语是 `retire`；第 78 行要求保留完整原路径。简报的“AD-13 只管将来 `retire`”是一个讲得通的*意图*解释，但两份文字并列时读者看到的是两种布局，而且同一仓会同时存在 `onboarding/` 深路径与 `history/` 平路径。
改法（二选一，都很小）：指南里点明分工——“this is where the move puts it; `retire`, when it arrives, keeps only the file name”；或在决策表补一行把 onboarding 的深路径定下来。只在指南里扩大适用面、不动决策文字，等于继续留这个歧义。

**P2-3 第 6 节与第 2 步对同一份文件给出互斥的两条出路 —— `src/onboarding.md` 第 6 节 vs 第 37、49 行**
第 2 步说面向用户的变更清单“list it beside that log”，第 6 节（以及 `onboard` 的 FAIL 文案，`onboard.mjs:324`）只说“link it from an index, or put it under `ignore`”。根目录 CHANGELOG 在加进 `log` 之前会出现在第 6 节的清单里，agent 照第 6 节写就会选 `ignore`，正好违背第 2 步自己刚立的规则（而且 `ignore` 要 owner 批准一行，白花一次提问）。
改法：第 6 节补半句“a change list goes into `log` instead (step 2)”。

**P2-4 把面向用户的变更清单塞进 `log`，与 GUIDE 对 `log` 的定义不一致 —— `src/onboarding.md:37` vs `core/GUIDE.md:78`**
GUIDE 的键表把 `log` 定义为“Dated log file(s) of finished steps … (K1 records …)”；CHANGELOG 不是“完成步骤的按日记录”。机制上没问题（就是靠 `isLog` 拿到豁免），但两条文字并列时有两种读法，将来 3b 的日志防改写按“步骤日志格式”执法，还会撞到 CHANGELOG。
改法：在 `log` 那格补明“a change list is a record of what changed, so it is kept here too”，或在 GUIDE/模板的 `log` 一行加同样的说明（GUIDE 可写自己的格式，AD-15 允许）。

### P3

1. `research/迭代方案.md:169`（缺陷 27）仍是“已修（补定义，onboarding-definitions 分支）”：别的行都用 `已修（#N）` 指决策号，这里给分支名，“已修”写在合入前（第 1 轮 P3-9 未处理）。同格末句“嵌套归档仍是新功能，需要时立项”与第 78 行“其他旧文档一律进 `onboarding/<原路径>`”并列时读起来矛盾，建议点明嵌套归档在接入里已经在用。
2. `research/迭代方案.md:58` 仍把 5 项定义塞在一个括号里（第 1 轮 P3-10 未处理）；同句“否则基线类检查在它上面只出 note”现在比指南粗——指南已改准确，但 base 退到 HEAD 后未提交的 history 改动仍会被 `history-changed` 抓到，建议写成“退回 HEAD，多一条 note”。
3. 退役文件自身的相对出链无人管：链接门禁只扫 `currentDocs`（`check.mjs:472`，`currentDocs` 排除 history，`check.mjs:192`），所以搬深目录后文件内的 `../` 链接断掉不报；第 4 步第 4 条只管“指向旧处的链接”。建议明说“this file’s own relative links are not checked; `retire` will rewrite them later”，免得读者以为门禁兜住了。
4. 旧变更清单进 `log` 后，`links and anchors resolve` 仍扫它（`check.mjs:472` 不排除 log）。老 CHANGELOG 里的失效链接会让 `check` 报 gate（不影响 `onboard` 通过），而记录只允许改链接目标。指南没写这一层，建议一句。
5. 措辞：“Keep its name, but name a `README.md` `README.project.md`”动宾堆叠，建议“except that a `README.md` becomes `README.project.md`, because the check looks for no banner in a file named `README.md`”；“Retire each other document … with steps 2 to 4 too”里 `each other` + `too` 偏重，可写“Retire every other document that is no longer current the same way: steps 2 to 4.”
6. `log` 那格仍是三句、最长；第 49 行的可达性要求与它隔了 12 行，读者要自己拼。可在 `log` 格末尾加“in the documents folder, also link it (see below)”。
7. `history.dir` 格现在带上 `history.banner`、`history.erratum`，与 GUIDE 键表的 `history` 一行（`GUIDE.md:84`）分组不同，建议把行的键名写成 `history`（`dir` 本身仍只有一格）。
8. 第 1 轮 P3-8 仍在：3b 若把 `log` 加项归为“结构适配”，第 2 步“onboard lists … what you add to `log`”会变成半对，3b 落地时同步。
9. 第 1 轮 #11 未处理：本仓 `docaxioms.json` 把 `research/design` 放 `ignore`，新散文说旧设计笔记进 history。接入指南不约束本仓，但并列读会问。

### 结论

没有 P1。剩余 P2 都是“同页两读”或“文字与已定记录并列时打架”，改一句即可；P3 主要是 `research/迭代方案.md` 未同步。
