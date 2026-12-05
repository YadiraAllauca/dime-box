## ADDED Requirements

### Requirement: Backups include goals
Backups SHALL include goals. Backups made before goals existed SHALL still import, with no goals.

#### Scenario: Goals travel
- **WHEN** a backup with the goal "Trip to Colombia" is imported on another phone
- **THEN** that phone shows the same goal and target
