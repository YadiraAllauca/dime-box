## Decisions

- **A meter, not a new chart.** The question is one ratio (expenses ÷ income), so it is a two-part bar inside the existing summary card: spent in the expense colour, kept in the income colour, 2px apart, with both percentages written under it. The colours are the ones Reports already uses for expenses and income, and the text carries the numbers, so nothing depends on colour alone.
- **Percentages are whole numbers** from integer minor units: `round(expense × 100 / income)`; kept is `100 − spent`, never below zero. No income in the period means no meter (the ratio has no meaning). Above 100% the bar is full in the over-budget colour and the label reads "128% of income".
- **Top category as a sentence.** The category list already ranks categories with their share of the spending. A sentence above it adds the share of income for the first one, which answers "where does most of it go" without a second chart.
- Card payments are transfers, so they are not in these numbers; card purchases are, on their date.

## Data leaving the device

None.
