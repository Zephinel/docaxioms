🥷 status: read-only review complete on /Users/rexxin/Development/docaxioms (branch w9-dex-reports, working tree inspected on disk; raw external probe artifacts outside the connected folder could not be read).

Scope and verification limits

⚬ Checked (read-only): research/design/w9-review1.md, research/design/dex-w9-record.md, research/design/modes-impl.md, src/onboarding.md, src/check.mjs, src/floors.mjs, src/governance.mjs, src/baseline.mjs, src/decisions.mjs, src/relaxations.mjs, src/onboard.mjs, bin/docaxioms.mjs, core/AXIOMS.lock.md, core/GUIDE.md, and AGENTS.md.
⚬ Could not check:
  ⚬ /Users/rexxin/Development/Dex-w9-probes and /Users/rexxin/Development/Dex-w9 are outside the connected folder (/Users/rexxin/Development/docaxioms), so I could not inspect the raw probe outputs (w9-c0, w9-b1, w9-n, per-probe files, probe script) or the Dex copy itself. Counts, commit indices, timings, quoted messages from runs, and the 760a045 vs c104868 diff claim could not be independently verified against raw evidence.
  ⚬ Per the brief, no git or shell commands were run (git diff c104868 was not executed).

Findings

P1 — research/design/dex-w9-record.md:51: Recommendation for Keep a Changelog [Unreleased] omits hard gate failures and spec conflicts

⚬ What is wrong and evidence: Under "要 owner 看的" item 1, the record recommends telling projects in src/onboarding.md §2 (log row) to omit Keep a Changelog files with an in-place [Unreleased] section from log, stating "它照现行文档受检" and "我建议第二种：只改指南的一句话，检查不变". Based on reading the code, removing CHANGELOG.md from log makes it a K3 description document in descriptionDocs() (src/check.mjs:435), which causes several unmentioned consequences:
  1. Hard gate paths named in current documents exist (src/check.mjs) scans descriptionDocs(p): any deleted or renamed file path cited in past release entries will fail check unless exempted via pathExempt or gonePaths.
  2. Hard gate commands named in current documents exist (src/check.mjs) scans descriptionDocs(p): any removed CLI command or script in past release entries will fail check unless CHANGELOG.md is added to commands[].exempt.
  3. Onboard hard gate coverageFailures (src/onboard.mjs:310): a root CHANGELOG.md outside reachable (^docs/) and not in log fails onboard as uncovered unless linked from an entry or placed in ignore — directly contradicting src/onboarding.md:95 ("a change list goes into log instead (step 2)"). importFailures and archiveFailures in src/onboard.mjs will also start scanning historical entries in CHANGELOG.md.
  4. Aids and gardening: doc-unwired (src/check.mjs) will fire unless CHANGELOG.md is added to garden.exempt, docaxioms garden will list it as a K3 description to audit against current code (contradicting core/GUIDE.md, which defines log as K1 records excluded from K3 checks and gardening), and evolutionary will flag its past-tense prose.
  5. A5 / M1: Leaving CHANGELOG.md out of log drops A5 guard coverage on all dated past release sections and treats a file composed mostly of K1 records as a K3 description.
⚬ Fix: Present these downstream gate/aid/spec consequences to the owner instead of recommending "只改指南的一句话，检查不变". If option 2 is kept as an option, spell out that excluding CHANGELOG.md from log does not work cleanly as an ordinary current document without exemptions (or ignore), and conflicts with src/onboarding.md:95 and A5 coverage of dated releases.

P2 — research/design/dex-w9-record.md:51 (and :23): Misstates how the log check handles ## [Unreleased]

