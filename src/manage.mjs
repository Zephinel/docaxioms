// Brings docaxioms's pinned rules into a project, and keeps them up to date.
// A project holds a copy of core/ (pure-text axioms, guide, gardening protocol, licence),
// pinned in its docaxioms.json by package version (and commit when from git) plus each file's SHA-256 (A4).
// Nothing of a project's own is ever overwritten: init renames aside a file whose place a template takes.
import { chmodSync, closeSync, copyFileSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, renameSync, rmdirSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, posix, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { decodeString } from "micromark-util-decode-string";
import { exists, projectFiles, resolveTarget, there } from "./project.mjs";
import { ATTRIBUTES, ATTRIBUTES_FILE, sha256, sha256Lf, toLf } from "./eol.mjs";
import { commitOf, git, inGitRepo, uncommitted } from "./git.mjs";
import { isAddress, rewriteDestinations } from "./markdown.mjs";
import { MODES } from "./profile.mjs";

const HERE = dirname(dirname(fileURLToPath(import.meta.url)));
const DIR = "docaxioms";
const DOCS = "docs";
export const AXIOMS = "AXIOMS.lock.md";
/** Where the core comes from, as init and update record it in core.source. */
export const CORE_SOURCE = "https://github.com/Zephinel/docaxioms";
// The templates whose place a project's own file of that name gives up: entry, card, index and plan. Its decisions,
// log and history README are records, and stay.
const REPLACED = ["AGENTS.md", "CLAUDE.md", "CURRENT.md", `${DOCS}/README.md`, `${DOCS}/plan.md`];
/** The paths of the templates that take the place of a project's file, in a project whose documents are in `folder`. */
export const replaceable = (folder = DOCS) => REPLACED.map((rel) => (rel.startsWith(`${DOCS}/`) ? `${folder}/${rel.slice(DOCS.length + 1)}` : rel));
const aside = (file) => file.replace(/\.md$/, ".project.md");
const hash = (file) => sha256(readFileSync(file));
const stop = (why) => { throw new Error(why); };

/** Returns the version string from `package.json` in `from`. Throws if `package.json` does not exist. */
export function packageVersion(from = HERE) {
  const pkgPath = join(from, "package.json");
  if (!exists(pkgPath)) stop("package.json of this docaxioms checkout does not exist");
  return JSON.parse(readFileSync(pkgPath, "utf8")).version;
}

/**
 * Returns the HEAD commit SHA when `from` is a clean git checkout, or undefined when installed from npm without `.git`.
 * Throws on uncommitted changes or an empty repository.
 */
export function source(from = HERE) {
  if (!exists(join(from, ".git"))) return undefined;
  const { checked, reason, items } = uncommitted(from);
  if (!checked) stop(`whether this checkout of docaxioms has uncommitted changes is not known: ${reason}`);
  if (items.length) stop("this checkout of docaxioms has uncommitted changes: a project pins a commit");
  return commitOf(from, "HEAD") ?? stop("this checkout of docaxioms has no commit yet: a project pins a commit");
}

/**
 * The docaxioms command `args` on `project`, the check unless said, as typed from `cwd` in a POSIX shell. It changes into the project first,
 * so that npx finds the project's own installation; the directory is quoted so that the shell reads it literally,
 * and starts with `./` or `../` so that `cd` neither searches CDPATH nor reads it as an option.
 */
export function checkCommand(project, cwd = process.cwd(), args = "check") {
  const run = `npx --no-install docaxioms ${args}`;
  const rel = relative(cwd, project).split(sep).join("/");
  if (!rel) return run;
  const dir = isAbsolute(rel) || /^(\.\.\/|\.\.$)/.test(rel) ? rel : `./${rel}`;
  const quoted = /^[\w./:@%+=,-]+$/.test(dir) ? dir : `'${dir.replace(/'/g, "'\\''")}'`;
  return `cd ${quoted} && ${run}`;
}

const CORE = () => readdirSync(join(HERE, "core")).filter((name) => !name.startsWith(".")).sort();
/** The guide to moving a project's own documents to docaxioms, shipped with the package and not copied into projects. */
export const onboardingGuide = () => readFileSync(join(HERE, "docs", "onboarding.md"), "utf8");
/** The canonical coding-agent onboarding prompt extracted from docs/onboarding.md (without fences). */
export function onboardingPrompt() {
  const guide = onboardingGuide();
  const match = /<!--\s*agent-prompt-start\s*-->\s*```[^\n]*\n([\s\S]*?)\n```\s*<!--\s*agent-prompt-end\s*-->/.exec(guide);
  if (!match) stop("docs/onboarding.md is missing the agent prompt markers");
  return match[1];
}
/** The files of the specification a project pins. */
export const coreFiles = () => CORE();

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

/** What the profile records of the core this package copies into `dir`. */
const coreRecord = (dir, commit) => ({
  dir,
  source: CORE_SOURCE,
  version: packageVersion(),
  ...(commit ? { commit } : {}),
  files: Object.fromEntries(CORE().map((name) => [name, hash(join(HERE, "core", name))])),
});
const coreMode = (name) => (name === AXIOMS ? 0o444 : 0o644);
const profileText = (profile) => `${JSON.stringify(profile, null, 2)}\n`;

function putCore(project, profile, commit) {
  const dir = folder(project, profile);
  const core = join(project, dir);
  mkdirSync(core, { recursive: true });
  // What the core no longer has: only files the project's pin names, which `update` found unchanged.
  for (const name of Object.keys(profile.core?.files ?? {})) {
    if (!CORE().includes(name) && exists(join(core, name))) rmSync(join(core, name));
  }
  for (const name of CORE()) {
    const to = join(core, name);
    if (exists(to)) {
      if (hash(to) === hash(join(HERE, "core", name))) continue;
      chmodSync(to, 0o644);
    }
    copyFileSync(join(HERE, "core", name), to);
    chmodSync(to, coreMode(name));
  }
  const coreMeta = coreRecord(dir, commit);
  // Written only when it differs, and made writable first: a read-only one must not stop update halfway.
  const attributes = join(core, ATTRIBUTES_FILE);
  if (!exists(attributes) || readFileSync(attributes, "utf8") !== ATTRIBUTES) {
    if (exists(attributes)) chmodSync(attributes, 0o644);
    writeFileSync(attributes, ATTRIBUTES);
  }
  profile.core = coreMeta;
  writeFileSync(join(project, "docaxioms.json"), profileText(profile));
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
  if (within(dir, core)) stop(`the documents folder cannot be in ${core}/, which holds the pinned rules`);
  if (within(core, dir)) stop(`the core folder ${core}/ cannot be in the documents folder ${dir}/`);
  return dir;
}

/** Lists the template files to copy into a project whose documents live in `folder`, excluding `docaxioms.json`. */
function templatePlan(folder = DOCS) {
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
  return plan;
}

/**
 * Validates `value` as a documents folder in `project` against `core`, the paths `init` writes inside it,
 * and any rename-aside (`*.project.md`) collisions inside that folder, without touching disk.
 * Throws with `init`'s own refusal reason when the folder cannot be used.
 */
export function checkDocsFolder(project, value = DOCS, core = DIR) {
  const dir = docsFolder(value, core);
  const rootFiles = ["AGENTS.md", "CLAUDE.md", "CURRENT.md", "docaxioms.json"];
  const ancestors = dir.split("/").map((_, index, parts) => parts.slice(0, index + 1).join("/"));
  for (const file of rootFiles) {
    if (ancestors.some((folder) => folder.toLowerCase() === file.toLowerCase())) {
      stop(`${file} would be both a file and the folder ${dir}/; choose another documents folder`);
    }
  }
  if (!project || !exists(project) || !statSync(project).isDirectory()) return dir;
  const docPlan = templatePlan(dir).filter(({ rel }) => rel.startsWith(`${DOCS}/`));
  const docTargets = docPlan.map((one) => one.to);
  preflight(project, docTargets);
  toRename(project, docPlan, docTargets);
  return dir;
}

/** The folder a project chooses at init for the pinned rules. */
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
  if (!exists(project) || !statSync(project).isDirectory()) return `${project} is not a folder`;
  if (exists(join(project, "docaxioms.json"))) return "the project already has a docaxioms.json: run docaxioms update instead";
  if (exists(join(project, core))) return `the project already has a ${core}/ folder of its own; move it first, or name another with --core`;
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
    .filter(({ rel, to }) => REPLACED.includes(rel) && exists(join(project, to))
      // Only a file is opened: reading a pipe would wait for whoever writes to it.
      && !(rel === "CLAUDE.md" && lstatSync(join(project, to)).isFile() && readFileSync(join(project, to), "utf8").trim() === "@AGENTS.md"))
    .map(({ to }) => [to, aside(to)]));
  // The new names are places to write too: a link, or a name that differs only in case, stops it.
  preflight(project, [...targets, ...renames.values()]);
  for (const [from, to] of renames) {
    if (!lstatSync(join(project, from)).isFile()) stop(`${from} is not a file, so it cannot make room for the template`);
    if (exists(join(project, to))) stop(`${to} already exists: move it first, so that ${from} can be renamed to it`);
  }
  return renames;
}

