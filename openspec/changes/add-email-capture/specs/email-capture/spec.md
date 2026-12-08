## ADDED Requirements

### Requirement: Several mailboxes
The app SHALL let the user add up to 3 Gmail accounts, each with its own name, script, URL and key, and up to 3 bank addresses. Mailboxes SHALL sync independently.

#### Scenario: Two banks, two Gmail accounts
- **WHEN** one bank writes to one Gmail account, another bank writes to a second one, and both are connected
- **THEN** one sync brings in the new movements of both

#### Scenario: Limits reached
- **WHEN** there are 3 Gmail accounts, or 3 addresses in one of them
- **THEN** the app refuses to add another and says that one must be removed first

#### Scenario: One fails
- **WHEN** one mailbox's script can't be reached
- **THEN** the other mailbox still syncs and the error shows only on the first

### Requirement: Script for each mailbox
The app SHALL write the script for a mailbox from its bank addresses and copy it to the clipboard, together with the file that limits it to reading e-mail. Only plain e-mail addresses SHALL be accepted as senders. The copied script MUST NOT contain the key.

#### Scenario: Copy the script
- **WHEN** a mailbox has two bank addresses and the user taps Copy next to Code.gs
- **THEN** the clipboard holds a script limited to those two addresses

#### Scenario: Clipboard refused
- **WHEN** the browser refuses access to the clipboard
- **THEN** the text is shown so the user can copy it by hand

### Requirement: Continue on a computer
On a phone that can share files, the app SHALL say that the script is easier to set up on a computer and offer to send both files, as text, through the phone's share sheet. The files MUST NOT contain the key. Copying them on the phone SHALL stay available.

#### Scenario: Send by WhatsApp
- **WHEN** the user taps "Send the two files" and chooses WhatsApp
- **THEN** Code.gs, written for that mailbox's addresses, and appsscript.json are shared as two text files

#### Scenario: Sharing not available
- **WHEN** the browser can't share files
- **THEN** the app shows the buttons to copy each file

### Requirement: Setup help
The screen SHALL have an info button that opens a visual guide to the setup: one drawing and one short action at a time, moved by tapping or swiping. Closing it midway SHALL keep the place. The words SHALL be enough without the drawings.

#### Scenario: Open the help
- **WHEN** the user taps the info button
- **THEN** the guide goes from finding the bank's address to connecting, including which permission to accept

### Requirement: Connect an e-mail script
For each mailbox, the app SHALL let the user connect its Google Apps Script web app by entering its URL and key. A script already used by another mailbox SHALL be refused. The app SHALL accept only `https://script.google.com/macros/s/<id>/exec` URLs and SHALL test the connection before saving it.

#### Scenario: Valid connection
- **WHEN** the user enters a valid URL and key and taps Connect
- **THEN** the connection is saved and the mailbox shows as connected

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
The mailboxes, with their URLs, keys and sync positions, SHALL stay on the device and MUST NOT be included in backups. Disconnect SHALL delete that mailbox's URL and key and stop syncing it, keeping its addresses and the transactions already saved.

#### Scenario: Backup
- **WHEN** a backup is exported on a connected phone
- **THEN** the file contains neither the script URL nor the key

#### Scenario: Disconnect
- **WHEN** the user taps Disconnect
- **THEN** the URL and key are removed, syncing stops, and saved transactions remain

### Requirement: Sync status
Each mailbox SHALL show when its last successful sync happened and, if the latest attempt failed, why.

#### Scenario: Script no longer available
- **WHEN** the script's deployment was archived and the app tries to sync
- **THEN** the app keeps working and that mailbox shows that the script could not be reached
