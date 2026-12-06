## Context

`CategoryPicker` shows `quickCategories()` (7 most used) plus a "More" tile that expands all categories in the same 4-column grid. Each tile has a sibling x button that archives the category, with an inline Undo. A "New" button in the header opens an inline name field. The picker is used in `TransactionEditor`, `BudgetsPage`, `RecurringPage` and `CapturePage`. `QuickAddSheet` already shows the app's bottom sheet pattern: a native `<dialog>` opened with `showModal()` and `closedby="any"`.

## Goals / Non-Goals

**Goals:** no destructive control next to a selection target; a full list that stays usable with 100+ categories; still possible to add a category without leaving the form.

**Non-Goals:** category groups or sub-categories, pinning, changing how the 7 quick ones are chosen, editing icon or color from the sheet, hard delete.

## Decisions

- **Remove the x instead of guarding it** (confirmation, long-press). Archiving stays where it already works: the Categories screen has an "Archived" switch per category. The picker loses `remove`, `undoRemove` and the "last category can't be removed" rule.
- **The eighth tile is always "All"**, even with fewer than 8 categories. It is the only way into the sheet, and the sheet is the only place to create a category, so hiding it would leave no way to add one. Alternative considered: keep a separate "New" button for small lists; rejected, two entry points for one sheet.
- **A vertical list in the sheet, not a tile grid.** One category per row (color dot with icon, name, check on the selected one) scans faster by name than a grid when the list is long. Sorted with `localeCompare`.
- **Pure function `searchCategories(categories, kind, query)` in `src/domain/categorySearch.ts`:** returns the non-archived categories of that kind whose name contains the query, ignoring case and accents (`normalize('NFD')` and strip combining marks), sorted by name. An empty query returns all. `canCreateCategory(categories, kind, query)` is true when the trimmed query is not empty and no non-archived category of that kind has exactly that name (same normalization).
- **Create from the search box.** The placeholder reads "Search or add a category". When `canCreateCategory` is true, a "Create «query»" row is shown under the matches. It calls `saveCategory` with the default icon, selects the new category and closes the sheet. This replaces the inline "New" field, so there is one text field instead of two.
- **`excludeIds` (budget form):** excluded categories are left out of the list, as in the quick rows. They still count as existing names for `canCreateCategory`, so the user is not offered a duplicate of a category that already has a budget.
- **Sheet component `CategorySheet`** in `features/transactions`, same `<dialog>` setup as `QuickAddSheet`. Max height about 80% of the viewport, the list scrolls inside, the search box stays at the top. The search box is focused on open; the query is cleared on close. A native modal dialog sits in the top layer, so it also works when the picker is inside a card or another dialog.
- **No virtualization.** A few hundred plain rows render fine; the search narrows them further.
- **"Manage categories"** is a router `Link` to `/categories` at the end of the sheet.

## Risks / Trade-offs

- Adding a category is less visible than the old "New" button → the search placeholder says it, and "Create «name»" appears as soon as the typed name has no exact match.
- "Manage categories" leaves the form and the unsaved transaction is lost, like any other navigation away → the link is small and at the very end of the sheet; picking and creating never leave the form.
- Archiving from the form now takes a trip to the Categories screen → intended.
- Always showing "All" costs one tile for users with very few categories → accepted for a single, predictable entry point.

## Data leaving the device

None.
