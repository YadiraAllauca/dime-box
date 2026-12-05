## ADDED Requirements

### Requirement: Temporary budgets
The user SHALL be able to create a temporary budget with a name, a positive limit, a start date and an end date not before the start date. A temporary budget is not tied to a category. Its spending SHALL be the sum of the expenses linked to it, and it SHALL show the same status as category budgets (`ok`, `warning` from 80%, `over` above 100%) with the same labels. Before it ends, the user SHALL be able to edit its name, limit and dates, or delete it.

#### Scenario: Create a trip budget
- **WHEN** the user creates "Trip" from Jan 10 to Jan 15 with a limit of $300
- **THEN** Budgets lists "Trip" with $0 of $300 spent and its dates

#### Scenario: Progress from linked expenses
- **WHEN** two expenses of $100 and $80 are linked to "Trip"
- **THEN** "Trip" shows $180 of $300 spent and $120 left

### Requirement: Link an expense to a temporary budget
When creating or editing an expense, the user SHALL be able to pick at most one temporary budget, or none. Only temporary budgets that have not finished and whose date range includes the expense date SHALL be offered. Income and transfers SHALL NOT be linked to a temporary budget. Saving an expense whose link no longer meets these rules SHALL be refused with a message, except that an expense already linked to a finished budget keeps that link when edited.

#### Scenario: Only matching budgets offered
- **WHEN** the user adds an expense dated Jan 12 and "Trip" runs Jan 10–15 while "Party" runs Feb 1–2
- **THEN** the budget picker offers "Trip" and not "Party"

#### Scenario: Date moved outside the range
- **WHEN** the user edits an expense linked to the active "Trip" and moves its date to Jan 20
- **THEN** saving is refused with a message asking to change the date or remove the budget

### Requirement: Finished temporary budgets
A temporary budget SHALL be finished once its end date has passed. Finished budgets SHALL be listed in a "Finished" section of the Budgets screen, newest first, with what was spent against the limit. They SHALL be read-only: their name, limit and dates SHALL NOT be editable, and no expense SHALL be newly linked to them. The user SHALL still be able to open one to see its expenses, and to delete it; deleting SHALL keep its expenses and only remove their link.

#### Scenario: Budget ends
- **WHEN** Jan 15 ends
- **THEN** "Trip" moves to "Finished", shows no edit option, and is no longer offered for expenses

#### Scenario: Delete a finished budget
- **WHEN** the user deletes the finished "Trip" with 4 linked expenses
- **THEN** "Trip" is gone and the 4 expenses remain, with no budget

## MODIFIED Requirements

### Requirement: Budget alerts
When a change to the data moves a budget into `warning` or `over` for the current period, the app SHALL show an in-app alert naming the category and the amount left or over. Each alert SHALL fire at most once per budget, period and level. Existing crossings found on the very first check SHALL be recorded without an alert. Temporary budgets that have not finished SHALL alert in the same way, naming the budget, with their whole date range counted as one period.

#### Scenario: Expense pushes budget over
- **WHEN** the user saves a $50 grocery expense and the Groceries budget goes from $380 to $430 of $400
- **THEN** a banner says the Groceries budget is $30 over, with a link to Budgets

#### Scenario: No repeats
- **WHEN** another grocery expense is saved later in the same month
- **THEN** no new "over budget" alert is shown for Groceries

#### Scenario: Temporary budget over
- **WHEN** an expense linked to "Trip" takes it from $280 to $320 of $300
- **THEN** a banner says the Trip budget is $20 over
