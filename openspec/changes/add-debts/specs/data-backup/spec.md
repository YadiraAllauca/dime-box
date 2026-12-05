## ADDED Requirements

### Requirement: Backups include debts
Backups SHALL include debts and the debt link on transactions and recurring schedules. Backups made before debts existed SHALL still import, with no debts.

#### Scenario: Debts travel
- **WHEN** a backup with the "Bank" debt and its payments is imported on another phone
- **THEN** that phone shows "Bank" with the same amount owed
