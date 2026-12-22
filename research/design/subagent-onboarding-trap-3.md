# 接入陷阱与六条待决定：只读 subagent第 3 轮

S，第 3 轮。路径相对仓库根（2ccd1c7，工作区未改动）。结论来自读代码和方案；没有跑 `check`、`onboard` 或测试，也没有实际做过 `git revert`。

**第 1 节：CHANGE，只动第 3 点 `src/onboarding.md:20` 里的两处；其余 AGREE**
1. **“If that branch already holds the profile, revert that commit there first” 条件太宽**（这半句是我上一轮提的）。场景：direct，`init` 两周前就推上了默认分支，之后 `AGENTS.md`、`docs/log.md`、`docs/decisions.md` 都改过，现在才搬旧文档。照做，`git revert` 会在这些文件上冲突；硬做完，默认分支在合并前没有检查，已记的决定也没有基线可比。而这次撤销多半用不着：direct 下 `ignore` 靠第 1 点就过。另外，接入完的项目永远满足这个条件，日常消息又会叫 agent 来读这份指南（src/check.mjs:1485，README.md:63）。
   - 收窄成：“If that branch already holds that commit and its files have not changed there since, revert it there first, then start a new branch and bring it back on it.” 撤不干净的，照底线 6 和那两条消息自己写的出路走。
2. **“the branch `history.base` names” 在第 1 步可能还不存在。** `init` 一律写 `origin/main`（templates/docaxioms.json:9），第 2 步才改成真正的默认分支（src/onboarding.md:34）。场景：默认分支叫 `master` 的老项目，照字面没有要避开的分支；`init` 的提交推上 `master`，第 2 步一改就落进陷阱。换成 “the remote's default branch”。

**第 2 节：AGREE。** 消息给的几条路都走得通：这条 aid 只报 `reachable` 不匹配的文件（src/onboard.mjs:328），底线 6 不会拦。

**第 3 节：CHANGE，只换 `core/GUIDE.md:60` 的半句；其余 AGREE**
- “for one in a file of its own” 也是我上一轮写窄了，读起来只指一事一文件。场景：你实跑过的主路，`ADR-` 旧表挪到 `docs/decisions-before.md`；几个月后推翻 ADR-3，agent 照 GUIDE 只加新行，旧表仍写着 ADR-3 Accepted，而索引和新表上方都链着它。`src/onboarding.md:67` 的新文字说旧文件末尾都要加，两处不一致。这半句换成：“in a file `log` lists, also add a dated line at its end.”

**第 4 节：CHANGE，只为第 2 问的两处；方案列出的各句 AGREE**
- **第 2 问：“the log's entry for the day” 不成立了，要跟着改。** 每条一个标题之后，一天可以有几条，这句不再指向哪一条。场景：新的在前的日志，上午的一条已经合入，下午审计完把 `Garden:` 加进那一条；日志 aid 说改写了旧记录，叫人放回去（src/check.mjs:1325-1330），正是第 4 节要去掉的误报。模板的日志（新的在后）当天已有两条时，加进前一条也一样。
- `core/GARDEN.md:32` 开头改成：“In a log entry of its own, write one line:”。`Garden:` 按行首认，不看在哪一条下面（src/garden.mjs:60），计数不受影响。
- `core/GUIDE.md:96` 改成：“Give it in the conversation and write it in a log entry of its own.”
- `src/authority.mjs:262` 说的是 “the log's entry for the step”，与新写法一致，不用动。

**第 5 节：AGREE。第 6 节：AGREE。**
一个提醒，不要求改：分支开着时，若默认分支上还有人改某份将被退役的旧文档，合并时 git 会按改名把改动带进它在 history 里的新位置，不冲突，也没有检查报（按 git 的规则推的，没有跑）。接入一次做完就碰不到。

### Critical Files for Implementation
- src/onboarding.md、core/GUIDE.md、core/GARDEN.md
- src/check.mjs、src/onboard.mjs
CHANGES: 1 3 4
