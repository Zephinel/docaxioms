// The baseline a change is compared with: the merge base of HEAD with the profile's `history.base`, and the profile,
// files and decision rows in that commit's tree, read from the project's own folder.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseDecisionRows } from "./decisions.mjs";
import { commitOf, git, inGitRepo } from "./git.mjs";
import { parseMarkdown } from "./markdown.mjs";
import { profileProblems, usableProfile } from "./profile.mjs";

const PROFILE = "docaxioms.json";

/**
 * The mode of the entry at `path` (from the project's root) in the tree of `commit`, or undefined when there is none.
 * `path` is written the way the checks compare paths (as a profile's paths are): from the project's root, not the
 * repository's, with no empty, "." or ".." part, so not empty and no leading "/"; one trailing "/" names a folder (as
 * in `gonePaths`), and only a folder is found there. Any other spelling is a mistake of the caller and throws.
 */
function modeAt(root, commit, path) {
  const name = typeof path === "string" ? path.replace(/\/$/, "") : path;
  if (typeof name !== "string" || name.includes("\0") || !name.split("/").every((part) => part !== "" && part !== "." && part !== "..")) {
    throw new Error(`not a path from the project's root: ${JSON.stringify(path)}`);
  }
  const entry = git(root, ["ls-tree", "-z", commit, "--", `./${name}`]).out.split("\0").find((one) => one.slice(one.indexOf("\t") + 1) === name);
  const mode = entry?.split(" ")[0];
  return name === path || mode === "040000" ? mode : undefined;
}

const isAncestor = (root, older, newer) => git(root, ["merge-base", "--is-ancestor", older, newer], [0, 1]).status === 0;

/**
 * The edges of a shallow clone that one of `tips` reaches: the commits whose parents were not fetched. An id in the
 * shallow file that is no longer a commit here is left out. A commit that every edge is below (an ancestor of, or
 * the same) is known with all of its history: nothing past an edge comes after it.
 */
function edgesBelow(root, tips) {
  const file = resolve(root, git(root, ["rev-parse", "--git-path", "shallow"]).out.trim());
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split("\n").filter((edge) => edge && git(root, ["rev-parse", "--verify", "--quiet", `${edge}^{commit}`], [0, 1]).status === 0 && tips.some((tip) => isAncestor(root, edge, tip)));
}

/** Whether `path` is a file in the tree of `commit`: a regular or executable file, not a folder, a symbolic link or a submodule. */
const inTree = (root, commit, path) => ["100644", "100755"].includes(modeAt(root, commit, path));

const readAt = (root, commit, path) => (inTree(root, commit, path) ? git(root, ["show", `${commit}:./${path}`]).out : undefined);

/** The profile at docaxioms.json in `commit` when it is a file and usable as it is, else undefined. */
const usableAt = (root, commit) => {
  const text = readAt(root, commit, PROFILE);
  return text === undefined ? undefined : usable(text);
};

