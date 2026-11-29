// Brings docaxioms's pinned specification core into a project, and keeps it up to date.
// A project holds a copy of core/ (pure-text axioms, guide, gardening protocol, licence),
// pinned in its docaxioms.json by package version (and commit when from git) plus each file's SHA-256 (A4).
// Nothing of a project's own is ever overwritten: init renames aside a file whose place a template takes.
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, posix, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { decodeString } from "micromark-util-decode-string";
import { resolveTarget } from "./check.mjs";
import { ATTRIBUTES, ATTRIBUTES_FILE, sha256, sha256Lf, toLf } from "./eol.mjs";
import { commitOf, git, inGitRepo } from "./git.mjs";
import { rewriteDestinations } from "./markdown.mjs";

const HERE = dirname(dirname(fileURLToPath(import.meta.url)));
const DIR = "docaxioms";
const DOCS = "docs";
const AXIOMS = "AXIOMS.lock.md";
// The templates whose place a project's own file of that name gives up: entry, card, index and plan. Its decisions,
// log and history README are records, and stay.
const REPLACED = ["AGENTS.md", "CLAUDE.md", "CURRENT.md", `${DOCS}/README.md`, `${DOCS}/plan.md`];
const aside = (file) => file.replace(/\.md$/, ".project.md");
const hash = (file) => sha256(readFileSync(file));
const stop = (why) => { throw new Error(why); };

export function packageVersion(from = HERE) {
  const pkgPath = join(from, "package.json");
  if (!existsSync(pkgPath)) stop("package.json of this docaxioms checkout does not exist");
  return JSON.parse(readFileSync(pkgPath, "utf8")).version;
}

/** Clean git checkout commit SHA, or undefined when installed as an npm package (no .git). */
export function source(from = HERE) {
  if (!existsSync(join(from, ".git"))) return undefined;
  if (git(from, ["status", "--porcelain"]).out.trim()) stop("this checkout of docaxioms has uncommitted changes: a project pins a commit");
  return commitOf(from, "HEAD") ?? stop("this checkout of docaxioms has no commit yet: a project pins a commit");
}

/**
 * The command that checks `project`, as typed from `cwd` in a POSIX shell. It changes into the project first,
 * so that npx finds the project's own installation; the directory is quoted so that the shell reads it literally,
 * and starts with `./` or `../` so that `cd` neither searches CDPATH nor reads it as an option.
 */
export function checkCommand(project, cwd = process.cwd()) {
  const run = "npx --no-install docaxioms check";
  const rel = relative(cwd, project).split(sep).join("/");
  if (!rel) return run;
  const dir = isAbsolute(rel) || /^(\.\.\/|\.\.$)/.test(rel) ? rel : `./${rel}`;
  const quoted = /^[\w./:@%+=,-]+$/.test(dir) ? dir : `'${dir.replace(/'/g, "'\\''")}'`;
  return `cd ${quoted} && ${run}`;
}

const CORE = () => readdirSync(join(HERE, "core")).filter((name) => !name.startsWith(".")).sort();

/** Before anything is written: the core to copy is LF. A project pins its bytes, so CRLF would be pinned with them. */
function requireLfCore() {
  const crlf = CORE().filter((name) => readFileSync(join(HERE, "core", name)).includes("\r\n"));
  if (crlf.length) stop(`this docaxioms has CRLF line endings in core/${crlf[0]}: check it out with LF, or install the package`);
}

/** Where a project holds the core: a folder of its own, inside the project. */
function folder(project, profile) {
  const dir = profile.core?.dir ?? DIR;
  // Its parts are separated by `/` on every system; a `\\` would be read as a separator by Windows alone.
  const inside = typeof dir === "string" && dir !== "" && !dir.includes("\\") && !isAbsolute(dir) && posix.normalize(dir) === dir && !dir.split("/").includes("..") && dir !== ".";
  return inside ? dir : stop(`core.dir "${dir}" is not a folder inside the project`);
}

