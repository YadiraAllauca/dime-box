## ADDED Requirements

### Requirement: Savings goals
The user SHALL be able to create, edit and delete goals with a name, a positive target amount, an optional target date and an optional account where the money is kept. A goal's saved amount SHALL be its account's balance, between zero and the target. A goal SHALL show as reached when the saved amount reaches the target.

#### Scenario: Trip goal
- **WHEN** the user creates "Trip to Colombia" for $3,000 by July, kept in "BP SAVED" which holds $900
- **THEN** the goal shows $900 of $3,000 saved (30%)

### Requirement: Monthly picture
The Plan screen SHALL show, for the last three full months with history, the average monthly income, average spending, what is left each month, the five categories with the highest average spending, and the average monthly debt payments. Transfers SHALL NOT count. Without a full month of history it SHALL say there isn't enough history yet.

#### Scenario: Left each month
- **WHEN** the last three months averaged $2,000 of income and $1,600 of spending
- **THEN** the screen shows $400 left each month

### Requirement: Goal forecast
Each goal not yet reached SHALL show when it is reached if what is left each month went to it. With a target date, it SHALL show the monthly amount needed and whether the current pace is enough. When nothing is left each month, it SHALL say the goal can't be reached at this pace.

#### Scenario: On track
- **WHEN** $2,100 is missing, $400 is left each month and the target date is 7 months away
- **THEN** the goal shows $300 needed a month, on track, reached in 6 months

#### Scenario: No room
- **WHEN** spending is equal to or above income
- **THEN** the goal says it can't be reached at this pace
