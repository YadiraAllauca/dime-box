## Decisions

- **Progress = an account's balance.** Money for a goal usually sits in a savings account ("BP SAVED"). Linking the goal to it gives progress without new bookkeeping. Two goals may share an account; the screen says so, and each counts the whole balance.
- **Window.** The last three full calendar months (the current month is incomplete). Months before the first transaction are not counted, so a new user is not averaged against zeros. With no full month yet, the picture says there isn't enough history.
- **Capacity.** Average income minus average spending (debt payments are already expenses). Transfers are ignored. This is what can go to goals each month at today's habits.
- **Forecast.** Remaining = target − saved. At a capacity above zero, months = ceil(remaining / capacity) and the date is that many months from now. With a target date, the needed monthly amount = remaining / months until it (at least 1), and on track means capacity ≥ needed. With capacity ≤ 0 the goal is not reachable at this pace.
- **Migration.** Dexie `version(6)`: `goals: 'id'`. Migration test.

## Data leaving the device

None.
