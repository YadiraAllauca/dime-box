## MODIFIED Requirements

### Requirement: Export backup
The system SHALL export accounts, categories, transactions, budgets, recurring schedules and non-secret settings as a versioned JSON file (`format: "dime-box-backup"`, `version`). On devices that support sharing files it SHALL open the share sheet; otherwise it SHALL download the file. Secret settings (the API key) MUST NOT be included. A backup made before recurring schedules existed SHALL still import, with no schedules.

#### Scenario: Secrets excluded
- **WHEN** a backup is exported on a device that has an API key saved
- **THEN** the file does not contain the key

#### Scenario: Schedules travel with the backup
- **WHEN** a backup with a monthly schedule is imported on another phone
- **THEN** that phone has the schedule and continues it without duplicating past occurrences
