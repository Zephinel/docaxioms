// Brings docaxioms's pinned specification core into a project, and keeps it up to date.
// A project holds a copy of core/ (pure-text axioms, guide, gardening protocol, licence),
// pinned in its docaxioms.json by package version (and commit when from git) plus each file's SHA-256 (A4).
// Nothing of a project's own is ever overwritten.
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, normalize, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { ATTRIBUTES, ATTRIBUTES_FILE, sha256, sha256Lf, toLf } from "./eol.mjs";
import { commitOf, git } from "./git.mjs";

const HERE = dirname(dirname(fileURLToPath(import.meta.url)));
const DIR = "docaxioms";
const DOCS = "docs";
const AXIOMS = "AXIOMS.lock.md";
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
  const inside = typeof dir === "string" && dir !== "" && !isAbsolute(dir) && normalize(dir) === dir && !dir.split("/").includes("..") && dir !== ".";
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

/**
 * The documents folder a project chooses at init: a folder inside the project, apart from the core's. Each part of
 * its path is letters, digits, `_`, `.` or `-`, so that it reads the same in a Markdown link, a glob and a path.
 */
export function docsFolder(value = DOCS) {
  const dir = String(value).replace(/\/+$/, "");
  const parts = dir.split("/");
  if (!dir || !parts.every((part) => /^[\w.-]+$/.test(part) && part !== "." && part !== "..")) {
    stop(`the documents folder "${value}" is not a folder inside the project named with letters, digits, _, . or -, such as docs or doc/dev`);
  }
  // Compared without case: on a file system that ignores case, Docaxioms/ is docaxioms/.
  if (parts[0].toLowerCase() === DIR) stop(`the documents folder cannot be in ${DIR}/, which holds the pinned specification`);
  const skipped = parts.find((part) => [".git", "node_modules"].includes(part.toLowerCase()));
  if (skipped) stop(`the documents folder cannot be in ${skipped}/, which the check does not read`);
  return dir;
}

/** The profile a new project starts from, with its documents in `folder`. */
export function templateProfile(folder = DOCS) {
  const escaped = folder.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return JSON.parse(readFileSync(join(HERE, "templates", "docaxioms.json"), "utf8"), (key, value) => {
    if (typeof value !== "string") return value;
    // The chosen folder wherever it is, and the docs/ of a subproject; a root docs/ may then hold something else.
    if (key === "reachable") return folder === DOCS ? value : `${value.replace(`${DOCS}/`, () => `${escaped}/`)}|/${DOCS}/`;
    return value.startsWith(`${DOCS}/`) ? `${folder}/${value.slice(DOCS.length + 1)}` : value;
  });
}

/** Why `project` cannot be set up, or undefined when it can. */
export function initRefusal(project) {
  if (!existsSync(project) || !statSync(project).isDirectory()) return `${project} is not a folder`;
  if (existsSync(join(project, "docaxioms.json"))) return "the project already has a docaxioms.json: run docaxioms update instead";
  if (existsSync(join(project, DIR))) return `the project already has a ${DIR}/ folder of its own; move it first`;
  return undefined;
}

/**
 * Before anything is written: every place init would write is inside the project, reached through real folders
 * only. A symbolic link on the way, even a broken one, a file where a folder must be, a folder where a file must
 * be, or a name that differs only in case from one that is there, stops it.
 */
function preflight(project, targets) {
  // The plan itself first: no file where another planned path needs a folder, and no two paths that differ only in case.
  const folders = new Map(targets.flatMap((target) => target.split("/").slice(0, -1).map((_, index, parts) => parts.slice(0, index + 1).join("/")))
    .map((folder) => [folder.toLowerCase(), folder]));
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

export function init(project, commit, { docs = DOCS } = {}) {
  const folder = docsFolder(docs);
  const refusal = initRefusal(project);
  if (refusal) stop(refusal);
  requireLfCore();
  // The templates keep their documents in docs/; a project that chose another folder gets them there, and the
  // files and settings that name them point there too.
  const moved = (text) => text.replace(/(?<![\w./-])docs\//g, () => `${folder}/`);
  const plan = [];
  const list = (from, to, top) => {
    for (const entry of readdirSync(from, { withFileTypes: true })) {
      if (entry.isDirectory()) list(join(from, entry.name), top && entry.name === DOCS ? folder : (to ? `${to}/${entry.name}` : entry.name), false);
      else if (entry.name !== "docaxioms.json") plan.push({ from: join(from, entry.name), to: to ? `${to}/${entry.name}` : entry.name, top });
    }
  };
  list(join(HERE, "templates"), "", true);
  preflight(project, [...plan.map((one) => one.to), ...[...CORE(), ATTRIBUTES_FILE].map((name) => `${DIR}/${name}`), "docaxioms.json"]);
  const made = [];
  for (const { from, to, top } of plan) {
    const target = join(project, to);
    if (existsSync(target)) continue;
    mkdirSync(dirname(target), { recursive: true });
    if (top) writeFileSync(target, moved(readFileSync(from, "utf8")));
    else copyFileSync(from, target);
    made.push(to);
  }
  putCore(project, templateProfile(folder), commit);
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
