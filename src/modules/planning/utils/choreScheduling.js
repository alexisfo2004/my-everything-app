
import { getAppointmentsForDate } from './appointmentUtils'

export function findFirstAvailableChoreSlot(
  startDate,
  duration,
  appointmentRecords,
  scheduledChores,
  scheduleStartTime = '08:00',
  scheduleEndTime = '20:00'
) {
  const choreDuration = Math.max(5, Number(duration) || 30)

  const [openingHour, openingMinute] = scheduleStartTime
    .split(':')
    .map(Number)

  const [closingHour, closingMinute] = scheduleEndTime
    .split(':')
    .map(Number)

  const openingMinutes = openingHour * 60 + openingMinute
  const closingMinutes = closingHour * 60 + closingMinute
  const lastStartMinutes = closingMinutes - choreDuration

  if (
    !Number.isFinite(openingMinutes) ||
    !Number.isFinite(closingMinutes) ||
    closingMinutes <= openingMinutes ||
    lastStartMinutes < openingMinutes
  ) {
    return null
  }

  for (let dayOffset = 0; dayOffset < 3660; dayOffset++) {
    const date = addDaysToDateString(startDate, dayOffset)

    const appointmentEvents = getAppointmentsForDate(
      appointmentRecords,
      date
    )

    const choreEvents = scheduledChores.filter(
      (event) => event.date === date
    )

    const eventsForDate = [...appointmentEvents, ...choreEvents]

    const hasAllDayEvent = appointmentEvents.some(
      (event) => event.isAllDay
    )

    if (hasAllDayEvent) continue

    for (
      let startMinutes = openingMinutes;
      startMinutes <= lastStartMinutes;
      startMinutes += 15
    ) {
      const endMinutes = startMinutes + choreDuration

      const overlaps = eventsForDate.some((event) => {
        const [hours, minutes] = (event.startTime || '09:00')
          .split(':')
          .map(Number)

        const eventStart = hours * 60 + minutes
        const eventEnd =
          eventStart + Math.max(5, Number(event.duration) || 60)

        return startMinutes < eventEnd && endMinutes > eventStart
      })

      if (!overlaps) {
        return {
          date,
          startTime: `${String(Math.floor(startMinutes / 60)).padStart(2, '0')}:${String(startMinutes % 60).padStart(2, '0')}`,
        }
      }
    }
  }

  return null
}

export function getScheduledChoreEvents(
  taskRecords,
  appointmentRecords,
  targetDate,
  scheduleStartTime = '08:00',
  scheduleEndTime = '20:00'
) {
  const pendingOccurrences = taskRecords
    .filter(
      (task) =>
        task.type === 'chore' &&
        task.date &&
        !task.completed
    )
    .map((task) => ({
      task,
      nextDueDate: task.date,
      occurrenceNumber: 0,
    }))

  const scheduledEvents = []
  let safetyCounter = 0

  while (pendingOccurrences.length > 0 && safetyCounter < 5000) {
    safetyCounter += 1

    pendingOccurrences.sort((a, b) =>
      a.nextDueDate.localeCompare(b.nextDueDate)
    )

    const occurrence = pendingOccurrences.shift()
    const { task, nextDueDate, occurrenceNumber } = occurrence

    const savedOverride = task.scheduleOverrides?.[occurrenceNumber]

    const slot =
      savedOverride?.date && savedOverride?.startTime
        ? {
            date: savedOverride.date,
            startTime: savedOverride.startTime,
          }
        : findFirstAvailableChoreSlot(
            nextDueDate,
            task.duration,
            appointmentRecords,
            scheduledEvents,
            scheduleStartTime,
            scheduleEndTime
          )

    if (!slot) break

    scheduledEvents.push({
      ...task,
      id: `chore-${task.id}-${occurrenceNumber}`,
      taskId: task.id,
      occurrenceNumber,
      date: slot.date,
      startTime: slot.startTime,
      duration: Math.max(5, Number(task.duration) || 30),
      isAllDay: false,
      isChore: true,
    })

    if (slot.date <= targetDate) {
      const nextDate = getNextChoreRecurrenceDate(
        slot.date,
        task.repeat,
        task.repeatInterval
      )

      if (nextDate && nextDate <= targetDate) {
        pendingOccurrences.push({
          task,
          nextDueDate: nextDate,
          occurrenceNumber: occurrenceNumber + 1,
        })
      }
    }
  }

  return scheduledEvents.filter(
    (event) => event.date === targetDate
  )
}

export function addDaysToDateString(dateString, days) {
  const date = new Date(`${dateString}T12:00:00`)
  date.setDate(date.getDate() + days)

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

export function addMonthsToDateString(dateString, months) {
  const [year, month, day] = dateString.split('-').map(Number)
  const targetMonth = month - 1 + months
  const targetYear = year + Math.floor(targetMonth / 12)
  const normalizedMonth = ((targetMonth % 12) + 12) % 12
  const lastDay = new Date(targetYear, normalizedMonth + 1, 0).getDate()

  return [
    targetYear,
    String(normalizedMonth + 1).padStart(2, '0'),
    String(Math.min(day, lastDay)).padStart(2, '0'),
  ].join('-')
}

export function getNextChoreRecurrenceDate(dateString, repeat, repeatInterval) {
  if (repeat === 'Every day') {
    return addDaysToDateString(dateString, 1)
  }

  if (repeat === 'Every week') {
    return addDaysToDateString(dateString, 7)
  }

  if (repeat === 'Every 2 weeks') {
    return addDaysToDateString(dateString, 14)
  }

  if (repeat === 'Custom interval') {
    return addDaysToDateString(
      dateString,
      Math.max(1, Number(repeatInterval) || 1)
    )
  }

  if (repeat === 'Every month') {
    return addMonthsToDateString(dateString, 1)
  }

  return null
}
