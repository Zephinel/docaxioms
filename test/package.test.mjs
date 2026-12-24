// What npm packs is what a project gets. A published version number is never used again (AD-39), so a package that lacks
// a file or a dependency has to be found before it is staged.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

test("the packed package, with only its own files and dependencies, sets up a project that passes its check", () => {
  const dir = mkdtempSync(join(tmpdir(), "docaxioms-package-"));
  const run = (cwd, command, ...args) => execFileSync(command, args, { cwd, encoding: "utf8", stdio: "pipe" });
  try {
    const tarball = run(ROOT, "npm", "pack", "--silent", "--offline", "--pack-destination", dir).trim();
    run(dir, "tar", "xzf", tarball);
    // Only what package.json lists: a package that it leaves out is not found, as in a project.
    const { dependencies } = JSON.parse(readFileSync(join(dir, "package", "package.json"), "utf8"));
    for (const name of Object.keys(dependencies)) {
      const link = join(dir, "node_modules", name);
      mkdirSync(dirname(link), { recursive: true });
      symlinkSync(join(ROOT, "node_modules", name), link, "dir");
    }
    const project = join(dir, "project");
    mkdirSync(project);
    run(project, "git", "init", "-q");
    const docaxioms = (...args) => run(project, process.execPath, join(dir, "package", "bin", "docaxioms.mjs"), ...args);
    docaxioms("init", ".", "-d");
    assert.match(docaxioms("check"), /^ok /m);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
