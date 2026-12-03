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

