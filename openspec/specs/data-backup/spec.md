# data-backup Specification

## Purpose
Keep on-device data safe and movable between phones through validated JSON backups.
## Requirements
### Requirement: Export backup
The system SHALL export accounts, categories, transactions, budgets and non-secret settings as a versioned JSON file (`format: "dime-box-backup"`, `version`). On devices that support sharing files it SHALL open the share sheet; otherwise it SHALL download the file. Secret settings (the API key) MUST NOT be included.

#### Scenario: Secrets excluded
- **WHEN** a backup is exported on a device that has an API key saved
- **THEN** the file does not contain the key

### Requirement: Import backup
The system SHALL validate an imported file against the backup schema, show what will be restored, and on confirmation replace all ledger data in a single database transaction, keeping secrets already stored on the device.

#### Scenario: Invalid file
- **WHEN** the user imports a JSON file that is not a Dime Box backup
- **THEN** nothing is changed and the error explains the file is not a valid backup

#### Scenario: Round trip
- **WHEN** a backup from phone A is imported on phone B
- **THEN** phone B shows the same accounts, categories, transactions, budgets and balances as phone A

### Requirement: Import from CSV
The app SHALL import a transactions CSV (TIME, TYPE, AMOUNT, CATEGORY, ACCOUNT, NOTES) into the current data, adding to it without replacing it. Before importing, it SHALL show the number of movements by type, the date range, any lines it can't read, and a choice of target for each account in the file, either an existing account or a new one. Categories SHALL map to existing ones by name or by known alias, and missing ones SHALL be created. The import SHALL be atomic. Rows already present, with the same date, type, amount and accounts, SHALL be skipped.

#### Scenario: First import
- **WHEN** the user picks a CSV with 500 movements and confirms
- **THEN** 500 transactions are added with their accounts and categories

#### Scenario: Same file again
- **WHEN** the same file is imported a second time
- **THEN** nothing is added and all rows are reported as already here

