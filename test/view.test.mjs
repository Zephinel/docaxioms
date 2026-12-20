import assert from "node:assert/strict";
import test from "node:test";
import { inspect, inspectPin, parsePinComment } from "../src/pins.mjs";
import { documentView } from "../src/view.mjs";

function view(contents) {
  const all = Object.keys(contents);
  const isFile = (file) => Object.hasOwn(contents, file);
  const isFolder = (dir) => all.some((file) => file.startsWith(`${dir}/`));
  return documentView({
    all, read: (file) => contents[file], inside: () => true,
    has: (file) => isFile(file) || isFolder(file), isFile, isFolder,
  }, { history: { dir: "old" }, core: { dir: "core" } });
}

const source = "[Read](b.md#title)\n\n<!-- pin: b.md#title -->";
const target = "# Title\n\nBody";

test("links, anchors, document classes and pins need only the files in memory", () => {
  const p = view({ "a.md": source, "b.md": target, "old/a.md": source, "core/a.md": source });
  assert.deepEqual(p.currentDocs, ["a.md", "b.md"]);
  assert.ok(p.inHistory("old/a.md") && p.inCore("core/a.md"));
  const [link] = p.links("a.md");
  assert.equal(link.path, "b.md");
  assert.notEqual(p.place(link.path, link.anchor), undefined);
  const pin = parsePinComment(p.markdown("a.md").htmlComments[0]);
  assert.equal(inspectPin(p, "a.md", pin).status, "unpinned");
});

test("editing a document and moving its target leaves the first view intact", () => {
  const before = view({ "a.md": source, "b.md": target });
  const md = before.markdown("a.md");
  const after = view({ "a.md": source.replaceAll("b.md", "old/b.md"), "old/b.md": target });
  assert.equal(after.links("a.md")[0].path, "old/b.md");
  assert.equal(inspect(after, ["a.md"])[0].status, "not-current");
  assert.equal(before.markdown("a.md"), md);
  assert.equal(inspect(before, ["a.md"])[0].status, "unpinned");
});
