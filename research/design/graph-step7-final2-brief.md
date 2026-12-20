# Review brief: graph step 7 after the structural repair (docaxioms, branch graph-step7)

You are a read-only reviewer. Do not edit files, build, run tests or create temporary folders. Your final reply must be the whole report, in Chinese.

Review the finished code, as it would be merged: everything that differs from commit 2d4ffcc in src/, bin/, core/, templates/, test/, README.md and docs/. src/ here is the final code; final.diff at the root is the whole difference from 2d4ffcc, repair.diff only the structural repair on f3609f5. Contract: research/design/graph-step7.md, sections 2 to 7, with the rules for reading git at the end of 7. History: research/design/graph-step7-record.md.

Since you both answered AGREE, only this was changed: the settings come after a caller's `-c` and the completing options last, so neither can be overridden; reading forms are lists of allowed options; `show --output` is refused; with a part unread, "matches no file" and "does not exist" are no longer said of a mapping; onboard's `there` tells "not there" from "may not look"; column 6 of `impact` keeps its count.

Look for: (1) a working command made to fail or say something else in ordinary use, by any of this: go through every caller of `git`, `gitPartly`, `gitScratch`, `there`, `changedSince`, `refuseInvalid`; (2) the four causes: is there still a place in what this step touches where one of them holds; (3) whether start does what sections 2 to 4 say.

P1 = wrong in ordinary use: changes missed or not first, "none" where something was not read or compared, a working command made to fail, something written by a reading command, or a reader who follows the text loses work. Not P1: hand-made odd input, wording, the limits section 7 states, what the record says is left. Already accepted by all three: the same question asked of git twice with the same answer; names with line breaks.

List every finding once: severity, file:line, an ordinary example, known or suspected, a fix that repairs the cause. End with one line: "P1 or worse: N".
