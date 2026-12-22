# 接入陷阱与六条待决定：Pi第 3 轮

1. CHANGE：`src/onboarding.md:123` 的新句子漏了 1.1、1.3 的例外：在 balanced/delegated 下，`reachable` 命中的基线文档即使列进带 owner 决定的 `ignore`，仍会被底线 6 拦下（`src/floors.mjs:447-454`）；1.2 中对 `init.docs` 所在的以点开头的目录也不豁免。整句改为：
   "In every mode, a current document of the base that the checks no longer read also fails, until it is read again, retired into history, or left out by an `ignore` line that a decision of the owner records (under balanced or delegated, not for a document that `reachable` matches); files in root folders that start with a dot, other than the documents folder, are not compared."
2. AGREE
3. AGREE
4. CHANGE：日志改为每步自带 `## YYYY-MM-DD` 标题后，同一天可以有多个条目，`core/GUIDE.md:96`、`core/GARDEN.md:32` 的 “the log's entry for the day” 不再唯一；照旧句写进当日已有条目的标题下会改到已有记录，触发 `log-rewritten`（`src/check.mjs:572-584,1328-1330`）。两处均把 `the log's entry for the day` 改为 `the log's entry for the step`：
   - `core/GUIDE.md:96`: "Give it in the conversation and write it in the log's entry for the step."
   - `core/GARDEN.md:32`: "In the log's entry for the step, write one line: ..."（原句其余不变）
5. AGREE
6. AGREE
CHANGES: 1, 4
