## MODIFIED Requirements

### Requirement: Category breakdown
The system SHALL list categories for the selected period and flow sorted by amount, each with its amount and share of the period total, and draw the same split as a ring with the period total in its centre and at most five arcs (the smallest categories grouped into one). Each arc SHALL carry the icon of its category. Tapping a category, in the list or on the ring, SHALL open it: the ring stays on screen with that category's arc emphasised and the others dimmed, its centre shows the category's name, amount and share of the period total, and the category's transactions for that period are listed under it. With a category open, tapping another arc SHALL switch to that category and tapping the emphasised arc SHALL return to all categories.

#### Scenario: Spending by category
- **WHEN** a month has $400 of Food and $100 of Transport expenses
- **THEN** Food is listed first with 80% and Transport second with 20%

#### Scenario: Drill into a category
- **WHEN** the user taps Food in that month
- **THEN** the Food arc is emphasised, the centre of the ring shows Food, $400 and 80%, and only that month's Food expenses are listed

#### Scenario: Switch the focused category
- **WHEN** Food is open and the user taps the Transport arc
- **THEN** Transport is open instead, and going back returns to all categories
