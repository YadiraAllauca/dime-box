## Why

The category picker carries an x on every tile that archives the category in one tap. It sits right next to the tile the user is trying to pick, so it is easy to hit by mistake while adding an expense, and managing categories is not what the user is doing there. Separately, "More" expands every category inline: with 100 categories that is about 25 rows of tiles inside the form, with no way to search.

## What Changes

- **BREAKING (behavior):** the x on category tiles is removed, along with its Undo. Categories are archived only from the Categories screen.
- The picker keeps its two rows: up to 7 most used categories, and an "All" tile that is always shown.
- "All" opens a bottom sheet with a search box and every category of that kind as an alphabetical list (icon and name). Picking one selects it and closes the sheet.
- "More"/"Less" and the inline "New" field are removed. To add a category the user types its name in the sheet's search box and taps "Create «name»", offered when no category has exactly that name.
- The sheet ends with a "Manage categories" link to the Categories screen.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `categories`: the picker no longer removes categories; the full list opens in a searchable sheet where categories can also be created.

## Impact

- `src/domain/categorySearch.ts` (new, pure, tested).
- `src/features/transactions/CategoryPicker.tsx`, new `CategorySheet.tsx` next to it.
- Every form that uses the picker changes with it: transaction, budget, recurring schedule, inbox review.
- Builds on `quick-category-picker` and `category-picker-everywhere`, whose requirements are not yet in `openspec/specs/categories/spec.md`. Archive those two first so the MODIFIED requirements here have something to modify.
- No Dexie schema change, no new setting, no AI change.