const safeDecode = (text) => {
  try { return decodeURIComponent(text); } catch { return text; }
};

/**
 * The new spelling of a link destination of `file` that leads to a renamed file, or undefined. It is read and
 * resolved as the link check does it, an anchor of a folder being looked for in its README. A query and an anchor
 * stay as written. Where the path names the file itself and ends in `.md`, only `.project` is put into it;
 * otherwise the path is written anew.
 */
function redirected(project, file, written, renames) {
  const url = decodeString(written);
  if (isAddress(url)) return undefined;
  const path = url.split("#")[0].split("?")[0];
  if (!path) return undefined;
  const { path: target, outside } = resolveTarget(file, path);
  if (outside) return undefined;
  // The renamed file a path leads to: through symbolic links, and through another case of its name where the file
  // system does not tell case apart.
  const renamed = (name) => {
    if (!exists(join(project, name))) return undefined;
    const real = relative(realpathSync(project), realpathSync(join(project, name))).split(sep).join("/");
    return renames.has(real) ? real : [...renames.keys()].find((from) => from.toLowerCase() === real.toLowerCase());
  };
  let from = renamed(target);
  // An anchor of a folder is one of its README.
  if (!from && url.split("#")[1] && exists(join(project, target)) && statSync(join(project, target)).isDirectory()) {
    from = renamed(posix.join(target, "README.md"));
  }
  if (!from) return undefined;
  // Where, in the destination as written, the part that reads as `text` ends.
  const endOf = (text, read) => {
    for (let at = 1; at <= written.length; at += 1) if (read(decodeString(written.slice(0, at))) === text) return at;
    return undefined;
  };
  const name = safeDecode(path);
  if (from.toLowerCase() === target.toLowerCase() && /\.md$/i.test(name)) {
    const stem = endOf(name.slice(0, -3), safeDecode);
    if (stem !== undefined) return `${written.slice(0, stem)}.project${written.slice(stem)}`;
  }
  const end = endOf(path, (text) => text);
  return end === undefined ? undefined : `${posix.relative(posix.dirname(file), renames.get(from))}${written.slice(end)}`;
}

