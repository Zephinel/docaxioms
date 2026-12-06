Checked: src/governance.mjs (full), src/onboard.mjs (full), bin/docaxioms.mjs (full), test/governance.test.mjs (full), src/baseline.mjs (full), src/relaxations.mjs (full), src/profile.mjs (full), src/decisions.mjs (full), src/git.mjs (full), src/garden.mjs (full), src/check.mjs (profile reads, matchers, checks), templates/docaxioms.json, src/onboarding.md, research/design/mode-agreed.md, research/design/modes-impl.md (W4 section), and round 13–14 notes (codex-w4-13.md, pi-w4-14.md).

Could not check: Ran no git commands, builds, tests, or CLI invocations; branch/tree identity, test execution, and live CLI output were not verified at runtime. Not waiting on anything.

Findings

1. P1 — Wrong from on garden.exempt additions in a first onboarding. src/governance.mjs:99
  - Input: A first onboarding (docaxioms.json absent at the base) using the default template (templates/docaxioms.json, which sets "garden": { "exempt": ["CLAUDE.md"] }), where the current profile adds another entry: "garden": { "exempt": ["CLAUDE.md", "docs/generated.md"] }.
  - Wrong result: differences() emits one per-item line { set: "garden.exempt", now: "docs/generated.md" } with template: undefined. looserThanTemplate then falls back to at(template, ["garden", "exempt"]), emitting { set: "garden.exempt", from: ["CLAUDE.md"], now: "docs/generated.md" } — pairing the whole template array in from with a single added string in now (and repeating from: ["CLAUDE.md"] on every added entry). Every other per-item addition (ignore, gonePaths, entries, budgets.exempt) uses from: null.
  - Fix: In looserThanTemplate, use from: was !== undefined ? was : SETS.includes(line.set) ? null : at(template, path) ?? null (or simply from: was ?? null, since every allowed() line from differences() is either a per-item set addition or a scalar absent from the template).
2. P2 — Dead branch in looserThanTemplate's respelt reads line.from before from exists. src/governance.mjs:97
  - Input: Any first onboarding (base.state === "first").
  - Wrong result: respelt runs inside .filter(...) on the raw objects returned by differences(template, current), which carry template and now (never from; from is only created in the subsequent .map(...)). The second ternary branch is always false and dead code.
  - Fix: Drop the dead line.from branch in respelt.
3. P2 — effective() fills log: [], fabricating from: [] / now: [] when log is absent on one side. src/governance.mjs:64
  - Input: A base profile with no log key and a current profile that adds log: "docs/log.md" (or the reverse, removing log).
  - Wrong result: changedSettings emits { set: "log", from: [], now: "docs/log.md" } (or { set: "log", from: "docs/log.md", now: [] }) instead of omitting the absent side, contradicting the report contract.
  - Fix: Remove log: profile.log ?? [] from effective().
4. P2 — evolutionary.exempt is not normalized as a set, so spelling-only changes are reported. src/governance.mjs:16
  - Input: Base profile has evolutionary: { phrases: ["was"], exempt: "docs/a.md" }; current profile changes only the spelling to exempt: ["docs/a.md"] (or reorders a multi-entry list). check.mjs:964 passes config.exempt to descriptionDocs() -> makeMatcher() -> asArray(), so both read identically.
  - Wrong result: a change line for evolutionary.exempt, and sameBatch if any base file was edited. (The same applies to string vs. single-element array exempt in commands and code/docs in codeToDocs.)
  - Fix: Add "evolutionary.exempt" to SETS (and optionally normalize commands[].exempt / codeToDocs[].{code,docs} in normal()).
5. P3 — CLI sameBatch line says changed even when a named setting was only invalid. bin/docaxioms.mjs:171
  - Input: Current docaxioms.json has an invalid setting and no other setting changed, while a base file docs/a.md changed.
  - Wrong result: Prints base files this batch changed while ["budgets"] changed: ["docs/a.md"], whereas the note says budgets could not be compared and src/onboarding.md:113 says "changed or is not valid".
  - Fix: Reword the CLI line.

P1 or worse: 1
