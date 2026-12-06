## MODIFIED Requirements

### Requirement: Quick categories in the transaction form
When adding or editing an expense or income, the category picker SHALL show at most two rows: up to 7 categories of that kind and an "All" control that opens the full list in a sheet. The 7 SHALL be the most used ones of that kind, falling back to display order. The selected category SHALL always be visible in the picker. Archived categories SHALL NOT appear.

#### Scenario: Two rows by default
- **WHEN** the user adds an expense and there are 15 expense categories
- **THEN** the picker shows 7 categories and an "All" tile

#### Scenario: Most used first
- **WHEN** "Groceries" is the most used expense category
- **THEN** "Groceries" is among the 7 shown

#### Scenario: Pick from the full list
- **WHEN** the user taps "All" and picks "Gifts", which is not among the 7
- **THEN** the sheet closes and "Gifts" is shown selected in the picker

#### Scenario: Few categories
- **WHEN** there are 3 expense categories
- **THEN** the picker shows the 3 categories and the "All" tile

### Requirement: Add and remove categories from the transaction form
The category picker SHALL NOT offer any control that removes or archives a category; categories SHALL be archived only from the Categories screen. The user SHALL be able to add a category of the current kind from the category sheet by typing its name; the new category SHALL be selected. A blank name SHALL NOT be offered for creation.

#### Scenario: No remove control
- **WHEN** the user opens any form with the category picker
- **THEN** no category tile or row has a remove control

#### Scenario: Add a category
- **WHEN** the user taps "All", types "Coffee", no category is named "Coffee", and the user taps "Create «Coffee»"
- **THEN** "Coffee" exists as a category of the current kind, the sheet closes and "Coffee" is selected

### Requirement: One category picker everywhere
Every form that asks for a category (transaction, budget, recurring schedule, inbox review) SHALL use the same icon picker: at most two rows of the most used categories and an "All" control that opens the category sheet. The budget form SHALL NOT offer categories that already have a budget, in the rows or in the sheet. A form SHALL NOT be saved without a chosen category.

#### Scenario: Budget for a new category
- **WHEN** the user adds a budget, taps "All", types "Pets" and taps "Create «Pets»"
- **THEN** "Pets" is created, selected, and the budget can be saved for it

#### Scenario: Already budgeted
- **WHEN** "Groceries" already has a budget and the user adds another budget
- **THEN** "Groceries" is not offered in the rows or in the sheet, and typing "Groceries" does not offer to create it

#### Scenario: Review a captured message
- **WHEN** Claude suggested "Food & Dining" for a captured expense
- **THEN** the picker shows "Food & Dining" selected, and the user can tap another category

## ADDED Requirements

### Requirement: Category sheet
The "All" control SHALL open a bottom sheet listing every non-archived category of the current kind, one per row, sorted by name, with the selected one marked. A search box at the top SHALL narrow the list to the categories whose name contains the typed text, ignoring case and accents. Picking a category SHALL select it and close the sheet. When the typed text is not blank and no non-archived category of that kind has exactly that name (ignoring case and accents), the sheet SHALL offer to create it. The sheet SHALL link to the Categories screen. Closing the sheet without picking SHALL leave the selection unchanged.

#### Scenario: Search
- **WHEN** there are 120 expense categories and the user types "cof" in the sheet
- **THEN** only the categories whose name contains "cof" are listed

#### Scenario: Accents and case
- **WHEN** a category is named "Café" and the user types "cafe"
- **THEN** "Café" is listed and creating "cafe" is not offered

#### Scenario: No match
- **WHEN** the user types "Parking" and no category name contains it
- **THEN** the list is empty and "Create «Parking»" is offered

#### Scenario: Close without picking
- **WHEN** "Groceries" is selected and the user opens the sheet and closes it
- **THEN** "Groceries" is still selected

#### Scenario: Manage categories
- **WHEN** the user taps "Manage categories" in the sheet
- **THEN** the Categories screen opens
