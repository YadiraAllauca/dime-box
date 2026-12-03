# Dime Box: notes for coding agents

- Read `openspec/config.yaml` (project context) and the relevant `openspec/specs/*/spec.md` before changing behavior. New features go through an OpenSpec change (`/opsx:propose`), not straight into code.
- Everything is in English: code, comments, docs, UI copy.
- Money: integer minor units only (`src/domain/money.ts`). No floats, no `toFixed` math.
- Persistence: Dexie in `src/db/db.ts`. Never edit an existing `version()`; add a new one with an upgrade function and a migration test.
- Validate every external input with Zod (backups, Claude output, captured text, native plugin payloads).
- AI: `src/features/ai/classifier.ts` uses `client.messages.parse` + `zodOutputFormat`. Keep the SDK lazy-loaded. AI suggestions are validated against on-device data; auto-save goes only through `autoDecision()` (`src/features/capture/autoDecision.ts`) and must stay undoable.
- The Anthropic key comes from Settings at runtime. Never hard-code keys or put them in `.env` files, and keep them out of backups (`DEVICE_ONLY_SETTING_KEYS`).
- Domain logic lives in `src/domain` as pure functions with Vitest tests. Components stay thin.
- UI tokens are in `src/index.css` (`paper`, `ink`, `lime`, `stripes`, `notch`). Reuse `src/ui/primitives.tsx`.
- Before finishing: `pnpm check` (typecheck + oxlint + tests) and `pnpm build`.
- Do not create git commits. The owner commits.
