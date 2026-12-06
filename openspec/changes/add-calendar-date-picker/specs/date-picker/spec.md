## ADDED Requirements

### Requirement: Date fields
A date field SHALL show its value day first with the month by name (for example "4 Mar 2026"). Tapping a date-only field SHALL open an in-app month calendar; tapping a day SHALL set the field to that day and close the calendar. Closing the calendar any other way SHALL leave the value unchanged. A field with an earliest allowed date SHALL NOT accept an earlier day. A field for date and time SHALL pick the day, hour and minute in the same calendar and SHALL change its value only when the user applies them.

#### Scenario: Pick a day
- **WHEN** a field shows "4 Mar 2026" and the user opens it and taps 17
- **THEN** the field shows "17 Mar 2026" and the calendar is closed

#### Scenario: Earliest allowed date
- **WHEN** a field's earliest allowed date is 10 Mar 2026 and the user taps 9 March
- **THEN** the value does not change

#### Scenario: Cancel
- **WHEN** the user opens the calendar and taps Cancel
- **THEN** the calendar closes and the value does not change

#### Scenario: Date and time
- **WHEN** a transaction's date shows "4 Mar 2026, 09:30" and the user opens it, taps 17, sets the time to 07:45 and taps Apply
- **THEN** the field shows "17 Mar 2026, 07:45"
