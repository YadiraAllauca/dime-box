## Why

A credit card is only a label today: an account of kind `card` with a negative balance. The app does not know when the statement closes, when it is due, how much has to be paid, or which account pays it, so nothing reminds the owner to pay and card spending can only be read by calendar month, which is not how a card bills.

## What Changes

- Card accounts get optional card settings: closing day and due day (1–31, clamped to the month's last day), the account that usually pays the card, and a credit limit.
- Billing cycles are derived from the closing day; no statements are stored. For each card the app knows the last statement (what was owed at closing), the amount still due (statement minus what was paid into the card since closing), the due date, and the spending of the cycle in progress.
- A "Pay card" action records the payment as a **transfer** from the paying account to the card, prefilled with the full amount due and the linked account. It is never an expense: the purchases were already counted when they were made.
- The card's detail shows the amount due and due date, available credit when a limit is set, and a cycle view: step through cycles, cycle total, breakdown by category, and the difference with the previous cycle.
- Reminders per card: when the statement closes, 3 days before the due date, and on the due date; only while something is due. On Android they are scheduled local notifications; everywhere (PWA included) Home shows a "due soon" row with a Pay action.
- Settings gets a switch for card reminders. Backups carry the card settings.

Native versus web: the scheduled reminders use the Capacitor LocalNotifications plugin already in the Android app (no new native code). Everything else is plain web code. The PWA cannot schedule notifications for a future time, so it relies on the Home row.

Out of scope: installment purchases, minimum payment, and interest calculation. Interest and fees are recorded as normal expenses on the card. Monthly reports and budgets do not change: a purchase counts on its own date.

## Capabilities

### New Capabilities

- `credit-cards`: card settings, derived billing cycles and amount due, paying a card, cycle spending view, payment reminders.

### Modified Capabilities

- `accounts`: card accounts accept the card settings; the detail of a card shows its cycle information.
- `data-backup`: backups include the card settings.

## Impact

- Data: optional `card` object on `Account` (not indexed, so no new Dexie version); backup Zod schema.
- Domain: new `src/domain/cards.ts` (cycle dates, statement, amount due, cycle spending, reminder plan) with tests.
- Repo: account save validation, clearing the link when the paying account is deleted, `payCard` (transfer).
- UI: `AccountForm` (card section), `AccountDetailPage` (card header, cycle view, Pay sheet), Home due row, Settings switch.
- Notifications: `src/features/budgets/notify.ts` moves to a shared place and gains scheduling/cancelling by stable id.
