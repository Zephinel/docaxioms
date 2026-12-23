// Pi extension: gives a session the report of `docaxioms start` when it starts and after a compaction, and hands back
// to the agent what `docaxioms check` finds when a run ends.
import { execFile } from "node:child_process";
import { promisify } from "node:util";

export default function (pi) {
  const folder = (ctx) => ctx.cwd;
  const npx = ["--no-install", "--offline", "docaxioms"];

  const report = async (ctx, options) => {
    const run = await pi.exec("npx", [...npx, "start", "--root", folder(ctx)], { cwd: folder(ctx), timeout: 30_000 });
    if (run.code === 0) pi.sendMessage({ customType: "docaxioms-start", content: run.stdout, display: true }, options);
    else ctx.ui.notify(`docaxioms start failed: ${run.stderr.trim()}`, "warning");
  };
  pi.on("session_start", async (event, ctx) => {
    if (event.reason !== "reload") await report(ctx);
  });
  // Pi can compact in the middle of a run, where a message starts a turn unless it says not to.
  pi.on("session_compact", (event, ctx) => report(ctx, { triggerTurn: false }));

  let handed = false;
  let warned = false;
  pi.on("agent_settled", () => { handed = false; });
  pi.on("agent_before_settle", async (event, ctx) => {
    // Back once in a run, and only when the work is over: not after an error, nor when another extension goes on with it.
    if (handed || event.continue || event.outcome !== "completed") return;
    try {
      const run = promisify(execFile)("npx", [...npx, "check", "--hook"], { cwd: folder(ctx), timeout: 60_000 });
      // A command that ends without reading this says itself why.
      run.child.stdin.on("error", () => {}).end(JSON.stringify({ transcript_path: ctx.sessionManager.getSessionFile() }));
      const { stdout } = await run;
      if (!stdout) return;
      handed = true;
      const entry = { type: "custom_message", customType: "docaxioms-check", content: JSON.parse(stdout).reason, display: true };
      return { entries: [...event.entries, entry], continue: true };
    } catch (error) {
      // Once: where docaxioms is not installed, every run ends like this.
      if (!warned) ctx.ui.notify(`docaxioms check failed: ${error.stderr?.trim() || error.message}`, "warning");
      warned = true;
    }
  });
}
