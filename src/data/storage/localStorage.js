
export const STORAGE_KEYS = {
  navigation: 'my-home-navigation-settings',
  tasks: 'my-home-tasks',
  appointments: 'my-home-appointments',
  choreCategories: 'my-home-chore-categories',
  choreScheduleSettings: 'my-home-chore-schedule-settings',
}

export function readLocalStorage(key, fallback) {
  try {
    const savedValue = localStorage.getItem(key)

    return savedValue !== null
      ? JSON.parse(savedValue)
      : fallback
  } catch {
    return fallback
  }
}

export function writeLocalStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    console.error(`Unable to save ${key} to localStorage:`, error)
  }
}
