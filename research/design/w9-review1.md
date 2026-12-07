# Review brief: W9, the stage-2 checks reported once on a Dex copy (docaxioms, branch w9-dex-reports, round 1)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w9-dex-reports on top of main c104868; the working tree is the commit and will not change while you read. `git diff c104868` is the change: no code, only the W9 record and the W9 note.

Read:
- The task: research/design/modes-impl.md, section 0 item 6 (what stage 2 must show), the W9 paragraph and its new note, and the W2–W8 paragraphs for what each package added.
- The record: research/design/dex-w9-record.md (new).
- The evidence: the folder /Users/rexxin/Development/Dex-w9-probes holds every raw output the record cites (w9-c0 is the copy after `init` only, w9-b1 the base, w9-n the natural batch, the rest one per probe, named after the row) and the probe script. The copy itself is /Users/rexxin/Development/Dex-w9 (its working tree is the natural batch; the base is the commit its origin's main points at).
- To judge the findings: src/onboarding.md (section 2, the `log` row; section 7), src/check.mjs (the log check, the codeToDocs aid), src/floors.mjs (floors 4 and 7 messages), core/AXIOMS.lock.md (A5).

## Decided (not findings)
- The copy from the earlier trial is gone, so the base is `init` plus a light onboarding Claude made, not an agent run; the record says so. W9 asks that each check reports once on a real project, made up where it cannot arise; it does not ask for a new onboarding (that is W20).
- No code changes in W9. The four points under "要 owner 看的" are report data under AD-7 for the owner to decide, not fixes in this package.
- Do not propose inferring more than the spec asks (for example detecting an "unreleased" section by its title): W4 and W5 showed each such inference brings the next counterexample.

## What to look for
- A row W2–W8 added, or a visible output they added (a note, a report section, a CLI flag), that the record does not show reported once, or shows reported by a case that does not exercise it.
- A claim in the record or the W9 note that the raw outputs do not support: counts, which commits reported, natural versus made up, messages quoted.
- Section 0 item 6 asks something of stage 2 that W9 should have shown on the copy and did not.
- The findings: whether each is described rightly (the CHANGELOG case against A5 and the guide's `log` row; the codeToDocs aid on a version bump; floor 4 one line per file; floor 7's hint), and whether the recommendation for the first one is sound and stays within the spec.

List all findings in one pass.

## Severity and output
- P0: data loss or security.
- P1: a wrong claim the owner would act on, or a check the record says was reported and was not.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
