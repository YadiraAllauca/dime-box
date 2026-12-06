## 1. Domain

- [x] 1.1 `searchCategories` and `canCreateCategory` in `src/domain/categorySearch.ts`
- [x] 1.2 Tests: kind and archived filtering, sorted by name, case- and accent-insensitive match, empty query returns all, create offered only for a non-blank name with no exact match

## 2. UI

- [x] 2.1 `CategorySheet`: `<dialog>` bottom sheet with search box, scrolling list, "Create «name»" row, "Manage categories" link
- [x] 2.2 `CategoryPicker`: remove the x, Undo, "More"/"Less" and the inline "New" field; always show the "All" tile; pass `excludeIds` to the sheet
- [x] 2.3 Component tests: no remove control; pick from the sheet; create from the sheet selects the new category; closing keeps the selection; excluded categories are not listed and not offered for creation

## 3. Verify

- [ ] 3.1 Try the picker in the transaction, budget, recurring and inbox review forms
- [x] 3.2 `pnpm check` and `pnpm build` pass
