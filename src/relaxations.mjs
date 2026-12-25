// What a profile allows that the template it started from does not, and which of it the project's decisions record.
// One difference is one line of JSON. A change to the project's value needs a new confirmation.
// This only reads what the repository says: it cannot tell who approved anything.
import { baseDocuments, resolveTarget } from "./project.mjs";
import { citing, decisionRows, pairs } from "./decisions.mjs";
import { docsFolder, templateProfile } from "./manage.mjs";
import { isAddress, parseMarkdown } from "./markdown.mjs";
import { SCHEMA } from "./profile.mjs";

const BLOCK = "docaxioms-allow";
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const list = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]);
const unique = (value) => [...new Set(list(value))].sort();
// A value as one string, whatever order its keys are written in.
export const canonical = (value) => JSON.stringify(value, (_, one) => (one && typeof one === "object" && !Array.isArray(one)
  ? Object.fromEntries(Object.entries(one).sort(([a], [b]) => (a < b ? -1 : 1)))
  : one));

// The kinds of value the profile schema reads as a set of names: one name or a list, in any order, a name twice once.
export const NAMES = ["globs", "patterns", "files", "ignores", "folders", "texts", "strings"];

/** A setting's kind in the profile schema: a kind's name, a list of rules (an array holding the rule's shape), or undefined. */
export const kindOf = (path) => {
  let shape = SCHEMA;
  for (const key of path) {
    if (!shape || typeof shape !== "object" || Array.isArray(shape) || !Object.hasOwn(shape, key)) return undefined;
    shape = shape[key];
  }
  return typeof shape === "string" ? shape.replace(/[!^]$/, "") : shape;
};
/** Whether a setting is a set of names (each name its own line against the template) or a list of rules. */
export const isSet = (path) => NAMES.includes(kindOf(path));

const emptyField = (kind, field) => (kind === "globs" && Array.isArray(field) && !field.length)
  || (kind === "headings" && field && typeof field === "object" && !Array.isArray(field) && !Object.keys(field).length);

/**
 * A setting's value as the checks read it, by its kind in the profile schema: a set of names sorted, without repeats;
 * a list of rules as a set of rules, each rule's names a set, an empty exemption list or empty rowTables map left out as
 * not set. A log path loses a leading `./` and a gone folder its trailing `/`, as the checks read them.
 */
export const normal = (path, value, kind = kindOf(path)) => {
  if (NAMES.includes(kind)) {
    const strip = (one) => (typeof one !== "string" ? one : path.join(".") === "log" ? one.replace(/^(?:\.\/)+/, "") : kind === "folders" ? one.replace(/\/$/, "") : one);
    return [...new Set(list(value).map(strip))].sort();
  }
  if (!Array.isArray(kind)) return value;
  const fieldKind = (key) => (Object.hasOwn(kind[0], key) ? kind[0][key].replace(/[!^]$/, "") : undefined);
  const rule = (one) => (one && typeof one === "object" && !Array.isArray(one)
    ? Object.fromEntries(Object.entries(one)
      .map(([key, field]) => [key, NAMES.includes(fieldKind(key)) ? normal([...path, key], field, fieldKind(key)) : field])
      .filter(([key, field]) => !emptyField(fieldKind(key), field)))
    : one);
  return [...new Map(list(value).map(rule).map((one) => [canonical(one), one])).entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, one]) => one);
};

// A template upgrade leaves a confirmation in force (AD-16). Keep the field's presence so a malformed line cannot match.
// For entries and pathPrefixes, now is null on removal and only template identifies the removed member.
export function confirmationKey(line) {
  if (!Object.hasOwn(line, "template") || line.set === "entries" || line.set === "pathPrefixes") return canonical(line);
  return canonical({ ...line, template: null });
}

const same = (a, b) => canonical(a) === canonical(b);
const difference = (set, template, now, files) => ({ set, ...(files !== undefined && { files }), template, now });
const allowed = (set, now, files) => ({ set, ...(files !== undefined && { files }), now });

/** The template profile this one is compared with, and the documents folder taken when init did not record it. */
export function baseline(p) {
  if (p.profile.init?.docs) return { template: templateProfile(p.profile.init.docs) };
  const core = p.profile.core?.dir ?? "docaxioms";
  const accepted = (dir) => {
    try { return docsFolder(dir, core); } catch { return undefined; }
  };
  const beside = /^(.+)\/decisions\.md$/.exec(p.profile.decisions?.file ?? "")?.[1];
  const docs = (beside && accepted(beside)) || "docs";
  return { template: templateProfile(docs), inferred: docs };
}

