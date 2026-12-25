// Who decided a decision row, by its By cell, and what the agent may decide (mode-agreed §2, balanced-agreed §2). The
// form of the cell is an aid and the read-time gate runs in every mode; the rest runs where the base's mode or the
// current one is balanced or delegated. By is what the row says, not a proof (A6).
import { citing, decisionRows, pairs, rewrittenRows, statusForm } from "./decisions.mjs";
import { invalidSettings } from "./profile.mjs";
import { actualPath, found, logFiles, settingName } from "./project.mjs";
import { baseDelegations, canonical, confirmationKey, notCompared, recorded } from "./relaxations.mjs";
import { movingFiles } from "./steps.mjs";

/**
 * What the project's decisions record (`recorded()`), with paths compared as they are on disk and the files init
 * renamed that are still to retire recording nothing, as onboard has it; worked out once per project.
 */
const recordedOnce = new WeakMap();
export function recordedIn(p) {
  if (!recordedOnce.has(p)) {
    const identity = (path) => actualPath(p.root, path) ?? path;
    recordedOnce.set(p, recorded(p, movingFiles(p), identity));
  }
  return recordedOnce.get(p);
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const none = (notes = []) => ({ findings: [], notes, checked: 0 });
const DELEGATING = new Set(["balanced", "delegated"]);
const explicit = (row) => row.byForm?.kind === "owner" && row.byForm.explicit;
const fullLine = ({ line }) => canonical(line);
const modeLine = ({ line }) => line.set === "autonomy";
const sample = (names) => names.slice(0, 5).join(", ") + (names.length > 5 ? ` (+${names.length - 5})` : "");

/** The decision rows, or undefined where there is no decisions file to read (the decision numbers check says so). */
const rowsOf = (p) => (p.profile.decisions && p.isFile(p.profile.decisions.file) ? decisionRows(p) : undefined);

/**
 * Whether a row is new in this batch, with a base profile: the base has no row with its id; when the base's decisions
 * file holds no row, its id does not appear in it (mode-agreed §3).
 */
function newness(baseline, before, paired, was) {
  const baseText = !before.length && was?.file && baseline.has(was.file) ? baseline.read(was.file) : "";
  return (row) => !paired.has(row) && (before.length > 0 || !new RegExp(citing(escape(row.name))).test(baseText));
}

/**
 * The decisions settings the base is read with: the base profile's (none when it sets none), else the current ones.
 * Every rule that tells new rows from the base's reads them so.
 */
const baseDecisions = (p, baseline) => (baseline.profile ?? p.profile).decisions;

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
  const was = baseDecisions(p, baseline);
  const paired = pairs(before, rows);
  if (baseline.state === "profile") {
    const isNew = newness(baseline, before, paired, was);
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
  const owned = new Set(record.rows.filter(({ row }) => explicit(row)).flatMap(({ allowed }) => allowed.map(({ key }) => key)));
  for (const { row, allowed } of record.rows) {
    const lines = allowed.filter((line) => modeLine(line) && !owned.has(line.key));
    if (lines.length && !explicit(row)) say("decision-mode-unowned", row, `its landing holds ${lines.map(fullLine).join(" ")}, a mode, which only the owner decides, and no row whose By is written owner records it: record it with a row of the owner, or take it out of this row's landing`);
  }
  const delegations = record.rows.filter(({ row, allowed }) => explicit(row) && allowed.some(modeLine)).map(({ row }) => row);
  if (delegations.length > 1) say("decision-delegation-many", delegations[1], `${delegations.map((row) => row.name).join(", ")} are active and each records a mode; one delegation at most is active: supersede the others`);
  if (mode === "balanced") {
    for (const { row, allowed } of record.rows) {
      if (row.byForm?.kind === "agent" && record.delegations.includes(row.byForm.ref) && allowed.length) {
        say("decision-agent-relaxes", row, `under balanced mode only the owner allows what the checks would not, and this row of the agent records ${allowed.map(fullLine).join(" ")}: record it with a row whose By is owner`);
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

/** Whether what decisions record can be read: a setting it reads that is not valid leaves it unknown, as N reads it (A6). */
const unreadable = (p) => invalidSettings(p.given).filter((path) => !notCompared(path));

/**
 * Floor 1, under balanced or delegated mode, with a base or without one: an active row whose By is written owner
 * records `{"set":"autonomy","now":<mode>}`, and no row whose By is written owner records another mode
 * (balanced-agreed §2). Two delegations are the By rules' to report.
 */
export function modeAuthorized(p) {
  if (p.unknown(["autonomy"]).length) return none(["autonomy is not valid, so whether the owner decided the mode was not checked"]);
  const mode = p.profile.autonomy;
  if (!DELEGATING.has(mode)) return none();
  const invalid = unreadable(p);
  if (invalid.length) return none([`${invalid.map(settingName).join(", ")} is not valid, so whether the owner decided the mode was not checked`]);
  const record = recordedIn(p);
  const modeLineValue = { set: "autonomy", now: mode };
  const file = p.profile.decisions?.file;
  const findings = [];
  if (!record.delegations.length) {
    findings.push(found("mode-unauthorized", `docaxioms.json: autonomy is ${mode}, and no active decision row whose By is owner records ${canonical(modeLineValue)}; the mode holds only once the owner decides it: ${!p.profile.decisions ? "set decisions in docaxioms.json to a decisions file, then " : !p.isFile(p.profile.decisions.file) ? `make the decisions file ${p.profile.decisions.file}, then ` : ""}record it with a row of the owner (By: owner) whose landing copies that line into a docaxioms-allow block (onboard --guide), or, where this change set the mode, set it back (leaving a mode the base had takes the owner's new row that supersedes its delegation)`, "docaxioms.json"));
  }
  for (const { row, allowed } of record.rows.filter(({ row: one }) => explicit(one))) {
    for (const one of allowed.filter((entry) => modeLine(entry) && entry.key !== confirmationKey(modeLineValue))) {
      findings.push(found("mode-other", `${row.name}: its landing records ${fullLine(one)}, and the mode is ${mode}; one mode is decided at a time: supersede this row, or take that line out of its landing`, file, row.line));
    }
  }
  return { findings, notes: [], checked: 1 + record.rows.length };
}

/**
 * Leaving a mode (balanced-agreed §2): where the base's mode is balanced or delegated and the mode now is another,
 * including direct, this batch adds a row whose By is written owner, and each delegation of the base is now superseded
 * (wholly or in part). The By rules hold that a row of the base is superseded by a new row, and the owner's by the
 * owner's. Without a base this cannot be told; `check --require-base` fails then.
 */
export function modeLeft(p) {
  if (p.unknown(["autonomy"]).length) return none(["autonomy is not valid, so whether this change leaves a mode was not checked"]);
  const baseline = p.baseline();
  const notes = [...(baseline.degraded ? [baseline.degraded] : []), ...baseline.notes, ...baseline.decisionNotes];
  if (baseline.state === "none") return none(notes);
  if (baseline.state === "first") return none(notes);
  if (!baseline.profile) return none([...notes, "the base has no usable docaxioms.json, so whether this change leaves balanced or delegated mode is not known"]);
  const [was, mode] = [baseline.profile.autonomy ?? "direct", p.profile.autonomy ?? "direct"];
  if (!DELEGATING.has(was) || was === mode) return none(notes);
  const invalid = unreadable(p);
  if (invalid.length) return none([...notes, `${invalid.map(settingName).join(", ")} is not valid, so whether the owner decided to leave ${was} mode was not checked`]);
  const rows = rowsOf(p) ?? [];
  const before = baseline.decisionRows();
  const paired = pairs(before, rows);
  const isNew = newness(baseline, before, paired, baseDecisions(p, baseline));
  const file = p.profile.decisions?.file ?? "docaxioms.json";
  const findings = [];
  if (!rows.some((row) => isNew(row) && explicit(row))) {
    const table = p.profile.decisions && p.isFile(p.profile.decisions.file) ? "" : "there is no decisions file to hold it: set decisions in docaxioms.json to one, then ";
    findings.push(found("mode-left-unowned", `autonomy went from ${was} to ${mode} in docaxioms.json, and no new decision row whose By is owner decides it; only the owner changes the mode: ${table}add a row of the owner (By: owner) that decides the change and supersedes the delegation`, file));
  }
  const prefix = p.profile.decisions?.id;
  for (const old of baseDelegations(p, baseline, was, before)) {
    // pairs() maps both ways.
    const row = paired.get(old);
    // A row of the base that is gone is the decision guard's to report.
    if (!row || ["superseded", "partly"].includes(statusForm(row.statusText ?? "", prefix)?.kind)) continue;
    findings.push(found("mode-left-unsuperseded", `${row.name}: the owner's delegation for ${was} mode at the base, and the mode is now ${mode}: mark it superseded by the new row of the owner that decides the change`, file, row.line));
  }
  return { findings, notes, checked: 1 };
}

/**
 * A decision new since the base is named in the log (principle-agreed §2, item 7; GUIDE, "Which document owns what":
 * a finished step's log entry names each decision made in it): an aid in every mode, for each row the base does not
 * have, made by the owner or by the agent. Without a log, or without a base to tell which rows are new, nothing is
 * looked for; in a first onboarding the rows were there before, not made in this change.
 */
export function decisionsLogged(p) {
  // The logs are read from the project's files, which ignore selects.
  const bad = [...p.unknown(["log"]), ...p.unknown(["decisions"]), ...p.unknown(["ignore"])];
  if (bad.length) return none([`${bad.map(settingName).join(", ")} is not valid, so whether new decisions are named in the log was not checked`]);
  const rows = rowsOf(p);
  if (!rows) return none();
  const logs = p.all.filter(logFiles(p));
  if (!logs.length) return none([`there is no log (${p.profile.log === undefined ? "log is not set" : p.asRead("no file matches log")}), so whether new decisions are named in it was not checked`]);
  const baseline = p.baseline();
  const notes = [...(baseline.degraded ? [baseline.degraded] : []), ...baseline.notes, ...baseline.decisionNotes];
  if (baseline.state === "none") return none([...notes, "without a base, which decisions are new is not known, so none was looked for in the log"]);
  if (baseline.state === "first") return none([...notes, "the base has no docaxioms.json, a first onboarding: its decision rows were not made in this change, so none was looked for in the log"]);
  const before = baseline.decisionRows();
  const isNew = newness(baseline, before, pairs(before, rows), baseDecisions(p, baseline));
  const text = logs.map((file) => p.read(file)).join("\n");
  const { file } = p.profile.decisions;
  const fresh = rows.filter(isNew);
  const findings = fresh.filter((row) => !new RegExp(citing(escape(row.name))).test(text)).map((row) => found("decision-not-logged",
    `${row.name}: a decision new since the base, and ${p.asRead("no log names it")}; in the log's entry for the step that made it, name ${row.name} with what was run and what was not`, file, row.line));
  return { findings, notes, checked: fresh.length };
}

/**
 * Whether balanced or delegated mode takes effect in this change (mode-agreed §1, modes-impl W15): the mode now is one
 * of them, an active row of the owner records it, and at the base it was not in effect: the base's mode was another
 * (not written is direct), the base had no usable profile (a first onboarding too), or no row of the owner recorded it
 * there. { mode } when it takes effect; { note } when that cannot be told: without a base, or with a setting it reads
 * not valid; {} otherwise (also before the owner records the mode, which floor 1 fails). No state is
 * kept: the base is the record of what was in effect.
 */
export function modeTakesEffect(p) {
  if (p.unknown(["autonomy"]).length) return { note: "autonomy is not valid, so whether a mode takes effect in this change was not worked out" };
  const mode = p.profile.autonomy;
  if (!DELEGATING.has(mode)) return {};
  const invalid = unreadable(p);
  if (invalid.length) return { note: `${invalid.map(settingName).join(", ")} is not valid, so whether ${mode} mode takes effect in this change was not worked out` };
  if (!recordedIn(p).delegations.length) return {};
  const baseline = p.baseline();
  if (baseline.state === "none" || baseline.degraded) {
    const where = p.profile.core?.dir ? `${p.profile.core.dir}/GUIDE.md` : "the GUIDE of docaxioms";
    return { note: `without a base, whether ${mode} mode takes effect in this change is not known; what to ask the owner first, under ${mode} mode, is in the entry's paragraph on autonomy and in ${where}, Which document owns what` };
  }
  if (!baseline.profile || (baseline.profile.autonomy ?? "direct") !== mode) return { mode };
  return baseDelegations(p, baseline, mode, baseline.decisionRows()).length ? {} : { mode };
}
