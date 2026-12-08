# Dime Box

A private money tracker for Android. It records income, expenses, transfers, accounts, budgets and categories, and shows monthly and yearly reports. All data lives on the phone (IndexedDB). Claude turns bank notifications and e-mails into suggested transactions that you confirm.

It runs as an installable PWA, and the same build is packaged as an Android app with Capacitor for features the web can't reach (notification listener, home-screen widget).

## Features

| Area | Status |
| --- | --- |
| Income, expenses, transfers with keypad entry, edit, delete, search, filters | done |
| Accounts with starting balance, live balances, card digits, archive | done |
| Default categories + custom categories (name, icon, archive) | done |
| Monthly/yearly budgets per category; tap one to edit it and see its expenses | done |
| Account detail: balance and every movement, filterable by type | done |
| Budget alerts at 80% and over limit: in-app banner, Home card, tab badge, optional phone notification | done |
| Monthly & yearly reports, 12-month chart, breakdown by category | done |
| JSON backup export (share sheet/download) and validated import | done |
| Import history from a CSV file, with optional current balances, safe to repeat | done |
| Inbox: paste text or share from any app → Claude saves clear transactions automatically (undo for 7 days), unclear ones wait for review | done |
| Camera photos of receipts (one movement with the total): in-app camera from Home or the "Take a photo" app-icon shortcut | done |
| App-icon shortcuts (long-press the icon, or drag to the home screen): Take a photo, Voice, New expense, New income, Screenshot | done |
| Screenshots: Home button, app-icon shortcut, inbox, paste, or Share → Dime Box from the gallery; every row in each is read, and a list that names no account asks for it once before saving (duplicates go to review, no category → Other) | done |
| Voice entry: mic button on Home or the app-icon shortcut (drag it to the home screen) | done |
| Keypad calculator (+ − × ÷) when entering amounts | done |
| Android notification capture | proposed: `openspec/changes/add-notification-capture` |
| E-mail capture: bank e-mails read through your own Google Apps Script when the app opens ([setup](docs/email-capture/README.md)) | built, not yet tested with real e-mails |
| Home-screen widget with quick add | proposed: `openspec/changes/add-home-widget` |

## Getting started

Requirements: Node ≥ 22 (see `.nvmrc`), pnpm 10.

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm check        # typecheck + lint + tests
pnpm build        # production build in dist/
pnpm preview      # serve the build (service worker active)
```

### Anthropic API key

There is no key in the code or in env files. Open **Settings → AI** in the app and paste your key (`sk-ant-...`). It is stored only in that phone's IndexedDB and is never included in backups. The default model is `claude-opus-5-5` (low effort). Sonnet 5.5 and Haiku 5.5 can be picked to cut cost.

### Install on a phone

**As a PWA:** deploy `dist/` to any HTTPS static host (Netlify, Cloudflare Pages, Vercel, GitHub Pages), open it in Chrome on Android, and choose *Install app*. Once installed, Dime Box shows up in the Android share sheet.

**As an Android app (needed for notification capture and the widget):**

```bash
pnpm android:sync   # build + copy into android/
pnpm android:open   # open in Android Studio, then Run or Build APK
```

Install the APK on each of your phones (enable "Install unknown apps").

### Moving data between phones

Settings → Backup → **Export** on phone A (share it to Drive, e-mail or a chat with yourself), then **Import** on phone B. Import replaces all data on B after a confirmation.

## Deploy (Vercel)

`vercel.json` sets the build, the SPA fallback (so deep links like `/voice` work), no-cache for the service worker, and security headers.

```sh
pnpm dlx vercel          # first time: log in, link the project, preview deploy
pnpm dlx vercel --prod   # publish to the production URL
```

Then open the production URL in Chrome on Android → ⋮ → **Install app**. Data stays on each phone. The deployed site holds only the app code, never your data or API key.

## Architecture

```
src/
  domain/     pure, tested logic: types, money (integer cents), ledger math
  db/         Dexie schema + seed, repository, settings, backup, React hooks
  features/   one folder per screen/feature (home, transactions, accounts,
              categories, budgets, reports, capture, ai, settings)
  ui/         design-system primitives (buttons, tiles, keypad, icons)
  app/        router, layout, PWA update prompt
openspec/     specs (source of truth for behavior) and change proposals
android/      Capacitor Android project
```

Key rules:

- Money is always an integer number of minor units. Never use floats.
- Every boundary is validated with Zod: backups, Claude output, captured text.
- AI-captured transactions are saved automatically only when Claude is confident; they are marked with ✨ and can be undone from the inbox.
- Schema changes add a new Dexie `version()` with an upgrade. Released versions are never edited.

## Privacy

Nothing leaves the device except classification requests to `api.anthropic.com`, which carry the captured text plus your category and account names (and last four card digits). They are sent only when an API key is set.

## Spec-driven workflow (OpenSpec)

Behavior is specified in `openspec/specs/`. New work starts as a change:

```bash
openspec list                 # open changes
openspec show <change>        # read a proposal
openspec validate --strict    # validate specs and changes
```

With Claude Code: `/opsx:propose <idea>`, `/opsx:apply <change>`, `/opsx:archive <change>`.

## Tech stack

React 19, TypeScript 7 (strict), Vite 8, Tailwind CSS 4, React Router 8, Dexie 4, Zod 4, date-fns 4, lucide-react, @anthropic-ai/sdk, vite-plugin-pwa, Capacitor 9, Vitest 5, oxlint.
