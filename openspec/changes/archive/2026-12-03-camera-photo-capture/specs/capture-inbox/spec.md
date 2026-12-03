## ADDED Requirements

### Requirement: Camera photos
Home and the image screen SHALL offer "Take a photo", which opens the camera directly. A photo SHALL be processed like a screenshot, with origin `photo`, and the result screen SHALL show the transactions found, with Undo.

#### Scenario: Photo of a receipt
- **WHEN** the user takes a photo of a supermarket receipt totalling 86.40
- **THEN** one expense of 86.40 is recorded and shown with Undo
