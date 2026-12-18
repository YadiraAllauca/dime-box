# budgets Specification

## Purpose
Let the user cap spending per category and see how much is left in the current period.
## Requirements
### Requirement: Category budgets
The user SHALL be able to set one budget per expense category with a positive limit and a period of `monthly` or `yearly`, and remove it.

#### Scenario: Create a budget
- **WHEN** the user sets a monthly limit of $300 on Groceries
- **THEN** Groceries shows spent-of-limit for the current month

### Requirement: Budget status
For the current period the system SHALL show amount spent, amount left (or over), and a status: `ok` below 80% of the limit, `warning` from 80% to 100%, `over` above 100%. Each non-ok status SHALL be shown with an icon and a text label ("Almost there", "Over budget"), not by color alone. Budgets SHALL be ordered by how much of the limit is used, and the screen SHALL start with a summary of total budgeted, spent and left for the month and the number of budgets near or over their limit.

#### Scenario: Over budget
- **WHEN** spending in the category exceeds the limit
- **THEN** the budget shows the over amount in the loss color, an "Over budget" label, and status `over`

#### Scenario: Summary
- **WHEN** the user opens Budgets with three monthly budgets, one of them over
- **THEN** the summary shows the combined limit, combined spending, and "1 over"

### Requirement: Budgets destination
Budgets SHALL have their own tab in the main navigation and SHALL NOT be listed inside the accounts (Wallet) screen.

#### Scenario: Open budgets
- **WHEN** the user taps the Budgets tab
- **THEN** the Budgets screen opens without a back button

### Requirement: Budget alerts
When a change to the data moves a budget into `warning` or `over` for the current period, the app SHALL show an in-app alert naming the category and the amount left or over. Each alert SHALL fire at most once per budget, period and level. Existing crossings found on the very first check SHALL be recorded without an alert.

#### Scenario: Expense pushes budget over
- **WHEN** the user saves a $50 grocery expense and the Groceries budget goes from $380 to $430 of $400
- **THEN** a banner says the Groceries budget is $30 over, with a link to Budgets

#### Scenario: No repeats
- **WHEN** another grocery expense is saved later in the same month
- **THEN** no new "over budget" alert is shown for Groceries

### Requirement: At-risk overview
The home screen SHALL list budgets in `warning` or `over` with their status and amount, and the Budgets tab SHALL show a badge with the number of budgets over their limit.

#### Scenario: Badge
- **WHEN** two budgets are over
- **THEN** the Budgets tab shows "2"

### Requirement: Phone notifications
The user SHALL be able to turn on phone notifications for budget alerts in Settings. Permission SHALL be requested only when turning it on. When enabled and permitted, each in-app budget alert SHALL also be delivered as a system notification.

#### Scenario: Permission denied
- **WHEN** the user turns notifications on and denies permission
- **THEN** the setting turns off again with a message, and in-app alerts keep working

### Requirement: Budget detail
Tapping a budget SHALL open its detail. The detail SHALL show its progress, let the user edit the limit and period or remove the budget, and list the expenses counted in the current period, with an option to list every expense in its category.

#### Scenario: See what was spent
- **WHEN** the user taps the Groceries budget
- **THEN** the grocery expenses of this month are listed, newest first


### Requirement: Limit against past spending
When adding a monthly category budget, once a category is picked the form SHALL show what that category took in each of the last six months as bars, with the limit being entered drawn across them, and say how many of the finished months went above it. Tapping a month SHALL set the limit to what that month cost, and two buttons SHALL lower and raise it by 10.00.

#### Scenario: Months above the limit
- **WHEN** Groceries took $280, $355, $310, $420 and $330 in the five finished months and the limit is $350
- **THEN** the form says 2 of 5 months were over and those two bars are highlighted
