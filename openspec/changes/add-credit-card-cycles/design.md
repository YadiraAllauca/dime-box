## Decisions

- **Card settings live on the account.** `Account.card?: { closingDay?: number; dueDay?: number; payFromAccountId?: string; creditLimit?: Minor }`, meaningful only when `kind === 'card'`. Closing day and due day are set together or not at all; without them the card behaves exactly as today. The fields are not indexed, so no new Dexie `version()` is needed; the backup schema is the only persistence boundary to update.
- **Days 1–31, clamped.** Many cards close on the 30th or 31st. A day past the month's end means the last day of that month (day 31 in February is the 28th or 29th). Debts keep their 1–28 rule; `DayOfMonthPicker` gets a `max` prop.
- **Cycles are derived, never stored.** A closing date is the end of the closing day. The cycle that closes on date C covers everything after the previous closing up to and including C. Its due date is the first due day strictly after C. Pure functions in `src/domain/cards.ts`:
  - `cycleAt(card, date)` → `{ start, end, dueDate }`; `previousCycle` / `nextCycle` for navigation.
  - `statementBalance` = what the card owed at the closing: `max(0, −balance at end of closing day)`.
  - `amountDue` = `max(0, statementBalance − credits to the card after the closing)`, where credits are transfers in and incomes (refunds) on the card. Purchases after the closing do not raise it; they belong to the next statement.
  - `cycleSpending(card, cycle, txs)` → total and per-category sums of the expenses dated inside the cycle.
  Editing an old transaction simply changes the derived numbers; there is nothing to reconcile.
- **Paying is a transfer.** `payCard(cardId, fromAccountId, amount, date)` creates an ordinary transfer into the card. Recording it as an expense would count the money twice in reports and budgets. The sheet prefills the full amount due and the linked account; the amount stays an editable field (no minimum-payment logic) because the bank's figure can differ by fees the user has not recorded yet. The paying account can be any non-archived account that is not a card or the loan account.
- **Deleting the paying account** clears `payFromAccountId` on the cards that point to it, inside the same transaction as the deletion.
- **Reminders are a plan computed from data.** `cardReminders(cards, txs, now)` returns, per card with a closing and due day, up to three entries with a stable key (`card:<id>:<closing date>:<closed|soon|due>`), a time (09:00 local) and a message:
  - `closed`: the morning after the closing, "Visa closed: $320.00 due on Dec 5".
  - `soon`: 3 days before the due date. `due`: on the due date.
  `soon` and `due` exist only while the amount due is above zero. For the cycle still in progress, `closed` is planned with what is owed right now. Every write happens with the app open, so the plan is recomputed (app start, and whenever accounts or transactions change) and is always current.
- **Android: scheduled local notifications.** A sync step cancels the pending card notifications and schedules the future entries of the plan with LocalNotifications `schedule.at`, using a numeric id hashed from the key. Inexact delivery is fine, so no exact-alarm permission. Tapping one opens the card's detail. Controlled by a `cardReminders` setting (default on); turning it on asks for the notification permission like budget notifications do.
- **PWA and in-app: Home row.** Home shows one row per card whose amount due is above zero and whose due date is at most 3 days away or already past ("Visa due in 3 days · $320.00 · Pay"). It disappears when the card is paid. This is the only reminder on the PWA, which cannot schedule notifications without a server.
- **Card detail.** For a card with cycle settings, the header shows what is owed, the amount due with its due date (or "Nothing due"), available credit when a limit is set (`limit − owed`), and a Pay button. Below it, a cycle selector (default: cycle in progress) with the cycle's total, its categories, and the difference with the previous cycle. The movement list stays as it is.
- **Reports and budgets are untouched.** Purchases count on their date; the cycle view is the card-shaped reading of the same transactions.

## Risks

- The amount due is derived from recorded transactions, so it matches the bank only if purchases, refunds and fees are recorded. The editable amount in the Pay sheet covers the gap.
- A card whose starting balance already includes an unpaid statement: the first statement is computed from the balance at the last closing, which includes the starting balance, so it is right as long as the account was created before that closing; otherwise the first amount due shows from the next closing.
- Scheduled notifications are lost on device restart on some Android versions until the app is opened again; the Home row covers that.

## Data leaving the device

None. Cycles, amounts and reminders are computed and scheduled on the device.
