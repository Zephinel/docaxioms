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
  const none = { base: null, degraded: "there is no commit to compare with (this is not a git repository, or it has no commits yet), so nothing was compared" };
  if (!inGitRepo(root)) return none;
  const head = commitOf(root, "HEAD");
  if (!head) return none;
  const fallback = { base: head, degraded: `base "${target}" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so HEAD was used instead (committed changes were not compared)` };
  if (!commitOf(root, target)) return fallback;
  // Exit code 1: the two share no history. Anything else is a failure.
  const merged = git(root, ["merge-base", target, "HEAD"], [0, 1]);
  return merged.status ? fallback : { base: merged.out.trim(), degraded: null };
}

/** Whether `path` (from the project's root) is in the tree of `commit`. Exit code 1 with a message is a failure. */
function inTree(root, commit, path) {
  const found = git(root, ["rev-parse", "--verify", "--quiet", `${commit}:./${path}`], [0, 1]);
  if (found.status && found.err.trim()) throw new Error(`git rev-parse ${commit}:./${path} failed: ${found.err.trim().split("\n")[0]}`);
  return found.status === 0;
}

const readAt = (root, commit, path) => (inTree(root, commit, path) ? git(root, ["show", `${commit}:./${path}`]).out : undefined);

/** The profile written in `text` when it can be used as it is: JSON, an object, and no problem in it. */
function usable(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch { return undefined; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || profileProblems(parsed).length) return undefined;
  return usableProfile(parsed);
}

/**
 * The baseline of the project at `root`, whose current profile is `profile`. Without a commit to compare with (no git,
 * no commit, no base ref, no shared history, a shallow clone), `base` is null and `degraded` says why: HEAD is not used
 * as a baseline. Otherwise `state` is "first" when the base has no profile (a first onboarding), "profile" when it has
 * a usable one (the latest usable version at or before the base, with a note when that is not the base's own),
 * or "unusable" when no version is (a note, and no fallback to the template). `profile` is what the baseline profile
 * sets and nothing else. `has` and `read` look at the base tree; `decisionRows` reads its decisions file, with the
 * baseline profile's `decisions` settings or, without one, the current ones, and gives none when it is not there.
 */
export function readBaseline(root, profile) {
  const { base, degraded } = resolveBase(root, profile?.history?.base);
  if (degraded) return { base: null, degraded, notes: [] };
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
  return {
    base,
    degraded: null,
    notes,
    state,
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
