## 1. Data

- [x] 1.1 `Account.card` (`closingDay`, `dueDay`, `payFromAccountId`, `creditLimit`) in `src/domain/types.ts`; `cardReminders` setting (default on)
- [x] 1.2 Backup schema accepts `card`; import drops a `payFromAccountId` that is not in the backup; round-trip test and old-backup test

## 2. Domain

- [x] 2.1 `src/domain/cards.ts`: clamped closing/due dates, `cycleAt`, `previousCycle`, `nextCycle`; tests (day 31, February, year change, due day before and after closing day)
- [x] 2.2 `statementBalance` and `amountDue`; tests (purchase after closing, full and partial payment, refund, edited old purchase, starting balance)
- [x] 2.3 `cycleSpending` (total, per category, difference with previous cycle) and available credit; tests
- [x] 2.4 `cardReminders` plan (closed, soon, due; stable keys; nothing when paid) and `cardsDueSoon` for Home; tests

## 3. Repository

- [x] 3.1 Account save validates card settings (both days or none, 1–31, paying account is another non-card account, positive limit) and strips them from non-card kinds; tests
- [x] 3.2 Deleting an account clears `payFromAccountId` on cards in the same transaction; test
- [x] 3.3 `payCard` creates the transfer into the card; test that expense totals do not change

## 4. Notifications

- [x] 4.1 Move `notify.ts` to `src/ui/notify.ts`; add schedule-at and cancel by stable numeric id (check the LocalNotifications API in the installed version first)
- [x] 4.2 Sync hook: on app start and when accounts or transactions change, replace the pending card notifications with the plan; respects the `cardReminders` setting; tapping one opens the card
- [x] 4.3 Settings switch "Card reminders" with permission request

## 5. UI

- [x] 5.1 `AccountForm`: card section for kind card (closing day, due day, paying account, credit limit); `DayOfMonthPicker` gets a `max` prop (31 here, 28 for debts)
- [x] 5.2 `AccountDetailPage` for cards: owed, amount due and due date, available credit, Pay button
- [x] 5.3 Pay card form (amount, from account, date) on the card detail; the Home row and the notification tap open it with `?pay=1`
- [x] 5.4 Cycle view on the card detail: cycle selector, total, categories, difference with the previous cycle
- [x] 5.5 Home due row for cards due within 3 days or overdue, with Pay

## 6. Verify

- [x] 6.1 Component tests: card section shown only for cards; Pay sheet prefill; Home row appears and disappears
- [x] 6.2 `pnpm check` and `pnpm build` pass
