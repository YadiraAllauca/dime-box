# E-mail capture: setup

Dime Box can record the payments your bank e-mails you about. A small script in your own Google account picks out those e-mails, and Dime Box asks it for new ones when you open the app. Allow about 10 minutes. It is easier on a computer: on the phone, step 2 of each mailbox sends both files to your WhatsApp, as text files to open and copy there.

Settings → Bank e-mails writes the script for you: add a Gmail account and its bank addresses there, then copy both files. The info button on that screen lists the same steps. Each Gmail account needs its own script, URL and key.

## 1. Find the bank's address

Open one payment e-mail and one money-received e-mail in Gmail, tap the arrow next to "to me", and copy the address after **From**, without the name. They can be different.

## 2. Create the script

Use the Google account that receives those e-mails.

1. Go to <https://script.google.com> → **New project**, and name it "Dime Box".
2. Replace the content of `Code.gs` with the one copied from Dime Box (template: [`Code.gs`](Code.gs)).
3. Check that `SENDERS` lists the addresses from step 1.
4. Project Settings (gear) → tick **Show "appsscript.json" manifest file in editor**. Back in the editor, replace its content with `appsscript.json`, copied from Dime Box too (source: [`appsscript.json`](appsscript.json)). Save.

## 3. Allow it and check

1. Pick `checkSetup` in the toolbar and press **Run**. Google asks for permission to **view** your e-mail. It warns that the app isn't verified, because it is your own. Check that the developer e-mail shown is yours, then tap Advanced → Go to (your project's name).
   **If it asks to send or delete e-mail, stop**: the manifest from step 2.4 is missing.
2. The log shows how many bank e-mails from the last 30 days it found. If it says 0, check `SENDERS`.
3. Run `createKey` and copy the key from the log. Treat it like a password.

## 4. Publish

1. **Deploy → New deployment** → gear → **Web app**.
2. Execute as: **Me**. Who has access: **Anyone**. The key is what protects it.
3. Deploy and copy the web app URL, ending in `/exec`.

## 5. Connect Dime Box

1. In Wallet, set the account's last digits as the e-mail shows them, so payments land on the right account.
2. Settings → Bank e-mails: open that mailbox, paste the URL and the key → **Connect**.

Only e-mails received from then on are imported. They follow the same rules as other captures: with an Anthropic API key set, clear ones are saved and can be undone for 7 days, and the rest wait in the inbox. Repeat this step on each phone that should import them.

## Good to know

- Movements appear when you open the app, not when you pay.
- A second payment of the same amount within a day waits for review as "Possible duplicate".
- A top-up from another account of yours may be read as income. Edit it into a transfer.

## Changes

- **Another sender or new code:** change the addresses in Dime Box, copy `Code.gs` again, paste and save, then Deploy → Manage deployments → pencil → Version: **New version** → Deploy. The URL stays the same.
- **Key lost or exposed:** run `createKey` again. The old key stops working at once; in Dime Box, disconnect and connect with the new one.
- **Remove it:** Disconnect in Dime Box, archive the deployment, then remove "Dime Box" at <https://myaccount.google.com/connections>.
