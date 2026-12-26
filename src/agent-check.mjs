// `docaxioms check --hook`: what goes back to an agent that ends its turn (AD-46). The agent then works on for one more
// round, so this speaks only when the session changed something and something fails that the session does not know yet.
import { lstatSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { text } from "node:stream/consumers";
import { check } from "./check.mjs";
import { exists, why } from "./project.mjs";
import { commitOf, git, inGitRepo, uncommitted } from "./git.mjs";
import { readProfile } from "./profile.mjs";

// Word for word what was measured in real sessions. Without its last sentence, the answer to the user was lost.
const REASON = "This is docaxioms' hook, not the user. `docaxioms check` fails. Fix only what your own changes in this session caused. "
  + "If someone else's changes caused it, or the work is not finished, change nothing and say so in one sentence. "
  + "Then repeat your full answer to the user, because only your last message is shown.";
const MOST = 20;
// Claude Code goes on by itself when one of these is done. Its other tasks can be a server that never ends, and so can
// what agy reports as `fullyIdle: false`: neither keeps the check from running.
const AGENTS = ["subagent", "workflow", "teammate", "cloud session"];

/**
 * `text` with a mark at both ends and for each run of characters that the products write in their own ways, such as ",
 * &lt;, \u003c or the end of a line.
 */
const plain = (text) => `\n${text}\n`
  .replace(/(?:&|\\u0026)(?:amp;)*(?:amp|lt|gt|quot|apos|#\w+);|\\(?:u[\da-f]{4}|[bfnrt])?|[<>&"'\x00-\x1f]/g, "\0")
  .replace(/\0+/g, "\0");

/** The project's folder at `root`, or the same one in another work tree of the repository, when the agent is in that. */
function folderOf(root, cwd) {
  const ask = (dir, ...options) => git(dir, ["rev-parse", ...options]).out.replace(/\r?\n$/, "");
  const repository = (dir) => ask(dir, "--path-format=absolute", "--git-common-dir");
  if (!cwd || !exists(cwd) || !inGitRepo(cwd) || !inGitRepo(root) || repository(cwd) !== repository(root)) return root;
  return resolve(ask(cwd, "--show-toplevel"), ask(root, "--show-prefix"));
}

/** When a file changed. For one that is deleted, when the nearest folder left above it did. */
const changedAt = (path) => lstatSync(path, { throwIfNoEntry: false })?.ctimeMs ?? changedAt(dirname(path));

/** Whether a file or the commit changed since `began`. What cannot be told counts as changed. */
function changed(root, began) {
  try {
    const { checked, items } = uncommitted(root);
    if (!checked) return true;
    const times = items.map(({ path }) => changedAt(join(root, path)));
    const head = commitOf(root, "HEAD");
    // git leaves out the part of the second, so this is the latest time that the commit can have.
    if (head) times.push(1000 * git(root, ["show", "-s", "--no-show-signature", "--format=%ct", head]).out + 999);
    return !times.every((time) => time < began);
  } catch {
    return true;
  }
}

/** Every text that makes `check` exit with 1, once: one cause can fail all checks. */
async function failures(root) {
  let profile;
  try { profile = readProfile(root); } catch (error) { return [error.message]; }
  const results = await check(root, profile);
  return [...new Set(results.flatMap(({ level, problems, errors }) => [...errors, ...(level === "aid" ? [] : problems)]))];
}

/** What the agent is to do, or nothing. A program that has no record to name gives `since` and `told` itself. */
async function handBack(start, input) {
  const agy = "terminationReason" in input;
  if (input.stop_hook_active || input.continuationActive) return;
  if (agy && input.terminationReason !== "NO_TOOL_CALL") return;
  // agy runs this for a subagent too. The main agent answers for its work.
  if (input.rootConversationId && input.rootConversationId !== input.conversationId) return;
  if (input.background_tasks?.some(({ type }) => AGENTS.includes(type))) return;
  const file = input.transcript_path || input.transcriptPath;
  const record = file && exists(file) ? readFileSync(file, "utf8") : undefined;
  if (record === undefined && input.since === undefined) return;
  const began = input.since ?? Date.parse(record.match(/"(?:timestamp|created_at)":\s*"([^"]+)"/)?.[1]);
  const root = folderOf(start, input.cwd);
  if (!exists(join(root, "docaxioms.json")) || !changed(root, began)) return;
  const known = plain([record, input.told].join("\n"));
  // As a whole, from a mark or a space to a mark: one failure can end like another, such as those of two pages with the
  // same name in different folders.
  const knows = (one) => ["\0", " "].some((before) => known.includes(before + plain(one).slice(1)));
  const fresh = (await failures(root)).filter((one) => !knows(one));
  if (!fresh.length) return;
  const lines = fresh.slice(0, MOST).map((one) => `- ${one}`);
  if (fresh.length > MOST) lines.push(`… and ${fresh.length - MOST} more`);
  return { decision: agy ? "continue" : "block", reason: `${REASON}\n\n${lines.join("\n")}` };
}

/** Reads on stdin what an agent tells its hook, and prints the answer. The turn ends all the same when this fails. */
export async function agentCheck(root) {
  // The project's own checks can print, and the agent reads stdout as the answer.
  const answer = process.stdout.write.bind(process.stdout);
  process.stdout.write = process.stderr.write.bind(process.stderr);
  try {
    const back = await handBack(root, JSON.parse(await text(process.stdin)));
    // The caller exits after this, and what a pipe does not hold yet would be lost.
    if (back) await new Promise((done) => answer(`${JSON.stringify(back)}\n`, done));
  } catch (error) {
    console.error(`docaxioms check --hook failed: ${why(error)}`);
  }
}
