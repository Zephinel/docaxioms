Checked: src/governance.mjs (full), src/profile.mjs (full, including exported SCHEMA), bin/docaxioms.mjs (onboard governance print), test/governance.test.mjs (full), src/check.mjs (every read of SCHEMA fields in NAMES and rule lists), src/garden.mjs, src/relaxations.mjs, src/baseline.mjs, src/onboarding.md (§7), research/design/modes-impl.md (updated W4 section), and round-15 findings.

Could not check: Ran no git commands, builds, tests, or CLI invocations; branch/tree identity, test execution, and live CLI output were traced by hand rather than observed at runtime.

Round-15 fixes verified
- First-onboarding garden.exempt from (P1): looserThanTemplate now omits from whenever differences() omits template and isSet(path) is true (garden.exempt, ignore, gonePaths), and also for budgets.exempt. Scalar allowed() lines absent from the template omit from as well, while difference() lines keep their template value as from.
- Dead line.from branch in respelt: removed.
- Removal of effective() and faithful from/now: defaults are filled only inside unchanged() via DEFAULTS, so from and now reflect what the two profiles wrote and omit absent sides.
- Schema-derived normalization: SETS, PATTERNS and the budgets special case are replaced by kindOf(path) against SCHEMA, handling evolutionary.exempt, evolutionary.phrases, commands[].{list,exempt}, codeToDocs[].{code,docs}, budgets and sections uniformly.
- Duplicate removed codeExtensions: deduplicated.
- Wording: CLI same-batch line, invalid-setting note, first-onboarding note.

Checks on the new design
- No hidden changes from schema-derived normalization: traced every NAMES field and every rule list against src/check.mjs and src/garden.mjs. None depend on element order or duplicate entries for pass/fail; commands[].list (texts) is not stripped when empty (only globs fields are), so list: [] cannot be conflated with an absent list. Unnormalized optional defaults (codeToDocs[].base, sections[].rowTables: {}) err on the conservative side (reporting a change rather than hiding one).
- No broken history.base or reachable cases after removing effective(): role added with "main", added with "origin/main", removed when "main", removed when "origin/main", history.base removed from a surviving role, reachable added/removed/defaulted.
- No missing or empty lines.
- Tests: assertions match the current code and cover each fix.

Findings: no issues found against the reviewed surface.

P1 or worse: 0
