import { useEffect, useState } from 'react'

import {
  STORAGE_KEYS,
  readLocalStorage,
  writeLocalStorage,
} from '../../data/storage/localStorage'

export default function useChoreScheduleSettings() {
  const [choreScheduleSettings, setChoreScheduleSettings] = useState(() => {
    const savedSettings = readLocalStorage(
      STORAGE_KEYS.choreScheduleSettings,
      null
    )

    return {
      startTime: savedSettings?.startTime || '08:00',
      endTime: savedSettings?.endTime || '20:00',
    }
  })

  useEffect(() => {
    writeLocalStorage(
      STORAGE_KEYS.choreScheduleSettings,
      choreScheduleSettings
    )
  }, [choreScheduleSettings])

  return {
    choreScheduleSettings,
    setChoreScheduleSettings,
  }
}