/** What a renamed file is to hold: `bytes`, with links to renamed files pointing at their new names. */
function relinked(project, file, renames, bytes) {
  const text = bytes.toString("utf8");
  // Bytes that are not UTF-8 would not survive being written back.
  if (!Buffer.from(text, "utf8").equals(bytes)) return bytes;
  const next = rewriteDestinations(text, (written) => redirected(project, file, written, renames));
  return next === text ? bytes : Buffer.from(next, "utf8");
}

/**
 * Runs `steps`, which change the project only through the operations given to them. No operation overwrites what
 * it did not make. When a step fails, what was done is undone, newest first, and only where it is still as this run
 * left it: what someone else wrote meanwhile stays, and the error says what could not be undone.
 */
export function allOrNothing(project, steps) {
  const undo = [];
  const at = (path) => join(project, path);
  // A rename keeps the file itself: its content, its mode and its other names. Making the new name first, which
  // fails when it is taken, is what keeps the rename from overwriting anyone.
  const rename = (from, to) => {
    closeSync(openSync(at(to), "wx"));
    try { renameSync(at(from), at(to)); } catch (error) { unlinkSync(at(to)); throw error; }
  };
  // A new file under the same name, so that a file known by another name too is not written into. The old content
  // is compared at the last moment, once the new one is ready.
  const replace = (path, expected, data, otherwise) => {
    const { mode } = statSync(at(path));
    const next = `${path}.${process.pid}.tmp`;
    const file = openSync(at(next), "wx", 0o600);
    try {
      try { writeFileSync(file, data); } finally { closeSync(file); }
      chmodSync(at(next), mode);
      if (!readFileSync(at(path)).equals(expected)) throw new Error(otherwise);
      renameSync(at(next), at(path));
    } catch (error) {
      rmSync(at(next), { force: true });
      throw error;
    }
  };
  const operations = {
    /** Makes each missing folder of `path`. */
    folders(path) {
      const parts = path.split("/");
      for (let end = 1; end <= parts.length; end += 1) {
        const folder = parts.slice(0, end).join("/");
        if (exists(at(folder))) continue;
        mkdirSync(at(folder));
        undo.push(() => rmdirSync(at(folder)));
      }
    },
    /** Makes the folder `path`, which must not be there. */
    own(path) {
      if (path.includes("/")) this.folders(posix.dirname(path));
      mkdirSync(at(path));
      undo.push(() => rmdirSync(at(path)));
    },
    /** Makes a file that is not there. */
    create(path, data, mode) {
      const file = openSync(at(path), "wx", mode ?? 0o666);
      let whole = false;
      undo.push(() => {
        if (whole && !readFileSync(at(path)).equals(Buffer.from(data))) throw new Error(`${path} was changed, so it stays`);
        unlinkSync(at(path));
      });
      try { writeFileSync(file, data); } finally { closeSync(file); }
      whole = true;
      if (mode !== undefined) chmodSync(at(path), mode);
    },
    /** Gives the file `from` the name `to`, which must be free. */
    move(from, to) {
      rename(from, to);
      undo.push(() => rename(to, from));
    },
    /** Writes `next` into the file that holds `expected`. */
    rewrite(path, expected, next) {
      replace(path, expected, next, `${path} changed while init was running; run it again`);
      undo.push(() => replace(path, next, expected, `${path} was changed, so its links stay as rewritten`));
    },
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
const readFirst = (renames) => `**Read first.** This project is moving to docaxioms; \`npx --no-install docaxioms onboard --guide\` prints the steps. These are its own files from before; read all of them before any work, and keep to what they require until it has moved:

${[...renames.values()].map((file) => `- [\`${file}\`](${file})`).join("\n")}
`;

/** A template's text with the folders it names, docs/ and docaxioms/, written as the project's `docs` and `dir`. */
export function inFolders(text, docs = DOCS, dir = DIR) {
  const folders = { [DOCS]: docs, [DIR]: dir };
  return text.replace(new RegExp(`(?<![\\w./-])(${DOCS}|${DIR})/`, "g"), (_, name) => `${folders[name]}/`);
}

/**
 * Sets up docaxioms in `project`, renaming conflicting project files aside instead of overwriting them.
 * Returns the relative paths of created template files, and rolls back on failure.
 */
export function init(project, commit, { docs = DOCS, core = DIR, mode = MODES[0] } = {}) {
  if (!MODES.includes(mode)) stop(`the mode is direct, balanced or delegated, not "${mode}"`);
  const dir = coreFolder(core);
  const folder = docsFolder(docs, dir);
  const refusal = initRefusal(project, dir);
  if (refusal) stop(refusal);
  requireLfCore();
  // The templates keep their documents in docs/ and the specification in docaxioms/; a project that chose other
  // folders gets them there, and the links and settings that name them point there too.
  const moved = (text) => inFolders(text, folder, dir);
  const plan = templatePlan(folder);
  const required = [...CORE(), ATTRIBUTES_FILE].map((name) => `${dir}/${name}`);
  const targets = [...plan.map((one) => one.to), ...required, "docaxioms.json"];
  preflight(project, targets);
  const renames = toRename(project, plan, targets);
  // Everything to be written is worked out before anything is.
  const relinks = [...renames].map(([from, to]) => {
    const bytes = readFileSync(join(project, from));
    const next = relinked(project, from, renames, bytes);
    // Windows does not rename over a read-only file, and making it writable would reach its other names too.
    if (process.platform === "win32" && next !== bytes && !(statSync(join(project, from)).mode & 0o200)) {
      stop(`${from} is read-only and its links need rewriting: make it writable first`);
    }
    return { from, to, bytes, next };
  });
  const templates = plan.filter(({ to }) => renames.has(to) || !exists(join(project, to))).map(({ from, rel, to, top }) => {
    let data = top ? moved(readFileSync(from, "utf8")) : readFileSync(from);
    if (rel === "AGENTS.md" && renames.size) data = data.replace("\n\n", () => `\n\n${readFirst(renames)}\n`);
    if (rel === "CLAUDE.md" && renames.has(to)) data += `@${renames.get(to)}\n`;
    return { to, data };
  });
  if (inGitRepo(project)) {
    // A template takes each old name. Check the new names too, but leave kept records alone.
    const writes = [...templates.map(({ to }) => to), ...renames.values(), ...required, "docaxioms.json"];
    const { out } = git(project, ["check-ignore", "--stdin", "-z"], [0, 1], writes.join("\0") + "\0");
    const ignored = out.split("\0").filter(Boolean);
    if (ignored.length) {
      const more = ignored.length > 3 ? ` and ${ignored.length - 3} more` : "";
      stop(`ignored by git: ${ignored.slice(0, 3).join(", ")}${more}. Change the ignore rules. Run git check-ignore -v <path> in the project's folder to find the rule. It may be global on this machine.`);
    }
  }
  const specification = CORE().map((name) => ({ name, data: readFileSync(join(HERE, "core", name)) }));
  const record = { docs: folder, ...(renames.size ? { replaced: Object.fromEntries(renames) } : {}) };
  // Only the mode is written: the decision that lets it take effect is the owner's to record. Direct is the default.
  const profile = { core: coreRecord(dir, commit), ...templateProfile(folder), ...(mode === MODES[0] ? {} : { autonomy: mode }), init: record };
  allOrNothing(project, (change) => {
    // First, and only if it is not there: of two runs at once, one stops here.
    change.own(dir);
    for (const { from, to } of relinks) change.move(from, to);
    for (const { to, bytes, next } of relinks) if (next !== bytes) change.rewrite(to, bytes, next);
    for (const { to, data } of templates) {
      if (to.includes("/")) change.folders(posix.dirname(to));
      change.create(to, data);
    }
    for (const { name, data } of specification) change.create(`${dir}/${name}`, data, coreMode(name));
    change.create(`${dir}/${ATTRIBUTES_FILE}`, ATTRIBUTES);
    change.create("docaxioms.json", profileText(profile));
  });
  return templates.map(({ to }) => to);
}

