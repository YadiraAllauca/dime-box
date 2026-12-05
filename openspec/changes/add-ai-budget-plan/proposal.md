## Why

Knowing what is left each month is not the same as knowing what to change. The owner wants Claude to read their spending, debts and goals and propose next month's budgets: where to cut, in what order to tackle the debt and the goals, and when each goal is reached that way.

## What Changes

- On the Plan screen, "Plan next month with Claude" sends a summary and gets back: a short read of the situation, a monthly limit per expense category with a one-line reason, a monthly amount and expected month for each goal, and a few concrete tips.
- The proposal is checked against on-device data and shown for review. The user picks which limits to apply; applying sets those monthly category budgets. Nothing changes without that step.
- The last plan is kept on the device to read again later, with the date it was made.

Plain web code only; no native (Capacitor) code. Uses the Anthropic key from Settings, like captures.

## Capabilities

### New Capabilities

- `budget-planner`: Claude-proposed monthly budgets and goal plan, reviewed and applied by the user.

### Modified Capabilities

_None._

## Impact

- `src/features/ai/planner.ts` (lazy-loaded, structured output, validation), tests for validation.
- Plan screen section; last plan stored as a setting.
