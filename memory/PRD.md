# SereneBudget PRD

## Problem statement
Build an efficient and proactive budgeting app that tracks daily expenses and shows remaining amount for the month with an interactive dashboard.

## Architecture
- Expo SDK 54 React Native app with Expo Router.
- AsyncStorage local-first persistence; no account required for MVP.
- FastAPI/MongoDB starter backend remains available for future sync, but core flows are device-local.

## User personas
- Individuals who want a calm daily spending guide.
- Budget-conscious users who need category limits without account setup.

## Core requirements
- One monthly budget with optional category limits.
- Expense entry: amount, category, note, date, payment method.
- Remaining monthly total, progress, safe-to-spend daily amount.
- Category spending visualization and recent expenses.
- Local persistence with no authentication.

## Implemented (2026-02-14)
- Built calm light dashboard with monthly budget card, progress, daily safe-to-spend calculation, category bars, and recent expenses.
- Added local AsyncStorage persistence for budget, limits, and expenses.
- Added quick expense modal with category/payment chips and delete-on-long-press.
- Added budget settings screen/modal with optional category limits.

## Prioritized backlog
- P0: Validate local persistence and add/edit/delete flows on device.
- P1: Add date picker for backdated expenses and edit existing entries.
- P1: Add category-limit warnings and month history.
- P2: Add optional account sync and export.

## Next tasks
- Test the full mobile interaction flow.
- Add month navigation and richer trend insights after review.