// opencode plugin: gives a session the report of `docaxioms start` when it starts and after a compaction, and hands back
// to the agent what `docaxioms check` finds when it is about to stop. It needs opencode 2.6 or newer.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

// The folder that holds .opencode/plugins/ with this file. A session can be in a folder below it.
const ROOT = fileURLToPath(new URL("../..", import.meta.url));

export default {
  id: "docaxioms",
  async setup(ctx) {
    const given = new Set();
    const handed = new Set();

    const run = async (args, timeout, input) => {
      const running = promisify(execFile)("npx", ["--no-install", "--offline", "docaxioms", ...args], { cwd: ROOT, timeout });
      // A command that ends without reading this says itself why.
      running.child.stdin.on("error", () => {}).end(input);
      return (await running).stdout;
    };
    const why = (error) => error.stderr?.trim() || error.message;
    // opencode does not tell a hook that the user stopped the session. What it adds then is lost, or wakes the session.
    const stopped = async (sessionID, { busy }) => {
      const { time } = await ctx.session.get({ sessionID });
      return time.busy !== busy || time.idle >= busy;
    };
    // An error that leaves a hook ends the user's turn.
    const on = (name, act) => ctx.session.hook(name, (event) => act(event).catch((error) => console.error(`docaxioms: ${why(error)}`)));

    // This comes before a summary is written, which can be well ahead of time. All that comes later is kept as it is.
    await on("compaction", async ({ sessionID }) => { given.delete(sessionID); });

    await on("experimental.step", async ({ sessionID, first, messages }) => {
      if (first) handed.delete(sessionID);
      if (given.has(sessionID)) return;
      const { parentID, time } = await ctx.session.get({ sessionID });
      // Not for a subagent.
      if (parentID) return;
      // What a plugin logs is not kept, so a failure goes where it can be seen.
      const message = await run(["start", "--root", ROOT], 30_000).then(
        (text) => ({ text, description: "docaxioms start" }),
        (error) => ({ text: `docaxioms start failed: ${why(error)}`, description: "docaxioms start failed" }),
      );
      if (await stopped(sessionID, time)) return;
      given.add(sessionID);
      messages.push(message);
    });

    await on("experimental.idle", async ({ sessionID, background }) => {
      // Back once for what the user asked, and not while other agents of the session are at work: their report wakes it again.
      // An agent that a subagent left at work wakes only that subagent, which then reports here once more.
      if (handed.has(sessionID) || background.some(({ kind }) => kind !== "shell")) return;
      const { parentID, time } = await ctx.session.get({ sessionID });
      if (parentID) return;
      const told = JSON.stringify(await ctx.session.context({ sessionID }));
      const back = await run(["check", "--hook"], 60_000, JSON.stringify({ since: time.created, told }));
      if (!back || await stopped(sessionID, time)) return;
      handed.add(sessionID);
      await ctx.session.synthetic({ sessionID, text: JSON.parse(back).reason, description: "docaxioms check" });
    });
  },
};