function putCore(project, profile, commit) {
  const dir = folder(project, profile);
  const core = join(project, dir);
  mkdirSync(core, { recursive: true });
  // What the core no longer has: only files the project's pin names, which `update` found unchanged.
  for (const name of Object.keys(profile.core?.files ?? {})) {
    if (!CORE().includes(name) && existsSync(join(core, name))) rmSync(join(core, name));
  }
  for (const name of CORE()) {
    const to = join(core, name);
    if (existsSync(to)) {
      if (hash(to) === hash(join(HERE, "core", name))) continue;
      chmodSync(to, 0o644);
    }
    copyFileSync(join(HERE, "core", name), to);
    chmodSync(to, name === AXIOMS ? 0o444 : 0o644);
  }
  const coreMeta = {
    dir,
    source: "https://github.com/Zephinel/docaxioms",
    version: packageVersion(),
    ...(commit ? { commit } : {}),
    files: Object.fromEntries(CORE().map((name) => [name, hash(join(core, name))])),
  };
  // Written only when it differs, and made writable first: a read-only one must not stop update halfway.
  const attributes = join(core, ATTRIBUTES_FILE);
  if (!existsSync(attributes) || readFileSync(attributes, "utf8") !== ATTRIBUTES) {
    if (existsSync(attributes)) chmodSync(attributes, 0o644);
    writeFileSync(attributes, ATTRIBUTES);
  }
  profile.core = coreMeta;
  writeFileSync(join(project, "docaxioms.json"), `${JSON.stringify(profile, null, 2)}\n`);
}

/** A folder inside the project, named so that it reads the same in a Markdown link, a glob and a path. */
function chosen(value, what, example) {
  const dir = String(value).replace(/\/+$/, "");
  const parts = dir.split("/");
  if (!dir || !parts.every((part) => /^[\w.-]+$/.test(part) && part !== "." && part !== "..")) {
    stop(`the ${what} folder "${value}" is not a folder inside the project named with letters, digits, _, . or -, such as ${example}`);
  }
  const skipped = parts.find((part) => [".git", "node_modules"].includes(part.toLowerCase()));
  if (skipped) stop(`the ${what} folder cannot be in ${skipped}/, which the check does not read`);
  return dir;
}

// Compared without case: on a file system that ignores case, Docaxioms/ is docaxioms/.
const within = (dir, outer) => `${dir.toLowerCase()}/`.startsWith(`${outer.toLowerCase()}/`);

/** The folder a project chooses at init for its documents, apart from the core's. */
export function docsFolder(value = DOCS, core = DIR) {
  const dir = chosen(value, "documents", "docs or doc/dev");
  if (within(dir, core)) stop(`the documents folder cannot be in ${core}/, which holds the pinned specification`);
  return dir;
}

/** The folder a project chooses at init for the pinned specification. */
export function coreFolder(value = DIR) {
  return chosen(value, "core", "docaxioms or spec/docaxioms");
}

/** The profile a new project starts from, with its documents in `folder`. */
export function templateProfile(folder = DOCS) {
  const escaped = folder.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return JSON.parse(readFileSync(join(HERE, "templates", "docaxioms.json"), "utf8"), (key, value) => {
    if (typeof value !== "string") return value;
    // Another folder: it, and its name or docs/ in a subfolder. The rest of a root docs/ is then something else's.
    if (key === "reachable") return folder === DOCS ? value : `^(?:${escaped}/|(?!${DOCS}/).+/(?:${escaped}|${DOCS})/)`;
    return value.startsWith(`${DOCS}/`) ? `${folder}/${value.slice(DOCS.length + 1)}` : value;
  });
}

/** Why `project` cannot be set up, or undefined when it can. */
export function initRefusal(project, core = DIR) {
  if (!existsSync(project) || !statSync(project).isDirectory()) return `${project} is not a folder`;
  if (existsSync(join(project, "docaxioms.json"))) return "the project already has a docaxioms.json: run docaxioms update instead";
  if (existsSync(join(project, core))) return `the project already has a ${core}/ folder of its own; move it first, or name another with --core`;
  return undefined;
}

/**
 * Before anything is written: every place init would write is inside the project, reached through real folders
 * only. A symbolic link on the way, even a broken one, a file where a folder must be, a folder where a file must
 * be, or a name that differs only in case from one that is there, stops it.
 */
