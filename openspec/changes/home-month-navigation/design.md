## Decisions

- No new controls on Home: the existing label becomes the button, and the swipe is the shortcut.
- Swipe to the left shows the next month, to the right the previous one, as when turning pages.
- A gesture counts as a swipe only when it travels at least 56px, is at least twice as wide as tall and takes under 0.7s. Gestures that start within 24px of a screen edge (the system "back" gesture), inside a sheet, a text field or a row of chips that scrolls sideways are ignored.
- The range is the month of the oldest transaction to the current month. Swiping past either end does nothing; months outside it are disabled in the sheet.
- The total balance is always today's: only the month summary and the list change.
- With the search open the list covers every transaction, as before, so an old transaction can be found without knowing its month.
- The gauges open their report on the month shown.
- The month is the `month` URL parameter (`2026-11`), absent for the current month and replaced in place, so swiping does not fill the history.

## Data leaving the device

None.
