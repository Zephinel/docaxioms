# Discussion brief: graph step 7, one plan for what git may write (docaxioms, branch graph-step7)

The owner asked the three of us (Claude, codex, Pi) to agree on one plan, which Claude then implements. Read-only: do not edit, build, run tests or create temporary folders. Your final reply must be the whole answer, in Chinese, short. Read src/git.mjs, the callers of `git(`, and both answers of round 4: research/design/codex-graph-step7-impl4.md and pi-graph-step7-impl4.md.

## What running showed
Both claims of round 4 were reproduced. Git rewrites the submodule's own index (codex), and starts its fsmonitor daemon, which leaves files in `.git/` (both); the `git status` that `start` runs does that too, not only `git diff`. Plain git and the code before this step do the same. Lazy fetching in a partial clone was not run.

## Proposal (Claude)
1. One place decides it for every git command docaxioms runs: the environment in `options()` of src/git.mjs. GIT_OPTIONAL_LOCKS=0, and core.fsmonitor=false and core.splitIndex=false given through GIT_CONFIG_COUNT, which git also passes on to the commands it starts in a submodule. The flags at two callers go away. The copy of the index for `git diff` stays, because no setting replaces it.

```diff
--- src/git.mjs	2026-12-19 11:10:01
+++ /private/tmp/claude-501/s/064490922675/scratchpad/cand7/src/git.mjs	2026-12-19 11:24:08
@@ -17,6 +17,8 @@
 function options() {
   const env = { ...process.env, LC_ALL: "C" };
   for (const name of LOCAL) delete env[name];
+  Object.assign(env, { GIT_OPTIONAL_LOCKS: "0", GIT_CONFIG_COUNT: "2", GIT_CONFIG_KEY_0: "core.fsmonitor", GIT_CONFIG_VALUE_0: "false",
+    GIT_CONFIG_KEY_1: "core.splitIndex", GIT_CONFIG_VALUE_1: "false" });
   return { encoding: "utf8", env, maxBuffer: 1 << 30 };
 }
 
@@ -56,7 +58,7 @@
   const settings = { ...options(), ...(input !== undefined && { input }) };
   const copy = args[0] === "diff" ? indexCopy(root) : null;
   if (copy) settings.env.GIT_INDEX_FILE = join(copy, "index");
-  const run = spawnSync("git", ["-C", root, ...(copy ? ["-c", "core.splitIndex=false"] : []), ...args], settings);
+  const run = spawnSync("git", ["-C", root, ...args], settings);
   if (copy) rmSync(copy, { recursive: true, force: true });
   if (run.error) throw new GitError(`git ${args[0]} could not run: ${run.error.message}`);
   if (!expected.includes(run.status)) throw failure(args, run);
@@ -115,7 +117,7 @@
 export function uncommitted(root) {
   if (!inGitRepo(root)) return { checked: false, reason: "not in a git work tree", items: [] };
   const prefix = git(root, ["rev-parse", "--show-prefix"]).out.replace(/\n$/, "");
-  const { out, err } = git(root, ["--no-optional-locks", "status", "--porcelain=v1", "-z", "--untracked-files=all", "--", "."]);
+  const { out, err } = git(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all", "--", "."]);
   const fields = out.split("\0");
   const unread = err.split("\n").filter((line) => line.includes("could not open directory"));
   const items = [];
```

Measured with a prototype: what `start`, `impact` and `check` change in `.git/` (names and contents of every file), each file given a new time first.

| Repository | now | proposal |
|---|---|---|
| plain | nothing | nothing |
| with a submodule | the submodule's index | nothing |
| submodule with core.fsmonitor=true | its index, the daemon's files | nothing |
| core.fsmonitor=true | the daemon's files | nothing |
| core.splitIndex=true, not yet split | nothing | nothing |

The output of the three commands was the same before and after, commit ids aside.

2. The promise, written in the design: these commands do not change the contents of the work tree, the index or the rest of the git folder, and start no background process of git. Not covered: file times (git dates a shared index it reads), and objects a partial clone fetches because they are missing. Forbidding that fetch would turn a working `check` into a failure.
3. Tests: one for a submodule, one for fsmonitor, beside the one for the index, which each fail without their setting. No other change, and no more hunting for rarer things git may write.

## Please answer
- For each of 1, 2 and 3: agree, or what must change and why, with an ordinary example. Say whether it is known or suspected.
- Does giving these settings to every git command harm any caller (`hooks` reads `git config`, the floors check builds a scratch repository, `init`, `garden`, `onboard`)?
- End with one line: "AGREE" if the plan can be implemented as written or with the small changes you name, otherwise "DISAGREE: <the point>".
