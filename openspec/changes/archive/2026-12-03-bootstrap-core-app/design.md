## Context

Single user, 2-3 Android phones, no server. The app must be quick to open, work offline, keep money data private, and leave room for native capture sources later.

## Goals / Non-Goals

**Goals:**
- One codebase that runs as an installable PWA and as a Capacitor Android app.
- Correct money math (integers only) with a tested domain layer independent of React.
- Never lose data silently: validated backups, persistent storage, review before AI-created records.

**Non-Goals:**
- Cloud sync, accounts or multi-user.
- Multi-currency conversion (each account has a currency field, but totals assume the base currency).
- Native notification capture, e-mail capture and widgets (separate changes).

## Decisions

- **PWA + Capacitor instead of React Native/Flutter.** One web codebase; Capacitor adds native plugins (notification listener, widget) only where the web platform can't reach. Alternatives were a pure PWA (can't read notifications) and React Native (two runtimes, more native work).
- **Dexie over raw IndexedDB.** Typed tables, versioned migrations, transactions, and `useLiveQuery` to update the UI when data changes. Schema changes always add a new `version()`.
- **Balances computed, not stored.** Balances derive from starting balance + transactions on read. At personal scale (thousands of rows) this is fast and avoids drift. If it ever gets slow, add a cached per-account aggregate.
- **Domain layer is pure functions** (`src/domain`), tested with Vitest; UI and DB call into it.
- **Zod at every boundary**: backups, Claude output (via `zodOutputFormat`), and incoming captures.
- **Claude from the device** with `dangerouslyAllowBrowser`. Acceptable because the key belongs to the only user, is typed in at runtime, and is never bundled or exported. Default model `claude-opus-5-5` at `effort: low`; user can switch to Sonnet 5.5 or Haiku 5.5 to cut cost. The static part of the system prompt (category and account lists) carries `cache_control` so repeated classifications reuse it.
- **SDK lazy-loaded** to keep ~90 KB gzip out of the startup bundle.
- **Hand-built chart** instead of a chart library: one chart type, matching the reference look, no extra 100+ KB dependency.
- **Router: React Router data router** (`createBrowserRouter`) with a layout route; focused flows hide the tab bar.

## Data leaving the device

Only during classification: the captured text, category ids and names, and account ids, names and last four digits, sent to `api.anthropic.com`. Nothing else ever leaves the device unless the user exports a backup.

## Risks / Trade-offs

- [Browser storage eviction] → `navigator.storage.persist()` plus regular user backups.
- [API key on device] → stored in IndexedDB, not in backups. Anyone with the unlocked phone can read it. Acceptable for personal use; revocable in the Anthropic console.
- [Model mistakes] → validation against real ids, and nothing is saved without review.
- [Backup import replaces everything] → explicit confirmation with backup date and transaction count.
