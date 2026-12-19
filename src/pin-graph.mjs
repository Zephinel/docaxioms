const contains = (one, line) => one.start < line && line <= one.end;
export const ownerOf = (md, line) => md.sections.findLast((one) => contains(one, line));

// A pin depends on the pins covered by its target. A block also depends on pins
// in the direct prose of its enclosing section, unless they point within that prose.
function covered(md, anchor, pins) {
  const at = md.place(anchor);
  const section = md.sections.find((one) => one.node.position.start.offset === at);
  if (section) return pins.filter(({ pin }) => contains(section, pin.line));

  const owner = (line) => ownerOf(md, line);
  const ownerAt = (offset) => owner(md.text.slice(0, offset).split("\n").length);
  const enclosing = ownerAt(at);
  const end = at + md.passage(anchor).length;
  return pins.filter(({ file, pin, path, movedTo }) => {
    if (at <= pin.start && pin.start < end) return true;
    if (owner(pin.line) !== enclosing) return false;
    return path !== file || ownerAt(md.place(movedTo ?? pin.anchor)) !== enclosing;
  });
}

export const location = ({ file, pin }) => `${file}:${pin.line}`;

// Tarjan finishes each component after all its upstream components. Only roots
// still unsettled after this command can hold back the next component.
export function pinGraph(p, selected, planned = new Set(), load) {
  // A scoped write starts with just the named pins. Inspect a candidate
  // only once covered, and follow its own dependencies in the same pass.
  const records = [...selected];
  const byFile = Map.groupBy(records, (one) => one.file);
  const edges = new Map();
  const expanded = new Set();
  for (const one of records) {
    const { path } = one;
    let next = [];
    if (path) {
      const md = p.markdown(path);
      if (load && !expanded.has(path)) {
        byFile.set(path, load(path, md, byFile.get(path) ?? []));
        expanded.add(path);
      }
      next = covered(md, one.movedTo ?? one.pin.anchor, byFile.get(path) ?? []);
      for (const other of next) {
        if (other.status) continue;
        Object.assign(other, other.inspect());
        records.push(other);
      }
    }
    edges.set(one, next);
  }
  const component = new Map();
  const seen = new Map();
  const stack = [];
  const active = new Set();
  const groups = [];
  function visit(one) {
    const state = { index: seen.size, low: seen.size };
    seen.set(one, state);
    stack.push(one);
    active.add(one);
    const next = edges.get(one);
    for (const other of next) {
      if (!seen.has(other)) {
        visit(other);
        state.low = Math.min(state.low, seen.get(other).low);
      } else if (active.has(other)) state.low = Math.min(state.low, seen.get(other).index);
    }
    if (state.low !== state.index) return;
    const group = [];
    let member;
    do {
      member = stack.pop();
      active.delete(member);
      group.push(member);
    } while (member !== one);
    const cycle = group.length > 1 || next.includes(one);
    const unit = { members: group, cycle, level: 0, waits: [], roots: [] };
    for (const item of group) component.set(item, unit);
    const waits = new Set();
    for (const item of group) {
      for (const parent of edges.get(item)) {
        const upstream = component.get(parent);
        if (upstream === unit) continue;
        unit.level = Math.max(unit.level, upstream.level + 1);
        for (const root of upstream.roots) waits.add(root);
      }
    }
    unit.waits = [...waits].sort();
    const pending = group.filter((item) => item.status !== "ok" && !planned.has(item));
    unit.roots = waits.size ? unit.waits : pending.map(location).sort();
    if (cycle) groups.push(group.map((item) => `${location(item)} -> ${item.path}#${item.pin.anchor}`).sort().join(", "));
  }
  for (const one of records) if (!seen.has(one)) visit(one);
  const findings = groups.sort().map((group) => ({ code: "pin-cycle", message: `review these pins together (cycle): ${group}` }));
  return { records, component, cycles: { findings, checked: records.filter((one) => one.path).length } };
}
