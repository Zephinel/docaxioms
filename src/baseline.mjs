// The baseline a change is compared with: the merge base of HEAD with the profile's `history.base`, and the profile,
// files and decision rows in that commit's tree, read from the project's own folder.
import { parseDecisionRows } from "./decisions.mjs";
import { commitOf, git, inGitRepo } from "./git.mjs";
import { parseMarkdown } from "./markdown.mjs";
import { profileProblems, usableProfile } from "./profile.mjs";

const PROFILE = "docaxioms.json";

/** The commit to compare with: the merge base with `wantedBase`, else HEAD; any fallback is reported (A6). */
export function resolveBase(root, wantedBase) {
  const target = wantedBase ?? "origin/main";
  const none = { base: null, ref: target, degraded: "there is no commit to compare with (this is not a git repository, or it has no commits yet), so nothing was compared" };
  if (!inGitRepo(root)) return none;
  const head = commitOf(root, "HEAD");
  if (!head) return none;
  const fallback = { base: head, ref: target, degraded: `base "${target}" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so HEAD was used instead (committed changes were not compared)` };
  if (!commitOf(root, target)) return fallback;
  // Exit code 1: the two share no history. Anything else is a failure.
  const merged = git(root, ["merge-base", target, "HEAD"], [0, 1]);
  return merged.status ? fallback : { base: merged.out.trim(), ref: target, degraded: null };
}

/**
 * Whether `path` (from the project's root) is a file in the tree of `commit`: a regular or executable file, not a
 * folder, a symbolic link or a submodule.
 */
function inTree(root, commit, path) {
  const entry = git(root, ["ls-tree", "-z", commit, "--", `./${path}`]).out.split("\0")[0];
  return /^100(?:644|755) blob /.test(entry);
}

const readAt = (root, commit, path) => (inTree(root, commit, path) ? git(root, ["show", `${commit}:./${path}`]).out : undefined);

/** The profile written in `text` when it can be used as it is: JSON (after one byte order mark), an object, and no problem in it. */
function usable(text) {
  let parsed;
  try { parsed = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { return undefined; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || profileProblems(parsed).length) return undefined;
  return usableProfile(parsed);
}

/**
 * The baseline of the project at `root`, whose current profile is `profile`; internal to the checks. `ref` is the base
 * ref asked for (`history.base`, else origin/main). Without a commit to compare with (no git, no commit, no base ref,
 * no shared history, a shallow clone), `state` is "none", `base` is null and `degraded` says why: HEAD is not used as
 * a baseline, and reading the base tree throws. Otherwise `state` is "first" when the base tree has no profile (a
 * first onboarding, or one deleted by the base), "profile" when there is a usable one, or "unusable" when no version
 * is (a note, and no fallback to the template). The usable one is the base's own or else the latest usable version in
 * `git log <base> -- docaxioms.json` order (`profileCommit`, with a note); `profile` is what it sets and nothing else.
 * `has` and `read` look at the files of the base tree; `decisionRows` reads the decisions file there, with the
 * baseline profile's `decisions` settings or, without one, the current ones, and gives none when it is not there (a
 * note says so when the settings came from an earlier commit). A git command that fails throws.
 */
export function readBaseline(root, profile) {
  const { base, ref, degraded } = resolveBase(root, profile?.history?.base);
  if (degraded) {
    const none = () => { throw new Error(`there is no baseline: ${reason}`); };
    const reason = base
      ? `base "${ref}" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one`
      : degraded;
    return { state: "none", base: null, ref, degraded: reason, notes: [], profile: undefined, profileCommit: undefined, has: none, read: none, decisionRows: none };
  }
  const notes = [];
  let state = "first";
  let found;
  let profileCommit;
  if (inTree(root, base, PROFILE)) {
    state = "unusable";
    const versions = git(root, ["log", "--format=%H", base, "--", `./${PROFILE}`]).out.split("\n").filter(Boolean);
    for (const commit of [base, ...versions.filter((one) => one !== base)]) {
      const text = readAt(root, commit, PROFILE);
      found = text === undefined ? undefined : usable(text);
      if (found) { state = "profile"; profileCommit = commit; break; }
    }
    if (profileCommit !== base) {
      notes.push(found
        ? `${PROFILE} at the base is not usable, so its last usable version, in ${profileCommit.slice(0, 12)}, is the baseline profile`
        : `${PROFILE} at the base is not usable and no earlier version is, so there is no baseline profile`);
    }
  }
  const settings = (found ?? profile)?.decisions;
  if (found && profileCommit !== base && settings && !inTree(root, base, settings.file)) {
    notes.push(`the baseline profile names ${settings.file} as the decisions file, which is not in the base tree, so the base has no decision rows`);
  }
  return {
    state,
    base,
    ref,
    degraded: null,
    notes,
    profile: found,
    profileCommit,
    has: (path) => inTree(root, base, path),
    read: (path) => readAt(root, base, path),
    decisionRows: () => {
      const text = settings && readAt(root, base, settings.file);
      return text === undefined || !settings ? [] : parseDecisionRows(parseMarkdown(text), settings);
    },
  };
}
