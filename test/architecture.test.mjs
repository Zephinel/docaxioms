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

const REGEX_PREV_KEYWORDS = new Set([
  "return", "case", "throw", "typeof", "void", "delete", "in", "instanceof", "of", "new", "yield", "await", "else", "do",
]);

function canStartRegex(prev) {
  if (!prev) return true;
  if (prev.type === "ident") return REGEX_PREV_KEYWORDS.has(prev.value);
  if (prev.type === "punct") return prev.value !== ")" && prev.value !== "]" && prev.value !== "++" && prev.value !== "--";
  return false;
}

/**
 * Single-pass JS tokenizer that strips comments, masks non-specifier template/string bodies,
 * and tracks brace depth so static import/re-export specifiers are parsed without false edges.
 */
function tokenize(source) {
  const tokens = [];
  let i = 0;
  let braceDepth = 0;
  const templateBraceStack = [];

  const emit = (token) => {
    tokens.push(token);
    return token;
  };

  const scanTemplateChunk = (start) => {
    let pos = start;
    while (pos < source.length) {
      const ch = source[pos];
      if (ch === "\\") {
        pos += 2;
        continue;
      }
      if (ch === "`") {
        emit({ type: "template", depth: braceDepth });
        return pos + 1;
      }
      if (ch === "$" && source[pos + 1] === "{") {
        emit({ type: "template", depth: braceDepth });
        emit({ type: "punct", value: "{", depth: braceDepth });
        templateBraceStack.push(braceDepth);
        braceDepth += 1;
        return pos + 2;
      }
      pos += 1;
    }
    emit({ type: "template", depth: braceDepth });
    return pos;
  };

  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === "/" && source[i + 1] === "/") {
      i += 2;
      while (i < source.length && source[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && source[i + 1] === "*") {
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      let pos = i + 1;
      let value = "";
      while (pos < source.length && source[pos] !== quote && source[pos] !== "\n") {
        if (source[pos] === "\\") {
          if (pos + 1 < source.length) value += source[pos + 1];
          pos += 2;
        } else {
          value += source[pos];
          pos += 1;
        }
      }
      emit({ type: "string", value, depth: braceDepth });
      i = pos < source.length && source[pos] === quote ? pos + 1 : pos;
      continue;
    }
    if (ch === "`") {
      i = scanTemplateChunk(i + 1);
      continue;
    }
    if (ch === "/" && canStartRegex(tokens[tokens.length - 1])) {
      let pos = i + 1;
      let inClass = false;
      while (pos < source.length && source[pos] !== "\n") {
        if (source[pos] === "\\") {
          pos += 2;
          continue;
        }
        if (source[pos] === "[") inClass = true;
        else if (source[pos] === "]") inClass = false;
        else if (source[pos] === "/" && !inClass) {
          pos += 1;
          while (pos < source.length && /[a-z]/i.test(source[pos])) pos += 1;
          break;
        }
        pos += 1;
      }
      emit({ type: "regex", depth: braceDepth });
      i = pos;
      continue;
    }
    if (ch === "{") {
      emit({ type: "punct", value: "{", depth: braceDepth });
      braceDepth += 1;
      i += 1;
      continue;
    }
    if (ch === "}") {
      braceDepth = Math.max(0, braceDepth - 1);
      emit({ type: "punct", value: "}", depth: braceDepth });
      if (templateBraceStack.length > 0 && templateBraceStack[templateBraceStack.length - 1] === braceDepth) {
        templateBraceStack.pop();
        i = scanTemplateChunk(i + 1);
        continue;
      }
      i += 1;
      continue;
    }
    if ((ch === "+" && source[i + 1] === "+") || (ch === "-" && source[i + 1] === "-")) {
      emit({ type: "punct", value: ch + ch, depth: braceDepth });
      i += 2;
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let pos = i + 1;
      while (pos < source.length && /[A-Za-z0-9_$]/.test(source[pos])) pos += 1;
      emit({ type: "ident", value: source.slice(i, pos), depth: braceDepth });
      i = pos;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let pos = i + 1;
      while (pos < source.length && /[0-9A-Za-z_.]/.test(source[pos])) pos += 1;
      emit({ type: "number", depth: braceDepth });
      i = pos;
      continue;
    }
    emit({ type: "punct", value: ch, depth: braceDepth });
    i += 1;
  }
  return tokens;
}

/** Relative static import and re-export specifiers of `file`, resolved to repo-relative POSIX paths. */
function relativeImports(file, source) {
  const tokens = tokenize(source);
  const folder = posix.dirname(file);
  const targets = new Set();
  const addSpec = (spec) => {
    if (spec.startsWith("./") || spec.startsWith("../")) {
      targets.add(posix.normalize(posix.join(folder, spec)));
    }
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok.depth !== 0 || tok.type !== "ident") continue;
    const prev = tokens[i - 1];
    if (prev?.type === "punct" && prev.value === ".") continue;

    if (tok.value === "import") {
      const next = tokens[i + 1];
      if (!next) continue;
      if (next.type === "punct" && (next.value === "(" || next.value === ".")) continue;
      if (next.type === "string") {
        addSpec(next.value);
        i += 1;
        continue;
      }
      let j = i + 1;
      while (j < tokens.length) {
        const cur = tokens[j];
        if (cur.depth === 0 && cur.type === "punct" && cur.value === ";") break;
        if (cur.depth === 0 && cur.type === "ident" && cur.value === "from" && tokens[j + 1]?.type === "string") {
          addSpec(tokens[j + 1].value);
          i = j + 1;
          break;
        }
        j += 1;
      }
      continue;
    }

    if (tok.value === "export") {
      const next = tokens[i + 1];
      if (!next) continue;
      if (next.type === "punct" && next.value === "*") {
        let j = i + 2;
        if (tokens[j]?.type === "ident" && tokens[j].value === "as") j += 2;
        if (tokens[j]?.type === "ident" && tokens[j].value === "from" && tokens[j + 1]?.type === "string") {
          addSpec(tokens[j + 1].value);
          i = j + 1;
        }
      } else if (next.type === "punct" && next.value === "{") {
        let j = i + 2;
        while (j < tokens.length && !(tokens[j].depth === 0 && tokens[j].type === "punct" && tokens[j].value === "}")) {
          j += 1;
        }
        if (tokens[j + 1]?.type === "ident" && tokens[j + 1].value === "from" && tokens[j + 2]?.type === "string") {
          addSpec(tokens[j + 2].value);
          i = j + 2;
        }
      }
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

test("relativeImports detects whitespace-omitted static specifiers and ignores string/template literals", () => {
  const compact = [
    'import"./a.mjs";',
    'import{x}from"./b.mjs";',
    'import*as c from"./c.mjs";',
    'export*from"./d.mjs";',
    'export{y}from"./e.mjs";',
    'const re = /\'/g;',
    'const tpl = `\nimport "./fake.mjs";\nexport * from "./fake2.mjs";\n`;',
    'const str = ";import \'./fake3.mjs\';";',
    '// import "./fake4.mjs";',
    '/* export * from "./fake5.mjs"; */',
    'import("./dynamic.mjs");',
  ].join("\n");
  assert.deepEqual(relativeImports("src/sample.mjs", compact), [
    "src/a.mjs",
    "src/b.mjs",
    "src/c.mjs",
    "src/d.mjs",
    "src/e.mjs",
  ]);
});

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
