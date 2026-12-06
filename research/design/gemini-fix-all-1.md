Read-only review of fix-all-regular-files, round 1, by Gemini. Pasted by the owner; kept as the record.

Checked by reading code: fix-all-review1.md, the W5 note, src/check.mjs (project() and every check using all, currentDocs, code, agentFiles, notOwnFile or reading files outside all), src/garden.mjs, src/pins.mjs, src/onboard.mjs, src/governance.mjs, src/git.mjs, test/check.test.mjs. No git, builds or tests were run. Found clean: a folder at a tracked path is out of all, currentDocs and code, and every profile-named file is guarded before it is read; a project inside a larger repository gets root-relative paths from both ls-files calls; -z keeps tabs and newlines in names; notOwnFile uses listed, not all.

1. P1. A submodule whose path ends in a codeExtensions ending or .md (vendor/chart.js, docs/spec.md, AGENTS.md) is kept in all, so code, currentDocs, the history banner check and onboard's imports hold a folder and every check that reads them throws EISDIR. Fix: keep regular files only in what is read; guard onboard's import read with isFile.
2. P2. A submodule replaced on disk by a link inside the repository is in both all and linked. Fix: a submodule entry must be a folder on disk.
3. P2. Without git, walk() pushes FIFOs, sockets and devices into all; reading a FIFO hangs. Fix: push only regular files.
4. P2. No test for a submodule named like a code file or a .md, or in a project inside a larger repository.

P1 or worse: 1