const CAPS = ["maxLines", "maxChars"];
const parsed = (written) => {
  try { return JSON.parse(written); } catch { return undefined; }
};

/** A cap of the template that is gone or larger. */
export const looserCaps = (set, template, now, files) => CAPS
  .filter((cap) => template[cap] !== undefined && !(now[cap] <= template[cap]))
  .map((cap) => difference(`${set}.${cap}`, template[cap], now[cap] ?? null, files));

/**
 * The template's budgets, pattern by pattern. Every rule of the project is measured on its own, so one rule over the
 * pattern that is at least as strict holds the template's whatever else there is.
 */
export function looserBudgets(template, now) {
  return (template.budgets ?? []).flatMap((rule) => list(rule.files).flatMap((files) => {
    const over = (now.budgets ?? []).filter((one) => list(one.files).includes(files));
    const exempted = (one) => unique(one.exempt).filter((member) => !list(rule.exempt).includes(member));
    if (over.some((one) => !exempted(one).length && !looserCaps("budgets", rule, one).length)) return [];
    const caps = Object.fromEntries(CAPS.filter((cap) => rule[cap] !== undefined).map((cap) => [cap, rule[cap]]));
    if (!over.length) return [difference("budgets", caps, null, files)];
    if (over.length === 1) {
      return [...looserCaps("budgets", rule, over[0], files), ...exempted(over[0]).map((member) => allowed("budgets.exempt", member, files))];
    }
    const rules = over.map((one) => ({
      files: unique(one.files),
      ...Object.fromEntries(CAPS.filter((cap) => one[cap] !== undefined).map((cap) => [cap, one[cap]])),
      ...(unique(one.exempt).length && { exempt: unique(one.exempt) }),
    })).sort((a, b) => (canonical(a) < canonical(b) ? -1 : 1));
    return [difference("budgets", caps, rules, files)];
  }));
}

/**
 * Whether a setting, as a path of keys, is one the comparison with the template does not read: what only makes a check
 * stricter. Every other setting is read, so an invalid one leaves the comparison unknown.
 */
export const notCompared = (path) => ["commands", "codeExtensions", "sections", "codeToDocs", "evolutionary", "projectChecks"].includes(path[0])
  || (path[0] === "core" && path.length > 1 && path[1] !== "dir")
  // It only narrows what counts as open research.
  || (path[0] === "research" && path[1] === "openUntil");

/**
 * Every difference that lets through what the template would not, or that cannot be told from one. What only makes the
 * check stricter (a command rule, a code extension, another path prefix) is not one. A rule a project added and then
 * removed cannot be seen against the template.
 */
export function differences(template, now) {
  const out = [];
  // A whole object of a role that is gone is one difference; nothing in it is compared again.
  const gone = (key) => Boolean(template[key]) && !now[key];
  if (!gone("card")) out.push(...looserCaps("card", template.card ?? {}, now.card ?? {}));
  out.push(...looserBudgets(template, now));

  // What is left out or let through: each one the template does not have.
  const added = (set, before, after) => unique(after).filter((one) => !list(before).includes(one)).map((one) => allowed(set, one));
  out.push(...added("ignore", template.ignore, now.ignore));
  out.push(...added("gonePaths", template.gonePaths, now.gonePaths));
  out.push(...added("garden.exempt", template.garden?.exempt, now.garden?.exempt));
  for (const [set, before, after] of [
    ["pathExempt", template.pathExempt, now.pathExempt],
    ["codeDocExempt", template.codeDocExempt, now.codeDocExempt],
    ["decisions.citeExempt", template.decisions?.citeExempt, now.decisions?.citeExempt],
    ["decisions.landedSection", template.decisions?.landedSection, now.decisions?.landedSection],
  ]) {
    if (after !== undefined && after !== before) out.push(allowed(set, after));
  }

  // A mode above the template's lets the agent decide more; not written, it is direct. Against a template without the
  // key this is any mode above direct; one that carries it is compared by rank (mode-agreed §8).
  const rank = (mode) => ["direct", "balanced", "delegated"].indexOf(mode ?? "direct");
  if (rank(now.autonomy) > rank(template.autonomy)) out.push(allowed("autonomy", now.autonomy));

  // One more entry makes more documents reachable, and one fewer leaves some unchecked as an entry.
  for (const one of unique(template.entries).filter((entry) => !list(now.entries).includes(entry))) out.push(difference("entries", one, null));
  for (const one of unique(now.entries).filter((entry) => !list(template.entries).includes(entry))) out.push(difference("entries", null, one));
  for (const one of unique(template.pathPrefixes).filter((prefix) => !list(now.pathPrefixes).includes(prefix))) out.push(difference("pathPrefixes", one, null));

  // Where things are and what is covered: no way to tell looser from stricter, so any change. A missing key is what
  // the check takes for it.
  const scope = (set, before, after) => {
    if (before !== undefined && !same(before, after ?? null)) out.push(difference(set, before, after ?? null));
  };
  scope("reachable", template.reachable, now.reachable ?? "^docs/");
  const logs = (value) => unique(list(value).map((one) => one.replace(/^(?:\.\/)+/, "")));
  const role = (key, fields, fallbacks = {}) => {
    if (gone(key)) return void out.push(difference(key, template[key], null));
    for (const field of fields) scope(`${key}.${field}`, template[key]?.[field], now[key]?.[field] ?? fallbacks[field]);
  };
  role("decisions", ["file", "id"]);
  scope("log", template.log === undefined ? undefined : logs(template.log), logs(now.log));
  role("research", ["dir", "items"]);
  role("history", ["dir", "banner", "erratum", "base"], { base: "origin/main" });
  role("card", ["file"]);
  return out;
}

