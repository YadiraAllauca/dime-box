## ADDED Requirements

### Requirement: Quick categories in the transaction form
When adding or editing an expense or income, the category picker SHALL show at most two rows: up to 7 categories of that kind and, when more exist, a "More" control that expands the full list and a "Less" control that collapses it. The 7 SHALL be the most used ones of that kind, falling back to display order. The selected category SHALL always be visible in the collapsed picker. Archived categories SHALL NOT appear.

#### Scenario: Two rows by default
- **WHEN** the user adds an expense and there are 15 expense categories
- **THEN** the picker shows 7 categories and a "More" tile

#### Scenario: Most used first
- **WHEN** "Groceries" is the most used expense category
- **THEN** "Groceries" is among the 7 shown

#### Scenario: Pick from the full list
- **WHEN** the user taps "More" and picks "Gifts", which is not among the 7
- **THEN** the list collapses and "Gifts" is shown selected

### Requirement: Add and remove categories from the transaction form
Each category in the picker SHALL carry a remove (x) control in its corner. Tapping it SHALL archive the category at once, without a confirmation, and offer an Undo; tapping the rest of the tile SHALL select the category. Removing the selected category SHALL clear the selection. The last remaining category of a kind SHALL NOT be removable. A "New" control SHALL let the user add a category of the current kind by name; the new category SHALL be selected. A blank name SHALL be rejected with "Name is required".

#### Scenario: Remove a category
- **WHEN** the user taps the x on "Travel"
- **THEN** "Travel" is no longer offered anywhere in the app, and past transactions still show "Travel"

#### Scenario: Undo
- **WHEN** the user taps Undo after removing "Travel"
- **THEN** "Travel" is offered again

#### Scenario: Add a category
- **WHEN** the user taps "New", types "Coffee" and taps "Add"
- **THEN** "Coffee" exists as a category of the current kind and is selected
