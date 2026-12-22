# For agents

At the start of a session, run `npx --no-install docaxioms start`, unless you were already given its report. It shows uncommitted changes, the stage card and what to review. Read [`docaxioms/AXIOMS.lock.md`](docaxioms/AXIOMS.lock.md), then the stage card [`CURRENT.md`](CURRENT.md), unless the report showed it whole. After that, read only the pages linked from [`docs/README.md`](docs/README.md) that the task needs, as [Before work](docaxioms/GUIDE.md#before-work) says. Leave history alone unless you trace why something was decided. The files in `docaxioms/` are pinned copies. Never edit them here.

If `docaxioms.json` sets `autonomy` to `balanced` or `delegated`, read the passage of the decision that records the mode, because it can say what the owner knows. Stop and ask the owner, in plain words with a default answer, before you decide:
- product intent, the user interface or the experience;
- where data is kept, and whether it can be lost, exported or deleted;
- network, privacy, accounts, payment, releasing to others, or what cannot be undone;
- licences and outside liability;
- the axioms, the files in `docaxioms/`, the mode, the delegation or the floors that [The profile](docaxioms/GUIDE.md#the-profile) lists;
- under `balanced`, also an architectural choice. In that mode, only the owner confirms a setting looser than the template.

Open the part of [`docaxioms/GUIDE.md`](docaxioms/GUIDE.md) that the task reaches, before you start and again whenever the task reaches another part:
- Changing code or what a document says, finishing a step, adding an open item or research, finding a limit, changing what is active, or closing or dropping an item: [Which document owns what](docaxioms/GUIDE.md#which-document-owns-what).
- A decision was made, overturned or withdrawn, by the owner or by the agent under the owner's delegation (record each with who decided it): [Which document owns what](docaxioms/GUIDE.md#which-document-owns-what).
- A document is out of date, research moves to history, or a file in history needs a fix: [Retire a document](docaxioms/GUIDE.md#retire-a-document).
- Writing a passage that depends on code or on another passage, changing code or a passage that a description pins, or a check that prints `aid` or `note`: [Code pins, review aids, and gardening](docaxioms/GUIDE.md#code-pins-review-aids-and-gardening).
- Adding a document, a link or an anchor, renaming a heading, closing an item, and before you finish a change: [Accept a change](docaxioms/GUIDE.md#accept-a-change).
- Adding a rule or a check: [A new rule or check](docaxioms/GUIDE.md#a-new-rule-or-check).
- Changing `docaxioms.json`, or reading what one of its keys asks of a document: [The profile](docaxioms/GUIDE.md#the-profile).

Keep this file short, because it is a routing map, not a manual. Link a document here, and do not import it with `@`.
Before you finish a change, before a documentation commit, and before a push, run `npx --no-install docaxioms check`.
To check the facts in current descriptions from time to time, run `npx --no-install docaxioms garden` and follow [`docaxioms/GARDEN.md`](docaxioms/GARDEN.md).
