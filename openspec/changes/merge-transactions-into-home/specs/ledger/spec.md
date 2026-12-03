## MODIFIED Requirements

### Requirement: Transaction list
Home SHALL list all transactions newest first, grouped by day ("Today", "Yesterday", or a date), filterable by type and searchable by payee, note or category name. There SHALL be no separate transactions screen.

#### Scenario: Filter by type
- **WHEN** the user selects the "Income" filter on Home
- **THEN** only income transactions are listed

#### Scenario: Search
- **WHEN** the user types "coffee" in the search box on Home
- **THEN** only transactions whose payee, note or category name contains "coffee" are listed

#### Scenario: Old address
- **WHEN** the app is opened at the former transactions address
- **THEN** Home is shown
