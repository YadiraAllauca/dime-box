## ADDED Requirements

### Requirement: Connect an e-mail script
Settings SHALL let the user connect one Google Apps Script web app by entering its URL and key. The app SHALL accept only `https://script.google.com/macros/s/<id>/exec` URLs and SHALL test the connection before saving it.

#### Scenario: Valid connection
- **WHEN** the user enters a valid URL and key and taps Connect
- **THEN** the connection is saved and Settings shows it as connected

#### Scenario: Wrong key
- **WHEN** the script rejects the key
- **THEN** nothing is saved and the error says the key was not accepted

#### Scenario: Another site
- **WHEN** the user enters a URL that is not an Apps Script web app
- **THEN** no request is sent and the error explains which URL is expected

### Requirement: Sync bank e-mails
While connected, the app SHALL request new messages when it starts or returns to the front, at most once a minute, and when the user taps Sync now. Each message SHALL be validated and stored as a capture with `origin: email` and the time the message was received, and SHALL then follow the capture inbox rules. Messages from before the connection SHALL NOT be imported.

#### Scenario: Payment made while the app was closed
- **WHEN** a Deuna payment e-mail for $5,00 arrives and the user later opens the app
- **THEN** an expense of 5.00 is saved, or waits in the inbox if it is unclear

#### Scenario: First sync
- **WHEN** the user connects an account that already holds older bank e-mails
- **THEN** those older e-mails are not imported

### Requirement: Classify pending e-mails
When automatic classification is on and an API key is set, a successful sync SHALL also classify e-mail captures that were never classified, except those the user sent back to review.

#### Scenario: Key added later
- **WHEN** an e-mail was imported without an API key, and the user adds one and syncs
- **THEN** the e-mail is classified without tapping Classify

### Requirement: Each e-mail once
The app SHALL import each Gmail message at most once per device, and a failed sync SHALL NOT skip messages.

#### Scenario: Same message twice
- **WHEN** a message is returned by two consecutive syncs
- **THEN** only one capture exists for it

#### Scenario: Connection lost
- **WHEN** a sync fails before finishing
- **THEN** the next successful sync brings in the messages that were missed

### Requirement: Minimal mailbox access
The script MUST request only read access to Gmail, MUST check the key before reading any message, and MUST return only messages whose sender is in the list written in its code. Requests MUST NOT be able to change that list.

#### Scenario: Unrelated e-mail
- **WHEN** a personal e-mail arrives from a sender that is not listed
- **THEN** the script never returns it

#### Scenario: Request without the key
- **WHEN** a request has a missing or wrong key
- **THEN** the script returns an error and no messages

### Requirement: Connection stays on the device
The script URL, key and sync position SHALL stay on the device and MUST NOT be included in backups. Disconnect SHALL delete them and stop syncing, keeping the transactions already saved.

#### Scenario: Backup
- **WHEN** a backup is exported on a connected phone
- **THEN** the file contains neither the script URL nor the key

#### Scenario: Disconnect
- **WHEN** the user taps Disconnect
- **THEN** the URL and key are removed, syncing stops, and saved transactions remain

### Requirement: Sync status
Settings SHALL show when the last successful sync happened and, if the latest attempt failed, why.

#### Scenario: Script no longer available
- **WHEN** the script's deployment was archived and the app tries to sync
- **THEN** the app keeps working and Settings shows that the script could not be reached
