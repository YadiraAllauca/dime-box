## MODIFIED Requirements

### Requirement: Import from CSV
The app SHALL import a transactions CSV (TIME, TYPE, AMOUNT, CATEGORY, ACCOUNT, NOTES) into the current data, adding to it without replacing it. Before importing, it SHALL show the number of movements by type, the date range, any lines it can't read, and a choice of target for each account in the file, either an existing account or a new one. Categories SHALL map to existing ones by name or by known alias, and missing ones SHALL be created. The import SHALL be atomic. Rows already present, with the same date, type, amount and accounts, SHALL be skipped. For each account in the file the user MAY type its current balance; the target account's starting balance SHALL then be set so its balance after the import equals that amount.

#### Scenario: First import
- **WHEN** the user picks a CSV with 500 movements and confirms
- **THEN** 500 transactions are added with their accounts and categories

#### Scenario: Same file again
- **WHEN** the same file is imported a second time
- **THEN** nothing is added and all rows are reported as already here

#### Scenario: Current balance typed
- **WHEN** the user types 250.00 as the balance of MAIN-BANK and imports
- **THEN** MAIN-BANK's starting balance is set so its balance in Dime Box is 250.00
