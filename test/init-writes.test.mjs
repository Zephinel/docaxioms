// The writing done by init: it overwrites nothing, undoes only what it did, and loses nothing someone else wrote.
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { allOrNothing } from "../src/manage.mjs";

const inFolder = (name, run) => test(name, () => {
  const root = mkdtempSync(join(tmpdir(), "docaxioms-writes-"));
  const at = (file) => join(root, file);
  try {
    run({ root, at, read: (file) => readFileSync(at(file), "utf8") });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
const fail = () => { throw new Error("stopped"); };

inFolder("a move takes the file itself to a free name, and undoing it brings it back", ({ root, at, read }) => {
  writeFileSync(at("a.md"), "mine\n", { mode: 0o600 });
  writeFileSync(at("taken.md"), "theirs\n");
  assert.throws(() => allOrNothing(root, (change) => change.move("a.md", "taken.md")), /EEXIST/);
  assert.equal(read("taken.md"), "theirs\n");
  const { ino, mode } = statSync(at("a.md"));
  assert.throws(() => allOrNothing(root, (change) => {
    change.move("a.md", "b.md");
    // What is saved to the file after the move is still in it.
    writeFileSync(at("b.md"), "saved later\n");
    fail();
  }), /^Error: stopped$/);
  assert.deepEqual(readdirSync(root).sort(), ["a.md", "taken.md"]);
  assert.deepEqual([statSync(at("a.md")).ino, statSync(at("a.md")).mode, read("a.md")], [ino, mode, "saved later\n"]);
});

inFolder("undoing leaves what someone else wrote, and says what it left", ({ root, at, read }) => {
  writeFileSync(at("a.md"), "mine\n");
  assert.throws(() => allOrNothing(root, (change) => {
    change.own("core");
    change.create("core/GUIDE.md", "made\n");
    change.move("a.md", "a.project.md");
    change.create("a.md", "template\n");
    change.create("new.json", "{}\n");
    writeFileSync(at("core/theirs.txt"), "theirs\n");
    writeFileSync(at("a.md"), "edited by someone\n");
    fail();
  }), /stopped; not everything could be undone:/);
  assert.deepEqual(readdirSync(join(root, "core")), ["theirs.txt"]);
  assert.equal(read("a.md"), "edited by someone\n");
  // The original could not go back to its name, so it stays where it was moved.
  assert.equal(read("a.project.md"), "mine\n");
  assert.equal(existsSync(at("new.json")), false);
});

inFolder("a file that could not be written whole is removed", ({ root }) => {
  assert.throws(() => allOrNothing(root, (change) => change.create("half.md", 42)), /data|argument/);
  assert.deepEqual(readdirSync(root), []);
});

inFolder("a rewrite is refused when the file changed, and is undone with the rest", ({ root, at, read }) => {
  writeFileSync(at("a.md"), "one\n");
  if (process.platform !== "win32") chmodSync(at("a.md"), 0o400);
  const before = statSync(at("a.md")).mode;
  assert.throws(() => allOrNothing(root, (change) => change.rewrite("a.md", Buffer.from("zero\n"), Buffer.from("two\n"))), /a\.md changed while/);
  assert.equal(read("a.md"), "one\n");
  assert.throws(() => allOrNothing(root, (change) => {
    change.rewrite("a.md", Buffer.from("one\n"), Buffer.from("two\n"));
    assert.equal(read("a.md"), "two\n");
    assert.equal(statSync(at("a.md")).mode, before);
    fail();
  }), /stopped/);
  assert.deepEqual([read("a.md"), statSync(at("a.md")).mode, readdirSync(root)], ["one\n", before, ["a.md"]]);
  if (process.platform !== "win32") chmodSync(at("a.md"), 0o600);
  assert.throws(() => allOrNothing(root, (change) => {
    change.rewrite("a.md", Buffer.from("one\n"), Buffer.from("two\n"));
    writeFileSync(at("a.md"), "theirs\n");
    fail();
  }), /a\.md was changed, so its links stay as rewritten/);
  assert.deepEqual([read("a.md"), readdirSync(root)], ["theirs\n", ["a.md"]]);
});

inFolder("a folder that is to be this run's own must not be there", ({ root, at }) => {
  mkdirSync(at("spec/core"), { recursive: true });
  assert.throws(() => allOrNothing(root, (change) => change.own("spec/core")), /EEXIST/);
  assert.equal(existsSync(at("spec/core")), true);
});
