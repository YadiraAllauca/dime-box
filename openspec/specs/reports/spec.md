# reports Specification

## Purpose
Summarize money in and out per month and year, overall and by category.

## Requirements
### Requirement: Period totals
The reports screen SHALL show income, expenses and net for a selected month or year, navigable to previous and next periods. Transfers MUST be excluded from income and expense totals.

#### Scenario: Monthly totals
- **WHEN** the user views June 2026
- **THEN** income, expenses and net only include June 2026 income and expense transactions

### Requirement: Monthly series chart
The system SHALL show a 12-month bar chart of the selected year for either income or expense. The selected month SHALL be highlighted with its value labelled, other months SHALL be striped, and tapping a bar SHALL open that month. The same numbers SHALL be available as a table for assistive technology.

#### Scenario: Drill into a month
- **WHEN** the user taps the April bar in the yearly view
- **THEN** the screen switches to the monthly view for April

### Requirement: Category breakdown
The system SHALL list categories for the selected period and flow sorted by amount, each with its amount and share of the period total.

#### Scenario: Spending by category
- **WHEN** a month has $400 of Food and $100 of Transport expenses
- **THEN** Food is listed first with 80% and Transport second with 20%