function preflight(project, targets) {
  // The plan itself first: no file where another planned path needs a folder, and no two paths that differ only in case.
  const folders = new Map();
  for (const folder of targets.flatMap((target) => target.split("/").slice(0, -1).map((_, index, parts) => parts.slice(0, index + 1).join("/")))) {
    const other = folders.get(folder.toLowerCase());
    if (other && other !== folder) stop(`${other}/ and ${folder}/ differ only in case`);
    folders.set(folder.toLowerCase(), folder);
  }
  const files = new Map();
  for (const target of targets) {
    const key = target.toLowerCase();
    if (folders.has(key)) stop(`${target} would be both a file and the folder ${folders.get(key)}/; choose another documents folder`);
    if (files.has(key) && files.get(key) !== target) stop(`${files.get(key)} and ${target} differ only in case`);
    files.set(key, target);
  }
  for (const target of targets) {
    const parts = target.split("/");
    let at = project;
    for (const [index, part] of parts.entries()) {
      const there = readdirSync(at);
      const alias = there.find((name) => name !== part && name.toLowerCase() === part.toLowerCase());
      if (alias) stop(`${parts.slice(0, index).concat(alias).join("/")} differs from ${parts.slice(0, index + 1).join("/")} only in case; rename it, or choose that name`);
      at = join(at, part);
      if (!there.includes(part)) break;
      const stat = lstatSync(at);
      const where = parts.slice(0, index + 1).join("/");
      if (stat.isSymbolicLink()) stop(`${where} is a symbolic link; init and update write only through real folders`);
      if (index < parts.length - 1 && !stat.isDirectory()) stop(`${where} is not a folder, but ${target} is to be made in it`);
      if (index === parts.length - 1 && stat.isDirectory()) stop(`${where} is a folder, but init would make a file there`);
    }
  }
}

/**
 * Before anything is written: which of the project's own files make room for a template. A CLAUDE.md that only
 * imports AGENTS.md is what the template would be, so it stays.
 */
function toRename(project, plan, targets) {
  const renames = new Map(plan
    .filter(({ rel, to }) => REPLACED.includes(rel) && existsSync(join(project, to))
      // Only a file is opened: reading a pipe would wait for whoever writes to it.
      && !(rel === "CLAUDE.md" && lstatSync(join(project, to)).isFile() && readFileSync(join(project, to), "utf8").trim() === "@AGENTS.md"))
    .map(({ to }) => [to, aside(to)]));
  // The new names are places to write too: a link, or a name that differs only in case, stops it.
  preflight(project, [...targets, ...renames.values()]);
  const repository = renames.size > 0 && inGitRepo(project);
  for (const [from, to] of renames) {
    if (!lstatSync(join(project, from)).isFile()) stop(`${from} is not a file, so it cannot make room for the template`);
    if (existsSync(join(project, to))) stop(`${to} already exists: move it first, so that ${from} can be renamed to it`);
    // Renaming an ignored file would let it be committed; an ignored new name would take it out of git and the check.
    for (const path of repository ? [from, to] : []) {
      if (git(project, ["check-ignore", "-q", "--", path], [0, 1]).status === 0) stop(`${path} is ignored by git, so init would not rename ${from} to ${to}`);
    }
  }
  return renames;
}

const safeDecode = (text) => {
  try { return decodeURIComponent(text); } catch { return text; }
};

/**
 * The new spelling of a link destination of `file` that leads to a renamed file, or undefined. It is read as the
 * link check reads it, escapes, character references and percent signs included, and only `.project` is put in.
 */
function redirected(project, file, written, renames) {
  const url = decodeString(written);
  if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) return undefined;
  const path = url.split("#")[0].split("?")[0];
  const name = safeDecode(path);
  if (!/\.md$/i.test(name)) return undefined;
  const { path: target, outside } = resolveTarget(file, path);
  // Another case of a name leads to the file only where the file system does not tell case apart.
  const there = renames.has(target)
    || ([...renames.keys()].some((from) => from.toLowerCase() === target.toLowerCase()) && existsSync(join(project, target)));
  if (outside || !there) return undefined;
  for (let at = 1; at < written.length; at += 1) {
    if (safeDecode(decodeString(written.slice(0, at))) === name.slice(0, -3)) return `${written.slice(0, at)}.project${written.slice(at)}`;
  }
  return undefined;
}

