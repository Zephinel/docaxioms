调研第 14 轮：委托模式定稿确认（只读，不改仓库文件；仓库 /Users/rexxin/Development/docaxioms，main 分支）。

同目录：mode-brief13.md（第 13 轮稿）、agy-mode13.md、pi-mode13.md（两方第 13 轮答复，都是有条件一致）。合并全文在 /Users/rexxin/Development/docaxioms-guide-links/research/design/mode-agreed.md（本轮改动会写进去）。下面只列并入两方第 13 轮条件的改动，两方条件有交叉的地方写了怎样合。请只核对这些改动：同意，或给出会失败的具体输入。

## §0
- 换掉第 13 轮那句：项目侧由 `docaxioms update` 一次重算 `core.files` 与 `core.version`；本仓库的 core/ 是源，改 GUIDE、GARDEN 时前进 package.json 的 `version`（发版），本仓库 docaxioms.json 只 pin 公理、不动；若本仓库日后加 `core.version`，与 package.json 同提交同值（两方）。
- 表头补第 6 格后，行比表头少一格合法，等于 By 空（Pi：测试里 6 格表头后追加 5 格行）。

## §2
- 新行必须显式写 By 的范围（合两方）：只在基线或当前 profile 的 autonomy 有效值为 `delegated`、且有基线 profile 时判；收下 autonomy 允许行的决定行与把旧委托标 superseded 的决定行，任何时候都必须显式写 `By: owner`。两侧都是 direct 的项目，5 格行与空 By 一律算 owner，不产生任何新发现（agy 失败输入 A、B；Pi：check.test.mjs:27、findings.test.mjs:17 的 deepEqual）。无基线 profile 时不分新旧行，By 只进报告（Pi）。
- 离开委托按有效值比（缺省 `direct`）：基线没有键、当前写 `"autonomy": "direct"` 不算离开（Pi）。
- 读基线文件一律用 `git show <base>:./<path>`（项目根相对，check.mjs:830 的写法）（Pi）。
- By 为 agent 的行的读时 gate（D-x 存在、不自指、By 为 owner）两种模式都跑：撤回委托后历史 agent 行仍要指向一条真实的 owner 决定；没有 agent 行时它不出任何东西。

## §3
- `.gitignore` 那半的判据改为 git 自己的判定（`git check-ignore --no-index` 或 `ls-files -o -i --exclude-standard`），不用“不在 all 里”（Pi：已退役删除的文件不在 all，会被误报）。
- 入口文件（AGENTS.md / CLAUDE.md）的枚举两种情况都用不跳 ignore 的 walk（有 git 也是），跳 `.git`、`node_modules`、`.DS_Store`、符号链接（Pi：新建 svc/AGENTS.md 再写进 .gitignore 的逃逸）。
- 首次接入（基线没有 docaxioms.json）：底线 6 的入口文件一半只作报告，与底线 8、同批规则、不变量 A 一样（Pi：`.venv/lib/pkg/AGENTS.md` 在首次接入时无从排除）。有基线 profile 后，排除基线已 ignore 的路径。
- 过渡文件取基线与当前 `init.replaced` 的并集（Pi：删掉 init.replaced 里仍在的条目再 ignore 它）；不把 init 加进底线 4 的锁。

## §4
- 离开委托的 gate、底线 4、底线 6 自己解析基线时，也把 `degraded` 逐项汇入 `--require-base` 的表（Pi：没配 history、没配 codeToDocs 的委托项目，否则 `--require-base` 无项可报而 PASS）。

## §5
- `from` 只在报告层另造对象，不改 `difference()`（Pi：:262、:352-355、:405）。
- 验收单第 5 行只印 onboard 形状的行（带 `template` 键，可以照抄进确认块），内容＝当前 pending ∪ 这一批新收下的 recordedLines（值与基线 profile 不同的）；拿不到基线时＝当前 pending ∪ 当前 `By: agent` 名下生效的 recordedLines，并注明没有比较基线（合 agy 的无远端漏报与 Pi 的“报告行不可抄”）。治理报告是只读的一段，确认只抄 onboard 形状的行。
- 三分法的口径：看基线树里有没有 docaxioms.json，不看 git 能不能用；退化时 `codeToDocs[].base` 的退化同样计入（Pi）。

请回答：逐节“同意”或给出会失败的具体输入。中文。最后一行“结论：一致（可以定稿）/ 有条件一致（条件……）/ 不一致（分歧……）”。
