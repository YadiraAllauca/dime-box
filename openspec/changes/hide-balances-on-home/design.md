## Decisions

- New boolean setting `hideBalances`, added to `DEVICE_ONLY_SETTING_KEYS`: it is a per-phone privacy preference, so a restore must not change it.
- Hierarchy on Home: with savings accounts, "Total balance" is a 15px line with the eye button, and the Available / Savings capsule carries the large figures. Without savings accounts the total equals Available, so it stays as the single large figure.
- Only the Home balance block is masked; Wallet, the month summary and the transaction list are unchanged.

## Data leaving the device

None.
