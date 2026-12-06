## MODIFIED Requirements

### Requirement: Transaction list
Home SHALL list all transactions newest first, grouped by day ("Today", "Yesterday", or a date), without the user having to unfold anything. A search button next to the list heading SHALL reveal a search box (payee, note or category name) and a type filter; closing it SHALL clear the search and the filter. There SHALL be no separate transactions screen.

#### Scenario: List visible on open
- **WHEN** the user opens Home and transactions exist
- **THEN** the most recent transactions are listed below the month summary

#### Scenario: Filter by type
- **WHEN** the user taps the search button and selects the "Income" filter
- **THEN** only income transactions are listed

#### Scenario: Search
- **WHEN** the user taps the search button and types "coffee"
- **THEN** only transactions whose payee, note or category name contains "coffee" are listed

#### Scenario: Close search
- **WHEN** the user closes the search while "coffee" is typed
- **THEN** the search box and filter are hidden and all transactions are listed again
