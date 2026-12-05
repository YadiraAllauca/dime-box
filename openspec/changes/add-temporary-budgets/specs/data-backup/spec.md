## MODIFIED Requirements

### Requirement: Export backup
The system SHALL export accounts, categories, transactions (with their temporary budget link), budgets, temporary budgets and non-secret settings as a versioned JSON file (`format: "dime-box-backup"`, `version`). On devices that support sharing files it SHALL open the share sheet; otherwise it SHALL download the file. Secret settings (the API key) MUST NOT be included. Backups made before temporary budgets existed SHALL still import, with no temporary budgets.

#### Scenario: Secrets excluded
- **WHEN** a backup is exported on a device that has an API key saved
- **THEN** the file does not contain the key

#### Scenario: Temporary budgets travel
- **WHEN** a backup with the finished "Trip" budget and its 4 expenses is imported on another phone
- **THEN** that phone shows "Trip" under Finished with the same 4 expenses
