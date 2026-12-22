// Pi extension: gives a new or resumed session the report of `docaxioms start`.
export default function (pi) {
  pi.on("session_start", async (event, ctx) => {
    if (!["startup", "new", "resume"].includes(event.reason)) return;
    const folder = ctx.cwd;
    const run = await pi.exec("npx", ["--no-install", "--offline", "docaxioms", "start", "--root", folder], { cwd: folder, timeout: 30_000 });
    if (run.code === 0) pi.sendMessage({ customType: "docaxioms-start", content: run.stdout, display: true });
    else ctx.ui.notify(`docaxioms start failed: ${run.stderr.trim()}`, "warning");
  });
}