/** What a renamed file holds under its new name: its bytes, with links to renamed files pointing at their new names. */
function relinked(project, file, renames) {
  const bytes = readFileSync(join(project, file));
  const text = bytes.toString("utf8");
  // Bytes that are not UTF-8 would not survive being written back.
  if (!Buffer.from(text, "utf8").equals(bytes)) return bytes;
  const next = rewriteDestinations(text, (written) => redirected(project, file, written, renames));
  return next === text ? bytes : Buffer.from(next, "utf8");
}

/**
 * Runs `steps`, which change the project only through the operations given to it. Each one fails rather than
 * overwrite, and when a later one fails, the earlier ones are undone.
 */
function allOrNothing(project, steps) {
  const undo = [];
  // An aside copy stays when its original could not be put back.
  const keep = new Set();
  const at = (path) => join(project, path);
  const operations = {
    /** Makes each missing folder of `path`. */
    folders(path) {
      const parts = path.split("/");
      for (let end = 1; end <= parts.length; end += 1) {
        const folder = parts.slice(0, end).join("/");
        if (existsSync(at(folder))) continue;
        mkdirSync(at(folder));
        undo.push(() => rmdirSync(at(folder)));
      }
    },
    /** Makes the folder `path`, which must not be there, with all it will hold. */
    own(path) {
      if (path.includes("/")) this.folders(posix.dirname(path));
      mkdirSync(at(path));
      undo.push(() => rmSync(at(path), { recursive: true, force: true }));
    },
    /** Makes a file that is not there. */
    create(path, data, mode) {
      writeFileSync(at(path), data, { flag: "wx" });
      undo.push(() => { if (!keep.has(path)) unlinkSync(at(path)); });
      if (mode !== undefined) chmodSync(at(path), mode);
    },
    /** Removes a file whose content is now in `copy`. */
    remove(path, copy) {
      const data = readFileSync(at(path));
      const { mode } = statSync(at(path));
      unlinkSync(at(path));
      undo.push(() => {
        try {
          writeFileSync(at(path), data, { flag: "wx" });
          chmodSync(at(path), mode);
        } catch (error) {
          keep.add(copy);
          throw error;
        }
      });
    },
    /** A file this run will have written, if it gets that far. */
    written(path) { undo.push(() => rmSync(at(path), { force: true })); },
  };
  try {
    steps(operations);
  } catch (error) {
    const left = [];
    for (const one of undo.reverse()) {
      try { one(); } catch (failure) { left.push(failure.message); }
    }
    if (left.length) error.message += `; not everything could be undone: ${left.join("; ")}`;
    throw error;
  }
}

