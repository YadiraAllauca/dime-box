## ADDED Requirements

### Requirement: In-app camera
The app SHALL offer a camera screen that starts the rear camera as soon as it opens, without an extra tap, and records the frame when the shutter button is pressed. That frame SHALL be processed as a photo capture, and the result screen SHALL follow. When camera access is unavailable, the screen SHALL offer the system camera through a button instead.

#### Scenario: From the shortcut
- **WHEN** the user picks "Take a photo" from the app icon menu
- **THEN** the camera viewfinder is already showing, and one tap on the shutter records the receipt
