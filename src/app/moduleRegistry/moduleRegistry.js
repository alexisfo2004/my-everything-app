/**
 * Central definitions for the application's top-level modules.
 *
 * This registry describes module identity and navigation metadata only.
 * Module implementations and their internal state remain in their own
 * feature folders; this file must not become a place for feature logic.
 */
export const MODULES = [
  { id: 'home', label: 'Home', defaultVisible: true },
  { id: 'planning', label: 'Planning', defaultVisible: true },
  { id: 'bible-study', label: 'Bible & Study', defaultVisible: true },
  { id: 'books-reading', label: 'Books & Reading', defaultVisible: true },
  { id: 'journal-notes', label: 'Journal & Notes', defaultVisible: true },
  { id: 'kitchen', label: 'Kitchen', defaultVisible: true },
  { id: 'household', label: 'Household', defaultVisible: true },
]

/** Labels used by the existing navigation and saved preferences. */
export const MODULE_LABELS = MODULES.map((module) => module.label)

/** Planning sub-navigation is defined once and reused by the sidebar. */
export const PLANNING_TABS = [
  'Daily Planner',
  'Monthly Calendar',
  'Tasks',
]

export function getModuleByLabel(label) {
  return MODULES.find((module) => module.label === label) ?? null
}
