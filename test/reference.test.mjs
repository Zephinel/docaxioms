// docs/checks.md and docs/commands.md name what the code has: each check with its level, each command with its usage.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { visit } from "unist-util-visit";
import { check } from "../src/check.mjs";
import { onboardingPrompt } from "../src/manage.mjs";
import { project, resolveTarget } from "../src/project.mjs";
import { isAddress, parseMarkdown } from "../src/markdown.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("docs/checks.md lists every check of docaxioms with its level", async () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-"));
  try {
    const levels = async (autonomy) => new Map((await check(root, { autonomy })).map(({ name, level }) => [name, level]));
    const [direct, balanced] = [await levels("direct"), await levels("balanced")];
    const now = [...direct].map(([name, level]) => `${name}: ${level === balanced.get(name) ? level : `${level} / ${balanced.get(name)}`}`);
    const listed = [...read("docs/checks.md").matchAll(/^\| (.+?) \| (gate|aid|aid \/ gate) \| /gm)].map(([, name, level]) => `${name.replaceAll("\\", "")}: ${level}`);
    assert.deepEqual(listed.sort(), now.sort());
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("docs/commands.md shows the usage of every command, and README.md names each one", () => {
  const usage = execFileSync(process.execPath, [fileURLToPath(new URL("../bin/docaxioms.mjs", import.meta.url)), "--help"], { encoding: "utf8" });
  const plain = (line) => line.trim().replace(/ {2,}for an agent's hook.*$/, "").replace(/\s+/g, " ");
  const lines = usage.split("\n").filter((line) => /^ {2}docaxioms /.test(line)).map(plain);
  const shown = read("docs/commands.md").split("\n").filter((line) => /^docaxioms /.test(line)).map(plain);
  assert.deepEqual(shown.sort(), lines.sort());
  const table = read("README.md").split("\n## Commands\n")[1].split("\n## ")[0];
  const named = [...table.matchAll(/^\| (.+?) \|/gm)].flatMap(([, cell]) => [...cell.matchAll(/`([a-z]+)`/g)].map(([, name]) => name));
  assert.deepEqual(named.sort(), [...new Set(lines.map((line) => line.split(" ")[1]))].sort());
});

const countTableCells = (line) => {
  let trimmed = line.trim().replace(/^>\s*/, "");
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|") && !/(^|[^\\])(\\\\)*\\\|$/.test(trimmed)) trimmed = trimmed.slice(0, -1);
  let cells = 1;
  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] === "\\") { i += 1; continue; }
    if (trimmed[i] === "|") cells += 1;
  }
  return cells;
};

test("shipped Markdown files link only to packaged files, have valid GFM tables, and README.md stays registry-portable", () => {
  const packOut = execFileSync(
    "npm",
    ["pack", "--dry-run", "--ignore-scripts", "--offline", "--logs-max=0", "--json"],
    { cwd: ROOT, encoding: "utf8" },
  );
  const packed = JSON.parse(packOut)[0].files.map((f) => f.path);
  const shipped = new Set(packed);
  const shippedDirs = new Set();
  for (const file of packed) {
    const parts = file.split("/");
    for (let i = 1; i < parts.length; i += 1) shippedDirs.add(parts.slice(0, i).join("/"));
  }

  for (const forbidden of [
    "AGENTS.md",
    "CONTRIBUTING.md",
    "docs/index.md",
    "docs/README.md",
    "docs/decisions.md",
    "docs/design.md",
    "docs/log.md",
  ]) {
    assert.equal(shipped.has(forbidden), false, `${forbidden} must not be published in the npm tarball`);
  }

  const markdownDocs = [...shipped].filter((file) => file.endsWith(".md") && !file.startsWith("templates/"));
  const broken = [];
  const badTables = [];
  for (const file of markdownDocs) {
    const content = read(file);
    const lines = content.split(/\r?\n/);
    const md = parseMarkdown(content);
    for (const { url, line } of [...md.linkSites(), ...md.htmlLinkSites()]) {
      if (!url || url.startsWith("#") || isAddress(url)) continue;
      const [rawPath] = url.split("#");
      const [cleanPath] = rawPath.split("?");
      if (!cleanPath) continue;
      const { path, outside } = resolveTarget(file, cleanPath);
      if (outside || (!shipped.has(path) && !shippedDirs.has(path))) {
        broken.push(`${file}:${line}: ${url} -> ${path} is not in npm pack output`);
      }
    }
    visit(md.tree, "table", (node) => {
      const startLine = node.position?.start?.line;
      const endLine = node.position?.end?.line;
      if (!startLine || !endLine) return;
      const headerCells = countTableCells(lines[startLine - 1]);
      for (let lineNo = startLine + 1; lineNo <= endLine; lineNo += 1) {
        const cells = countTableCells(lines[lineNo - 1]);
        if (cells > headerCells) {
          badTables.push(`${file}:${lineNo}: GFM table row has ${cells} cells (header has ${headerCells}); escape literal "|" as "\\|"`);
        }
      }
    });
  }
  assert.deepEqual(broken, []);
  assert.deepEqual(badTables, []);

  const readme = read("README.md");
  assert.doesNotMatch(readme, /^>\s*\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/m, "README.md must not use GitHub-only alerts");
  assert.doesNotMatch(readme, /\/Users\/|C:\\Users\\|\/home\//, "README.md must not contain personal host paths");

  for (const proseDoc of [
    "README.md",
    "CONTRIBUTING.md",
    "docs/checks.md",
    "docs/commands.md",
    "docs/concepts.md",
    "docs/onboarding.md",
    "docs/index.md",
    "docs/design.md",
  ]) {
    assert.doesNotMatch(read(proseDoc), /\u2014/, `${proseDoc} must not contain em-dashes (U+2014)`);
  }
});

test("README.md coding-agent prompt matches onboardingPrompt() word-for-word", () => {
  const startSection = read("README.md").split("\n## Start\n")[1].split("\n## ")[0];
  const match = /```text\n([\s\S]*?)\n```/.exec(startSection);
  assert.ok(match, "README.md ## Start must contain a ```text agent prompt block");
  assert.equal(match[1], onboardingPrompt());
});

test("every project member documented in docs/checks.md exists on project()", () => {
  const section = read("docs/checks.md").split("Common fields and helpers on `project`:")[1];
  assert.ok(section, "docs/checks.md documents project members");
  const members = [...section.matchAll(/^\| (.+?) \|/gm)]
    .slice(1)
    .flatMap(([, cell]) => [...cell.matchAll(/`([a-zA-Z0-9_]+)(\([^)]*\))?`/g)].map(([, name, args]) => ({ name, fn: Boolean(args) })));
  assert.ok(members.length > 0);
  const root = mkdtempSync(join(tmpdir(), "docaxioms-"));
  try {
    const p = project(root, {});
    for (const { name, fn } of members) {
      assert.ok(Object.hasOwn(p, name), `project.${name} is documented in docs/checks.md but missing on project()`);
      if (fn) assert.equal(typeof p[name], "function", `project.${name}() must be a function`);
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});
