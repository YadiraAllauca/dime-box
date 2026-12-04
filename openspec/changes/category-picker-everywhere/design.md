## Decisions

- Reuse `CategoryPicker` as is, with two optional props: `excludeIds` (budget form) and `onCard`, which paints the tiles with the chip color so they stay visible on white cards.
- Forms keep the chosen id in their own state and validate "Pick a category." on save; no category is preselected silently.
- The picker stays in `features/transactions`; other features already import list components from there.

## Data leaving the device

None.
