// dsh plugin: gives a new or resumed session the report of `docaxioms start`. It is in a person's own configuration
// and dsh does not ask whether a folder is trusted. So it runs only in the folders listed in `projects`, and only the
// docaxioms installed there.
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

export const name = "docaxioms-start";
export const inject = ["workingDirectory"];

export function apply(ctx, config) {
  ctx.on("agent/created", async ({ agent, source, signal }) => {
    // An error thrown here would keep the session from starting.
    try {
      if (!["startup", "resume", "clear"].includes(source) || agent.session.header.origin === "subagent") return;
      // The session's tools run on another host: the folder here is not the one it works in.
      if (ctx.workingDirectory.host(agent.session)) return;
      const folder = realpathSync(ctx.workingDirectory.get(agent.session));
      // A list, or one path. Either way whole paths are compared, never a part of one.
      if (![config?.projects].flat().includes(folder)) return;
      const { stdout } = await promisify(execFile)(join(folder, "node_modules/.bin/docaxioms"), ["start", "--root", folder], { cwd: folder, signal, timeout: 30_000 });
      agent.inject({ id: randomUUID(), role: "user", content: [{ type: "text", text: stdout }], source: { kind: "docaxioms-start" } });
    } catch (error) {
      ctx.logger.warn(`docaxioms start failed: ${error}`);
    }
  });
}