/**
 * What the profile turns on beyond the template, the other side of `differences`: settings that only make a check
 * stricter. Each is one line { set, now }, or { set, template, now } for a cap that is lower. Nothing here is the
 * owner's to confirm.
 */
export function stricter(template, now) {
  const out = [];
  const added = (set, before, after) => unique(after).filter((one) => !list(before).includes(one)).map((one) => allowed(set, one));
  out.push(...added("codeExtensions", template.codeExtensions, now.codeExtensions));
  out.push(...added("pathPrefixes", template.pathPrefixes, now.pathPrefixes));
  // Rules and mappings the template has none of: each one is one line, compared as the checks read it.
  for (const set of ["commands", "sections", "codeToDocs", "projectChecks"]) {
    const had = new Set(list(normal([set], template[set])).map(canonical));
    for (const one of list(now[set])) {
      const key = canonical(list(normal([set], [one]))[0]);
      if (!had.has(key)) {
        had.add(key);
        out.push(allowed(set, one));
      }
    }
  }
  // The evolutionary aid reads nothing without phrases.
  if (list(now.evolutionary?.phrases).length && (!list(template.evolutionary?.phrases).length
    || !same(normal(["evolutionary", "phrases"], now.evolutionary?.phrases), normal(["evolutionary", "phrases"], template.evolutionary?.phrases))
    || !same(normal(["evolutionary", "exempt"], now.evolutionary?.exempt), normal(["evolutionary", "exempt"], template.evolutionary?.exempt)))) {
    out.push(allowed("evolutionary", now.evolutionary));
  }
  if (now.research?.openUntil !== undefined && now.research.openUntil !== template.research?.openUntil) out.push(allowed("research.openUntil", now.research.openUntil));
  // A cap below the template's.
  const lower = (set, before, after, files) => CAPS
    .filter((cap) => before?.[cap] !== undefined && after?.[cap] !== undefined && after[cap] < before[cap])
    .map((cap) => difference(`${set}.${cap}`, before[cap], after[cap], files));
  out.push(...lower("card", template.card, now.card));
  // A budget rule that is not the template's, has a cap, and lets nothing through that a rule of the template would
  // not: no exemption of its own, and no cap above the template's on a pattern they share. A rule that does is in
  // `differences`; one with no cap measures nothing.
  // An empty exemption list exempts nothing, as one not set.
  // Patterns and exemptions are sets: their order, a repeat, or an empty list (no exemption) does not make another rule.
  const plain = (rule) => ({ ...rule, files: unique(rule.files), exempt: unique(rule.exempt) });
  const rules = list(template.budgets);
  for (const rule of list(now.budgets)) {
    if (rules.some((one) => same(plain(one), plain(rule))) || !CAPS.some((cap) => rule[cap] !== undefined)) continue;
    const shared = rules.filter((one) => list(one.files).some((files) => list(rule.files).includes(files)));
    const exempts = unique(rule.exempt).some((member) => !shared.some((one) => list(one.exempt).includes(member)));
    const above = shared.some((one) => CAPS.some((cap) => one[cap] !== undefined && !(rule[cap] <= one[cap])));
    if (!exempts && !above) out.push(allowed("budgets", rule));
  }
  // A member the template exempts from gardening that the profile does not: one more document audited.
  for (const member of unique(template.garden?.exempt).filter((one) => !list(now.garden?.exempt).includes(one))) {
    out.push(difference("garden.exempt", member, null));
  }
  return out;
}

