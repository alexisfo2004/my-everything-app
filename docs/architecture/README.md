# Application Architecture

## Purpose
This document describes the current architecture and the principles guiding the My Everything App.

## Current Foundation
- React 19
- Vite
- JavaScript (ES modules)
- CSS
- Browser LocalStorage

## Current Application Structure
- `src/app/` contains application-level layout, navigation, and module registration.
- `src/modules/` contains feature-specific implementations.
- `src/components/` contains reusable UI components that are not owned by one feature.
- `src/shared/` contains cross-module hooks, utilities, and constants.
- `src/data/` contains data models, repositories, and storage adapters.
- `src/styles/` is the home for application-wide styling.

## Module Registry
`src/app/moduleRegistry/moduleRegistry.js` is the source of truth for top-level module identity and navigation metadata. It currently defines the module IDs, user-facing labels, default visibility, and Planning sub-navigation labels.

The registry intentionally does not contain feature implementation logic or user data. Hiding a module in navigation must remain a presentation preference and must never delete that module's data.

The `sections` export in `useNavigation.js` is retained as a compatibility alias to the registry labels so existing code and saved navigation preferences continue to work.

## Architecture Principles
1. Keep each major application feature in its own module.
2. Keep reusable components separate from feature-specific components.
3. Keep data storage and persistence separate from visual components.
4. Keep date, recurrence, and scheduling calculations in utility files.
5. Preserve existing user data and LocalStorage keys.
6. Avoid changing unrelated working features during refactoring.
7. Keep the application usable throughout restructuring.
8. Keep module metadata separate from module implementation and module visibility preferences.
9. Introduce abstractions only when they solve a current, demonstrated need.

## Current Modules
- Home
- Planning
- Bible & Study
- Books & Reading
- Journal & Notes
- Kitchen
- Household
- Settings (application settings route)

## Future Considerations
- Household and individual user accounts
- Shared and private records
- Cloud database and synchronization
- Cross-device access
- Authentication and permissions

These future capabilities will require backend infrastructure. They are not part of the current LocalStorage-based foundation.
