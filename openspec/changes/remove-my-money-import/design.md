## Decisions

- Delete the feature end to end (screen, route, repo function, CSV parser, tests) rather than only hiding the link, so no unused code stays behind. `parseAmount` in `src/domain/money.ts` stays; budgets use it.

## Data leaving the device

None.
