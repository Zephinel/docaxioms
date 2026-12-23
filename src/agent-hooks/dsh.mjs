// dsh plugin: gives a session the report of `docaxioms start` when it starts and after a compaction, and hands back to
// the agent what `docaxioms check` finds when a turn ends.
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const OWN = fileURLToPath(new URL("../../bin/docaxioms.mjs", import.meta.url));

export const name = "docaxioms";
export const inject = ["workingDirectory"];

const message = (kind, text) => ({ id: randomUUID(), role: "user", content: [{ type: "text", text }], source: { kind } });

export function apply(ctx, config) {
  const given = new WeakSet();
  const handed = new WeakMap();

  // None for a subagent or a side conversation, nor when the session's tools run on another host: the folder here is
  // not the one it works in.
  const folderOf = (session) =>
    ["subagent", "side"].includes(session.header.origin) || ctx.workingDirectory.host(session) ? undefined : ctx.workingDirectory.get(session);

  const run = async (program, folder, args, { input, ...options }) => {
    const running = promisify(execFile)(process.execPath, [program, ...args, "--root", folder], { cwd: folder, ...options });
    // A program that ends without reading this says itself why.
    running.child.stdin.on("error", () => {}).end(input);
    const { stdout, stderr } = await running;
    if (stderr) ctx.logger.warn(stderr.trim());
    return stdout;
  };

  ctx.on("session/event", (session, { type, data }) => {
    if (type === "compaction/end" && !data.error) given.delete(session);
  });

  // `start` loads no code of the project, and it is this plugin's own: so this needs no list of folders.
  ctx.on("agent/pre-step", async ({ agent: { session }, step, signal }, next) => {
    const decision = await next();
    // A first step without messages ends the turn; the report would start a call of its own.
    if (given.has(session) || decision.kind === "reject" || (step === 1 && !decision.messages.length)) return decision;
    let report;
    try {
      const folder = folderOf(session);
      if (!folder || !existsSync(join(folder, "docaxioms.json"))) return decision;
      report = await run(OWN, folder, ["start"], { signal, timeout: 30_000 });
    } catch (error) {
      if (!signal.aborted) ctx.logger.warn(`docaxioms start failed: ${error}`);
    }
    // An aborted step never enters the session, so a later one brings the report.
    if (signal.aborted) return decision;
    given.add(session);
    return report ? { ...decision, messages: [...decision.messages, message("docaxioms-start", report)] } : decision;
  });

  // `check` runs the project's code, and dsh does not ask whether a folder is trusted: so only in the listed ones.
  ctx.on("agent/turn-stopping", async ({ agent, turn, signal }) => {
    const { session } = agent;
    try {
      const folder = folderOf(session);
      // A list, or one path. Either way whole paths are compared, never a part of one.
      if (handed.get(session) === turn || !folder || ![config?.projects].flat().includes(realpathSync.native(folder))) return;
      // A subagent still at work wakes this session when it is done, and that turn ends here again.
      const active = await ctx.waterfall("workspace/session-activity", { sessionId: session.id }, async () => []);
      if (active.some(({ kind }) => kind === "subagent")) return;
      const told = JSON.stringify(await session.readEvents());
      const input = JSON.stringify({ since: session.header.createdAt, told });
      const back = await run(join(folder, "node_modules/docaxioms/bin/docaxioms.mjs"), folder, ["check", "--hook"], { input, signal, timeout: 60_000 });
      if (!back || signal.aborted) return;
      const { reason } = JSON.parse(back);
      handed.set(session, turn);
      agent.steer(message("docaxioms-check", reason));
    } catch (error) {
      if (!signal.aborted) ctx.logger.warn(`docaxioms check failed: ${error}`);
    }
  });
}
