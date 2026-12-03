## ADDED Requirements

### Requirement: Receipts versus movement lists
When an image is a purchase receipt or invoice, extraction SHALL return a single movement with the receipt's total, merchant and date, not one per line item. When an image is a list of account movements, extraction SHALL return one movement per row.

#### Scenario: Receipt with many items
- **WHEN** a photo of a receipt lists 12 products and a total of 86.40
- **THEN** one expense of 86.40 is returned
