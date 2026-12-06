## Why

Reports shows income, expenses and what is left, but not how much of the income the expenses took, and the category list does not say which category weighs most against what was earned.

## What Changes

- The summary card of Reports gets a meter for the selected month or year: the part of the income that was spent and the part that was kept, with both percentages. When expenses are above income the meter is full and says so.
- Above the spending-by-category list, one sentence names the category that took the most, with its share of the spending and, when there is income, of the income.

Plain web code only; no native (Capacitor) code. No data changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `reports`: income use meter and top-category sentence.

## Impact

- Domain: `incomeUse` in `src/domain/ledger.ts`, with tests.
- UI: `src/features/reports/ReportsPage.tsx`.
