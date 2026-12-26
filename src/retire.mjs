import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { basename, dirname, join, posix, relative as relativePath, resolve as absolute, sep } from "node:path";
import { decodeString } from "micromark-util-decode-string";
import { findBase, readBaseline } from "./baseline.mjs";
import { agentName, comparisonBases, ignoredBy, ignoredFolders, logFiles, openItems, openStatus, pathsInCode, pathsInDocuments } from "./project.mjs";
import { decisionRows, rowTargets } from "./decisions.mjs";
import { sha256 as hash } from "./eol.mjs";
import { git, gitPartly, missedPlaces, uncommitted } from "./git.mjs";
import { parseMarkdown } from "./markdown.mjs";
import { importSites, recordLines, resolveImport } from "./steps.mjs";
import { inspectPin, parsePinComment, resolvePinPath } from "./pins.mjs";
import { isPath, profileProblems, usableProfile } from "./profile.mjs";
import { documentView } from "./view.mjs";

const config = "docaxioms.json";
const mode = stat => stat.mode & 0o7777;
const lineAt = (text, at) => text.slice(0, at).split("\n").length;
const destination = (profile, source) => profile.history && posix.join(profile.history.dir, basename(source));
const codeFile = (profile, file) => profile.codeExtensions?.some(ext => file.endsWith(ext));
const folded = file => file.normalize("NFC").toLowerCase();
const occupies = (file, wanted) => folded(file) === wanted || folded(file).startsWith(wanted + "/");
const fields = output => output.split("\0").filter(Boolean);

