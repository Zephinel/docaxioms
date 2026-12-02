# W1 round 7 (codex)

**P2 — `onboard` can exempt an active decision’s archive link.** The parser now retains both rows in the round-6 collision case, but `oldRows()` still uses their public `line` values as identities. [src/onboard.mjs:295](/Users/rexxin/Development/docaxioms/src/onboard.mjs:295)

Take this `docs/decisions.md` with `landedSection` unset and onboarding retirement complete. Each `\r` below denotes a literal carriage return. The displayed line breaks are LF.

```text
a\rb\rc

| Id | Q | D | Status | Landing |
|---|---|---|---|---|
| D-1 | [old](history/onboarding/old.md) | d | active | [x](rules.md) |

| D-2 | q | d | withdrawn | - |
```

`D-1` and its archive link are on parser line 7. The headerless `D-2` is on LF line 7. Because `D-2` is withdrawn, `oldRows()` exempts line 7, and `archiveFailures()` skips the `archive-linked` finding for active `D-1`. Fix the exemption by testing whether the link or import’s source offset falls within an old row’s source span. The public `line` can stay as it is for diagnostics. [Archive filter](/Users/rexxin/Development/docaxioms/src/onboard.mjs:310) · [Link positions](/Users/rexxin/Development/docaxioms/src/markdown.mjs:93)

**Round-6 verification at `34e0dff`.** I traced the reported inputs through the source.

- `[here][ ^why]` resolves to `rules.md#x`. For the combined case `[ ^why\ ]`, the serializer supplies both spaces, preserving the link definition and its closing bracket. Footnote identifiers bypass both space rules. The 999-character multiline example still loses its target as documented. [Definition serialization](/Users/rexxin/Development/docaxioms/src/decisions.mjs:44)
- The decision-shaped header returns once with `missing.md` as its target. Both lone-CR collision examples retain `D-1` and `D-2` in source order. A leading BOM and CRLF keep AST and fallback offsets aligned. [Row collection](/Users/rexxin/Development/docaxioms/src/decisions.mjs:91)
- A matching container heading, such as `> ## Landed` with that full configured prefix, separates rows before and after it by source offset. An unmatched heading leaves every row unlanded. Lone CRs before a heading can still prevent section lookup, as the brief notes. [Section lookup](/Users/rexxin/Development/docaxioms/src/decisions.mjs:69) · [Heading text lookup](/Users/rexxin/Development/docaxioms/src/markdown.mjs:72)

I checked both decision gates, `onboard`’s record exemptions, relaxations’ `recorded()`, and the package export. This was static inspection of `760a045..34e0dff`. I ran no parser probes, tests, or build and created no temporary folders.

P1 or worse: 0