/**
 * The lines of the `docaxioms-allow` blocks under the heading `anchor` of `document`, before the next heading, when
 * that stretch mentions the decision `name`: { lines: [{ key (confirmationKey), line, written }], notes }. The notes say why
 * blocks there are not read.
 */
function allowLines(document, anchor, name, target) {
  const section = document.under(anchor, BLOCK);
  if (!section) {
    return { lines: [], notes: document.hasBlock(BLOCK) ? [`${name}: lands on ${target}, which is not a heading, so no ${BLOCK} block is read there`] : [] };
  }
  if (!new RegExp(citing(escape(name))).test(section.text)) {
    return { lines: [], notes: section.blocks.length ? [`${name}: the ${BLOCK} block under ${target} is not read: mention ${name} under that heading, before the next one`] : [] };
  }
  const lines = [];
  const notes = [];
  for (const written of section.blocks.flatMap((block) => block.split("\n")).map((one) => one.trim()).filter(Boolean)) {
    const line = parsed(written);
    if (typeof line?.set === "string") lines.push({ key: confirmationKey(line), line, written });
    else notes.push(`${name}: in its ${BLOCK} block, this is not a line onboard prints: ${written}`);
  }
  return { lines, notes };
}

/**
 * The lines a row of the base recorded in the base tree: those under its landing there, read as `allowLines` reads
 * them, from the base's decisions file; none when it was not active. A set of confirmation keys. `inBase` tells whether
 * a document is in the base tree, and `atBase` reads it.
 */
function heldAtBase(p, baseline, row, atBase, inBase) {
  const held = new Set();
  const file = (baseline.profile ?? p.profile).decisions?.file;
  if (!file || row.status !== "active") return held;
  for (const target of row.landingTargets ?? []) {
    if (isAddress(target)) continue;
    const [address, anchor] = target.split("#");
    const path = address.split("?")[0];
    const where = path ? resolveTarget(file, path) : { path: file };
    if (!anchor || where.outside || !where.path.endsWith(".md") || where.path.includes("\0") || !inBase(where.path)) continue;
    for (const { key } of allowLines(atBase(where.path), anchor, row.name, target).lines) held.add(key);
  }
  return held;
}

/**
 * Of `rows`, the base's decision rows, those that were its delegation for `mode`: active, with By written owner, and
 * recording `{"set":"autonomy","now":<mode>}` under their landing in the base tree, as `recorded` reads a row of the base,
 * where that landing was a current document of the base and not a file init renamed (which records nothing).
 */
export function baseDelegations(p, baseline, mode, rows) {
  const parsed = new Map();
  const atBase = (path) => parsed.get(path) ?? parsed.set(path, parseMarkdown(baseline.read(path))).get(path);
  const was = baseline.profile ?? p.profile;
  const renamed = new Set(Object.values(was.init?.replaced ?? {}));
  const current = new Set(baseDocuments(baseline.files(), was).filter((file) => !renamed.has(file)));
  const inBase = (path) => current.has(path);
  const line = confirmationKey({ set: "autonomy", now: mode });
  return rows.filter((row) => row.byForm?.kind === "owner" && row.byForm.explicit
    && heldAtBase(p, baseline, row, atBase, inBase).has(line));
}

/**
 * The lines that the project's decisions record: those in a `docaxioms-allow` block under the heading an active
 * decision links to, before the next heading, in a current document; that stretch mentions the decision. A row the
 * base has (paired by id) records only the lines it recorded at the base, wherever it lands now; a line under its
 * landing that it did not hold there gets a note when no row records it, also where the landing is still to retire or
 * not current (mode-agreed §2, §8). Who made a row decides whether it records (balanced-agreed §2): a row of the owner
 * does, but a mode line (`{"set":"autonomy",…}`) only from a row whose By is written `owner`; a row of the agent only
 * under delegated mode and when the decision it names is a delegation for that mode; a row whose By is of no form
 * records nothing. A delegation for a mode is an active row whose By is written `owner` and that records
 * `{"set":"autonomy","now":<mode>}`. Paths are compared as `identity` gives them. Returns { lines: confirmation key ->
 * ids, notes, rows, delegations, mode, holders }: `rows` is each active row with the lines it would record by its place
 * (`allowed`, one entry from `allowLines` per confirmation key) whoever made it, `delegations` the names of the
 * delegations for the current mode (`mode`, the profile's `autonomy`, direct when not set),
 * `holders` rows by confirmation key.
 */
