调研第 21 轮：只核对第 20 轮的收尾改动（只读）。

全文：/Users/rexxin/Development/docaxioms-guide-links/research/design/mode-agreed.md。第 20 轮 agy 答“一致”，Pi 答“有条件一致”，四个条件与几条非阻塞建议都已照原样并入（见同目录 pi-mode20.md、agy-mode20.md）：
1. §2 读时 gate 补回主语：“By 为 agent 的行，其 D-x 存在、不自指、D-x 的 By 为 owner”；直管项目里同样只在 D-x 不存在或 D-x 的 By 不是 owner 时报（Pi ①：撤回委托后历史 agent 行不再永久 FAIL）。“新增或改回”统一成“新增或改动”。
2. §3 底线 6：P 的枚举两侧写死——基线 `git ls-tree -r -z <base>`，当前不跳 ignore 的 walk，不经 ls-files 与本机 exclude（Pi ②）。
3. §3：拿不到基线时，须与基线比的底线 2、3、4、6、8、同批规则、不变量 A 只作报告并计 degraded；底线 1、5、7 照判（Pi ③）。
4. §4：`.githooks/pre-commit`、`pre-push` 已存在时也不动（Pi ④）。
5. 非阻塞：验收单 ≤10 行不计第 5 行里的条目；§8 排期注“委托首版在 #24（AD-18）合入之后”；§8 按 agy 第 20 轮：基线 profile.ignore 那一半在 JS 里用 `ignoredPath()` 同一逻辑过滤，临时库只判基线 .gitignore 下未跟踪且被忽略的一半。

只问：这些改动是否准确、是否引入新的方向问题。请回答“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
