## ADDED Requirements

### Requirement: Widget snapshot
The Android widget SHALL show this month's spending, income, the remaining budget when one exists, and the count of items waiting in the review inbox, using amounts formatted by the app.

#### Scenario: After adding an expense
- **WHEN** the user saves a $12.50 expense in the app
- **THEN** the widget's month spending increases by $12.50 within a few seconds

### Requirement: Quick actions
The widget SHALL offer Expense and Income buttons that open the app directly on the matching keypad, and a tap on the inbox count SHALL open the review inbox.

#### Scenario: Quick expense
- **WHEN** the user taps Expense on the widget
- **THEN** the app opens on "New expense" with the keypad ready

### Requirement: Privacy option
The user SHALL be able to hide amounts on the widget.

#### Scenario: Amounts hidden
- **WHEN** "Hide amounts on widget" is on
- **THEN** the widget shows masked values and still offers the quick actions
