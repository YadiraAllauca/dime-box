# reports Specification

## Purpose
Summarize money in and out per month and year, overall and by category.

## Requirements
### Requirement: Three report views
The reports screen SHALL offer three views behind tabs: Balance, Categories and Months. Each view SHALL lead with one amount and its date or period, then one chart, then a list. The current view, period, flow and open category SHALL be kept in the URL so that going back returns to the same place.

#### Scenario: Back from a transaction
- **WHEN** the user opens a transaction from a category in the reports and goes back
- **THEN** the same category, period and flow are shown again

### Requirement: Balance over time
The Balance view SHALL show the total of all non-archived accounts today, a line of that total day by day over the last six months, and for each of those months the total it ended on and how much it moved against the month before. Tapping a month SHALL open that month in the Months view.

#### Scenario: Month change
- **WHEN** the total was $4,500 at the end of November and is $4,820 today in December
- **THEN** December is listed with $4,820 and an upward change of $320

### Requirement: Period totals
The Categories view SHALL show the total income or expenses for a selected month or year, navigable to previous and next periods. Transfers MUST be excluded from income and expense totals.

#### Scenario: Monthly totals
- **WHEN** the user views June 2026
- **THEN** the income and expense totals only include June 2026 income and expense transactions

### Requirement: Monthly series chart
The Months view SHALL show a 12-month bar chart of the selected year for either income or expense. The selected month SHALL be highlighted with its value labelled, other months SHALL be striped, and tapping a bar SHALL select that month. Tapping the selected bar or a month in the list SHALL open that month in the Categories view. The same numbers SHALL be available as a table for assistive technology.

#### Scenario: Drill into a month
- **WHEN** the user taps April in the month list
- **THEN** the Categories view opens for April

### Requirement: Category breakdown
The system SHALL list categories for the selected period and flow sorted by amount, each with its amount and share of the period total, and draw the same split as a ring with the period total in its centre and at most five arcs (the smallest categories grouped into one). Tapping a category SHALL show its transactions for that period.

#### Scenario: Spending by category
- **WHEN** a month has $400 of Food and $100 of Transport expenses
- **THEN** Food is listed first with 80% and Transport second with 20%

#### Scenario: Drill into a category
- **WHEN** the user taps Food in that month
- **THEN** only that month's Food expenses are listed
