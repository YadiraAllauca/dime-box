## MODIFIED Requirements

### Requirement: Voice entry
The app SHALL offer a voice entry screen. It SHALL listen in the chosen language (Spanish or English, remembered between uses; by default the phone's language), show the transcript, send it through the capture pipeline, and show the outcome with Undo for an automatic save. Without speech recognition support, it SHALL offer a text box instead.

#### Scenario: Spoken expense
- **WHEN** the user says "spent 25 on lunch with the visa"
- **THEN** a $25.00 expense is saved and shown with Undo

#### Scenario: Switch language
- **WHEN** a user whose phone is set to Spanish (Peru) taps EN
- **THEN** recognition restarts in English, and EN is still selected the next time the screen opens
