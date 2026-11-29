// Line endings: the core is a copy compared byte for byte and kept LF; history, sizes and research read CRLF as LF.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { check } from "../src/check.mjs";
import { gardenManifest } from "../src/garden.mjs";
import { init, update } from "../src/manage.mjs";

const crlf = (text) => text.replace(/\r?\n/g, "\r\n");
const ATTRIBUTES = "* text eol=lf\n";

async function inRepository(run) {
  const base = mkdtempSync(join(tmpdir(), "docaxioms-eol-"));
  const root = join(base, "project");
  mkdirSync(root);
  const at = (file) => join(root, file);
  const git = (...args) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { stdio: "pipe" });
  const put = (file, text) => { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), text); };
  const read = (file) => readFileSync(at(file), "utf8");
  const profile = () => JSON.parse(read("docaxioms.json"));
  const commit = () => { git("add", "-A"); git("commit", "-qm", "c"); };
  const failing = async (given = profile()) => (await check(root, given))
    .filter((result) => result.level !== "aid" && (result.problems.length || result.errors.length))
    .flatMap((result) => [...result.findings.map((one) => `${one.code} ${one.file}`), ...result.errors]);
  try {
    git("init", "-q", "-b", "main");
    await run({ base, root, at, git, put, read, profile, commit, failing });
  } finally { rmSync(base, { recursive: true, force: true }); }
}

/** Write every file of the core folder with CRLF, as a checkout with core.autocrlf=true leaves it. */
function toCrlf(at) {
  for (const name of readdirSync(at("docaxioms"))) {
    if (name.startsWith(".")) continue;
    chmodSync(at(`docaxioms/${name}`), 0o644);
    writeFileSync(at(`docaxioms/${name}`), crlf(readFileSync(at(`docaxioms/${name}`), "utf8")));
  }
}

test("a checkout of a new project with core.autocrlf=true passes its check", () => inRepository(async ({ base, root, put, git, commit, profile }) => {
  put(".gitattributes", "* text eol=crlf\n");
  init(root, undefined);
  commit();
  const copy = join(base, "copy");
  execFileSync("git", ["-c", "core.autocrlf=true", "clone", "-q", root, copy], { stdio: "pipe" });
  assert.doesNotMatch(readFileSync(join(copy, "docaxioms/GUIDE.md"), "utf8"), /\r/);
  assert.match(readFileSync(join(copy, "AGENTS.md"), "utf8"), /\r\n/);
  const results = await check(copy, profile());
  assert.deepEqual(results.filter((one) => one.level !== "aid" && one.problems.length).map((one) => one.problems), []);
}));

test("a core checked out with CRLF is named as such, and update makes it LF again", () => inRepository(async ({ root, at, read, failing }) => {
  init(root, undefined);
  rmSync(at("docaxioms/.gitattributes"), { force: true });
  toCrlf(at);
  const before = await failing();
  assert.ok(before.length && before.every((one) => one.startsWith("core-line-endings ")), before.join("\n"));
  update(root, undefined);
  assert.doesNotMatch(read("docaxioms/GUIDE.md"), /\r/);
  assert.equal(read("docaxioms/.gitattributes"), ATTRIBUTES);
  assert.deepEqual(await failing(), []);
}));

test("update still refuses a core whose text changed, line endings or not", () => inRepository(async ({ root, at, read }) => {
  init(root, undefined);
  toCrlf(at);
  writeFileSync(at("docaxioms/GUIDE.md"), `${read("docaxioms/GUIDE.md")}mine\r\n`);
  assert.throws(() => update(root, undefined), /was changed in the project/);
  assert.ok(read("docaxioms/GUIDE.md").endsWith("mine\r\n"));
}));

test("the core's .gitattributes holds only its own line, and update does not write over another", () => inRepository(async ({ root, at, read, failing }) => {
  init(root, undefined);
  assert.equal(read("docaxioms/.gitattributes"), ATTRIBUTES);
  writeFileSync(at("docaxioms/.gitattributes"), "* export-ignore\n");
  assert.deepEqual(await failing(), ["core-attributes docaxioms/.gitattributes"]);
  assert.throws(() => update(root, undefined), /\.gitattributes/);
  assert.equal(read("docaxioms/.gitattributes"), "* export-ignore\n");
}));

const PROFILE = {
  entries: ["README.md"],
  research: { dir: "research", items: "plan.md" },
  history: { dir: "old", banner: "OUT OF DATE", erratum: "## Erratum ", base: "main" },
};

test("history compares a CRLF file with its LF record as the same, and still sees a change", () => inRepository(async ({ put, commit, failing }) => {
  const record = "# Old\n\n> OUT OF DATE\n\nText [a](../README.md).\n\n";
  put("README.md", "# p\n"); put("plan.md", "# Plan\n"); put("old/o.md", record);
  commit();
  put("old/o.md", crlf(record));
  assert.deepEqual(await failing(PROFILE), []);
  put("old/o.md", crlf(`${record}## Erratum 2026-11-28\n\nx\n`));
  assert.deepEqual(await failing(PROFILE), []);
  put("old/o.md", crlf(record.replace("Text", "Other")));
  assert.deepEqual(await failing(PROFILE), ["history-changed old/o.md"]);
}));

