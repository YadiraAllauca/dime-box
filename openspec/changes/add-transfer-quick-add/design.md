## Context

`QuickAddSheet` already takes a `type` that only changes the title, color and the "Type it" link (`/new?type=...`). The editor already supports `type=transfer`, and the classifier and `autoDecision()` already handle transfers.

## Decisions

- Extend `QuickAddType` with `'transfer'`. Photo, Screenshot and Voice stay type-agnostic: Claude decides the type from the content, as in the shortcuts. No new hint is sent to Claude, to keep one capture path.
- Home: three equal tiles in one row (icon above label) so the three fit on a phone. Expense keeps pink, Income green, Transfer white (neutral, money stays yours). Transfer uses the `ArrowLeftRight` icon already used for transfers.
- Option descriptions adapt to the type (e.g. "A transfer receipt").

## Risks / Trade-offs

- A transfer that Claude can't match to two accounts waits in the inbox for review, as today.

## Data leaving the device

Unchanged: Photo, Screenshot and Voice send the same data to Claude as their shortcuts.
