// Code and passage hash pins embedded in Markdown HTML comments.
// Syntax:
//   <!-- pin: path/to/doc.md#anchor@v1:a1b2c3d4e5f6 -->      (passage)
//   <!-- pin: path/to/file.ext#L10-L30@a1b2c3d4e5f6 -->   (line range, 1-based inclusive)
//   <!-- pin: path/to/file.ext#L10@a1b2c3d4e5f6 -->       (single line)
//   <!-- pin: path/to/file.ext@a1b2c3d4e5f6 -->           (whole file)
//   <!-- pin: path/to/file.ext#L10-L30 -->                (unpinned; fails gate until reviewed & pinned)
//
// Paths without `./` or `../` resolve from the repository root; `./` and `../` resolve relative to the document
// and may not escape the repository root.
// Every code mismatch (including shifted line ranges) fails the hard gate (A6) so short windows cannot silently match
// unrelated identical lines elsewhere. When a unique identical-hash window exists elsewhere in the file, the gate
// reports the shift and `pin --relocate` updates only the line numbers without altering the hash.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, normalize, relative, resolve, sep } from "node:path";
import { location, pinGraph } from "./pin-graph.mjs";
import { passages } from "./passages.mjs";

// Match `pin:` (any attempt with a colon) or `pin <path-like>` (missing colon before a path/file token),
// while leaving ordinary prose comments like `<!-- pin the version here -->` untouched.
const PIN_ATTEMPT = /^\s*pin(?:\s*:|\s+\S*[/.#@])/i;
const PIN_PATTERN = /^\s*pin:\s*(\S+?)(?:#L(\d+)(?:-L?(\d+))?)?(?:@([0-9a-fA-F]{8,64}))?\s*$/;
const ANCHOR_PATTERN = /^\s*pin:\s*([^#\s]+)#([^#@\s]+)(?:@v1:([0-9a-fA-F]{8,64}))?\s*$/;
const LINE_RANGE = /^L\d+(?:-L?\d+)?$/;
const SHORT_HASH_LENGTH = 12;
const MAX_PREVIEW_LINES = 12;

/**
 * Parses an HTML comment object into a code or anchor pin descriptor, or returns null when the comment is not a pin attempt.
 * Sets `malformed: true` on invalid pin syntax.
 */
export function parsePinComment(comment) {
  if (!PIN_ATTEMPT.test(comment.body)) return null;
  const match = PIN_PATTERN.exec(comment.body);
  if (!match || comment.open) {
    return { ...comment, malformed: true };
  }
  const [, rawPath, startStr, endStr, hash] = match;
  if (rawPath.includes("#")) {
    const passage = ANCHOR_PATTERN.exec(comment.body);
    if (passage && !LINE_RANGE.test(passage[2])) {
      return { ...comment, malformed: false, rawPath: passage[1], anchor: passage[2], hash: passage[3]?.toLowerCase(), rawHash: passage[3] };
    }
    return { ...comment, malformed: true };
  }
  const startLine = startStr ? Number(startStr) : undefined;
  const endLine = endStr ? Number(endStr) : startLine;
  return {
    ...comment,
    malformed: false,
    rawPath,
    startLine,
    endLine,
    hash: hash?.toLowerCase(),
  };
}

export function resolvePinPath(docFile, rawPath) {
  if (isAbsolute(rawPath)) return { error: `pin path "${rawPath}" must be relative to the repository, not an absolute path` };
  const resolved = rawPath.startsWith("./") || rawPath.startsWith("../")
    ? normalize(join(dirname(docFile), rawPath)).replace(/\\/g, "/")
    : normalize(rawPath).replace(/\\/g, "/");
  if (resolved === ".." || resolved.startsWith("../") || isAbsolute(resolved)) {
    return { error: `pin path "${rawPath}" leads outside the repository` };
  }
  return { path: resolved };
}

function splitSourceLines(content) {
  const normalized = content.replace(/\r\n/g, "\n");
  if (normalized === "") return { normalized, lines: [], lineCount: 0 };
  const lines = normalized.split("\n");
  const lineCount = normalized.endsWith("\n") ? lines.length - 1 : lines.length;
  return { normalized, lines: lines.slice(0, lineCount), lineCount };
}

/** The first lines of what a pin covers: its range, or for a whole-file pin, the file from its first line. */
function previewSlice(content, first, last) {
  const { lines, lineCount } = splitSourceLines(content);
  if (first === undefined && !lineCount) return { lines: [], truncated: 0 };
  const [startLine, endLine] = first === undefined ? [1, lineCount] : [first, last];
  if (startLine < 1 || endLine < startLine || endLine > lineCount) return null;
  const slice = lines.slice(startLine - 1, endLine);
  const shown = slice.slice(0, MAX_PREVIEW_LINES).map((text, index) => ({
    line: startLine + index,
    text,
  }));
  return { lines: shown, truncated: Math.max(0, slice.length - shown.length) };
}

/**
 * Computes full and 12-character SHA-256 digests of `content` (or lines `startLine` through `endLine`, 1-based inclusive) with CRLF normalised to LF.
 * Returns `{ error }` if the line range is out of bounds.
 */
export function hashSourceSlice(content, startLine, endLine) {
  const { normalized, lines, lineCount } = splitSourceLines(content);
  if (startLine === undefined) {
    const full = createHash("sha256").update(normalized).digest("hex");
    return { full, short: full.slice(0, SHORT_HASH_LENGTH) };
  }
  if (startLine < 1 || endLine < startLine || endLine > lineCount) {
    return { error: `line range L${startLine}-L${endLine} is past the end of the file, which has ${lineCount} lines` };
  }
  const slice = lines.slice(startLine - 1, endLine).join("\n");
  const full = createHash("sha256").update(slice).digest("hex");
  return { full, short: full.slice(0, SHORT_HASH_LENGTH) };
}

/** Returns all 1-based inclusive `[start, end]` line windows of length `windowLen` in `content` whose SHA-256 digest starts with `expectedHash`. */
export function findRelocatedWindows(content, windowLen, expectedHash) {
  const { lines, lineCount } = splitSourceLines(content);
  if (windowLen < 1 || windowLen > lineCount) return [];
  const matches = [];
  for (let start = 1; start <= lineCount - windowLen + 1; start += 1) {
    const end = start + windowLen - 1;
    const slice = lines.slice(start - 1, end).join("\n");
    const full = createHash("sha256").update(slice).digest("hex");
    if (full.startsWith(expectedHash)) matches.push([start, end]);
  }
  return matches;
}

/** Formats a canonical code pin HTML comment string for `rawPath`, an optional 1-based line range, and `shortHash`. */
export function formatPinComment(rawPath, startLine, endLine, shortHash) {
  const range = startLine === undefined
    ? ""
    : endLine === startLine
      ? `#L${startLine}`
      : `#L${startLine}-L${endLine}`;
  return `<!-- pin: ${rawPath}${range}@${shortHash} -->`;
}

function renamed(p, path, pin, current) {
  const base = p.baseline();
  if (base.state === "none") return;
  const source = base.read(path);
  if (source === undefined) return;
  const before = passages(source, parsePinComment);
  const old = before.md.place(pin.anchor);
  if (old === undefined || before.md.ambiguous(pin.anchor) || before.unique(pin.hash) !== old) return;
  const now = current.unique(pin.hash);
  if (now === undefined) return;
  for (const { name, at } of current.md.anchors) {
    if (at !== now || !name || LINE_RANGE.test(name)) continue;
    const encoded = name.replace(/[%@#\s]/g, encodeURIComponent);
    if (!current.md.ambiguous(encoded) && current.md.place(encoded) === now && before.md.place(encoded) === undefined) return encoded;
  }
}

const notCurrent = (path) => ({ status: "not-current", detail: `${path} is not a current document` });

const passageCaches = new WeakMap();

function inspectAnchor(p, path, pin, relocate) {
  const target = `${pin.rawPath}#${pin.anchor}`;
  const scope = p.documentStatus(path);
  if (scope.status === "unreadable") return scope;
  if (scope.status === "not-current") return notCurrent(path);
  const source = p.read(path);
  if (!passageCaches.has(p)) passageCaches.set(p, new Map());
  const documents = passageCaches.get(p);
  if (!documents.has(path)) documents.set(path, passages(source, parsePinComment));
  const doc = documents.get(path);
  if (doc.md.ambiguous(pin.anchor)) return { status: "ambiguous", detail: `${target} names more than one place` };
  const place = doc.md.place(pin.anchor);
  const movedTo = place === undefined && relocate && pin.hash ? renamed(p, path, pin, doc) : undefined;
  if (place === undefined && !movedTo) {
    const hint = pin.hash && !relocate ? ". docaxioms pin --relocate follows a renamed heading when the base shows it is the same passage" : "";
    return { status: "missing-anchor", detail: `${target} names no passage${hint}` };
  }
  const { first, last, full } = doc.at(place ?? doc.md.place(movedTo));
  if (!full) return { status: "empty", path, detail: `${target} has an empty passage` };
  if (!movedTo && pin.hash && full.startsWith(pin.hash)) return { status: "ok", path, actual: full.slice(0, SHORT_HASH_LENGTH) };
  const preview = previewSlice(source, first, last);
  if (movedTo) return { status: "moved", path, movedTo, preview };
  const status = pin.hash ? "changed" : "unpinned";
  return { status, actual: full.slice(0, SHORT_HASH_LENGTH), path, preview };
}

/** Inspects pin comments across current documents in `p` and classifies each pin's status. */
export function inspectPins(p, wanted = () => true, wantedDoc = () => true, relocate = false) {
  return inspect(p, p.currentDocs.filter(wantedDoc), wanted, relocate);
}

export function inspect(p, files, wanted = () => true, relocate = false) {
  const records = [];
  for (const file of files) {
    const md = p.markdown(file);
    for (const comment of md.htmlComments) {
      const pin = parsePinComment(comment);
      if (!pin || !wanted(file, pin.line)) continue;
      records.push(inspectPin(p, file, pin, relocate));
    }
  }
  return records;
}

/** One pin's record. A target that could not be read is neither there nor missing (A6), and leaves the other pins alone. */
export function inspectPin(p, file, pin, relocate = false) {
  try { return judgePin(p, file, pin, relocate); } catch (error) {
    if (!error?.code) throw error;
    if (pin.anchor) {
      const { path } = resolvePinPath(file, pin.rawPath);
      if (p.leftOut(path)) return { file, pin, ...notCurrent(path) };
    }
    return { file, pin, status: "unreadable", detail: `pin target "${pin.rawPath}" could not be read: ${error.code}` };
  }
}

function judgePin(p, file, pin, relocate) {
  if (pin.malformed) {
    return { file, pin, status: "malformed", detail: `pin comment \`${pin.raw.trim().split(/\r?\n/)[0]}\` is not in the form <!-- pin: path#Lstart-Lend@hash --> or <!-- pin: path#anchor@v1:hash -->` };
  }
  const resolved = resolvePinPath(file, pin.rawPath);
  if (!resolved.error && !p.inside(resolved.path)) resolved.error = `pin path "${pin.rawPath}" leads outside the repository (through a symbolic link)`;
  if (resolved.error) {
    return { file, pin, status: "outside-root", detail: resolved.error };
  }
  if (!p.has(resolved.path)) {
    return { file, pin, status: "missing", detail: `pin target "${pin.rawPath}" does not exist` };
  }
  if (p.inCheckout?.(resolved.path) === false) {
    return { file, pin, status: "missing", detail: `pin target "${pin.rawPath}" exists here but version control does not list it, so it will be missing in a clean checkout` };
  }
  if (!p.isFile(resolved.path)) {
    return { file, pin, status: "missing", detail: `pin target "${pin.rawPath}" is a folder, not a file` };
  }
  if (pin.anchor) {
    return { file, pin, ...inspectAnchor(p, resolved.path, pin, relocate) };
  }
  const content = p.read(resolved.path);
  const result = hashSourceSlice(content, pin.startLine, pin.endLine);

  // Even if a line range drifted past EOF due to deletions above, check whether the exact content moved up.
  if (result.error) {
    if (pin.hash && pin.startLine !== undefined && pin.endLine >= pin.startLine) {
      const moved = findRelocatedWindows(content, pin.endLine - pin.startLine + 1, pin.hash);
      if (moved.length === 1) {
        return {
          file,
          pin,
          status: "moved",
          movedTo: moved[0],
          hash: pin.hash,
          preview: previewSlice(content, moved[0][0], moved[0][1]),
        };
      }
    }
    return { file, pin, status: "invalid-range", detail: `${pin.rawPath} ${result.error}` };
  }

  if (!pin.hash) {
    return {
      file,
      pin,
      status: "unpinned",
      actual: result.short,
      preview: previewSlice(content, pin.startLine, pin.endLine),
    };
  }

  if (result.full.startsWith(pin.hash)) {
    return { file, pin, status: "ok", actual: result.short };
  }

  if (pin.startLine !== undefined) {
    const moved = findRelocatedWindows(content, pin.endLine - pin.startLine + 1, pin.hash);
    if (moved.length === 1) {
      return {
        file,
        pin,
        status: "moved",
        movedTo: moved[0],
        hash: pin.hash,
        preview: previewSlice(content, moved[0][0], moved[0][1]),
      };
    }
    if (moved.length > 1) {
      return {
        file,
        pin,
        status: "ambiguous-move",
        detail: `${pin.rawPath} @${pin.hash} now matches more than one place (${moved.map(([s, e]) => (s === e ? `L${s}` : `L${s}-L${e}`)).join(", ")}); set the line range by hand`,
      };
    }
  }

  return {
    file,
    pin,
    status: "changed",
    actual: result.short,
    preview: previewSlice(content, pin.startLine, pin.endLine),
  };
}

// Read only targets reached from the named pins. The same-section exception
// for a block can be decided locally, before opening any other target.
function upstreamPins(p) {
  return (file, md, selected) => {
    const here = new Map(selected.map((one) => [one.pin.start, one]));
    return md.htmlComments.map(parsePinComment).filter(Boolean).map((pin) => {
      if (here.has(pin.start)) return here.get(pin.start);
      const local = pin.anchor && resolvePinPath(file, pin.rawPath).path === file
        && md.place(pin.anchor) !== undefined && !md.ambiguous(pin.anchor);
      return {
        file, pin, ...(local && { path: file }),
        inspect: () => inspectPin(p, file, pin, false),
      };
    });
  };
}

/** What is wrong with the pin of one record from `inspectPins`, without its location. */
function pinMessage(record, waits) {
  const { file, pin, status } = record;
  if (pin.anchor && (status === "unpinned" || status === "changed")) {
    const problem = pin.hash ? `changed (pinned @v1:${pin.hash}, now @v1:${record.actual})` : `has no hash yet (it would be @v1:${record.actual})`;
    const hint = waits.length ? `first settle ${waits.join(", ")}` : `review both passages, then run docaxioms pin --write --pin ${location(record)}`;
    return `${pin.rawPath}#${pin.anchor} ${problem}; ${hint}`;
  }
  if (status === "unpinned") return `${pin.rawPath} has no hash yet (it would be @${record.actual}); review the passage, then run docaxioms pin --write --pin ${location(record)}`;
  if (status === "moved") {
    const [newStart, newEnd] = record.movedTo;
    const oldRange = pin.startLine === pin.endLine ? `L${pin.startLine}` : `L${pin.startLine}-L${pin.endLine}`;
    const newRange = newStart === newEnd ? `L${newStart}` : `L${newStart}-L${newEnd}`;
    return `${pin.rawPath}#${oldRange} moved to #${newRange} unchanged (hash @${pin.hash}); run docaxioms pin --relocate to update the line numbers`;
  }
  if (status === "changed") return `${pin.rawPath} changed (pinned @${pin.hash}, now @${record.actual}); review the passage, then run docaxioms pin --write --pin ${location(record)}`;
  return record.detail;
}

/** Every pin of the current documents, and a finding for each one that does not match. */
export function pinFindings({ records: all, component }, aid = false) {
  const records = all.filter(({ pin, status }) => !aid || (pin.anchor && ["changed", "ok"].includes(status)));
  const findings = records
    .filter((record) => record.status !== "ok" && (aid || !record.pin.anchor || record.status !== "changed"))
    .map((record) => ({ code: `pin-${record.status}`, message: `${record.file}:${record.pin.line}: ${pinMessage(record, component.get(record).waits)}`, file: record.file, line: record.pin.line }));
  return { findings, checked: records.length };
}

/** Runs the hard-gate pin check on `p` and returns finding message strings for invalid or mismatched code pins. */
export function verifyPins(p) {
  return pinFindings(pinGraph(p, inspectPins(p))).findings.map((one) => one.message);
}

/**
 * Inspects or updates pin comments in current documents of `p` and returns a list of change records.
 * With `relocate: true`, updates only moved pins while keeping hashes unchanged.
 * With `write: true`, refreshes the hashes of pins in scope (`files`, `pins`) and fills in missing ones (`all`). It also
 * corrects pins in scope that only moved, without changing their hashes. An anchor pin that waits for an unsettled
 * upstream pin does not get its hash written.
 */
export function syncPins(p, { write = false, relocate = false, files = [], pins = [], all = false } = {}) {
  // --file and --pin take a path relative to the repository root, with or without a leading `/`, or a full path
  // on this machine to a file inside the repository.
  const fromRoot = (path) => {
    const rel = relative(p.root, resolve(path));
    const onMachine = isAbsolute(path) && rel !== "" && rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
    return normalize(onMachine ? rel : path).replace(/\\/g, "/").replace(/^\/+/, "");
  };
  const fileSet = new Set(files.map(fromRoot));
  const pinSet = new Set(pins.map((spec) => {
    const idx = spec.lastIndexOf(":");
    if (idx === -1) return spec;
    return `${fromRoot(spec.slice(0, idx))}:${spec.slice(idx + 1)}`;
  }));
  const hasScope = fileSet.size > 0 || pinSet.size > 0;
  const named = (file, line) => fileSet.has(file) || pinSet.has(`${file}:${line}`);

  const scoped = hasScope && !all;
  const pinDocs = new Set([...pinSet].map((spec) => spec.slice(0, spec.lastIndexOf(":"))));
  const selected = p.currentDocs.filter((file) => !scoped || fileSet.has(file) || pinDocs.has(file));
  const records = inspect(p, selected, (file, line) => !scoped || named(file, line), relocate);
  const changes = [];
  const editsByFile = new Map();

  // A scope that matches no pin would refresh nothing: report that, instead of "all pins are up to date".
  const unmatched = (file, document, detail) => {
    const scope = p.documentStatus(document);
    changes.push(scope.status === "unreadable" ? { file, ...scope } : { file, status: "no-match", detail });
  };
  for (const file of fileSet) {
    if (!records.some((record) => record.file === file)) {
      unmatched(file, file, `no pin found in "${file}" (named by --file)`);
    }
  }
  for (const spec of pinSet) {
    if (!records.some((record) => `${record.file}:${record.pin.line}` === spec)) {
      unmatched(spec, spec.slice(0, spec.lastIndexOf(":")), `no pin found at "${spec}" (named by --pin; expected <document>:<line> of a pin comment)`);
    }
  }
  if (all && write && !records.length) changes.push({ file: "", status: "no-match", detail: p.asRead("no pin found in any current document (named by --all)") });
  // If any part of the scope matches no pin, the command is wrong: write nothing until it is fixed.
  if (changes.length) return changes;

  const planned = new Set(records.filter(({ file, pin, status }) => {
    const refresh = write && named(file, pin.line);
    if (status === "moved") return relocate || refresh;
    return (status === "unpinned" && write && all) || (refresh && ["changed", "unpinned"].includes(status));
  }));
  const graph = write && pinGraph(p, records, planned, scoped ? upstreamPins(p) : undefined);

  for (const record of records) {
    const { file, pin, status } = record;
    if (status === "ok") continue;

    if (!["moved", "unpinned", "changed"].includes(status)) {
      changes.push({
        file,
        line: pin.line,
        target: pin.rawPath ?? pin.raw.trim(),
        status,
        detail: record.detail,
      });
      continue;
    }

    const shouldWrite = planned.has(record);
    if (pin.anchor) {
      const moved = status === "moved";
      const waits = graph && graph.component.get(record).waits;
      if (!moved && shouldWrite && waits.length) {
        changes.push({ file, line: pin.line, target: `${pin.rawPath}#${pin.anchor}`, status: "waits", written: false, waits });
        continue;
      }
      const anchor = moved ? record.movedTo : pin.anchor;
      const hash = moved ? pin.rawHash : record.actual;
      changes.push({
        file, line: pin.line, target: pin.rawPath, preview: record.preview, written: shouldWrite,
        status: moved ? "moved" : pin.hash ? "updated" : "added",
        anchor: pin.anchor, toAnchor: anchor, before: pin.hash, after: hash,
      });
      if (shouldWrite) {
        const replacement = `<!-- pin: ${pin.rawPath}#${anchor}@v1:${hash} -->`;
        if (!editsByFile.has(file)) editsByFile.set(file, []);
        editsByFile.get(file).push({ start: pin.start, end: pin.end, replacement });
      }
      continue;
    }

    if (status === "moved") {
      const [newStart, newEnd] = record.movedTo;
      changes.push({
        file,
        line: pin.line,
        target: pin.rawPath,
        status: "moved",
        fromRange: [pin.startLine, pin.endLine],
        toRange: [newStart, newEnd],
        hash: pin.hash,
        preview: record.preview,
        written: shouldWrite,
      });
      if (shouldWrite) {
        const replacement = formatPinComment(pin.rawPath, newStart, newEnd, pin.hash);
        if (!editsByFile.has(file)) editsByFile.set(file, []);
        editsByFile.get(file).push({ start: pin.start, end: pin.end, replacement });
      }
      continue;
    }

    // status === "unpinned" || status === "changed"
    changes.push({
      file,
      line: pin.line,
      target: pin.rawPath,
      range: pin.startLine === undefined ? null : [pin.startLine, pin.endLine],
      status: status === "unpinned" ? "added" : "updated",
      before: pin.hash ?? null,
      after: record.actual,
      preview: record.preview,
      written: shouldWrite,
    });
    if (shouldWrite) {
      const replacement = formatPinComment(pin.rawPath, pin.startLine, pin.endLine, record.actual);
      if (!editsByFile.has(file)) editsByFile.set(file, []);
      editsByFile.get(file).push({ start: pin.start, end: pin.end, replacement });
    }
  }

  for (const [file, edits] of editsByFile.entries()) {
    let updated = p.read(file);
    for (const edit of edits.sort((a, b) => b.start - a.start)) {
      updated = updated.slice(0, edit.start) + edit.replacement + updated.slice(edit.end);
    }
    writeFileSync(p.at(file), updated);
  }

  return changes;
}
