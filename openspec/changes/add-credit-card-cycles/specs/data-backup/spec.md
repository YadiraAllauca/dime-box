## ADDED Requirements

### Requirement: Backups include card settings
Backups SHALL include the card settings of accounts (closing day, due day, paying account, credit limit). Backups made before card settings existed SHALL still import, with cards that have no settings. A paying account that is not in the backup SHALL be dropped on import.

#### Scenario: Card settings travel
- **WHEN** a backup with "Visa" closing on day 15, due on day 5 and paid from "Bank" is imported on another phone
- **THEN** that phone shows the same amount due and due date for "Visa"

#### Scenario: Old backup
- **WHEN** a backup made before card settings existed is imported
- **THEN** it imports, and its cards have no closing or due day
