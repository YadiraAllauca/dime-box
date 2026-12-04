## ADDED Requirements

### Requirement: Set up a recurring transaction
A Recurring screen, reachable from Settings, SHALL let the user add a schedule with: type (expense, income or transfer), amount above zero, account, a category of that type (expense and income) or a different destination account (transfer), optional name, frequency (every day, every week, every month or every year), start date, and optional end date. The end date SHALL NOT be before the start date. The user SHALL be able to edit every field of a schedule except its start date, and to delete it. Deleting a schedule SHALL keep the transactions it already created.

#### Scenario: Monthly rent with an end
- **WHEN** the user adds an 800.00 "Rent" expense every month from 5 January until 30 June
- **THEN** the schedule is listed with its amount, "Every month" and its next date

#### Scenario: Monthly transfer to savings
- **WHEN** the user adds a 100.00 transfer from "Bank" to "Trip" every month
- **THEN** each month a transfer from "Bank" to "Trip" is recorded; it is recorded even if "Bank" doesn't have enough, leaving it negative

#### Scenario: End before start
- **WHEN** the user picks an end date before the start date
- **THEN** nothing is saved and the app asks for a later end date

#### Scenario: Price change
- **WHEN** the user edits a schedule's amount from 800.00 to 850.00
- **THEN** later occurrences use 850.00 and past transactions keep 800.00

#### Scenario: Delete
- **WHEN** the user deletes a schedule
- **THEN** no further transactions are created, and past ones remain

### Requirement: Occurrences are created when due
When a schedule is saved, and each time the app is opened or brought back to the foreground, the system SHALL create one transaction for every occurrence whose date has arrived and has not been created yet, dated on the occurrence's own date. An occurrence after the end date SHALL NOT be created; the end date itself is included. Monthly and yearly occurrences SHALL keep the starting day of the month, falling back to the last day of a shorter month. An occurrence SHALL be created only once. Created transactions SHALL be editable and deletable like any other and SHALL be marked as recurring in lists.

#### Scenario: Starts today
- **WHEN** the user saves a schedule that starts today
- **THEN** today's transaction is recorded at once

#### Scenario: Catch up
- **WHEN** a monthly schedule started on 5 January and the app is next opened on 10 March
- **THEN** the 5 February and 5 March transactions are created, each on its own date

#### Scenario: Stops at the end date
- **WHEN** a monthly schedule on the 5th ends on 30 June and the app is opened in August
- **THEN** the last transaction created is 5 June, and the schedule is shown as ended

#### Scenario: Day 31
- **WHEN** a monthly schedule starts on 31 January
- **THEN** the next occurrences fall on the last day of February and on 31 March

#### Scenario: Opened twice
- **WHEN** the app is opened twice on the same day
- **THEN** no occurrence is duplicated
