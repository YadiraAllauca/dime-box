# categories Specification

## Purpose
Classify income and expenses with a ready-made set of categories that the user can extend.

## Requirements
### Requirement: Default categories
On first launch the system SHALL create a curated set of common expense categories (e.g. Food & Dining, Groceries, Transport, Housing & Rent, Utilities, Subscriptions) and income categories (e.g. Salary, Freelance, Investments, Refunds), each with an icon, in a stable display order.

#### Scenario: Seeded categories
- **WHEN** the database is created
- **THEN** more than 20 categories exist, split between expense and income kinds

### Requirement: User-defined categories
The user SHALL be able to add categories of either kind, rename them, change their icon from a curated icon set, pick a pastel tile color, and archive them. Categories without a stored color SHALL get a stable color derived from their id. Archived categories SHALL NOT be offered when adding transactions but SHALL still label existing ones.

#### Scenario: Add a category
- **WHEN** the user adds an expense category "Coffee" with the coffee icon
- **THEN** it appears in the expense category picker

#### Scenario: Reject an empty name
- **WHEN** the user saves a category with a blank name
- **THEN** the system shows "Name is required" and does not save