export function recorded(p, moving, identity) {
  const lines = new Map();
  const notes = [];
  const { decisions } = p.profile;
  const mode = p.profile.autonomy ?? "direct";
  if (!decisions || !p.isFile(decisions.file)) return { lines, notes, rows: [], delegations: [], mode, holders: new Map() };
  const current = new Set(p.currentDocs.map(identity));
  const rows = decisionRows(p);
  const baseline = p.baseline();
  const paired = baseline.state === "none" ? new Map() : pairs(baseline.decisionRows(), rows);
  const parsed = new Map();
  const atBase = (path) => parsed.get(path) ?? parsed.set(path, parseMarkdown(baseline.read(path))).get(path);
  const there = new Map();
  const inBase = (path) => there.get(path) ?? there.set(path, baseline.has(path)).get(path);
  // A line under the landing of a row of the base that it did not hold there: { name, target, lines }.
  const unheld = [];
  const active = [];
  for (const row of rows) {
    const { name, status, landingTargets = [] } = row;
    if (status !== "active") continue;
    const held = paired.has(row) ? heldAtBase(p, baseline, paired.get(row), atBase, inBase) : undefined;
    const allowed = new Map();
    for (const target of landingTargets) {
      const where = p.targetOf(decisions.file, target);
      if (!where?.anchor || where.outside || !where.path.endsWith(".md") || !p.isFile(where.path)) continue;
      const path = identity(where.path);
      const found = allowLines(p.markdown(where.path), where.anchor, name, target);
      if (held) unheld.push({ name, target, lines: found.lines.filter(({ key }) => !held.has(key)) });
      if (!current.has(path) || moving.has(path)) continue;
      notes.push(...found.notes);
      for (const line of found.lines) if (!held || held.has(line.key)) allowed.set(line.key, line);
    }
    active.push({ row, allowed: [...allowed.values()] });
  }
  const explicit = (row) => row.byForm?.kind === "owner" && row.byForm.explicit;
  const modeKey = confirmationKey({ set: "autonomy", now: mode });
  const delegations = active
    .filter(({ row, allowed }) => explicit(row) && allowed.some(({ key }) => key === modeKey) && mode !== "direct")
    .map(({ row }) => row.name);
  const records = ({ row }, line) => (row.byForm?.kind === "owner" && (explicit(row) || line.set !== "autonomy"))
    || (row.byForm?.kind === "agent" && line.set !== "autonomy" && mode === "delegated" && delegations.includes(row.byForm.ref));
  // The rows that record each line, apart from their names, which two rows may share.
  const holders = new Map();
  for (const one of active) {
    for (const { key, line } of one.allowed) {
      if (!records(one, line)) continue;
      lines.set(key, (lines.get(key) ?? new Set()).add(one.row.name));
      holders.set(key, [...(holders.get(key) ?? []), one.row]);
    }
  }
  for (const { name, target, lines: under } of unheld) {
    const left = [...new Set(under.filter(({ key }) => !lines.has(key)).map(({ written }) => written))];
    if (!left.length) continue;
    const [one, it] = left.length === 1 ? ["this line is not one", "it"] : ["these lines are not ones", "them"];
    notes.push(`${name}: a row of the base records only the lines its landing held at the base, and under ${target} ${one} it recorded at the base: ${left.join(" ")}; record ${it} with a new decision row of the owner (By: owner${left.every((written) => JSON.parse(written).set === "autonomy") ? "" : `; under delegated mode, a row of the agent under the delegation records ${it} too`}), or take ${it} out of this block`);
  }
  // A row that links one heading twice says so once.
  return { lines, notes: [...new Set(notes)], rows: active, delegations, mode, holders };
}

/**
 * { pending, recorded: { count, by }, recordedLines, notes, inferred }: the lines the owner has still to confirm, and
 * how many are already recorded, by which decisions. `recordedLines` is each recorded line with the decisions that
 * record it, each with its By as it reads (`by`, "" for none), and `agent`, whether any of them is the agent's
 * (mode-agreed §5). `moving` holds the files still to be retired, which record nothing.
 */
export function relaxations(p, moving, identity) {
  const { template, inferred } = baseline(p);
  const found = recorded(p, moving, identity);
  const pending = [];
  const recordedLines = [];
  const by = new Set();
  let count = 0;
  for (const one of differences(template, p.profile)) {
    const key = confirmationKey(one);
    const ids = found.lines.get(key);
    if (!ids) {
      pending.push(JSON.stringify(one));
      continue;
    }
    count += 1;
    for (const id of ids) by.add(id);
    const rows = found.holders.get(key);
    const decisions = rows.map((row) => ({ name: row.name, by: row.byText })).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    recordedLines.push({ line: JSON.stringify(one), decisions, agent: rows.some((row) => row.byForm?.kind === "agent") });
  }
  return { pending, recorded: { count, by: [...by].sort() }, recordedLines, notes: found.notes, inferred };
}
