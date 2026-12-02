调研第 20 轮：委托模式全文定稿确认（只读，不改仓库文件；源码看 /Users/rexxin/Development/docaxioms 的 main 分支）。

全文：/Users/rexxin/Development/docaxioms-guide-links/research/design/mode-agreed.md（已并入第 13–19 轮两方的全部条件）。同目录 mode-brief19.md、agy-mode19.md、pi-mode19.md 是上一轮。

第 19 轮的处理：
- 两方对“基线某键缺失按模板值判”意见相反：agy 给了三个失败输入（模板项目每跑出 note、直管期删过上限的项目进委托后永久 FAIL 且第 5 行重复印旧项、删过 garden.exempt 的项目被放回模板豁免），Pi 同意但补“模板没有的豁免键＝不许新设”。取 agy：这条删去，因为“可用＝profileProblems 为空”之后，基线里没设的键就是没设（豁免没设＝空集，新设即触发底线 3，与 Pi 的补充同义；上限没设＝基线没有上限）。见全文 §3“有没有基线”最后两条。
- Pi 的排除集收窄为“基线时未跟踪且被忽略”、基线 profile.ignore 写进临时库 info/exclude、对象格式、cwd、空临时文件，agy 的 git-common-dir 与 .md/isFile 守卫，Pi 的 id 正则、KINDS 加 mode 类型：都已写进 §3 第 6 条与 §8 实现注。
- Pi 指出的“模板升级而项目值没变，确认行转回 pending”是旧问题，列进 §8 的待定，不在本设计里定。
- Pi 关于“枚举侧仍认本机 exclude”：入口文件枚举用不跳 ignore 的 walk（§8），不经 ls-files，因此不受本机 exclude 影响；reachable 一半仍走 ls-files，已知它受本机 exclude 影响，CI 不受。若你认为要写进已知边界，请说。

这一轮只问一件事：全文有没有**方向上**的错误，或会让某个合法用法无路可走、或让底线被静默绕过的失败输入。实现层的精确化（命令写法、行号、正则）可以列出，但请标明“实现注，不阻塞定稿”。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
