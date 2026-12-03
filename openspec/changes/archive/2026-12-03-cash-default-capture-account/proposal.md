## Why

With no default capture account chosen, captures went to the "first active account", which follows the random id order rather than creation order. Once there are several accounts, the target could be any of them. The user wants Cash as the default.

## What Changes

- Fallback when the capture names no account and no default capture account is set: the oldest active cash account, otherwise the oldest active account (by `createdAt`).
- Settings shows the blank option as "Cash (automatic)", or the name of the account that would be used.

## Capabilities

### New Capabilities

### Modified Capabilities
- `capture-inbox`: account fallback.

## Impact

`autoDecision.ts` (new `fallbackAccount()`), its tests, `SettingsPage.tsx`.
