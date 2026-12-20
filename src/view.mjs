import { dirname, isAbsolute, join, normalize } from "node:path";
import { isAddress, parseMarkdown } from "./markdown.mjs";

const safeDecode = (text) => {
  try { return decodeURIComponent(text); } catch { return text; }
};

/**
 * Where a link target leads in the repository: from the document's folder, or from the repository root when it
 * starts with `/`. A target that leads out of the repository is marked `outside`, so that nothing reads it (A2, A4).
 */
export function resolveTarget(fromFile, rawPath) {
  const decoded = safeDecode(rawPath).replace(/\\/g, "/");
  // A drive (`C:`) or a network share (`\\\\server`, read here as `//server`) is a place on one machine, out of the
  // repository on any system. A link written `//host` is an address and is set aside before it gets here.
  if (/^(?:[a-z]:|\/\/)/i.test(decoded)) return { path: decoded, outside: true };
  const joined = decoded.startsWith("/") ? decoded.replace(/^\/+/, "") || "." : join(dirname(fromFile), decoded);
  const path = normalize(joined).replace(/\\/g, "/").replace(/\/$/, "");
  return path === ".." || path.startsWith("../") || isAbsolute(path) ? { path, outside: true } : { path };
}

export function markdownReader(read) {
  const mdCache = new Map();
  const markdown = (file) => {
    if (!mdCache.has(file)) mdCache.set(file, parseMarkdown(read(file)));
    return mdCache.get(file);
  };
  return markdown;
}

/** The file list is already in scope. Each view parses only what it reads, once per file. */
export function documentView(files, profile) {
  const { all, read, inside, has, isFile, isFolder } = files;
  const markdown = markdownReader(read);
  const inHistory = (file) => Boolean(profile.history) && file.startsWith(`${profile.history.dir}/`);
  // The core's content is its own repository's to check; here it only has to be the pinned version.
  const inCore = (file) => Boolean(profile.core?.dir) && file.startsWith(`${profile.core.dir}/`);
  const currentName = (file) => file.endsWith(".md") && !inHistory(file) && !inCore(file);
  const currentDocs = all.filter(currentName);
  const leftOut = (file) => !currentDocs.includes(file);
  const documentStatus = (file) => ({ status: leftOut(file) ? "not-current" : "current" });

  const locate = (fromFile, rawPath) => {
    const target = resolveTarget(fromFile, rawPath);
    return target.outside || inside(target.path) ? target : { ...target, outside: true };
  };
  // Where a link target in `file` leads: { target, anchor, path, outside }. Undefined for a link to another site, one
  // with a scheme or starting with `//` (a drive is a path). A `?query` is not part of the path.
  const targetOf = (file, target) => {
    if (isAddress(target)) return undefined;
    const [address, anchor] = target.split("#");
    const path = address.split("?")[0];
    return { target, anchor, ...(path ? locate(file, path) : { path: file }) };
  };
  const sections = (file) => markdown(file).sections;
  const passage = (file, anchor) => markdown(file).passage(anchor);
  const place = (file, anchor) => markdown(file).place(anchor);
  const links = (file) => markdown(file)
    .linkSites()
    .map(({ url, line, image }) => {
      const target = targetOf(file, url);
      return target && { ...target, line, image };
    })
    .filter(Boolean);

  return {
    all, read, inside, has, isFile, isFolder,
    inHistory, inCore, currentName, currentDocs, leftOut, documentStatus,
    markdown, sections, passage, place, links, targetOf, locate,
  };
}
