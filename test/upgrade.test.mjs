// Upgrades from the versions that real projects use (AD-39). The old version, taken from its tag, sets up a project and
// passes its own check there; then this version updates that project.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { check, update } from "../src/index.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const IN_USE = ["0.1.0-alpha.7"];

for (const version of IN_USE) {
  test(`a project set up with ${version} passes after an update, and its Garden: lines are kept as older ones`, async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "docaxioms-upgrade-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const old = join(dir, "old");
    const root = join(dir, "project");
    mkdirSync(old);
    mkdirSync(root);
    const tag = spawnSync("git", ["-C", ROOT, "archive", "-o", join(dir, "old.tar"), `v${version}`], { encoding: "utf8" });
    assert.equal(tag.status, 0, `the tag v${version} is needed (git fetch --tags): ${tag.stderr}`);
    execFileSync("tar", ["-xf", "../old.tar"], { cwd: old });
    symlinkSync(join(ROOT, "node_modules"), join(old, "node_modules"), "junction");
    const before = (...args) => spawnSync(process.execPath, [join(old, "bin/docaxioms.mjs"), ...args], { encoding: "utf8" });
    const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { encoding: "utf8" });

    git("init", "-q", "-b", "main");
    const made = before("init", root, "-d");
    assert.equal(made.status, 0, made.stderr);
    const profile = JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8"));
    assert.equal(profile.core.version, version);
    Object.assign(profile, { codeExtensions: [".mjs"], codeToDocs: [{ code: "src/**", docs: "docs/architecture.md" }], history: { ...profile.history, base: "main" } });
    writeFileSync(join(root, "docaxioms.json"), JSON.stringify(profile, null, 2));
    mkdirSync(join(root, "src"));
    writeFileSync(join(root, "docs/architecture.md"), "# Architecture\n\nOne module.\n");
    appendFileSync(join(root, "AGENTS.md"), "\n[Architecture](docs/architecture.md)\n");
    appendFileSync(join(root, "docs/log.md"), "\n## 2026-12-30\n\nGarden: 5 descriptions and the stage card; 8 findings; by the agent\n");
    for (let n = 0; n < 10; n += 1) {
      writeFileSync(join(root, "src/a.mjs"), `export default ${n};\n`);
      git("add", "-A");
      git("commit", "-qm", `code ${n}`);
    }
    const passed = before("check", "--root", root);
    assert.equal(passed.status, 0, passed.stdout + passed.stderr);

    update(root, undefined);
    for (const file of ["AXIOMS.lock.md", "GUIDE.md", "GARDEN.md"]) assert.equal(readFileSync(join(root, profile.core.dir, file), "utf8"), readFileSync(join(ROOT, "core", file), "utf8"));
    const results = await check(root, JSON.parse(readFileSync(join(root, "docaxioms.json"), "utf8")));
    assert.deepEqual(results.filter((one) => one.errors.length || (one.level === "gate" && one.findings.length)), []);
    const garden = results.find((one) => one.name.startsWith("gardening is due"));
    assert.deepEqual(garden.findings.map((one) => one.code), ["garden-due-commits"]);
    assert.ok(garden.notes.includes("older Garden: lines do not name their documents"));
  });
}
