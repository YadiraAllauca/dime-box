## ADDED Requirements

### Requirement: Income use
For the selected month or year, when there is income, the reports screen SHALL show what percentage of the income was spent and what percentage was kept, as a bar with both figures in text. When expenses exceed income the bar SHALL be full and the figure SHALL be above 100%. Without income in the period the bar SHALL NOT be shown.

#### Scenario: Part of the income spent
- **WHEN** a month has $1,000 of income and $720 of expenses
- **THEN** the summary shows 72% of income spent and 28% kept

#### Scenario: Spent more than earned
- **WHEN** a month has $1,000 of income and $1,280 of expenses
- **THEN** the summary shows 128% of income spent and nothing kept

#### Scenario: No income
- **WHEN** a month has expenses and no income
- **THEN** no income bar is shown

### Requirement: Top spending category
When the expense breakdown has categories, the reports screen SHALL name the category with the highest amount, with its share of the period's spending and, when there is income, its share of the income.

#### Scenario: Biggest category
- **WHEN** a month has $1,000 of income, $400 of Food and $100 of Transport
- **THEN** the screen says most went to Food: 80% of the spending, 40% of the income
