// Who decided a decision row, by its By cell, and what the agent may decide (mode-agreed §2, balanced-agreed §2). The
// form of the cell is an aid and the read-time gate runs in every mode; the rest runs where the base's mode or the
// current one is balanced or delegated. By is what the row says, not a proof (A6).
import { found, recordedIn, settingName } from "./check.mjs";
import { citing, decisionRows, pairs, rewrittenRows, statusForm } from "./decisions.mjs";
import { invalidSettings } from "./profile.mjs";
import { notCompared } from "./relaxations.mjs";

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const none = (notes = []) => ({ findings: [], notes, checked: 0 });
const DELEGATING = new Set(["balanced", "delegated"]);
const explicit = (row) => row.byForm?.kind === "owner" && row.byForm.explicit;
const modeLine = (key) => JSON.parse(key).set === "autonomy";
const sample = (names) => names.slice(0, 5).join(", ") + (names.length > 5 ? ` (+${names.length - 5})` : "");

/** The decision rows, or undefined where there is no decisions file to read (the decision numbers check says so). */
const rowsOf = (p) => (p.profile.decisions && p.isFile(p.profile.decisions.file) ? decisionRows(p) : undefined);

/** Each row whose By cell is of no form, and each row with more cells than its table's header. */
export function byWritten(p) {
  const rows = rowsOf(p);
  if (!rows) return none();
  const { file, id } = p.profile.decisions;
  const findings = rows.flatMap((row) => [
    ...(row.byForm ? [] : [found("decision-by-invalid", `${row.name}: its By "${row.byText}" is not one of: empty or owner (the owner decided), agent (${id}<n>) (the agent decided under the owner's delegation ${id}<n>)`, file, row.line)]),
    ...(row.columns !== undefined && row.width > row.columns
      ? [found("decision-by-unheaded", `${row.name}: the row has ${row.width} cells and its table's header has ${row.columns}, so ${row.columns === 5 ? "the header has no By column: add a By column to the header, after Landing, so that the sixth cell is the row's By" : "the cells past the header are not part of the table: remove them"}`, file, row.line)]
      : []),
  ]);
  return { findings, notes: [], checked: rows.length };
}

/** Read-time gate, the whole table: a row of the agent names an existing row of the owner, not itself. */
export function agentFounded(p) {
  const rows = rowsOf(p);
  if (!rows) return none();
  const { file } = p.profile.decisions;
  const agents = rows.filter((row) => row.byForm?.kind === "agent");
  const findings = agents.flatMap((row) => {
    const { ref } = row.byForm;
    const named = rows.filter((one) => one.name === ref);
    const say = (code, message) => [found(code, `${row.name}: By says the agent decided it under ${ref}, ${message}`, file, row.line)];
    if (ref === row.name) return say("decision-agent-self", "the row itself; the agent decides under a delegation the owner decided in another row");
    if (!named.length) return say("decision-agent-unknown", `which is not a row of ${file}`);
    if (!named.some((one) => one.byForm?.kind === "owner")) return say("decision-agent-unowned", "which is not a decision of the owner (its By is not empty or owner); the agent decides only under a delegation of the owner");
    return [];
  });
  return { findings, notes: [], checked: agents.length };
}

/**
 * The By rules where the base's mode or the current one is balanced or delegated: a new or changed row says who made
 * it, and one of the agent names the current delegation (with a base profile); a mode line only from a row whose By is
 * written owner; one delegation at most; under balanced, no row of the agent records an allowed line; a row of the base
 * newly superseded by a new row, and a row of the owner (one of the base whose By is not the agent's, a new one whose By
 * is written owner) by a row whose By is written owner; a row of the base newly withdrawn by the owner or under the
 * current delegation.
 */
