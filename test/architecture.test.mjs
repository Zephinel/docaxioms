// Module architecture of src/: a directed acyclic import graph where every module loads on its own.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { posix, relative, resolve, sep } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = resolve(ROOT, "src");

function mjsFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) mjsFiles(full, out);
    else if (entry.isFile() && entry.name.endsWith(".mjs")) out.push(relative(ROOT, full).split(sep).join("/"));
  }
  return out.sort();
}

/** Source text with line and block comments stripped while keeping strings intact. */
function stripComments(source) {
  return source.replace(
    /("(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`)|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
    (whole, quoted) => quoted ?? " ",
  );
}

/** Relative static import and re-export specifiers of `file`, resolved to repo-relative POSIX paths. */
function relativeImports(file, source) {
  const clean = stripComments(source);
  const patterns = [
    /(?:^|[;\n])[ \t]*import\s+(?:[\w$*\s,{}]+\s+from\s+)?(["'])(\.\.?\/[^"']+)\1/g,
    /(?:^|[;\n])[ \t]*export\s+(?:\*(?:\s+as\s+[\w$]+)?|\{[\w$*\s,]+\})\s+from\s+(["'])(\.\.?\/[^"']+)\1/g,
  ];
  const folder = posix.dirname(file);
  const targets = new Set();
  for (const pattern of patterns) {
    for (const match of clean.matchAll(pattern)) {
      targets.add(posix.normalize(posix.join(folder, match[2])));
    }
  }
  return [...targets].sort();
}

/** Strongly connected components that form a cycle (more than one node, or a self-loop). */
function findCycles(graph) {
  const seen = new Map();
  const stack = [];
  const active = new Set();
  const cycles = [];

  function visit(node) {
    const state = { index: seen.size, low: seen.size };
    seen.set(node, state);
    stack.push(node);
    active.add(node);
    const edges = graph.get(node) ?? [];
    for (const next of edges) {
      if (!graph.has(next)) continue;
      if (!seen.has(next)) {
        visit(next);
        state.low = Math.min(state.low, seen.get(next).low);
      } else if (active.has(next)) {
        state.low = Math.min(state.low, seen.get(next).index);
      }
    }
    if (state.low !== state.index) return;
    const members = [];
    let member;
    do {
      member = stack.pop();
      active.delete(member);
      members.push(member);
    } while (member !== node);
    if (members.length > 1 || edges.includes(node)) cycles.push(members.sort());
  }

  for (const node of graph.keys()) if (!seen.has(node)) visit(node);
  return cycles;
}

test("static imports and re-exports across src/ and src/agent-hooks/ form zero cycles", () => {
  // Sanity-check the cycle detector on both a multi-node loop and a self-loop.
  assert.deepEqual(
    findCycles(new Map([["a", ["b"]], ["b", ["c"]], ["c", ["a"]], ["d", ["d"]], ["e", ["a"]]])),
    [["a", "b", "c"], ["d"]],
  );

  const files = mjsFiles(SRC);
  assert.ok(files.includes("src/project.mjs"));
  assert.ok(files.includes("src/steps.mjs"));
  assert.ok(files.includes("src/floors.mjs"));
  assert.ok(files.includes("src/agent-hooks/dsh.mjs"));

  const graph = new Map(files.map((file) => [file, relativeImports(file, readFileSync(resolve(ROOT, file), "utf8"))]));
  // Verify the scanner sees real multi-line and single-line edges in the layered graph.
  assert.ok(graph.get("src/check.mjs").includes("src/floors.mjs"));
  assert.ok(graph.get("src/floors.mjs").includes("src/project.mjs"));
  assert.ok(graph.get("src/floors.mjs").includes("src/authority.mjs"));
  assert.ok(graph.get("src/onboard.mjs").includes("src/steps.mjs"));
  assert.deepEqual(graph.get("src/project.mjs").filter((target) => [
    "src/authority.mjs", "src/check.mjs", "src/floors.mjs", "src/garden.mjs", "src/governance.mjs",
    "src/manage.mjs", "src/onboard.mjs", "src/relaxations.mjs", "src/steps.mjs",
  ].includes(target)), []);
  assert.deepEqual(graph.get("src/steps.mjs").filter((target) => ["src/check.mjs", "src/onboard.mjs"].includes(target)), []);

  assert.deepEqual(findCycles(graph), []);
});

test("every .mjs module in src/ initializes cleanly when imported standalone as the entry point", async () => {
  const files = mjsFiles(SRC);
  await Promise.all(files.map(async (file) => {
    const url = pathToFileURL(resolve(ROOT, file)).href;
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      ["--no-warnings", "--input-type=module", "-e", "await import(process.argv[1]);", url],
      { cwd: ROOT, timeout: 15_000 },
    );
    assert.equal(stdout, "", `${file}: unexpected stdout`);
    assert.equal(stderr, "", `${file}: unexpected stderr`);
  }));
});

test("src/index.mjs preserves the exact public export surface", async () => {
  const api = await import("../src/index.mjs");
  assert.deepEqual(Object.keys(api).sort(), [
    "check",
    "decisionRows",
    "descriptionDocs",
    "extractLinkTargets",
    "findRelocatedWindows",
    "formatPinComment",
    "gardenManifest",
    "hashSourceSlice",
    "impact",
    "init",
    "inspectPins",
    "onboard",
    "packageVersion",
    "parseMarkdown",
    "parsePinComment",
    "project",
    "source",
    "start",
    "syncPins",
    "update",
    "verifyPins",
    "withoutFences",
  ]);
});
