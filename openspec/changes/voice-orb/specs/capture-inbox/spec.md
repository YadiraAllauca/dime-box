## MODIFIED Requirements

### Requirement: Voice entry
The app SHALL offer voice entry as a floating mic over the current page, without navigating away from it. It SHALL start listening when opened, in the chosen language (Spanish or English, remembered between uses; by default the phone's language), show the transcript, and send it through the capture pipeline. It SHALL then show, in a card over the same page, every resulting transaction with Undo for each one and for all of them, and a way to say another. Voice entry SHALL close on Done, Close or Back, SHALL NOT close on a tap outside it, and SHALL close by itself after a few seconds when everything was saved and the user has not touched it. Closing while listening SHALL record nothing. Without speech recognition support, it SHALL offer a text box instead.

#### Scenario: Spoken expenses
- **WHEN** the user says "spent 25 on lunch and 10 on a taxi"
- **THEN** two expenses are saved and both are shown with Undo, over the page the user was on

#### Scenario: Stays on the page
- **WHEN** the user opens Add on Reports and picks Voice
- **THEN** the mic appears over Reports, and Reports is still there when it closes

#### Scenario: Switch language
- **WHEN** a user whose phone is set to Spanish (Peru) taps EN
- **THEN** recognition restarts in English, and EN is still selected the next time voice entry opens

#### Scenario: Voice shortcut
- **WHEN** the user picks "Voice entry" from the app icon menu
- **THEN** Home opens with the mic already listening

#### Scenario: From the shortcut
- **WHEN** the user picks "Take a photo" from the app icon menu
- **THEN** the camera viewfinder is already showing, and one tap on the shutter records the receipt
