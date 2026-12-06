## Decisions

- **Library over hand-built.** `@daypicker/react` gives keyboard navigation, accessible labels, month edges and disabled days. It ships no opinionated look: its stylesheet is recoloured through its CSS variables in `src/index.css` (`.calendar`).
- **Change stays inside `DateField`.** Props and value format (`yyyy-MM-dd`) are unchanged, so the forms are untouched.
- **Bottom sheet: a modal `<dialog>` in `document.body`.** Fields sit inside a `<label>`; a calendar rendered inline would send taps on its padding back to the field. The native dialog gives Escape, the back gesture and focus return for free. A backdrop tap closes it through `closedby="any"`; WebViews without it still have Cancel.
- **Tests.** jsdom has no `showModal`, so `src/test/setup.ts` opens and closes dialogs as plain elements.
- **A day tap commits a date.** No confirm step; a Today shortcut sits next to Cancel. Emptying an optional date stays on the field's own clear button.
- **Date and time is a draft until Apply.** DayPicker picks days only, so the sheet adds two numeric boxes (24-hour, clamped to 23 and 59) and shows the chosen day in words. No system picker is used anywhere: on a desktop browser it looked foreign to the app.
- **Look.** The grid fills the sheet width, days outside the month are shown faded, the selected day is an ink circle and today is tinted green. All of it is CSS on DayPicker's own classes in `src/index.css`.
- **Weeks start on Monday.**

## Data leaving the device

None.
