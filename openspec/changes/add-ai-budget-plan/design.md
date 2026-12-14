## Decisions

- **Same client pattern as captures.** `client.messages.parse` + `zodOutputFormat`, SDK loaded on demand with `import()`, key and model from Settings, `AiNotConfiguredError` when there is no key.
- **Amounts as strings.** The model returns limits and monthly amounts as text, parsed with `parseAmount`, never as floats.
- **Validation.** A limit is kept only if its category exists, is an active expense category, and the amount parses above zero; duplicates keep the first. Goal lines need an existing goal id and a `YYYY-MM` month. Tips are capped at five, the summary at 600 characters.
- **Apply.** Selected limits go through `saveBudget` as monthly budgets (replacing a category's current budget). The plan itself is stored in the `budgetPlan` setting, validated with Zod when read back, so a bad stored value is ignored.

- **Needs are not savings.** A limit is an alert ceiling (80% and over), so a limit below what a need costs only produces noise. The model marks each limit `keep` or `trim`; the prompt explains why needs, scheduled costs and catch-all categories are never cut, and asks for trims as a number of purchases or an amount per purchase. `validatePlan` enforces the floors (average for `keep`, scheduled part for `trim`) whatever the model returns. `action` is optional in the stored plan so plans saved before it still read.

## Data leaving the device

Only aggregates go to the Claude API: currency; monthly averages of income and spending; per expense category its id, name (with its parent's name), average monthly spending, current budget, the total of each averaged month, the number of purchases, the median and the biggest purchase, and the monthly amount that came from a schedule; per debt its lender name, amount owed, monthly payment and rate; per goal its id, name, target, saved amount and target date; what is left each month. No individual transactions, payees, notes, account names or balances other than goal savings are sent.
