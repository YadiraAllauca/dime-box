## ADDED Requirements

### Requirement: One category picker everywhere
Every form that asks for a category (transaction, budget, recurring schedule, inbox review) SHALL use the same icon picker: at most two rows with More/Less, a remove (x) control on each category and a "New" control to add one. The budget form SHALL NOT offer categories that already have a budget. A form SHALL NOT be saved without a chosen category.

#### Scenario: Budget for a new category
- **WHEN** the user adds a budget, taps "New", types "Pets" and taps "Add"
- **THEN** "Pets" is created, selected, and the budget can be saved for it

#### Scenario: Already budgeted
- **WHEN** "Groceries" already has a budget and the user adds another budget
- **THEN** "Groceries" is not offered

#### Scenario: Review a captured message
- **WHEN** Claude suggested "Food & Dining" for a captured expense
- **THEN** the picker shows "Food & Dining" selected, and the user can tap another category
