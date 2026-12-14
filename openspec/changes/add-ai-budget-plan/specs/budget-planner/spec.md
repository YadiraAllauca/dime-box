## ADDED Requirements

### Requirement: Plan next month
From the Plan screen the user SHALL be able to ask Claude for a plan. The request SHALL contain only aggregates: monthly averages of income and spending, per expense category its name, average, current budget and the shape of its spending over the averaged months (total of each month, number of purchases, typical and biggest purchase, amount on a schedule), debts (lender, owed, payment, rate) and goals (name, target, saved, date). The plan SHALL contain a short summary, a proposed monthly limit per expense category marked as "keep" (a need or fixed cost: the limit covers a normal month) or "trim" (real room: the limit is below the average), each with a reason, a monthly amount and expected month per goal, and up to five tips.

#### Scenario: No API key
- **WHEN** the user asks for a plan without an Anthropic key in Settings
- **THEN** the screen explains how to add the key and nothing is sent

### Requirement: Plan validation
Proposed limits SHALL be kept only for existing active expense categories with an amount above zero, and goal lines only for existing goals with a valid month. Everything else SHALL be dropped.

#### Scenario: Unknown category
- **WHEN** the plan proposes a limit for a category id that is not on the device
- **THEN** that limit is not shown

### Requirement: Limits respect real costs
A "keep" limit SHALL never be below the category's average monthly spending, and a "trim" limit SHALL never be below the part of the category that is on a schedule. A "trim" that does not end below the average SHALL be shown as "keep".

#### Scenario: A need proposed below its cost
- **WHEN** the plan keeps Fuel at 120 and Fuel averages 150 a month
- **THEN** the limit shown is 150

#### Scenario: Trim below a scheduled cost
- **WHEN** the plan trims Rent to 500 and 600 a month of Rent is on a schedule
- **THEN** the limit shown is 600 and the line is marked "keep"

### Requirement: Review and apply
The plan SHALL be shown for review with each proposed limit next to the current one. The user SHALL choose which limits to apply; applying SHALL set them as monthly category budgets. Nothing SHALL change before the user applies. The last plan SHALL stay on the device with the date it was made.

#### Scenario: Apply two limits
- **WHEN** the user keeps two of five proposed limits selected and applies
- **THEN** those two categories get the proposed monthly budgets and the other three are unchanged
