# Application Architecture

## Purpose
This document describes the intended architecture of the My Everything App.

## Current Foundation
- React
- Vite
- JavaScript
- CSS
- Browser LocalStorage

## Architecture Principles
1. Keep each major application feature in its own module.
2. Keep reusable components separate from feature-specific components.
3. Keep data storage and persistence separate from visual components.
4. Keep date, recurrence, and scheduling calculations in utility files.
5. Preserve existing user data and LocalStorage keys.
6. Avoid changing unrelated working features during refactoring.
7. Keep the application usable throughout the restructuring process.

## Planned Feature Modules
- Home
- Planning
- Bible & Study
- Books & Reading
- Journal & Notes
- Kitchen
- Household
- Settings

## Future Considerations
- User accounts
- Husband's separate account
- Cloud database and synchronization
- Cross-device access
- Authentication and data privacy

These future capabilities will require a backend. They are not part of the current LocalStorage-based foundation.
