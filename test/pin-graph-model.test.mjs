// pinGraph against a small model of what it must say, for every way to fill the layouts below with pins. All in memory.
// The model reads what is written here about each layout, not offsets, and works from which pin leads to which through
// any number of others. It has no component search and no order of its own, so the two share no way to be wrong.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseMarkdown } from "../src/markdown.mjs";
import { location, pinGraph } from "../src/pin-graph.mjs";
import { parsePinComment } from "../src/pins.mjs";

// `@name` in a file is a place for one pin. `places` says what is around it: its sections, the nearest last, and its
// block. `targets` says what each anchor names: a section, or a block and the section that directly holds it.
const LAYOUTS = [
  {
    name: "a block and a subsection in one section, and another document",
    files: {
      "a.md": '# A\n\n<a id="note">Note.</a> @note\n\n@a\n\n## Sub\n\n@sub',
      "b.md": "# B\n\n@b",
    },
    places: {
      note: { file: "a.md", sections: ["a"], block: "note" },
      a: { file: "a.md", sections: ["a"] },
      sub: { file: "a.md", sections: ["a", "sub"] },
      b: { file: "b.md", sections: ["b"] },
    },
    targets: {
      a: { path: "a.md", section: "a" },
      note: { path: "a.md", section: "a", block: "note" },
      sub: { path: "a.md", section: "sub" },
      b: { path: "b.md", section: "b" },
    },
  },
  {
    name: "a block before the first heading, a block in a subsection, and an anchor that names a heading",
    files: {
      "c.md": '<a name="lead">Lead.</a> @lead\n\n@top\n\n# C\n\n<a id="alias"></a>\n\n## D\n\n- <a id="item">Item.</a> @item\n\n@d',
    },
    places: {
      lead: { file: "c.md", sections: [], block: "lead" },
      top: { file: "c.md", sections: [] },
      item: { file: "c.md", sections: ["c", "d"], block: "item" },
      d: { file: "c.md", sections: ["c", "d"] },
    },
    targets: {
      lead: { path: "c.md", section: undefined, block: "lead" },
      c: { path: "c.md", section: "c" },
      alias: { path: "c.md", section: "d" },
      item: { path: "c.md", section: "d", block: "item" },
    },
  },
].map((layout) => {
  const documents = Object.fromEntries(Object.entries(layout.files).map(([file, text]) => [file, parseMarkdown(text.replace(/@(\w+)/g, "<!-- pin: $1 -->"))]));
  const at = new Map(Object.values(documents).flatMap((md) => md.htmlComments.map(parsePinComment)).map((pin) => [pin.rawPath, pin]));
  assert.deepEqual([...at.keys()].sort(), Object.keys(layout.places).sort());
  return { ...layout, p: { markdown: (file) => documents[file] }, at };
});

/** Whether `target` depends on the pin in `place`, which itself leads to `own`. */
function covers(target, place, own) {
  if (target?.path !== place.file) return false;
  if (!target.block) return place.sections.includes(target.section);
  if (place.block === target.block) return true;
  // The prose around a block counts too, but not its pins to that same prose: these would make the block wait for itself.
  return place.sections.at(-1) === target.section && !(own?.path === target.path && own.section === target.section);
}

/** What does not depend on a status: for each pin, the pins in its cycle, those above it outside the cycle, and its level. */
function shape(pins) {
  const leads = pins.map((one) => pins.map((other) => covers(one.target, other.place, other.target)));
  for (const via of pins.keys()) for (const from of pins.keys()) for (const to of pins.keys()) leads[from][to] ||= leads[from][via] && leads[via][to];
  const together = (one, other) => one === other || (leads[one][other] && leads[other][one]);
  const above = pins.map((_, one) => [...pins.keys()].filter((other) => leads[one][other] && !together(one, other)));
  const level = (one) => Math.max(0, ...above[one].map((other) => level(other) + 1));
  return pins.map((_, one) => ({
    cycle: leads[one][one], members: [...pins.keys()].filter((other) => together(one, other)), above: above[one], level: level(one),
  }));
}

