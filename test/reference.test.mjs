// docs/checks.md and docs/commands.md name what the code has: each check with its level, each command with its usage.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { check } from "../src/check.mjs";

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
