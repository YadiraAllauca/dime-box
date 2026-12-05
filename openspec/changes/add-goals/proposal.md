## Why

The household saves toward big things (building a house, a trip to Colombia), but the app can't say whether their current spending gets them there, or when. That needs a goal to aim at and a plain read of what is left each month.

## What Changes

- Goals: name, target amount, optional target date, and the account where the money for it is kept. Progress is that account's balance.
- A Plan screen (from Budgets) with the monthly picture of the last three full months: average income, average spending, what is left each month, the biggest spending categories, and monthly debt payments.
- Each goal shows how far along it is and when it is reached at the current pace. With a target date, it shows the monthly amount needed and whether the pace is enough.
- A goal is marked reached when its account holds the target.
- Backups include goals.

Plain web code only; no native (Capacitor) code. No AI in this change; the plan from Claude builds on it in `add-ai-budget-plan`.

## Capabilities

### New Capabilities

- `goals`: savings goals, the monthly spending picture and goal forecasts.

### Modified Capabilities

- `data-backup`: backups include goals.

## Impact

- Data: `goals` table; Dexie version 6.
- Domain: `src/domain/insights.ts` (monthly averages, capacity, goal forecast), tests.
- UI: `src/features/goals/` (Plan screen, goal form and cards), entry card on Budgets, route.
