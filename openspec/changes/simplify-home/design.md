## Context

`QuickAddSheet` took a `type` that only changed its title, color and the "Type it" link. The editor already has a type switch and defaults to Expense.

## Decisions

- One Add button in the tab bar instead of three tiles on Home: reachable from every tab and in the thumb zone. Rejected: a hamburger menu for avatar and inbox (hides the inbox count, adds a tap for two destinations); a single wide "Add transaction" button on Home (only works from Home, still costs a row).
- `QuickAddSheet` takes `open` instead of `type`. It is rendered by `Layout` and closes when the route changes.
- Trade-off: typing an income or a transfer by hand takes one more tap (the editor's type switch).
- Type pills: equal-width flex items, no horizontal scroll.

## Data leaving the device

Unchanged.
