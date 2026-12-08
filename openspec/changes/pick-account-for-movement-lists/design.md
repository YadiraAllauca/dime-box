## Decisions

- Waiting movements are stored as `suggested` captures with `needsAccount: true`, so closing the app loses nothing and the Home badge counts them. The field is optional and not indexed: no new Dexie version.
- `rowsMissingAccount` (pure) picks the rows to ask about: incomes and expenses with no active account, when the image holds two or more movements and the user has more than one account. Rows that name their account are decided right away. Transfers keep their own rule (both accounts needed).
- The default capture account no longer applies silently to these rows; it is only preselected in the question, followed by the usual fallback (oldest cash account).
- The answer is stored as the suggestion's account and each row then goes through `autoDecision()` as usual. Low confidence and duplicates still go to review, transfer matching still applies, and saved rows can be undone.
- With automatic saving off, the answer only fills in the account; the rows still wait for review.

## Data leaving the device

Nothing new. The question is answered on the device, without another Claude request.
