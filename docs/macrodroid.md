# Capture bank notifications with MacroDroid

Dime Box is a web app, so it can't read Android notifications by itself. [MacroDroid](https://play.google.com/store/apps/details?id=com.arlosoft.macrodroid) is a free automation app that can. It collects notification text in the background. When you tap a tile in your quick settings, it sends everything to Dime Box in one go. Clear transactions are saved automatically; unclear ones wait in the inbox.

No account is needed. The free version allows a few macros, and this setup uses two. Its ads appear only inside MacroDroid while you edit macros.

## Before you start

- Install Dime Box from Chrome ("Add to Home screen"). It must be served over **HTTPS** (for example Cloudflare Pages or Netlify, free).
- Add your Anthropic API key in Dime Box Settings, so messages are classified and saved.
- Copy the URL from **Dime Box → Settings → Capture from notifications**. It looks like `https://your-app.example/capture/batch#`.

> MacroDroid's menu names can change between versions. The steps describe what each part does; pick the closest option on your phone.

## 1. Variable

MacroDroid → **Variables** → add a **global** variable:

- Name: `dimebox`
- Type: **String** (text)

## 2. Macro "Collect"

- **Trigger:** *Notification* → *Notification received* → *Select applications* → your bank, card and wallet apps (and Gmail if your bank e-mails you). Allow notification access when MacroDroid asks.
- **Action:** *Variables* → *Set variable* → `dimebox` → text:

  ```
  [v=dimebox][notification_title]: [notification] ~~~ 
  ```

  This appends each notification to the list, separated by `~~~`.

## 3. Macro "Send"

- **Trigger:** *Quick Settings tile* (pick a free tile and name it "Dime Box"). A *Shortcut launched* trigger works too, if you prefer a home screen icon.
- **Action 1:** *Applications* → *Open website / URL* →

  ```
  https://your-app.example/capture/batch#[v=dimebox]
  ```

- **Action 2:** *Variables* → *Set variable* → `dimebox` → empty text.

Pull down the notification shade, edit the tiles, and drag the "Dime Box" tile into place.

## Using it

Tap the tile whenever you want, for example once at night. Dime Box opens and shows how many messages it saved, how many wait for review and how many it ignored. Messages already captured in the last 7 days are skipped, so tapping twice does no harm.

## Privacy

- The messages travel after the `#` in the link. That part is never sent to the web server; it stays inside the phone and goes only to Claude for classification.
- Pick only your financial apps in the "Collect" trigger. Verification codes are ignored automatically, but there is no reason to collect chats.
- If the link opens in a Chrome tab instead of the installed app, open it once from the tab menu with "Open in Dime Box". Android usually remembers the choice.
