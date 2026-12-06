## ADDED Requirements

### Requirement: Card settings
A card account SHALL accept optional card settings: a closing day and a due day (each 1–31), the account that usually pays the card, and a credit limit (positive). The closing day and the due day SHALL be set together or not at all. A day past the end of a month SHALL mean that month's last day. The paying account SHALL be another account that is not a card. Deleting the paying account SHALL clear the link and keep the card.

#### Scenario: Card with a cycle
- **WHEN** the user sets "Visa" to close on day 15 and be due on day 5, paid from "Bank"
- **THEN** the card shows its amount due and due date, and Pay proposes "Bank"

#### Scenario: Short month
- **WHEN** a card closes on day 31 and the month is February
- **THEN** the statement closes on the last day of February

#### Scenario: Only one day given
- **WHEN** the user sets a closing day without a due day
- **THEN** the account is not saved and the form asks for both

#### Scenario: Paying account deleted
- **WHEN** "Bank" is deleted while "Visa" is paid from it
- **THEN** "Visa" remains with no paying account

### Requirement: Billing cycles
For a card with a closing day, a cycle SHALL run from the day after one closing through the next closing day inclusive, and its due date SHALL be the first due day after that closing. The statement of a cycle SHALL be what the card owed at the end of its closing day. The amount due SHALL be the last statement minus transfers into the card and incomes on the card dated after that closing, never below zero. Purchases after the closing SHALL NOT change the amount due. Cycles and amounts SHALL be derived from the account and its transactions, with no stored statements.

#### Scenario: Statement and due date
- **WHEN** "Visa" closes on Nov 15 owing $320 and is due on day 5
- **THEN** $320 is due on Dec 5

#### Scenario: Purchase after closing
- **WHEN** $50 is spent on "Visa" on Nov 20
- **THEN** the amount due stays $320 and the $50 belongs to the cycle closing Dec 15

#### Scenario: Paid in full
- **WHEN** $320 is transferred into "Visa" on Dec 1
- **THEN** nothing is due and the card still owes the $50

#### Scenario: Old purchase edited
- **WHEN** a Nov 10 purchase is changed from $40 to $60
- **THEN** the statement closed on Nov 15 becomes $340

### Requirement: Pay a card
The user SHALL be able to pay a card from its detail, from the Home due row and after tapping a reminder. The payment SHALL be saved as a transfer from the chosen account to the card, never as an expense. The form SHALL start with the full amount due, the card's paying account and today's date; all three SHALL be editable.

#### Scenario: Full payment
- **WHEN** $320 is due on "Visa" and the user confirms Pay
- **THEN** a $320 transfer from "Bank" to "Visa" is saved, nothing is due, and monthly expenses do not change

#### Scenario: No paying account
- **WHEN** the card has no paying account
- **THEN** the form asks which account pays

### Requirement: Cycle spending
The detail of a card with a closing day SHALL show, for a selected cycle, the total of the expenses dated in it, the total per category, and the difference with the previous cycle. The cycle in progress SHALL be selected first and the user SHALL be able to step to earlier cycles. With a credit limit, the detail SHALL show the available credit (limit minus what is owed).

#### Scenario: Cycle in progress
- **WHEN** the user opens "Visa" on Nov 25 with $50 of Food and $30 of Transport since Nov 16
- **THEN** the cycle Nov 16 – Dec 15 shows $80, Food $50, Transport $30, and how that compares with the previous cycle

#### Scenario: Available credit
- **WHEN** "Visa" has a $2,000 limit and owes $370
- **THEN** $1,630 available is shown

### Requirement: Payment reminders
For each card with a closing and a due day, the app SHALL remind the user when the statement closes (with the amount and the due date), 3 days before the due date, and on the due date. The last two SHALL only happen while an amount is due. On the Android app these SHALL be phone notifications scheduled on the device, kept in step with the data, and tapping one SHALL open the card. On every platform, Home SHALL show a row for each card with an amount due whose due date is at most 3 days away or past, with a Pay action. Settings SHALL have a switch for the phone notifications.

#### Scenario: Statement closes
- **WHEN** "Visa" closes on Nov 15 owing $320
- **THEN** the phone shows "Visa closed: $320.00 due on Dec 5" on the morning of Nov 16

#### Scenario: Due soon
- **WHEN** it is Dec 2 and $320 is still due on Dec 5
- **THEN** the phone shows a reminder and Home shows "Visa due in 3 days" with Pay

#### Scenario: Already paid
- **WHEN** the card is paid in full on Dec 1
- **THEN** no reminder is shown on Dec 2 or Dec 5, and Home shows no row

#### Scenario: Reminders off
- **WHEN** the user turns card reminders off
- **THEN** no phone notifications are scheduled and the Home row still appears