export function snapshot(root, { source, note, status }) {
  const errors = [];
  function read(file, fn) {
    try { return fn(); }
    catch (error) { errors.push(`${file}:1: ${error.message}`); }
  }
  const entries = new Map();
  const bytes = new Map();
  function load(file) {
    if (!bytes.has(file) && entries.get(file)?.type === "file") {
      const data = read(file, () => fs.readFileSync(join(root, file)));
      if (data) bytes.set(file, data);
    }
    return bytes.get(file);
  }
  // Only project files supply bytes. Other paths supply facts on demand, never a tree to walk.
  const modules = new Set();
  const facts = new Map();
  function probe(file) {
    if (facts.has(file)) return facts.get(file);
    const parent = file === "." ? undefined : probe(dirname(file));
    let fact;
    if (parent && parent.type !== "dir") {
      fact = parent.opaque ? { type: "unknown", opaque: true }
        : { type: ["missing", "file"].includes(parent.type) ? "missing" : "unknown" };
    } else if (modules.has(file)) fact = { type: "submodule", opaque: true };
    else {
      fact = read(file, () => {
        const stat = fs.lstatSync(join(root, file), { throwIfNoEntry: false });
        if (!stat) return { type: "missing" };
        const type = stat.isSymbolicLink() ? "link"
          : stat.isDirectory() ? "dir" : stat.isFile() ? "file" : "other";
        return { type, mode: mode(stat), dev: stat.dev };
      }) ?? { type: "unknown" };
    }
    facts.set(file, fact);
    if (fact.type !== "missing" && fact.type !== "unknown") entries.set(file, fact);
    return fact;
  }
  probe(config);
  const raw = read(config, () => {
    const data = load(config);
    if (!data || !Buffer.from(data.toString()).equals(data)) throw new Error("provide a UTF-8 profile");
    return JSON.parse(data.toString());
  });
  const profile = usableProfile(raw) ?? {};
  const target = destination(profile, source);
  const query = (...args) => read(".git", () => git(root, args).out) ?? "";
  const gitDir = query("rev-parse", "--absolute-git-dir").replace(/\n$/, "");
  const dev = gitDir && read(".git", () => fs.statSync(gitDir).dev);
  const baseline = read(config, () => readBaseline(root, profile));
  const base = baseline?.base;
  const notes = baseline ? [baseline.degraded, ...baseline.notes, ...baseline.decisionNotes].filter(Boolean) : [];
  const mappingBases = [];
  for (const [ref, settings] of comparisonBases(baseline?.ref, profile.codeToDocs)) {
    if (ref === baseline?.ref) continue;
    const mapping = read(config, () => findBase(root, ref));
    if (mapping?.degraded) notes.push(`${settings.join(", ")}: ${mapping.degraded}`);
    if (mapping) mappingBases.push(mapping);
  }
  const revision = query("rev-parse", "--verify", "HEAD").trim();
  const skip = ignoredBy(profile);
  const taken = new Set();
  const wanted = target && folded(target);
  function inScope(row) {
    const file = nameOf(row);
    if (wanted && occupies(file, wanted)) taken.add(file);
    return !skip(file);
  }
  const head = fields(query("ls-tree", "-r", "-z", "HEAD", "--", ".")).filter(inScope);
  const index = fields(query("ls-files", "-v", "--stage", "-z")).filter(inScope);
  for (const row of index) if (/^..160000 /.test(row)) modules.add(nameOf(row));
  const exclude = [...modules].map(file => `:(exclude,literal)${file}`);
  for (const pattern of ignoredFolders) exclude.push(`:(exclude,glob)${pattern}`);
  // Git reads globs differently. Leave those to the filter below.
  for (const path of profile.ignore ?? []) {
    if (!/[?*\[{(]/.test(path)) exclude.push(`:(exclude,literal)${path}`);
  }
  const others = read(".git", () => {
    const { out, places } = gitPartly(root, ["ls-files", "--others", "--exclude-standard", "-z", "--", ".", ...exclude]);
    const missed = missedPlaces(places, skip);
    if (missed) throw new Error(missed);
    return fields(out).filter(file => !skip(file));
  }) ?? [];
  const changes = read(".git", () => uncommitted(root, exclude, skip));
  if (changes) changes.items = changes.items.filter(item => !skip(item.path) || (item.from && !skip(item.from)));
  const listed = new Set([...index.map(nameOf), ...others]);
  const all = [...listed].filter(file => {
    const { type } = probe(file);
    if (type === "other") errors.push(`${file}:1: use a regular file`);
    return type === "file";
  });
  const project = new Set(entries.keys());
  if (target && probe(dirname(target)).type === "dir") {
    const dir = dirname(target);
    for (const name of read(dir, () => fs.readdirSync(join(root, dir))) ?? []) {
      if (folded(name) === folded(basename(target))) {
        const file = posix.join(dir, name);
        if (probe(file).type === "missing") errors.push(`${file}:1: destination changed, preview again`);
      }
    }
  }
  const blocked = target && probe(target).type === "unknown";
  const ignored = target && !blocked && read(target, () => !git(root, ["check-ignore", "--no-index", "-q", "--", target], [0, 1]).status);
  const realRoot = fs.realpathSync.native(root);
  const spellings = new Set([...entries.keys()].map(folded));
  const aliases = new Map();
  // realpath stops at a missing component. Keep the intended name so the
  // simulated creation of history or its file can make a dangling link live.
  function linkTarget(path, depth = 0) {
    try { return fs.realpathSync.native(path); }
    catch (error) {
      if (error.code !== "ENOENT" || depth >= 64 || dirname(path) === path) throw error;
      const parent = linkTarget(dirname(path), depth + 1);
      const name = join(parent, basename(path));
      if (!fs.lstatSync(name, { throwIfNoEntry: false })?.isSymbolicLink()) return name;
      return linkTarget(absolute(parent, fs.readlinkSync(name)), depth + 1);
    }
  }
  function resolve(file) {
    if (!file || file === ".." || file.startsWith("../") || file.startsWith("/")) return;
    if (aliases.has(file)) return aliases.get(file).path;
    if (!entries.has(file) && spellings.has(folded(file))) return;
    if (probe(file).opaque) {
      aliases.set(file, { opaque: true });
      return;
    }
    for (let part = file; part !== "."; part = dirname(part)) {
      if (entries.get(part)?.type !== "link") continue;
      let alias;
      try {
        const name = relativePath(realRoot, linkTarget(join(root, file))).split(sep).join("/") || ".";
        if (name === ".." || name.startsWith("../")) alias = { opaque: true };
        else {
          const fact = probe(name);
          alias = fact.opaque ? { opaque: true } : fact.type === "unknown" ? { unknown: true } : { path: name };
        }
      } catch (error) {
        alias = ["ENOTDIR", "ELOOP"].includes(error.code) ? { broken: true } : { unknown: true };
        if (alias.unknown && listed.has(file)) errors.push(`${file}:1: ${error.message}`);
      }
      aliases.set(file, alias);
      const dest = alias.path;
      if (listed.has(file) && dest && folded(dest) === folded(source)) errors.push(`${file}:1: remove the symbolic link to ${source} first`);
      return dest;
    }
    return file;
  }
  const entry = file => agentName(file) || profile.entries?.includes(file);
  const linkedEntries = new Set();
  for (const file of listed) if (entries.get(file)?.type === "link") resolve(file);
  for (const row of index) {
    const file = nameOf(row);
    if (entries.get(file)?.type !== "link" || !entry(file)) continue;
    const dest = resolve(file);
    if (!listed.has(dest) || !load(dest)) errors.push(`${file}:1: cannot read the linked project entry`);
    else linkedEntries.add(dest);
  }
  const isLog = logFiles({ profile }, file => entries.has(file));
  const { targetOf } = documentView({ all: [], inside: () => true }, profile);
  function targets(file, text) {
    const md = parseMarkdown(text);
    const locations = file === source && target ? [file, target] : [file];
    for (const site of [...md.linkSites(true), ...md.htmlLinkSites(true)]) {
      for (const from of locations) {
        const ref = targetOf(from, site.html ? site.url.trim() : site.url);
        if (!ref || ref.outside) continue;
        const path = resolve(ref.path);
        if (ref.anchor && entries.get(path)?.type === "dir") resolve(posix.join(path, "README.md"));
        if (!ref.anchor && entries.has(path)) break;
      }
    }
    for (const comment of md.htmlComments) {
      const pin = parsePinComment(comment);
      if (!pin?.rawPath) continue;
      for (const from of locations) {
        const path = resolve(resolvePinPath(from, pin.rawPath).path);
        if (listed.has(path)) load(path);
      }
    }
  }
  const documents = all.filter(file => file.endsWith(".md") || entry(file) || linkedEntries.has(file) || isLog(file));
  for (const file of all) if (codeFile(profile, file)) load(file);
  for (const file of documents) {
    const data = load(file);
    if (data) targets(file, data.toString());
  }
  if (target) targets(target, [profile.history.banner, note, status].join("\n\n"));
  const s = { root, source, documents, project, errors, raw, profile, entries, bytes, all, gitDir, dev, base, mappingBases, notes, revision, head, index, taken: [...taken], changes, ignored, blocked };
  const p = view({ ...s, aliases });
  s.written = writtenPaths({ ...p, root }, resolve, source, read);
  for (const { lexical } of s.written) resolve(lexical);
  s.aliases = [...aliases];
  s.absent = [...facts].filter(([, fact]) => fact.type === "missing").map(([file]) => file);
  return s;
}

const nameOf = entry => entry.slice(entry.indexOf("\t") + 1);

function view(s, operations = []) {
  const { profile } = s;
  const entries = new Map(s.entries);
  const bytes = new Map(s.bytes);
  const files = new Set(s.all);
  const documents = new Set(s.documents);
  const absent = new Set(s.absent);
  for (const { file, next, kind } of operations) {
    if (kind === "delete") {
      entries.delete(file);
      absent.add(file);
      bytes.delete(file);
      files.delete(file);
      documents.delete(file);
    } else if (kind === "mkdir") entries.set(file, { type: "dir" });
    else {
      entries.set(file, { type: "file" });
      bytes.set(file, next);
      files.add(file);
      documents.add(file);
    }
  }
  const all = [...files].filter(file => bytes.has(file));
  const aliases = new Map(s.aliases);
  const real = file => aliases.has(file) ? aliases.get(file).path : file;
  const has = file => entries.has(real(file));
  const writes = new Set(operations.filter(op => op.kind !== "mkdir").map(op => folded(op.file)));
  const names = new Set([...entries.keys()].map(folded));
  const misspelled = path => path && !aliases.has(path) && !has(path) && names.has(folded(path));
  const opaque = path => aliases.get(path)?.opaque || misspelled(path);
  const inside = file => !aliases.has(file) || !!aliases.get(file).path;
  function pathIssue(file, path, label, moving) {
    if (!path) return;
    const alias = aliases.get(path);
    const strict = file === moving || folded(real(path) ?? path) === folded(s.source);
    if (alias) {
      if (strict || alias.unknown) return `check the symbolic link or submodule in ${label}`;
    } else if (misspelled(path)) {
      if (strict || writes.has(folded(path))) return `use the exact spelling of ${label}`;
    } else if (!has(path) && !absent.has(path) && isPath(path)) {
      return `check the unresolved path in ${label}`;
    }
  }
  const p = documentView({
    all, has, inside,
    read: file => {
      const data = bytes.get(real(file));
      if (!data) throw new Error(`${file}:1: check the target path and its permissions`);
      return data.toString();
    },
    isFile: file => entries.get(real(file))?.type === "file",
    isFolder: file => entries.get(real(file))?.type === "dir",
  }, profile);
  const code = all.filter(file => !p.inCore(file) && codeFile(profile, file));
  return { ...p, profile, documents: all.filter(file => documents.has(file)), written: s.written, pathIssue, opaque, logExists: has, code, hasBytes: file => bytes.has(real(file)) };
}

function references(p, moving) {
  // An existing target outside the project has no bytes here. Its validity stays unknown
  // and acceptance can only prove that the reference still names the same target.
  const refs = [];
  for (const file of p.documents) {
    const md = p.markdown(file);
    const sites = md.linkSites(true);
    const used = new Set(sites.filter(site => site.at !== site.owner).map(site => site.owner));
    for (const site of [...sites, ...md.htmlLinkSites(true)]) {
      const url = site.html ? site.url.trim() : site.url;
      const target = p.targetOf(file, url);
      const { path, anchor, outside } = target ?? {};
      const issue = p.pathIssue(file, path, url, moving);
      const doc = path && p.isFolder(path) ? posix.join(path, "README.md") : path;
      let valid = p.opaque(path) ? undefined : !target || (!outside && p.has(path));
      let place;
      if (valid && anchor && doc.endsWith(".md")) {
        const unread = p.isFile(doc) && !p.hasBytes(doc);
        place = p.hasBytes(doc) ? p.place(doc, anchor) : undefined;
        valid = unread ? undefined : place !== undefined && !p.markdown(doc).ambiguous(anchor);
      }
      refs.push({ ...site, issue, file, url, path, anchor, doc, place, valid, used: site.definition && used.has(site.at) });
    }
    for (const comment of md.htmlComments) {
      const pin = parsePinComment(comment);
      if (!pin) continue;
      const { path } = pin.rawPath ? resolvePinPath(file, pin.rawPath) : {};
      const issue = pin.malformed ? "fix the malformed pin first" : p.pathIssue(file, path, pin.rawPath, moving);
      const unread = p.opaque(path) || (path && p.isFile(path) && !p.hasBytes(path));
      const valid = unread ? undefined : inspectPin(p, file, pin).status === "ok";
      const start = pin.start + pin.raw.indexOf(pin.rawPath);
      refs.push({ file, issue, at: pin.start, until: pin.end, line: pin.line, pin, url: pin.raw, path, valid, start, end: start + (pin.rawPath?.length ?? 0) });
    }
  }
  return refs;
}

function checkInputs(s, p, source, target, refuse) {
  const { profile, entries, changes } = s;
  const ignored = ignoredBy(profile);
  for (const problem of profileProblems(s.raw)) refuse(config, 1, problem.slice(config.length + 2));
  for (const note of s.notes) refuse(config, 1, note);
  if (!changes?.checked) refuse(".git", 1, changes?.reason ?? "check the working tree");
  if (!profile.history) refuse(config, 1, "set history first");
  if (!isPath(source) || !p.currentDocs.includes(source)) refuse(source, 1, "choose a current Markdown file");
  if (basename(source).toLowerCase() === "readme.md" || agentName(source)) refuse(source, 1, "keep this entry in place");
  const named = key => {
    const text = s.bytes.get(config)?.toString() ?? "";
    const at = text.indexOf(JSON.stringify(key.split(/[.[]/)[0]));
    refuse(config, lineAt(text, Math.max(at, 0)), `change ${key} first, it names ${source}`);
  };
  function settings(value, key) {
    if (typeof value === "string" && value.replace(/^(\.\/)+/, "") === source) named(key);
    if (value && typeof value === "object") {
      for (const [name, item] of Object.entries(value)) {
        if (name === source) named(key);
        settings(item, Array.isArray(value) ? `${key}[${name}]` : key ? `${key}.${name}` : name);
      }
    }
  }
  settings(profile, "");
  if (logFiles(p)(source) && ![].concat(profile.log).includes(source)) named("log");
  for (const file of Object.keys(profile.core?.files ?? {})) {
    if (profile.core.dir && posix.join(profile.core.dir, file) === source) named("core.files");
  }
  const absent = new Set(s.absent);
  for (const row of s.index) {
    const file = nameOf(row);
    if (entries.get(file)?.type === "submodule") continue;
    if (/^S /i.test(row)) refuse(file, 1, "clear the skip-worktree mark, then restore the file if it is missing");
    else if (!entries.has(file)) refuse(file, 1, absent.has(file)
      ? "stage this change if you moved or deleted the file; otherwise restore it"
      : "check this path");
  }
  if (!target) return [];
  if (s.ignored || ignored(target) || target.split("/").some(part => part.toLowerCase() === ".git")) refuse(target, 1, "remove the ignore rule first");
  const dirs = [];
  const wanted = folded(target);
  for (const name of new Set([...entries.keys(), ...s.taken])) {
    if (occupies(name, wanted)) refuse(name, 1, `${target} is taken`);
  }
  for (let dir = dirname(target); dir !== "."; dir = dirname(dir)) {
    const entry = entries.get(dir);
    if (!entry) dirs.unshift({ kind: "mkdir", file: dir });
    else if (entry.type !== "dir") refuse(dir, 1, "use a real folder");
  }
  return dirs;
}

const addressOf = url => url.split(/[?#]/)[0];
const suffix = url => url.slice(addressOf(url).length);
const encode = path => path.split("/").map(part => encodeURIComponent(part).replaceAll("(", "%28").replaceAll(")", "%29")).join("/");
const relative = (from, to) => posix.relative(posix.dirname(from), to) || ".";

function sourceEdits(p, options, target, edit, refuse) {
  const { source, successor, note } = options;
  const status = options.status?.replace(/^[ \t]*Status:[ \t]*/i, "");
  const md = p.markdown(source);
  const text = md.text;
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const bom = Number(text.startsWith("\uFEFF"));
  const lines = md.lines.slice(0, 12);
  const statuses = lines.flatMap((line, index) => openStatus.test(line) ? [index] : []);
  const heading = md.sections.find(section => section.top);
  const at = heading?.node.position.end.offset ?? bom;
  let following = text.slice(at);
  for (const index of statuses) {
    const line = lines[index].replace(/\r$/, "");
    const start = bom + lines.slice(0, index).reduce((n, one) => n + one.length + 1, 0);
    if (statuses.length !== 1 || !md.withoutAnyCode.slice(start).startsWith("Status: open")) {
      refuse(source, index + 1, "leave one open status outside code");
    } else if (status === undefined || /^\s*(?:Status:\s*)?open\b/i.test(status) || /[\r\n]/.test(status)) {
      refuse(source, index + 1, 'give a closing --status or --status ""');
    } else {
      let end = start + line.length;
      if (!status) {
        end += text.slice(end).match(/^\r?\n/)?.[0].length ?? 0;
        if (start >= at) following = text.slice(at, start) + text.slice(end);
      }
      edit(source, start, end, status ? "Status: " + status : "", true);
    }
  }
  if (!statuses.length && status !== undefined) refuse(source, 1, "omit --status, there is no open status");
  let where = note;
  if (successor !== undefined) {
    const [path, anchor] = successor.split("#");
    const name = anchor && p.currentDocs.includes(path) && p.markdown(path).anchorName(anchor);
    if (!p.currentDocs.includes(path) || path === source || successor.split("#").length > 2 ||
        (anchor !== undefined && (!name || p.markdown(path).ambiguous(anchor)))) {
      refuse(source, 1, `choose a current successor and an existing anchor: ${successor}`);
    }
    where = `[Current](${encode(relative(target, path))}${name ? "#" + encode(name) : ""})`;
  }
  const banner = p.profile.history.banner + " " + (where ?? "");
  const gap = /^\r?\n[ \t]*\r?\n/.test(following) ? "" : eol;
  edit(source, at, at, heading ? eol + eol + banner + gap : banner + eol + eol, true);
}

function referenceEdits(p, refs, options, target, edit, kept, refuse) {
  const { source, successor } = options;
  const { decisions, research } = p.profile;
  const isRecord = recordLines(p);
  const rows = new Map();
  if (decisions) {
    if (!p.all.includes(decisions.file)) refuse(decisions.file, 1, "restore the decision table");
    else for (const row of decisionRows(p)) {
      rows.set(row.line, row);
      const visible = refs.filter(ref => ref.file === decisions.file && ref.line === row.line && !ref.definition).map(ref => ref.url);
      for (const url of rowTargets(row)) {
        if (p.targetOf(decisions.file, url)?.path !== source) continue;
        const at = visible.indexOf(url);
        if (at < 0) refuse(decisions.file, row.line, `update ${row.name} by hand, only the table reader sees ${url}`);
        else visible.splice(at, 1);
      }
    }
  }
  let last = 0;
  if (research) {
    if (!p.all.includes(research.items)) refuse(research.items, 1, "restore the items file");
    else {
      const { lastOpenLine, reason } = openItems(p.markdown(research.items), research);
      if (reason) refuse(research.items, 1, reason);
      last = lastOpenLine;
    }
  }
  for (const ref of refs) {
    const { file, path, line, pin, url, valid, start, end, html } = ref;
    const here = file === source;
    const incoming = path === source;
    const keep = why => kept.push(`${file}:${line}: ${why}: ${url}`);
    const stop = why => { ref.blocked = true; refuse(file, line, `${why}: ${url}`); };
    if (ref.issue) { refuse(file, line, ref.issue); continue; }
    if (!here && !incoming) {
      if (valid === false) keep("already broken");
      continue;
    }
    if (pin && incoming) {
      if (p.inHistory(file)) keep("record only");
      else stop("remove or update this pin first");
      continue;
    }
    if (!here && !isRecord(file, line) && !ref.used) {
      const row = file === decisions?.file && rows.get(line);
      const open = file === research?.items && !ref.image && !ref.definition && !html && line <= last;
      stop(`update ${open ? "the open item" : row ? row.name : "this link"} first${successor ? " (consider " + successor + ")" : ""}`);
      continue;
    }
    const address = addressOf(url);
    if (html && here && path && address && !address.startsWith("/")) { stop("update this HTML target by hand"); continue; }
    if (valid === false) { keep("already broken"); continue; }
    if (here && (pin ? !/^\.\.?\//.test(pin.rawPath) : !path || !address || (address.startsWith("/") && !incoming))) {
      keep("unchanged");
      continue;
    }
    if (html || start === undefined) { stop("update this target by hand"); continue; }
    const written = p.read(file).slice(start, end);
    const part = pin ? written : addressOf(written);
    if (!pin && decodeString(part) !== address) { stop("update this target by hand"); continue; }
    const next = relative(here ? target : file, incoming ? target : path);
    const value = pin ? (/^\.\.?\//.test(next) ? next : "./" + next)
      : address.startsWith("/") ? "/" + encode(target) : encode(next);
    if (part !== value) edit(file, start, end, value + written.slice(part.length));
    else keep("unchanged");
  }
  for (const { file, line, path, lexical } of p.written) {
    const issue = p.pathIssue(file, lexical, path, source);
    if (issue) refuse(file, line, issue);
    else if (lexical === source) refuse(file, line, `update ${path} first`);
  }
}

function writtenPaths(p, resolve, source, read) {
  const paths = [...pathsInCode(p, resolve), ...pathsInDocuments(p)]
    .filter(site => site.file !== source)
    .map(site => ({ ...site, lexical: site.lexical ?? site.path }));
  const isRecord = recordLines(p);
  for (const file of p.documents) {
    if (p.inCore(file)) continue;
    for (const { path, line } of importSites(p, file)) {
      if (isRecord(file, line)) continue;
      const one = read(file, () => resolveImport(p, file, path));
      if (!one || one.problem === "outside") continue;
      const lexical = one.lexical ?? one.path;
      if (lexical) paths.push({ file, line, path: "@" + path, lexical });
    }
  }
  return paths;
}

// Pair both the use and its definition. A replacement consumes its old offsets, an insertion shifts them.
function accept(before, after, refs, changes, source, target, successor, bannerEnd, refuse) {
  const moved = file => file === source ? target : file;
  function offset(file, at) {
    if (at === undefined) return;
    let result = at;
    for (const { start, end, value } of changes.get(file) ?? []) {
      if (start > at) break;
      if (end > at) return null;
      result += value.length - (end - start);
    }
    return result;
  }
  const key = (file, at) => file + "\0" + at;
  const remaining = new Map(references(after, target).map(ref => [key(ref.file, ref.at), ref]));
  for (const old of refs) {
    const { file, at, pin, path, valid, url, line } = old;
    const id = key(moved(file), offset(file, at));
    const now = remaining.get(id);
    remaining.delete(id);
    if (old.issue || old.blocked) continue;
    if (pin && before.inHistory(file) && path === source && now?.url === url) continue;
    if (now?.issue) { refuse(file, line, now.issue); continue; }
    if (!now || !!pin !== !!now.pin || old.html !== now.html || old.definition !== now.definition ||
        old.image !== now.image || offset(file, old.owner) !== now.owner ||
        (valid === undefined && file !== source && now.url !== url) ||
        (valid === false ? now.valid !== false || now.url !== url : now.valid !== valid || now.path !== moved(path) ||
          (!pin && suffix(url) !== suffix(now.url)) || offset(old.doc, old.place) !== now.place ||
          (pin && (pin.anchor !== now.pin.anchor || pin.hash !== now.pin.hash ||
            pin.startLine !== now.pin.startLine || pin.endLine !== now.pin.endLine)))) {
      refuse(file, line, `the move would change or lose this reference: ${url}`);
    }
  }
  const md = after.markdown(target);
  md.lines.slice(0, 12).forEach((line, index) => {
    if (openStatus.test(line)) refuse(target, index + 1, "remove the open status");
  });
  for (const ref of remaining.values()) {
    const added = ref.file === target && changes.get(source)?.some(change => change.insert &&
      ref.at >= change.after && ref.at < change.after + change.value.length);
    if (!added || ref.issue || !ref.valid) refuse(ref.file, ref.line, ref.issue ?? `check the new reference: ${ref.url}`);
  }
  if (successor) {
    const [path, anchor] = successor.split("#");
    const at = bannerEnd + 1;
    const link = remaining.get(key(target, at));
    const place = anchor && before.currentDocs.includes(path) ? before.place(path, anchor) : undefined;
    if (!link || link.pin || link.image || link.definition || link.path !== path || link.place !== offset(path, place)) {
      refuse(target, lineAt(md.text, at), "make sure the banner shows the successor link to the requested passage");
    }
  }
  for (const file of before.all.filter(file => file.endsWith(".md"))) {
    const md = after.markdown(moved(file));
    for (const { name, line, at } of before.markdown(file).anchors) {
      if (!md.anchors.some(one => one.name === name && one.at === offset(file, at))) refuse(file, line, `the move would change #${name}`);
    }
    for (const { name, line } of md.anchors) {
      if (md.ambiguous(name) && !before.markdown(file).ambiguous(name)) refuse(moved(file), line, `keep #${name} unique`);
    }
  }
}

export function plan(s, options) {
  const { source, successor, note } = options;
  const { profile, gitDir, entries, bytes } = s;
  const refusals = [...s.errors], kept = [], lost = [], operations = [];
  const result = { refusals, operations, kept, lost, gitDir };
  const refuse = (file, line, reason) => refusals.push(`${file}:${line}: ${reason}`);
  const target = destination(profile, source);
  const p = view(s);
  if ((successor === undefined) === (note === undefined) || (note !== undefined && (!note.trim() || /[\r\n]/.test(note)))) {
    refuse(source, 1, "give either --successor or a one-line --note");
  }
  operations.push(...checkInputs(s, p, source, target, refuse));
  const changes = new Map();
  function edit(file, start, end, value, insert = false) {
    if (!changes.has(file)) changes.set(file, []);
    const edits = changes.get(file);
    if (!edits.some(one => one.start === start && one.end === end && one.value === value)) edits.push({ start, end, value, insert });
  }
  let refs = references(p, source);
  if (target && target !== source && p.currentDocs.includes(source)) sourceEdits(p, options, target, edit, refuse);
  const status = changes.get(source)?.find(change => change.end > change.start);
  if (status) refs = refs.filter(ref => {
    if (ref.file !== source || ref.issue || !ref.valid || ref.at < status.start || ref.until > status.end ||
        (ref.pin && ref.path === source)) return true;
    lost.push(`${source}:${ref.line}: lost with the status line: ${ref.url}`);
    return false;
  });
  referenceEdits(p, refs, options, target ?? source, edit, kept, refuse);
  const tracked = new Map(s.index.map(row => [nameOf(row), row]));
  const dirty = new Set(s.changes?.items.flatMap(item => [item.path, item.from]));
  const committed = new Map(s.head.map(row => [nameOf(row), row.split("\t")[0]]));
  for (const file of new Set([source, ...changes.keys()])) {
    const old = bytes.get(file);
    const entry = /^H (100(?:644|755)) (\w+) 0\t/.exec(tracked.get(file));
    if (!entry || committed.get(file) !== `${entry[1]} blob ${entry[2]}` || dirty.has(file)) {
      refuse(file, 1, "track and commit this file first");
    }
    if (!old) continue;
    if (!Buffer.from(old.toString()).equals(old)) refuse(file, 1, "save as UTF-8 first");
    if (!p.inside(file)) refuse(file, 1, "use a file without symbolic links");
    if (!target || !changes.has(file)) continue;
    const text = old.toString();
    const edits = changes.get(file).sort((a, b) => a.start - b.start || a.end - b.end);
    let cursor = 0, out = "";
    for (const change of edits) {
      const { start, end, value } = change;
      if (start < cursor) { refuse(file, lineAt(text, start), "separate overlapping edits"); continue; }
      out += text.slice(cursor, start);
      change.after = out.length;
      change.line = lineAt(text, start);
      out += value;
      cursor = end;
    }
    const next = Buffer.from(out + text.slice(cursor));
    const mode = entries.get(file).mode;
    if (file === source) operations.push({ kind: "create", file: target, next, mode, edits });
    else operations.push({ kind: "rewrite", file, old, next, mode, edits });
  }
  if (!target || !changes.has(source) || p.has(target)) return result;
  operations.push({ kind: "delete", file: source, old: bytes.get(source), mode: entries.get(source).mode });
  for (const { file } of operations) {
    let dir = dirname(file);
    while (!entries.has(dir) && dir !== ".") dir = dirname(dir);
    if (entries.get(dir)?.type === "dir" && entries.get(dir).dev !== s.dev) refuse(file, 1, "keep the folder and Git directory on one filesystem");
  }
  const banner = changes.get(source).find(one => one.insert && one.start === one.end);
  const bannerEnd = banner.after + banner.value.indexOf(profile.history.banner) + profile.history.banner.length;
  const created = operations.find(op => op.kind === "create");
  if (lineAt(created.next.toString(), bannerEnd) > 10) refuse(source, banner.line, "put the title earlier so the banner fits in ten lines");
  if (s.blocked) return result;
  const after = view(s, operations);
  for (const { file, line, path, lexical } of p.written) {
    const issue = after.pathIssue(file, lexical, path, target);
    if (issue && !p.pathIssue(file, lexical, path, source)) refuse(file, line, issue);
  }
  accept(p, after, refs, changes, source, target, successor, bannerEnd, refuse);
  if (!refusals.length) {
    // Only existence and kind bind a path outside the project, except for the destination filesystem.
    const paths = [...entries].map(([file, entry]) => [file, s.project.has(file) ? entry : { type: entry.type }]);
    const facts = { ...s, project: [...s.project], entries: paths, bytes: [...bytes].map(([file, data]) => [file, hash(data)]) };
    result.digest = "v1:" + hash(JSON.stringify([facts, options, operations]));
  }
  return result;
}

function matches(path, bytes, permissions) {
  const stat = fs.lstatSync(path);
  return stat.isFile() && mode(stat) === permissions && fs.readFileSync(path).equals(bytes);
}

// Publish only a complete file. Opening the final name with wx would let a second writer
// open that same inode before our first write. link fails if the name has since been taken.
function publish(backup, path, next, permissions) {
  const temp = join(backup, randomUUID());
  const fd = fs.openSync(temp, "wx", permissions);
  try {
    fs.writeFileSync(fd, next);
    fs.fchmodSync(fd, permissions);
    if (fs.fstatSync(fd).ino !== fs.lstatSync(temp).ino || !matches(temp, next, permissions)) {
      throw new Error(`${temp} changed during writing`);
    }
  } finally { fs.closeSync(fd); }
  fs.linkSync(temp, path);
  if (!matches(path, next, permissions)) throw new Error(`${path} changed during writing`);
  fs.unlinkSync(temp);
  try {
    if (!matches(path, next, permissions)) throw new Error(`${path} changed during writing`);
  } catch (error) {
    // A replacement during unlink can remove the last name of the reviewed bytes.
    fs.writeFileSync(temp, next, { flag: "wx", mode: permissions });
    throw error;
  }
}

export function apply(root, { gitDir, operations, refusals, digest }) {
  if (refusals.length || !digest) throw new Error("preview again first");
  let backup;
  const state = operations.map(() => "not written");
  try {
    backup = fs.mkdtempSync(join(gitDir, "retire-"));
    const folders = new Set();
    for (const [index, { kind, file, old, next, mode }] of operations.entries()) {
      const path = join(root, file);
      for (let dir = dirname(file); dir !== "."; dir = dirname(dir)) {
        if (!fs.lstatSync(join(root, dir)).isDirectory()) throw new Error(`${dir} changed`);
      }
      if (kind === "mkdir") fs.mkdirSync(path);
      else {
        if (old) {
          const saved = join(backup, file);
          let parent = backup;
          for (const part of file.split("/").slice(0, -1)) {
            parent = join(parent, part);
            if (!folders.has(parent)) fs.mkdirSync(parent);
            folders.add(parent);
          }
          if (fs.lstatSync(saved, { throwIfNoEntry: false })) throw new Error(`${saved} is taken`);
          fs.renameSync(path, saved);
          state[index] = "partly written";
          if (!matches(saved, old, mode)) {
            fs.linkSync(saved, path);
            // Keep the other name too: a writer may already have replaced the restored path.
            state[index] = "not written";
            throw new Error(`${file} changed, preview again`);
          }
        }
        if (next) {
          state[index] = "partly written";
          publish(backup, path, next, mode);
        }
        if (kind === "delete" && fs.lstatSync(path, { throwIfNoEntry: false })) throw new Error(`${file} appeared again`);
      }
      state[index] = "written";
    }
    return backup;
  } catch (error) {
    throw new Error([error.message, backup ? `Backup: ${backup}` : "No backup created",
      ...operations.map(({ file }, index) => `${state[index]}: ${file}`)].join("\n"));
  }
}

const quote = value => /^[\w./][\w./#-]*$/.test(value) ? value : "'" + value.replaceAll("'", "'\\''") + "'";

export function retire(root, options, digest) {
  const s = snapshot(root, options);
  const change = plan(s, options);
  if (change.refusals.length) throw new Error(change.refusals.join("\n") + (digest === undefined ? "" : "\nPreview again after fixing these."));
  if (digest !== undefined) {
    if (digest !== change.digest) throw new Error("The plan changed. Preview again.");
    console.log(`Backup: ${apply(root, change)}`);
    return;
  }
  for (const { kind, file, edits = [], old } of change.operations) {
    console.log(`${kind} ${file}`);
    for (const { start, end, value, line } of edits) {
      const text = (old ?? s.bytes.get(options.source)).toString();
      console.log(`  ${line}: ${JSON.stringify(text.slice(start, end))} -> ${JSON.stringify(value)}`);
    }
  }
  for (const item of change.lost) console.log(item);
  for (const item of change.kept) console.log(`keep ${item}`);
  console.log("Confirmation approves only these edits. Review what they mean separately.");
  const args = ["--root", quote(root)];
  for (const key of ["successor", "note", "status"]) {
    const value = options[key];
    if (value === undefined) continue;
    if (value.startsWith("-")) args.push(`--${key}=${quote(value)}`);
    else args.push("--" + key, quote(value));
  }
  args.push("--apply", change.digest);
  if (options.source.startsWith("-")) args.push("--", quote(options.source));
  else args.unshift(quote(options.source));
  console.log(`docaxioms retire ${args.join(" ")}`);
}