export function byRules(p) {
  const rows = rowsOf(p);
  if (!rows) return none();
  const { file, id } = p.profile.decisions;
  const baseline = p.baseline();
  const mode = p.profile.autonomy ?? "direct";
  const baseMode = baseline.state === "profile" ? baseline.profile.autonomy ?? "direct" : baseline.state === "first" ? "direct" : undefined;
  const notes = [...(baseline.degraded ? [baseline.degraded] : []), ...baseline.notes, ...baseline.decisionNotes];
  // A mode that is not valid is read as direct (W10), so whether these rules apply is not known (A6).
  if (p.unknown(["autonomy"]).length) return none([...notes, "autonomy is not valid, so whether the By rules of balanced and delegated mode apply is not known, and they were not checked"]);
  if (!DELEGATING.has(mode) && !DELEGATING.has(baseMode)) {
    return none([...notes, ...(baseMode === undefined ? ["the base's mode is not known (it has no usable profile, or could not be read), and the current one is direct, so the By rules of balanced and delegated mode did not run"] : [])]);
  }
  // What decisions record is read as N reads it: a setting it reads that is not valid leaves it unknown (A6).
  const invalid = invalidSettings(p.given).filter((path) => !notCompared(path));
  if (invalid.length) return none([...notes, `${invalid.map(settingName).join(", ")} is not valid, so the By rules were not checked`]);
  const record = recordedIn(p);
  const findings = [];
  const say = (code, row, message) => findings.push(found(code, `${row.name}: ${message}`, file, row.line));
  // Under direct mode, which a batch leaving delegation is in, the owner decides and there is no delegation.
  const undelegated = (ref) => (mode === "direct"
    ? `the mode is now direct, where the owner decides and the agent has no delegation`
    : `${ref} is not now the owner's delegation for ${mode} mode (an active row whose By is owner and whose landing records {"set":"autonomy","now":"${mode}"})`);

  const before = baseline.state === "none" ? [] : baseline.decisionRows();
  const was = (baseline.profile ?? p.profile).decisions;
  const paired = pairs(before, rows);
  if (baseline.state === "profile") {
    // A row is new when the base has no row with its id; when the base's file holds no row, when its id is not in it.
    const baseText = !before.length && was?.file && baseline.has(was.file) ? baseline.read(was.file) : "";
    const isNew = (row) => !paired.has(row) && (before.length > 0 || !new RegExp(citing(escape(row.name))).test(baseText));
    const changed = new Set(rewrittenRows(before, rows, was?.id, id).filter(({ change }) => change === "cells" || change === "by").map(({ now }) => now));
    for (const row of rows.filter((one) => isNew(one) || changed.has(one))) {
      if (row.byForm?.kind === "agent") {
        if (!record.delegations.includes(row.byForm.ref)) say("decision-agent-undelegated", row, `a new or changed row of the agent names ${row.byForm.ref}, but ${undelegated(row.byForm.ref)}; ${mode === "direct" ? "write owner in its By cell for a decision of the owner" : "the agent decides only under that delegation"}`);
      } else if (!explicit(row)) {
        const written = row.byText === "" ? "says who decided it" : `says who decided it, and its By "${row.byText}" is not one of the forms`;
        say("decision-by-missing", row, mode === "direct"
          ? `a new or changed row, in a change leaving the base's ${baseMode} mode, ${written}: write owner in its By cell`
          : `a new or changed row under ${mode} mode ${written}: write owner in its By cell, or agent (${id}<n>) for a decision of the agent under the owner's delegation ${id}<n>`);
      }
    }
  } else {
    const unwritten = rows.filter((row) => row.byText === "").map((row) => row.name);
    if (unwritten.length) notes.push(`there is no base profile, so new rows cannot be told from earlier ones, and rows without a By are read as the owner's: ${sample(unwritten)}`);
  }

  // A mode line held by a row whose By is not written owner, and by no row whose By is: no row records it.
  const owned = new Set(record.rows.filter(({ row }) => explicit(row)).flatMap(({ keys }) => keys));
  for (const { row, keys } of record.rows) {
    const lines = keys.filter((key) => modeLine(key) && !owned.has(key));
    if (lines.length && !explicit(row)) say("decision-mode-unowned", row, `its landing holds ${lines.join(" ")}, a mode, which only the owner decides, and no row whose By is written owner records it: record it with a row of the owner, or take it out of this row's landing`);
  }
  const delegations = record.rows.filter(({ row, keys }) => explicit(row) && keys.some(modeLine)).map(({ row }) => row);
  if (delegations.length > 1) say("decision-delegation-many", delegations[1], `${delegations.map((row) => row.name).join(", ")} are active and each records a mode; one delegation at most is active: supersede the others`);
  if (mode === "balanced") {
    for (const { row, keys } of record.rows) {
      if (row.byForm?.kind === "agent" && record.delegations.includes(row.byForm.ref) && keys.length) {
        say("decision-agent-relaxes", row, `under balanced mode only the owner allows what the checks would not, and this row of the agent records ${keys.join(" ")}: record it with a row whose By is owner`);
      }
    }
  }

  // The rows a status says supersede it: the id of `superseded by <id>`, each `by <id>` in the parts of `partly
  // superseded (…)`; none for any other status.
  const supersededBy = (status, prefix) => {
    const form = statusForm(status ?? "", prefix);
    if (form?.kind === "superseded") return [status.slice("superseded by ".length)];
    if (form?.kind !== "partly") return [];
    return [...form.parts.matchAll(new RegExp(`\\bby (${escape(prefix)}\\d+)(?![\\w-])`, "g"))].map((match) => match[1]);
  };
  for (const now of rows.filter((one) => one.landed)) {
    const old = paired.get(now);
    const ofBase = old && old.landed;
    // A row of the base names only what it newly names; parts it gave already, only while it stays partly superseded.
    if (ofBase && (old.bare[3] ?? "") === (now.bare[3] ?? "")) continue;
    const kept = ofBase && statusForm(old.status ?? "", was.id)?.kind === "partly" && statusForm(now.statusText ?? "", id)?.kind === "partly"
      ? supersededBy(old.status, was.id) : [];
    // A row of the base is the owner's unless it names the agent; a new one, only where its By is written owner.
    const ofOwner = ofBase ? old.byForm?.kind !== "agent" : explicit(now);
    for (const by of supersededBy(now.statusText, id).filter((one) => !kept.includes(one))) {
      const named = rows.filter((one) => one.name === by);
      if (!named.length) continue;
      if (ofBase && named.some((one) => paired.has(one))) say("decision-superseded-by-old", now, `is now superseded by ${by}, a row the base has; a row of the base is superseded by a row new in the same change`);
      else if (ofOwner && !named.some(explicit)) say("decision-superseded-unowned", now, `a decision of the owner is superseded by ${by}, whose By is not written owner; only the owner supersedes the owner's decision`);
    }
    if (!ofBase) continue;
    const to = statusForm(now.statusText ?? "", id);
    if (to?.kind !== "withdrawn" || statusForm(old.status ?? "", was.id)?.kind === "withdrawn") continue;
    if (old.byForm?.kind === "agent") {
      if (!record.delegations.includes(old.byForm.ref)) say("decision-withdrawn-undelegated", now, `a decision of the agent under ${old.byForm.ref} is withdrawn, but ${undelegated(old.byForm.ref)}; supersede it with a new row instead`);
    } else if (!/^withdrawn \(.*\bby owner\b/i.test(now.statusText)) {
      say("decision-withdrawn-unowned", now, `a decision of the owner is withdrawn; say in its status that the owner withdrew it, as in withdrawn (<when>, by owner: <why>)`);
    }
  }
  return { findings, notes, checked: rows.length };
}
