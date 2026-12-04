## MODIFIED Requirements

### Requirement: At-risk overview
The Budgets tab SHALL show a badge with the number of budgets over their limit. The home screen SHALL NOT list budgets.

#### Scenario: Badge
- **WHEN** two budgets are over
- **THEN** the Budgets tab shows "2"

#### Scenario: Home stays clean
- **WHEN** a budget is over its limit
- **THEN** Home shows no budget card, and the alert and the tab badge still appear
