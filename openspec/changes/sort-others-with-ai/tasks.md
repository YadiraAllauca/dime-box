## 1. Domain

- [x] 1.1 `src/domain/categorySort.ts`: catch-all detection, grouping by type and normalized payee, request text, output schema; tests for what the request contains and what it leaves out
- [x] 1.2 `validateSort`: duplicate names, wrong kind, unknown or catch-all targets, empty new categories; tests

## 2. AI

- [x] 2.1 `src/features/ai/sorter.ts`: lazy-loaded SDK, `messages.parse` + `zodOutputFormat`, system prompt

## 3. Repository

- [x] 3.1 `applySort` and `undoSort` in one Dexie transaction, undo record in the `lastCategorySort` setting, added to `DEVICE_ONLY_SETTING_KEYS`; tests for apply, undo, and undo after a manual edit

## 4. UI

- [x] 4.1 Sorter screen and route: notice, start, loading and error states, review by target category with deselect and change target, apply, undo
- [x] 4.2 Move `AiPlanSection` into the Budgets view; Goals view keeps steps 1 and 2 with a link
- [x] 4.3 "Sort my Others first" in the plan section when 10% or more of spending is unsorted

## 5. Verify

- [x] 5.1 `pnpm check` and `pnpm build` pass
