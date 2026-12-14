## ADDED Requirements

### Requirement: Sort catch-all movements
The user SHALL be able to ask Claude to sort the income and expense movements that sit in catch-all categories ("Other Expense", "Other Income"). Transfers, debt payments and loan movements SHALL NOT be included. The request SHALL contain only groups of those movements (type, payee or note, count, total, typical amount, first and last month) and the active categories. Nothing SHALL be sent before the user starts it, and the screen SHALL say what is sent.

#### Scenario: No API key
- **WHEN** the user starts sorting without an Anthropic key in Settings
- **THEN** the screen explains how to add the key and nothing is sent

#### Scenario: Nothing to sort
- **WHEN** no movement sits in a catch-all category
- **THEN** the screen says everything is sorted and offers no request

### Requirement: Proposal validation
A proposed new category SHALL be kept only if no active category of the same kind has that name; otherwise the existing one SHALL be used. An assignment SHALL be kept only if its group exists and its target is an active, non-catch-all category of the same kind as the group, or a kept new category. A new category left without assignments SHALL NOT be created.

#### Scenario: Wrong kind
- **WHEN** the proposal moves an expense group to an income category
- **THEN** that group is shown as left where it is

#### Scenario: Duplicate name
- **WHEN** the proposal creates "Transport" and an active expense category "Transport" exists
- **THEN** the groups go to the existing category and no category is created

### Requirement: Review and apply in bulk
The proposal SHALL be shown for review grouped by target category, with the number of movements and total per group. The user SHALL be able to deselect a group or change its target. Applying SHALL create the kept new categories and move every movement of the selected groups in one step. Nothing SHALL change before the user applies.

#### Scenario: Apply part of a proposal
- **WHEN** the proposal has "Uber" (14 movements) to a new "Rides" and "Netflix" (3) to "Subscriptions", and the user deselects Netflix and applies
- **THEN** "Rides" exists with the 14 movements and the 3 Netflix movements stay in "Other Expense"

### Requirement: Undo a batch
After applying, the user SHALL be able to undo the last batch: every movement that still has the category the batch gave it returns to its previous category, and categories the batch created that are empty again are removed. The undo record SHALL stay on the device and out of backups.

#### Scenario: Undo
- **WHEN** the user undoes the batch that created "Rides" with 14 movements
- **THEN** the 14 movements are back in "Other Expense" and "Rides" no longer exists

#### Scenario: Edited after applying
- **WHEN** one of the 14 movements was moved by hand to "Work" before the undo
- **THEN** that movement stays in "Work" and the other 13 return to "Other Expense"