/** A pin waits for each open pin above it that has no open pin above itself. */
function waits(shapes, open) {
  return shapes.map(({ above }) => above.filter((one) => open[one] && !shapes[one].above.some((other) => open[other])));
}

/** Every choice of one of `options` for each of `length` places. */
function* choices(options, length) {
  if (!length) { yield []; return; }
  for (const rest of choices(options, length - 1)) for (const one of options) yield [...rest, one];
}

/** Every way to fill a layout: each place empty, with a pin to code, or with a pin to one of the targets. */
function* arrangements(layout) {
  const names = Object.keys(layout.places);
  for (const chosen of choices([null, "code", ...Object.keys(layout.targets)], names.length)) {
    yield names.flatMap((name, index) => (chosen[index] === null ? []
      : [{ name, anchor: chosen[index], place: layout.places[name], target: layout.targets[chosen[index]] }]));
  }
}

// A pin to code, or to a passage that is not there, leads to no document.
function record(layout, { name, anchor, place, target }, state, index) {
  const { line, start } = layout.at.get(name);
  const status = state === "ok" ? "ok" : !target ? "missing" : index % 2 ? "unpinned" : "changed";
  if (!target) return { file: place.file, pin: { line, start }, status };
  // A pin this command relocates keeps its old name and leads to the new one.
  if (state === "planned" && status === "changed") return { file: place.file, pin: { line, start, anchor: "gone" }, path: target.path, movedTo: anchor, status: "moved" };
  return { file: place.file, pin: { line, start, anchor }, path: target.path, status };
}

const text = (list) => list.map(location).sort().join(" ");

/** What `graph` says of the pin `one` that the model does not, or undefined. */
function difference(graph, records, shapes, expected, one) {
  const { members, cycle, level, waits: waiting } = graph.component.get(records[one]);
  const now = [text(members), cycle, level, waiting.join(" ")];
  const { members: together, cycle: round, level: deep } = shapes[one];
  const wanted = [text(together.map((other) => records[other])), round, deep, text(expected[one].map((other) => records[other]))];
  return now.every((value, index) => value === wanted[index]) ? undefined : { now, wanted };
}

const STATES = ["ok", "open", "planned"];

/** Compares `build` with the model on every arrangement in every state. Returns how many it read, and the first difference. */
function whole(build) {
  let read = 0;
  for (const layout of LAYOUTS) {
    for (const pins of arrangements(layout)) {
      const shapes = shape(pins);
      const cycles = new Set(shapes.filter((one) => one.cycle).map((one) => one.members.join())).size;
      for (const states of choices(STATES, pins.length)) {
        read += 1;
        const records = pins.map((one, index) => record(layout, one, states[index], index));
        const graph = build(layout.p, records, new Set(records.filter((_, index) => states[index] === "planned")));
        const expected = waits(shapes, states.map((state) => state === "open"));
        const wrong = pins.map((_, one) => difference(graph, records, shapes, expected, one)).find(Boolean)
          ?? (graph.cycles.findings.length === cycles ? undefined : { now: graph.cycles.findings, wanted: cycles });
        if (wrong) return { read, wrong: { layout: layout.name, pins: pins.map(({ name, anchor }, index) => `${name} -> ${anchor} (${states[index]})`), ...wrong } };
      }
    }
  }
  return { read };
}

/**
 * The same from one pin, as a command that names it does: the rest is read on the way. What it says of each pin it read
 * is what the whole graph says, and it reads the pins above the named one and no other, each once.
 */