/**
 * Updates the pinned rules in `project` to the installed package version and refreshes hashes in `docaxioms.json`.
 * Returns an optional reminder note, and throws if pinned files were locally edited or if axioms changed without `acceptAxioms`.
 */
export function update(project, commit, { acceptAxioms = false } = {}) {
  const file = join(project, "docaxioms.json");
  if (!exists(file)) stop(`${project} has no docaxioms.json: name the project's folder, or set it up with docaxioms init <project>`);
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
    if (exists(join(dir, name)) && hash(join(dir, name)) !== pin && sha256Lf(readFileSync(join(dir, name))) !== pin) {
      stop(`${where}/${name} was changed in the project: make that change in docaxioms first, then update`);
    }
  }
  if (exists(dir)) {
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
  // Refuse to overwrite or chmod any file shared via hard links so update cannot mutate another path.
  const toModify = ["docaxioms.json"];
  for (const name of CORE()) {
    const to = join(dir, name);
    if (exists(to) && hash(to) !== hash(join(HERE, "core", name))) toModify.push(`${where}/${name}`);
  }
  const attributesPath = join(dir, ATTRIBUTES_FILE);
  if (exists(attributesPath) && readFileSync(attributesPath, "utf8") !== ATTRIBUTES) {
    toModify.push(`${where}/${ATTRIBUTES_FILE}`);
  }
  for (const rel of toModify) {
    const stat = lstatSync(join(project, rel), { throwIfNoEntry: false });
    if (stat?.isFile() && stat.nlink > 1) {
      stop(`${rel} has multiple hard links; copy or unlink it first so update does not affect another path`);
    }
  }
  putCore(project, profile, commit);
  const entries = profile.entries;
  if (!Array.isArray(entries) || !entries.length) return;
  const files = projectFiles(project);
  const unread = [];
  const mentionsStart = (file) => {
    try {
      if (files.inside(file)) {
        if (!there(files.at(file), file)) return false;
        if (files.isFile(file)) return /\bdocaxioms start\b/.test(files.read(file));
      }
    } catch { /* present but unreadable */ }
    unread.push(file);
    return false;
  };
  if (!entries.some(mentionsStart)) {
    if (unread.length) return `${unread.join(", ")} could not be read, so whether an entry names docaxioms start is not known.`;
    return `No entry names docaxioms start, which shows uncommitted changes, the stage card and what to review when a session starts. Add this line near the top of ${entries[0]}:\n`
      + "At the start of a session, run `npx --no-install docaxioms start`, unless you were already given its report. It shows uncommitted changes, the stage card and what to review.";
  }
}