/** The profile written in `text` when it can be used as it is: JSON (after one byte order mark), an object, and no problem in it. */
function usable(text) {
  let parsed;
  try { parsed = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { return undefined; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || profileProblems(parsed).length) return undefined;
  return usableProfile(parsed);
}

/**
 * The commit to compare with: the merge base of HEAD with `wanted` (else origin/main), as { base, ref, degraded }.
 * Without one (no git, no commit, no base ref, no shared history, a shallow clone that does not reach the base, or one
 * whose edge may hide a later meeting point of HEAD and the base ref), `base` is null and `degraded` says why: HEAD is
 * not used in its place. Every check that compares with a base takes its commit from here.
 */
export function findBase(root, wanted) {
  const ref = wanted ?? "origin/main";
  const none = (degraded) => ({ base: null, ref, degraded });
  if (!inGitRepo(root) || !commitOf(root, "HEAD")) {
    return none("there is no commit to compare with (this is not a git repository, or it has no commits yet), so nothing was compared");
  }
  const lost = none(`base "${ref}" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one`);
  if (!commitOf(root, ref)) return lost;
  // Exit code 1: the two share no history. Anything else is a failure.
  const merged = git(root, ["merge-base", ref, "HEAD"], [0, 1]);
  if (merged.status) return lost;
  const base = merged.out.trim();
  // In a shallow clone, the merge base git finds may be an older meeting point than the real one, which can be past an
  // edge. It is the merge base when it is one of the two tips (every common ancestor is below a tip that is one), or
  // when every edge that HEAD or the base ref reaches is below it.
  const edges = edgesBelow(root, ["HEAD", ref]);
  const unsure = edges.length > 0 && ![commitOf(root, "HEAD"), commitOf(root, ref)].includes(base)
    && edges.some((edge) => !isAncestor(root, edge, base));
  if (unsure) return none(`this clone does not have all of the history of HEAD and "${ref}", so where they meet may be past an edge and there is no baseline (fetch the whole history, for example with git fetch --unshallow)`);
  return { base, ref, degraded: null };
}

/**
 * The baseline of the project at `root`, whose current profile is `profile`, at the commit `chosen` that `findBase`
 * gives (by default for the profile's `history.base`); internal to the checks. `ref` is the base ref asked for
 * (`history.base`, else origin/main). Without a commit to compare with (no git, no commit, no base ref,
 * no shared history, a shallow clone that does not reach the base, or one whose edge may hide a later meeting point of
 * HEAD and the base ref), `state` is "none", `base` is null and `degraded` says why: HEAD is not used as a baseline,
 * and reading the base tree throws. Otherwise `state` is "first" when nothing is at docaxioms.json in the base tree (a
 * first onboarding, or one deleted by the base), "profile" when there is a usable version, or "unusable" when none is
 * (a note, and no fallback to the template; `degraded` instead, and no version taken, when the base's own version is
 * not usable, the clone is shallow and a version past an edge could be the latest usable one: some edge the base
 * reaches is not strictly below the version found, or none was found). The usable one is the base's own (a regular
 * file) or else the latest usable one in `git rev-list --full-history <base> -- docaxioms.json` order (`profileCommit`,
 * with a note); `profile` is what it sets and nothing else. `has`, `read` and `files` (all of them, from the project's
 * root, listed in one git call per baseline) look at the files of the base tree, as stored (CRLF is not changed), and
 * `readListed` reads one that `files` lists, without asking first whether it is there; `decisionRows` reads the
 * decisions file there, with the baseline profile's `decisions` settings (none when it has no such key) or, when there
 * is no usable baseline profile, the current ones, and gives none when the file is not there (a note says so when the
 * settings are the baseline profile's; it is in `decisionNotes`, apart from `notes`, which every reader of the base
 * needs). The returned keys are always `state`, `base`, `ref`, `degraded`, `notes`, `decisionNotes`, `profile`,
 * `profileCommit`, `has`, `read`, `readListed`, `files` and `decisionRows`. A path that is not written from the project's
 * root, or a git command that fails, throws.
 */
export function readBaseline(root, profile, chosen = findBase(root, profile?.history?.base)) {
  const { base, ref } = chosen;
  if (!base) {
    const none = () => { throw new Error(`there is no baseline: ${chosen.degraded}`); };
    return { state: "none", base: null, ref, degraded: chosen.degraded, notes: [], decisionNotes: [], profile: undefined, profileCommit: undefined, has: none, read: none, readListed: none, files: none, decisionRows: none };
  }
  const notes = [];
  // What a reader of the base's decision rows needs to know, apart from what every reader of the base does.
  const decisionNotes = [];
  let state = "first";
  let found;
  let profileCommit;
  let degraded = null;
  if (modeAt(root, base, PROFILE) !== undefined) {
    // Something is at docaxioms.json (a file, or a link or folder in its place): the base's own version, else the
    // latest usable one in the history of that path. Plumbing, so that no log setting (signatures, renames) changes
    // what is listed; every merge is followed, so a version that a merge replaced is not skipped.
    found = usableAt(root, base);
    profileCommit = found && base;
    const older = found ? "" : git(root, ["rev-list", "--full-history", base, "--", `./${PROFILE}`]).out;
    for (const commit of older.split("\n").filter((one) => one && one !== base)) {
      found = usableAt(root, commit);
      if (found) { profileCommit = commit; break; }
    }
    // In a shallow clone, the search back is trusted only for a version that every edge the base reaches is strictly
    // below: then what is past the edges is older, and the version is a real change (its parents are here), so it is
    // the latest usable one. An edge itself may look like a change only because its parents are missing. Otherwise
    // no version is taken, and that is degraded. The base's own version needs no search.
    const below = edgesBelow(root, [base]);
    const cut = profileCommit !== base && below.length > 0
      && !(found && below.every((edge) => edge !== profileCommit && isAncestor(root, edge, profileCommit)));
    if (cut) { found = undefined; profileCommit = undefined; }
    state = found ? "profile" : "unusable";
    if (cut) {
      degraded = `${PROFILE} at the base is not usable, and this clone does not have all of the base's history, so a version past its edge could be the latest usable one and no version was taken (fetch the whole history, for example with git fetch --unshallow)`;
    } else if (profileCommit !== base) {
      notes.push(found
        ? `${PROFILE} at the base is not usable, so its last usable version, in ${profileCommit.slice(0, 12)}, is the baseline profile`
        : `${PROFILE} at the base is not usable and no earlier version is, so there is no baseline profile`);
    }
  }
  const settings = (found ?? profile)?.decisions;
  if (found && settings && !inTree(root, base, settings.file)) {
    decisionNotes.push(`the baseline profile${profileCommit === base ? "" : `, from ${profileCommit.slice(0, 12)},`} names ${settings.file} as the decisions file, which is not a file in the base tree, so the base has no decision rows`);
  }
  let listed;
  return {
    state,
    base,
    ref,
    degraded,
    notes,
    decisionNotes,
    profile: found,
    profileCommit,
    has: (path) => inTree(root, base, path),
    files: () => (listed ??= git(root, ["ls-tree", "-r", "-z", base, "--", "."]).out.split("\0")
      .filter((entry) => /^100(?:644|755) blob /.test(entry))
      .map((entry) => entry.slice(entry.indexOf("\t") + 1))).slice(),
    read: (path) => readAt(root, base, path),
    readListed: (path) => git(root, ["show", `${base}:./${path}`]).out,
    decisionRows: () => {
      const text = settings && readAt(root, base, settings.file);
      return text === undefined || !settings ? [] : parseDecisionRows(parseMarkdown(text), settings);
    },
  };
}
