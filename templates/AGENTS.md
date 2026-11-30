# For agents

Read [`docaxioms/AXIOMS.lock.md`](docaxioms/AXIOMS.lock.md) (locked: never edit it), then [`CURRENT.md`](CURRENT.md), then only the task-relevant pages linked from [`docs/README.md`](docs/README.md) ([why](docaxioms/GUIDE.md#before-work)).

Open the part of [`docaxioms/GUIDE.md`](docaxioms/GUIDE.md) the task reaches:
- Changing what a document says: [which document owns what](docaxioms/GUIDE.md#which-document-owns-what).
- A document no longer describes the present: [retire a document](docaxioms/GUIDE.md#retire-a-document).
- A code pin, a review aid or a note: [code pins, review aids, and gardening](docaxioms/GUIDE.md#code-pins-review-aids-and-gardening).
- Before a commit: [accept a change](docaxioms/GUIDE.md#accept-a-change).
- A new rule or check: [a new rule or check](docaxioms/GUIDE.md#a-new-rule-or-check).
- Changing `docaxioms.json`: [the profile](docaxioms/GUIDE.md#the-profile).

Keep this file short: it is a routing map, not a manual.
Before a documentation commit and before a push: `npx --no-install docaxioms check`.
For periodic fact-checking of current descriptions: `npx --no-install docaxioms garden` and [`docaxioms/GARDEN.md`](docaxioms/GARDEN.md).
