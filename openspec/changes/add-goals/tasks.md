## 1. Data

- [x] 1.1 `Goal` type; Dexie `version(6)` with migration test
- [x] 1.2 Backup schema, export/restore and round-trip test (old backups without goals)

## 2. Domain

- [x] 2.1 `src/domain/insights.ts`: `monthlyPicture` (window, averages, top categories, debt payments) and `goalForecast`, with tests

## 3. Repository

- [x] 3.1 `saveGoal`, `deleteGoal` with validation; test

## 4. UI

- [x] 4.1 Plan screen: monthly picture and goals with progress and forecast
- [x] 4.2 Goal form (create, edit, delete)
- [x] 4.3 Entry card on Budgets; route

## 5. Verify

- [x] 5.1 `pnpm check` and `pnpm build` pass
