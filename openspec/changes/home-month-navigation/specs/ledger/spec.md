## MODIFIED Requirements

### Requirement: Transaction list
Home SHALL list the transactions of one month newest first, grouped by day ("Today", "Yesterday", or a date), without the user having to unfold anything. A search button next to the list heading SHALL reveal a search box (payee, note or category name) and a type filter; while it is open the list SHALL cover every transaction, and closing it SHALL clear the search and the filter. There SHALL be no separate transactions screen.

#### Scenario: List visible on open
- **WHEN** the user opens Home and transactions exist
- **THEN** this month's transactions are listed below the month summary

#### Scenario: Filter by type
- **WHEN** the user taps the search button and selects the "Income" filter
- **THEN** only income transactions are listed

#### Scenario: Search
- **WHEN** the user taps the search button and types "coffee"
- **THEN** only transactions whose payee, note or category name contains "coffee" are listed, whatever their month

#### Scenario: Close search
- **WHEN** the user closes the search while "coffee" is typed
- **THEN** the search box and filter are hidden and the month's transactions are listed again

## ADDED Requirements

### Requirement: Month on Home
Home SHALL show one month at a time, the current one by default, between the month of the oldest transaction and the current month. The month label SHALL open a sheet to pick a month in that range. Swiping left SHALL show the next month and swiping right the previous one; a swipe past either end, a vertical scroll or a tap SHALL NOT change the month. The month summary and the transaction list SHALL show the chosen month, while the balances SHALL stay today's. The chosen month SHALL be kept in the URL so that going back returns to it.

#### Scenario: Swipe to the previous month
- **WHEN** Home shows December 2026 and the user swipes right
- **THEN** Home shows November 2026, with November's income, expenses and transactions

#### Scenario: No future months
- **WHEN** Home shows the current month and the user swipes left
- **THEN** nothing changes

#### Scenario: Pick a month
- **WHEN** the user taps the month label and picks August
- **THEN** Home shows August

#### Scenario: Back from a transaction
- **WHEN** the user opens a transaction from November and goes back
- **THEN** Home still shows November
