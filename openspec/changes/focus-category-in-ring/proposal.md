## Why

The arcs of the Categories ring differ only in shade, so it is hard to tell which category each one is. Opening a category also replaces the ring with a list, so the category loses its place in the whole.

## What Changes

- Each arc of the ring carries the icon of its category (an ellipsis for the arc that groups the small ones).
- Opening a category keeps the ring on screen and focuses it: its arc is drawn stronger and thicker, the others are dimmed, and the centre shows the category's name, amount and share. Its transactions are listed under the ring.
- With a category open, tapping another arc switches the focus to it, and tapping the focused arc goes back to all categories.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `reports`: the category ring shows icons and focuses the open category.

## Impact

- `src/features/reports/Donut.tsx`, `src/features/reports/CategoriesTab.tsx`, `src/features/reports/ReportsPage.tsx`.
