# Design discussion: dependency graph step 2, impact and waiting (docaxioms, round 1)

You are a design partner, read-only. Do not edit files, build, run tests or create temporary folders; read the code and compute in your head. Your final reply must be the whole report, in Chinese.

Repo: the current folder, branch graph-step2. The tree will not change while you read. No code of this step exists yet: you are judging the design.

Read: research/design/graph-step2.md (the draft to discuss); research/design/graph-step0.md (AD-30; section 5 binds this step) and graph-step1-record.md; sections 五 and 六 of research/迭代方案.md; src/pins.mjs, src/pin-cycles.mjs, src/passages.mjs, src/baseline.mjs; `mappingOutcome`, `changedFiles` and the pin checks in src/check.mjs; the `pin` command in bin/docaxioms.mjs; core/AXIOMS.lock.md; core/GUIDE.md "Code pins, review aids, and gardening".

## The scale
The goal: documents get updated at the right moment and do not go stale. Choose by effect, not by smallest change; but drop a rule that can only grow by patches.
P1 = wrong in ordinary use: a passage that needs review is reported as settled, an upkeep change wakes the downstream, a pin nobody can ever refresh, a report that claims what it did not look at, or a reader who follows the text into a failure. P2 = rare or minor. P3 = wording.
Hand-made odd input (strange HTML, odd file names, files made inside .git, crafted links or profiles) is a known limit, not P1. Moved or renamed sections that column 7 does not pair are a stated limit. A sentence stricter than the code is not P1; one that promises a guarantee that does not hold is.

## Settled (not open)
The digest and its version (AD-30). A mismatched anchor digest is an aid, a structure error a gate. `impact` as a whole is an aid. No stored state, no new way to declare a dependency, no inference from prose. Members of a cycle do not wait for one another.

## Answer each point: 同意, or 反对 + reason + exact replacement
1. Section 2: pins as the nodes, code pins and broken pins as upstream ends, one graph for cycles, waiting and the report. Does `covered` carry this, also for a block in a section, a subsection, and a cycle with an unsettled pin outside it?
2. Section 3.1 and 3.2: waiting pins are not written, but pins written by the same command count as settled. Does 3.2 weaken the point of waiting? Can any ordinary state leave a pin that no sequence of commands can refresh?
3. Section 3.3: reading only the upstream of the pins in scope. Enough to decide waiting and cycles correctly?
4. Section 3.4: exit 1 when a pin the command was to write was not written.
5. `--all` fills only pins without a hash, and leaves shifted code pins to `--relocate`.
6. Section 4: the seven columns, their order, what each says without a base; the count only in column 6 (see the Dex numbers); "only the digest changed" in column 7; decisions listed but not waited for; `--base` replacing every base, those of the mappings too.
7. Section 5: changing only the hint in `check`.
8. Section 6: the GUIDE text: true, and clear to a cold reader.
9. Anything that can be deleted from this design without losing its effect, and anything missing that steps 5 to 7 would force us to change later.

Check the draft's claims about today's code against the source. List everything in one pass, at every level, with severity P0-P3. End with one line: "结论：同意" or "结论：不同意，P1 有 N 条".
