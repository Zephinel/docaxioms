# For agents

Read [`docaxioms/AXIOMS.lock.md`](docaxioms/AXIOMS.lock.md), then [`CURRENT.md`](CURRENT.md), then only the task-relevant pages linked from [`docs/README.md`](docs/README.md), as [Before work](docaxioms/GUIDE.md#before-work) says. Leave history alone unless you trace why something was decided. The files in `docaxioms/` are pinned copies: never edit them here.

Open the part of [`docaxioms/GUIDE.md`](docaxioms/GUIDE.md) that the task reaches, before you start and again whenever the task reaches another:
- Changing code or what a document says, or recording a finished step, an open item, research, a known limit, or what is active; closing an item: [Which document owns what](docaxioms/GUIDE.md#which-document-owns-what).
- The owner decided something, or overturned or withdrew a decision (record only what the owner decided): [Which document owns what](docaxioms/GUIDE.md#which-document-owns-what).
- A document is out of date, research moves to history, or a file in history needs a fix: [Retire a document](docaxioms/GUIDE.md#retire-a-document).
- Changing code that a description pins, a review aid, or a check that prints a note: [Code pins, review aids, and gardening](docaxioms/GUIDE.md#code-pins-review-aids-and-gardening).
- Adding a document or a link, closing an item, and before you finish a task: [Accept a change](docaxioms/GUIDE.md#accept-a-change).
- A new rule or check: [A new rule or check](docaxioms/GUIDE.md#a-new-rule-or-check).
- Changing `docaxioms.json`: [The profile](docaxioms/GUIDE.md#the-profile).

Keep this file short: it is a routing map, not a manual.
Before you finish a task, and before a commit or a push: `npx --no-install docaxioms check`.
For periodic fact-checking of current descriptions: `npx --no-install docaxioms garden` and [`docaxioms/GARDEN.md`](docaxioms/GARDEN.md).
