## ADDED Requirements

### Requirement: Loans in backups
Backups SHALL include loans and their movements. A backup made before loans existed SHALL still import, with no loans.

#### Scenario: Round trip with a loan
- **WHEN** a backup with an active loan is imported on another phone
- **THEN** that phone shows the loan with the same amounts lent, received and expected
