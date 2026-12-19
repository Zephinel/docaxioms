// A pin depends on the pins covered by its target. A block also depends on pins
// in the direct prose of its enclosing section, unless they point within that prose.
function covered(md, anchor, pins) {
  const at = md.place(anchor);
  const section = md.sections.find((one) => one.node.position.start.offset === at);
  const contains = (one, line) => one.start < line && line <= one.end;
  if (section) return pins.filter(({ pin }) => contains(section, pin.line));

  const owner = (line) => md.sections.findLast((one) => contains(one, line));
  const ownerAt = (offset) => owner(md.text.slice(0, offset).split("\n").length);
  const enclosing = ownerAt(at);
  const end = at + md.passage(anchor).length;
  return pins.filter(({ file, pin, path }) => {
    if (at <= pin.start && pin.start < end) return true;
    if (owner(pin.line) !== enclosing) return false;
    return path !== file || ownerAt(md.place(pin.anchor)) !== enclosing;
  });
}

// Tarjan's strongly connected components. A single pin counts only if it reaches itself.
export function pinCycles(p, records) {
  const pins = records.filter((one) => one.pin.anchor && one.path);
  const byFile = new Map();
  for (const one of pins) {
    if (!byFile.has(one.file)) byFile.set(one.file, []);
    byFile.get(one.file).push(one);
  }
  const seen = new Map();
  const stack = [];
  const active = new Set();
  const groups = [];
  function visit(one) {
    const state = { index: seen.size, low: seen.size };
    seen.set(one, state);
    stack.push(one);
    active.add(one);
    const next = covered(p.markdown(one.path), one.pin.anchor, byFile.get(one.path) ?? []);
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
      group.push(`${member.file}:${member.pin.line} -> ${member.path}#${member.pin.anchor}`);
    } while (member !== one);
    if (group.length > 1 || next.includes(one)) groups.push(group.sort().join(", "));
  }
  for (const one of pins) if (!seen.has(one)) visit(one);
  const findings = groups.sort().map((group) => ({ code: "pin-cycle", message: `review these pins together (cycle): ${group}` }));
  return { findings, checked: pins.length };
}
