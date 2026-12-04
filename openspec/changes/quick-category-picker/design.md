## Context

`TransactionEditor` renders every non-archived category of the current kind in a 4-column grid.

## Decisions

- **Pure function** `quickCategories(categories, kind, { usage, selectedId, limit = 7 })` in `src/domain/quickCategories.ts`: sorts by usage count (desc), then display order. If the selected category isn't in the result, it replaces the last slot. `QUICK_CATEGORY_LIMIT = 7` so 7 + "More" fill exactly two rows of four. No pinning and no new setting: adding and removing categories is how the user shapes the list.
- **Remove = archive.** The x calls `saveCategory({ ...c, archived: true })`. Archiving is the app's existing way to take a category out of every picker while keeping the label on past transactions and budgets, and it is reversible (inline Undo, or Settings → Categories). No hard delete.
- **Component** `CategoryPicker` (in `features/transactions`): each tile is a select button with a small sibling x button in its corner (not nested). "New" opens an inline name field; the category gets the default icon and a color derived from its id, editable later in Settings → Categories.
- Usage counts come from the transactions already loaded with `useTransactions()`.

## Risks / Trade-offs

- A one-tap x with no confirmation can be hit by mistake → inline Undo, and nothing is deleted.

## Data leaving the device

None.