⚬ What is wrong and evidence: Line 51 says "日志检查把整节看作一条旧记录，所以项目每次照惯例记一笔都出 aid". In src/check.mjs:420, logParts() does not segment by section or treat ## [Unreleased] as an old record: it splits the file once at at, the line start of the first heading whose title matches /\d{4}-\d{2}-\d{2}/, putting everything before at into head and everything from at onward into records (if no heading has a YYYY-MM-DD date, at = 0 and the whole file is records). In a standard Keep a Changelog file (## [Unreleased] above ## [x.y.z] - YYYY-MM-DD), ## [Unreleased] is part of head, so editing it triggers now.head !== before.head, not an old-record edit. Relatedly, modes-impl.md §0 item 6 asks to show "日志的旧记录被改，出 aid": if Dex's CHANGELOG.md has dated release headings, the natural probe only exercised head changing, not modifying an earlier dated record (unverifiable without Dex-w9).
⚬ Fix: Correct line 51 to say logParts splits at the first YYYY-MM-DD heading so ## [Unreleased] falls in the file head (head) rather than in records, and note whether an earlier dated record edit was exercised (or add a made-up probe editing a dated release entry).

P2 — research/design/modes-impl.md:100: Counts W2–W8 newly added rows as 14 instead of 13

⚬ What is wrong and evidence: Line 100 says "W2–W8 新加的 14 行与 W4 的治理报告、W6 的旧行 note 都报出了一次：日志与连线是真实提交自然报出的（W8 改了基线的 codeToDocs 也是），其余是造的。" Counting the check rows actually added in src/check.mjs by W2–W8 gives 13: W3 (2: decision row gate, log aid), W5 (2: invariant A aid, core.version aid), W6 (2: wiring aid, N aid), W7 (6: floors 2, 4, 5, 6, 7, 8), W8 (1: --require-base gate). The 14th check row in dex-w9-record.md's table (codeToDocs, line 25) existed before W2; W8 only changed its base resolution, as the parenthetical in the same sentence notes.
⚬ Fix: Change "新加的 14 行" to "新加的 13 行（以及 W8 改了基线的 codeToDocs 一行）" (or equivalent).

P2 — research/design/dex-w9-record.md:40-41: Governance report's core and decisions sections are not shown reported once

⚬ What is wrong and evidence: W4's governance report has four visible output sections in bin/docaxioms.mjs:203-206 (changed / looser than the template, core, listed and not judged, decision row changed, and sameBatch). Lines 40–41 only show "nothing changed" on the natural batch and changed + sameBatch on the made-up probe; neither core, listed and not judged nor decision row changed is shown reported once, even though W9 already created probes that modified core.source, core.files, and decision row D-1.
⚬ Fix: Run onboard on a probe that changes a core field and a base decision row (or note explicitly in the record that those two governance report sections were not exercised).

P2 — research/design/dex-w9-record.md:54: Incomplete scope for the generic MEANT hint finding

⚬ What is wrong and evidence: Item 4 says "底线 7 改 core.source 的消息结尾是通用的提示（“if it is meant (a folder moved, source retired)”），与来源改动不贴切。底线 2、4、6、8 共用这句，在那几处是贴切的。" In src/floors.mjs, MEANT (src/floors.mjs:18) is also appended to floor 7's core-pin-changed (src/floors.mjs:183) and floor 2's budget-loosened (src/floors.mjs:50). Neither changing a pinned core hash at the same core.version nor raising/removing a document size budget fits "(a folder moved, source retired)".
⚬ Fix: Update item 4 to note that MEANT is also unfitting on floor 7's core-pin-changed and floor 2 (budget-loosened), rather than claiming it fits floor 2 and only misses core.source.

Sign-off

status:           read-only review complete (blocked on external Dex-w9 / Dex-w9-probes access for raw-output verification)
files changed:    0 (read-only)
scope:            on target (doc-only W9 record and note; no code changes)
user-visible delta: none
review depth:     standard (doc/evidence review against W2-W8 implementation)
hard stops:       0 found (read-only)
sibling sweep:    checked all MEANT usages in src/floors.mjs (12 call sites) and all governance report sections in bin/docaxioms.mjs
specialists:      none
new tests:        0
public actions:   none pending
doc debt:         none
verification:     not run (forbidden by brief)


P1 or worse: 1