test("CRLF changes no size and no research status", () => inRepository(async ({ root, put, failing }) => {
  const card = "# Now\n\nx\n";
  put("README.md", "# p\n"); put("NOW.md", crlf(card)); put("plan.md", crlf("# Plan\n\n[r](research/r.md)\n")); put("research/r.md", crlf("# R\n\nStatus: open (r)\n"));
  const profile = { ...PROFILE, card: { file: "NOW.md", maxChars: card.length }, budgets: [{ files: "NOW.md", maxChars: card.length }] };
  assert.deepEqual(await failing(profile), []);
  assert.equal(gardenManifest(root, profile).stageCard.chars, card.length);
}));

test("docaxioms itself checks out its core and templates with LF", () => {
  const root = new URL("../", import.meta.url);
  assert.match(readFileSync(new URL(".gitattributes", root), "utf8"), /^\* text=auto eol=lf$/m);
  for (const folder of ["core/", "templates/", "templates/docs/", "templates/docs/history/"]) {
    for (const entry of readdirSync(new URL(folder, root), { withFileTypes: true })) {
      if (entry.isFile()) assert.ok(!readFileSync(new URL(`${folder}${entry.name}`, root)).includes(13), `${folder}${entry.name}`);
    }
  }
});

test("a docaxioms whose own core has CRLF puts nothing in a project", () => inRepository(async ({ base, root, at }) => {
  const pkg = join(base, "pkg");
  for (const part of ["src", "core", "templates", "package.json"]) cpSync(new URL(`../${part}`, import.meta.url), join(pkg, part), { recursive: true });
  symlinkSync(fileURLToPath(new URL("../node_modules", import.meta.url)), join(pkg, "node_modules"));
  init(root, undefined);
  const before = readFileSync(at("docaxioms/GUIDE.md"));
  writeFileSync(join(pkg, "core/GUIDE.md"), crlf(readFileSync(join(pkg, "core/GUIDE.md"), "utf8")));
  const other = await import(pathToFileURL(join(pkg, "src/manage.mjs")).href);
  assert.throws(() => other.update(root, undefined), /CRLF/);
  assert.deepEqual(readFileSync(at("docaxioms/GUIDE.md")), before);
  const empty = join(base, "empty");
  mkdirSync(empty);
  assert.throws(() => other.init(empty, undefined), /CRLF/);
  assert.deepEqual(readdirSync(empty), []);
}));

test("update writes through no symbolic link", { skip: process.platform === "win32" }, () => inRepository(async ({ base, root, at, read }) => {
  init(root, undefined);
  const outside = join(base, "outside");
  renameSync(at("docaxioms"), outside);
  rmSync(join(outside, ".gitattributes"));
  symlinkSync(outside, at("docaxioms"));
  const profile = read("docaxioms.json");
  assert.throws(() => update(root, undefined), /symbolic link/);
  assert.equal(existsSync(join(outside, ".gitattributes")), false);
  assert.equal(read("docaxioms.json"), profile);
}));

test("a .gitattributes in the core folder that is not a file of its own fails the check", { skip: process.platform === "win32" }, () => inRepository(async ({ at, root, failing }) => {
  init(root, undefined);
  rmSync(at("docaxioms/.gitattributes"));
  symlinkSync("../../elsewhere", at("docaxioms/.gitattributes"));
  assert.deepEqual(await failing(), ["core-attributes docaxioms/.gitattributes"]);
}));

test("update finishes with a read-only .gitattributes, whether it must be rewritten or not", () => inRepository(async ({ at, root, read, failing }) => {
  init(root, undefined);
  toCrlf(at);
  chmodSync(at("docaxioms/.gitattributes"), 0o444);
  update(root, undefined);
  assert.deepEqual(await failing(), []);
  chmodSync(at("docaxioms/.gitattributes"), 0o644);
  writeFileSync(at("docaxioms/.gitattributes"), crlf(ATTRIBUTES));
  chmodSync(at("docaxioms/.gitattributes"), 0o444);
  update(root, undefined);
  assert.equal(read("docaxioms/.gitattributes"), ATTRIBUTES);
}));

test("a core folder that leads outside is reported, not looked into", { skip: process.platform === "win32" }, () => inRepository(async ({ base, root, at, profile }) => {
  init(root, undefined);
  const outside = join(base, "outside");
  renameSync(at("docaxioms"), outside);
  symlinkSync(outside, at("docaxioms"));
  const core = (await check(root, profile())).find((result) => result.name.startsWith("core files"));
  assert.deepEqual(core.errors, []);
  assert.ok(core.findings.length);
}));

test("update reads no symbolic link where a file the core no longer has was", { skip: process.platform === "win32" }, () => inRepository(async ({ at, root, profile, put }) => {
  init(root, undefined);
  const pinned = profile();
  pinned.core.files["OLD.md"] = createHash("sha256").update("old\n").digest("hex");
  put("docaxioms.json", JSON.stringify(pinned));
  symlinkSync("../../nowhere", at("docaxioms/OLD.md"));
  assert.throws(() => update(root, undefined), /symbolic link/);
}));
