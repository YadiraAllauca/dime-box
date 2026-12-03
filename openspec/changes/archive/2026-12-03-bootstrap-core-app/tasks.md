## 1. Tooling

- [x] 1.1 Scaffold Vite + React + TypeScript (strict), oxlint, Vitest with jsdom and fake-indexeddb
- [x] 1.2 Tailwind v4 design tokens (paper, ink, lime, stripes, notch utilities), Manrope self-hosted
- [x] 1.3 vite-plugin-pwa manifest, share target, shortcuts, update prompt
- [x] 1.4 Capacitor config and generated Android project

## 2. Domain and data

- [x] 2.1 Domain types and money helpers (parse, format, keypad) with tests
- [x] 2.2 Ledger math: balances, totals, category spend, budget progress, monthly series, with tests
- [x] 2.3 Dexie schema v1 and seeded categories + Cash account
- [x] 2.4 Repository functions with validation
- [x] 2.5 Settings store with secret keys
- [x] 2.6 Backup create/parse/restore with round-trip tests

## 3. Screens

- [x] 3.1 Layout with tab bar (hidden on focused flows)
- [x] 3.2 Home: total balance, expense/income actions, month summary, inbox badge, recent transactions
- [x] 3.3 Transactions list with day groups, filters and search
- [x] 3.4 Transaction editor: keypad step, details step, edit and delete
- [x] 3.5 Wallet (accounts) and account form
- [x] 3.6 Categories manager
- [x] 3.7 Budgets
- [x] 3.8 Reports: monthly/yearly totals, 12-month bars, category breakdown
- [x] 3.9 Settings: profile, AI key/model, backup export/import

## 4. Capture and AI

- [x] 4.1 Capture pipeline (ingest, classify, accept, dismiss)
- [x] 4.2 Claude classifier with structured output and validation, with tests
- [x] 4.3 Review inbox and share-target route
