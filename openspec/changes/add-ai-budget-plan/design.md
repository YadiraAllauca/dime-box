## Decisions

- **Same client pattern as captures.** `client.messages.parse` + `zodOutputFormat`, SDK loaded on demand with `import()`, key and model from Settings, `AiNotConfiguredError` when there is no key.
- **Amounts as strings.** The model returns limits and monthly amounts as text, parsed with `parseAmount`, never as floats.
- **Validation.** A limit is kept only if its category exists, is an active expense category, and the amount parses above zero; duplicates keep the first. Goal lines need an existing goal id and a `YYYY-MM` month. Tips are capped at five, the summary at 600 characters.
- **Apply.** Selected limits go through `saveBudget` as monthly budgets (replacing a category's current budget). The plan itself is stored in the `budgetPlan` setting, validated with Zod when read back, so a bad stored value is ignored.

## Data leaving the device

Only aggregates go to the Claude API: currency; monthly averages of income and spending; per expense category its id, name, average monthly spending and current budget; per debt its lender name, amount owed, monthly payment and rate; per goal its id, name, target, saved amount and target date; what is left each month. No individual transactions, payees, notes, account names or balances other than goal savings are sent.
