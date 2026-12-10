# Current Data Contracts

This document records the existing browser storage contracts.
These contracts must be preserved during the initial restructuring.

## my-home-tasks
- Format: JSON array
- Purpose: Stores to-dos and chores.
- Existing data may include task identity, title, completion status,
  classification, importance, date, recurrence, duration, notes,
  timing history, and scheduling overrides.

## my-home-appointments
- Format: JSON array
- Purpose: Stores appointments and recurring appointment series.
- Existing data may include recurrence information, occurrence overrides,
  deleted occurrence dates, and series cutoff dates.

## my-home-chore-categories
- Format: JSON array
- Purpose: Stores chore categories.
- Category objects contain an id and name.

## my-home-chore-schedule-settings
- Format: JSON object
- Purpose: Stores the chore scheduling window.
- Known fields: startTime and endTime.
- Default window: 08:00 to 20:00.

## my-home-navigation-settings
- Format: JSON object
- Purpose: Stores navigation preferences.
- Known fields: order and hidden arrays.

## Compatibility Rules
1. Do not rename existing storage keys without a migration plan.
2. Do not change existing data formats without a migration plan.
3. Do not delete or overwrite existing user data during refactoring.
4. Keep storage operations separate from UI components.
5. Remember that LocalStorage is specific to the browser and device.