function scoped(build) {
  let read = 0;
  for (const layout of LAYOUTS) {
    for (const pins of arrangements(layout)) {
      if (!pins.length || pins.length > 3) continue;
      const shapes = shape(pins);
      for (const states of choices(["ok", "open"], pins.length)) {
        const expected = waits(shapes, states.map((state) => state === "open"));
        for (const from of pins.keys()) {
          read += 1;
          const inspected = [];
          const records = pins.map((one, index) => {
            const { status, path, ...rest } = record(layout, one, states[index], index);
            if (index === from) return { ...rest, path, status };
            // Before it is read, only a pin into its own document says where it leads.
            return { ...rest, ...(path === rest.file && { path }), inspect: () => { inspected.push(index); return { path, status }; } };
          });
          const graph = build(layout.p, [records[from]], new Set(), (file) => records.filter((one) => one.file === file));
          const wanted = [...new Set([...shapes[from].members, ...shapes[from].above])].sort();
          const found = graph.records.map((one) => records.indexOf(one)).sort();
          const wrong = found.join() === wanted.join() && inspected.sort().join() === wanted.filter((one) => one !== from).join()
            ? wanted.map((one) => difference(graph, records, shapes, expected, one)).find(Boolean)
            : { now: { found, inspected }, wanted };
          if (wrong) return { read, wrong: { layout: layout.name, from: pins[from].name, pins: pins.map(({ name, anchor }, index) => `${name} -> ${anchor} (${states[index]})`), ...wrong } };
        }
      }
    }
  }
  return { read };
}

test("every arrangement of pins in the layouts gets the cycles, levels and waits of the model", () => {
  const { read, wrong } = whole(pinGraph);
  assert.equal(wrong, undefined);
  // Each of the 4 places is empty, or has one of 5 targets in one of 3 states: a smaller count means that some were left out.
  assert.equal(read, LAYOUTS.length * 16 ** 4);
});

test("from one named pin, the graph reads only what is above it and says the same", () => {
  const { read, wrong } = scoped(pinGraph);
  assert.equal(wrong, undefined);
  // 1, 2 or 3 of the 4 places filled, each with one of 5 targets in one of 2 states, from each pin in turn.
  assert.equal(read, LAYOUTS.length * (4 * 10 + 6 * 10 ** 2 * 2 + 4 * 10 ** 3 * 3));
});

// Seeded faults: the same comparison on the real source with one thing made wrong. Each must be found.
const FAULTS = [
  ["a pin that this command settles still holds back what is below it", whole,
    "item.status !== \"ok\" && !planned.has(item)", "item.status !== \"ok\""],
  ["a block does not depend on the pins in the prose around it", whole,
    "if (owner(pin.line) !== enclosing) return false;", "return false;"],
  ["a block depends on the pins around it that lead to that same prose", whole,
    "return path !== file || ownerAt(md.place(movedTo ?? pin.anchor)) !== enclosing;", "return true;"],
  ["one settled pin above clears the wait for the others", whole,
    "if (upstream === unit) continue;", "if (upstream === unit) continue; if (!upstream.roots.length) { waits.clear(); break; }"],
  ["a settled pin hides the open pin above it", whole,
    "unit.roots = waits.size ? unit.waits : ", "unit.roots = "],
  ["a section does not depend on the pins of its subsections", whole,
    "contains(section, pin.line)", "ownerOf(md, pin.line) === section"],
  ["a pin that leads to its own passage is no cycle", whole,
    "group.length > 1 || next.includes(one)", "group.length > 1"],
  ["where a relocated pin leads is judged by its old name", whole,
    "ownerAt(md.place(movedTo ?? pin.anchor))", "ownerAt(md.place(pin.anchor))"],
  ["only the first document on the way is read", scoped,
    "if (load && !expanded.has(path))", "if (load && !expanded.size)"],
];

test("the comparison finds each seeded fault", async (t) => {
  const source = readFileSync(new URL("../src/pin-graph.mjs", import.meta.url), "utf8");
  for (const [name, compare, right, wrong] of FAULTS) {
    await t.test(name, async () => {
      assert.equal(source.split(right).length, 2, `src/pin-graph.mjs holds this once; if it was rewritten, seed the fault in the new text: ${right}`);
      const faulty = await import(`data:text/javascript,${encodeURIComponent(source.replace(right, () => wrong))}`);
      assert.ok(compare(faulty.pinGraph).wrong, "no arrangement shows the fault");
    });
  }
});