/** What the new entry says first while the project's own files, renamed, still hold what it requires. */
const readFirst = (renames) => `**Read first.** This project is moving to docaxioms. These are its own files from before; read all of them before any work, and keep to what they require until it has moved:

${[...renames.values()].map((file) => `- [\`${file}\`](${file})`).join("\n")}
`;

export function init(project, commit, { docs = DOCS, core = DIR } = {}) {
  const dir = coreFolder(core);
  const folder = docsFolder(docs, dir);
  if (within(dir, folder)) stop(`the core folder ${dir}/ cannot be in the documents folder ${folder}/`);
  const refusal = initRefusal(project, dir);
  if (refusal) stop(refusal);
  requireLfCore();
  // The templates keep their documents in docs/ and the specification in docaxioms/; a project that chose other
  // folders gets them there, and the links and settings that name them point there too.
  const folders = { [DOCS]: folder, [DIR]: dir };
  const moved = (text) => text.replace(new RegExp(`(?<![\\w./-])(${DOCS}|${DIR})/`, "g"), (_, name) => `${folders[name]}/`);
  const plan = [];
  const list = (from, rel, to, top) => {
    for (const entry of readdirSync(from, { withFileTypes: true })) {
      const inner = rel ? `${rel}/${entry.name}` : entry.name;
      const place = top && entry.name === DOCS ? folder : (to ? `${to}/${entry.name}` : entry.name);
      if (entry.isDirectory()) list(join(from, entry.name), inner, place, false);
      else if (entry.name !== "docaxioms.json") plan.push({ from: join(from, entry.name), rel: inner, to: place, top });
    }
  };
  list(join(HERE, "templates"), "", "", true);
  const targets = [...plan.map((one) => one.to), ...[...CORE(), ATTRIBUTES_FILE].map((name) => `${dir}/${name}`), "docaxioms.json"];
  preflight(project, targets);
  const renames = toRename(project, plan, targets);
  // Everything to be written is worked out before anything is.
  const asides = [...renames].map(([from, to]) => ({ from, to, data: relinked(project, from, renames), mode: statSync(join(project, from)).mode }));
  const made = [];
  const templates = plan.filter(({ to }) => renames.has(to) || !existsSync(join(project, to))).map(({ from, rel, to, top }) => {
    let data = top ? moved(readFileSync(from, "utf8")) : readFileSync(from);
    if (rel === "AGENTS.md" && renames.size) data = data.replace("\n\n", () => `\n\n${readFirst(renames)}\n`);
    if (rel === "CLAUDE.md" && renames.has(to)) data += `@${renames.get(to)}\n`;
    return { to, data };
  });
  const record = { docs: folder, ...(renames.size ? { replaced: Object.fromEntries(renames) } : {}) };
  allOrNothing(project, (change) => {
    // First, and only if it is not there: of two runs at once, one stops here.
    change.own(dir);
    // Every file is under its new name before the first original goes.
    for (const { to, data, mode } of asides) change.create(to, data, mode);
    for (const { from, to } of asides) change.remove(from, to);
    for (const { to, data } of templates) {
      if (to.includes("/")) change.folders(posix.dirname(to));
      change.create(to, data);
      made.push(to);
    }
    change.written("docaxioms.json");
    putCore(project, { core: { dir }, ...templateProfile(folder), init: record }, commit);
  });
  return made;
}

export function update(project, commit, { acceptAxioms = false } = {}) {
  const file = join(project, "docaxioms.json");
  if (!existsSync(file)) stop("the project has no docaxioms.json: run docaxioms init first");
  const profile = JSON.parse(readFileSync(file, "utf8"));
  const pinned = profile.core?.files ?? {};
  const where = folder(project, profile);
  const dir = join(project, where);
  for (const name of Object.keys(pinned)) {
    if (name !== basename(name)) stop(`docaxioms.json pins ${name}, which is not a file of the core folder`);
  }
  requireLfCore();
  const names = new Set([...CORE(), ...Object.keys(pinned), ATTRIBUTES_FILE]);
  preflight(project, [...[...names].map((name) => `${where}/${name}`), "docaxioms.json"]);
  for (const [name, pin] of Object.entries(pinned)) {
    // A copy that differs only in line endings, from a checkout that wrote CRLF, is the pinned one: update makes it LF.
    if (existsSync(join(dir, name)) && hash(join(dir, name)) !== pin && sha256Lf(readFileSync(join(dir, name))) !== pin) {
      stop(`${where}/${name} was changed in the project: make that change in docaxioms first, then update`);
    }
  }
  if (existsSync(dir)) {
    const attributes = join(dir, ATTRIBUTES_FILE);
    const there = lstatSync(attributes, { throwIfNoEntry: false });
    if (there && !(there.isFile() && toLf(readFileSync(attributes, "utf8")) === ATTRIBUTES)) {
      stop(`${where}/${ATTRIBUTES_FILE} does not hold the line docaxioms writes there (${ATTRIBUTES.trim()}): move it first`);
    }
    for (const name of readdirSync(dir).filter((one) => one !== ".DS_Store" && one !== ATTRIBUTES_FILE)) {
      if (!(name in pinned)) stop(`${where}/${name} is not one of the core files: move it out of ${where}/ first`);
    }
  }
  if (pinned[AXIOMS] && pinned[AXIOMS] !== hash(join(HERE, "core", AXIOMS)) && !acceptAxioms) {
    stop("the axioms changed: only on the owner's word (A0). With it, use --accept-axioms and add a decision that quotes it");
  }
  putCore(project, profile, commit);
}
