## ADDED Requirements

### Requirement: Day headings in the transaction list
Each day group in a transaction list SHALL have a heading with the day on the left and the day's net total on the right. The day SHALL read "Today", "Yesterday", or the weekday, day and month ("Thu, 3 Dec"), with the year added only when it is not the current year. The net total SHALL be the income minus the expenses of the transactions listed for that day, computed in integer minor units; transfers SHALL NOT count. A day with no income and no expense SHALL show no total. Rows SHALL NOT repeat the date.

#### Scenario: Date shown once
- **WHEN** the list has two expenses dated today
- **THEN** they sit under a "Today" heading and neither row shows a date

#### Scenario: Short date for the current year
- **WHEN** a transaction is dated 3 December of the current year, more than one day ago
- **THEN** its heading reads "Thu, 3 Dec"

#### Scenario: Year shown for other years
- **WHEN** a transaction is dated 3 December of last year
- **THEN** its heading ends with that year

#### Scenario: Net total of the day
- **WHEN** a day has an expense of 8.00, an expense of 0.22 and an income of 5.00
- **THEN** the heading shows a total of -3.22

#### Scenario: Transfers only
- **WHEN** a day has only a transfer between two accounts
- **THEN** the heading shows no total

#### Scenario: Total follows the filter
- **WHEN** the "Income" filter is on and a day has an income of 5.00 and an expense of 8.00
- **THEN** the heading shows a total of +5.00

#### Scenario: Total does not depend on scrolling
- **WHEN** a day has more transactions than are drawn so far
- **THEN** the heading shows the total of all of that day's listed transactions
