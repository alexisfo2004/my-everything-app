
export function isRecurringAppointment(appointment) {
  return Boolean(
    appointment?.seriesId &&
    appointment.repeat &&
    appointment.repeat !== 'Does not repeat'
  )
}

export function dateParts(dateString) {
  const [year, month, day] = (dateString || '').split('-').map(Number)
  return { year, month, day }
}

export function dateDifferenceInDays(startDate, targetDate) {
  const start = dateParts(startDate)
  const target = dateParts(targetDate)

  if (
    !start.year || !start.month || !start.day ||
    !target.year || !target.month || !target.day
  ) {
    return null
  }

  return (
    Date.UTC(target.year, target.month - 1, target.day) -
    Date.UTC(start.year, start.month - 1, start.day)
  ) / 86400000
}

export function isRecurringDate(series, occurrenceDate) {
  const startDate = series.seriesStartDate || series.date
  const difference = dateDifferenceInDays(startDate, occurrenceDate)

  if (difference === null || difference < 0) return false

  if (series.repeat === 'Every day') return true
  if (series.repeat === 'Every week') return difference % 7 === 0
  if (series.repeat === 'Every 2 weeks') return difference % 14 === 0

  if (series.repeat === 'Custom interval') {
    return difference % Math.max(1, Number(series.repeatInterval) || 1) === 0
  }

  if (series.repeat === 'Every month') {
    const start = dateParts(startDate)
    const target = dateParts(occurrenceDate)
    const monthsDifference =
      (target.year - start.year) * 12 + target.month - start.month

    if (monthsDifference < 0) return false

    const lastDay = new Date(target.year, target.month, 0).getDate()
    return target.day === Math.min(start.day, lastDay)
  }

  return false
}

export function makeAppointmentOccurrence(series, occurrenceDate) {
  const override = (series.occurrenceOverrides || {})[occurrenceDate] || {}

  return {
    ...series,
    ...override,
    id: `${series.seriesId}::${occurrenceDate}`,
    seriesId: series.seriesId,
    seriesStartDate: series.seriesStartDate || series.date,
    occurrenceDate,
    date: override.date || occurrenceDate,
    repeat: series.repeat,
    repeatInterval: series.repeatInterval || null,
  }
}

export function getAppointmentsForDate(appointmentRecords, dateString) {
  const results = []

  appointmentRecords.forEach((appointment) => {
    if (!isRecurringAppointment(appointment)) {
      if (appointment.date === dateString) results.push(appointment)
      return
    }

    const deletedDates = appointment.deletedOccurrenceDates || []
    const cutoffDate = appointment.untilDate || null

    const addOccurrence = (occurrenceDate) => {
      if (deletedDates.includes(occurrenceDate)) return
      if (cutoffDate && occurrenceDate >= cutoffDate) return

      const occurrence = makeAppointmentOccurrence(appointment, occurrenceDate)

      if (
        occurrence.date === dateString &&
        !results.some((item) => item.id === occurrence.id)
      ) {
        results.push(occurrence)
      }
    }

    if (isRecurringDate(appointment, dateString)) {
      addOccurrence(dateString)
    }

    Object.entries(appointment.occurrenceOverrides || {}).forEach(
      ([occurrenceDate, override]) => {
        if (override?.date === dateString) {
          addOccurrence(occurrenceDate)
        }
      }
    )
  })

  return results
}

export function appointmentDragDescriptor(appointment) {
  return {
    id: appointment.id,
    seriesId: appointment.seriesId || null,
    occurrenceDate: appointment.occurrenceDate || null,
  }
}

export function readAppointmentDragDescriptor(dataTransfer) {
  const value = dataTransfer.getData('text/plain')
  if (!value) return null

  try {
    const parsed = JSON.parse(value)

    if (
      parsed &&
      typeof parsed === 'object' &&
      (parsed.id !== undefined || parsed.type === 'chore')
    ) {
      return parsed
    }
  } catch {
    // If the drag data is not valid JSON, use the plain-text fallback below.
  }

  return { id: value, seriesId: null, occurrenceDate: null }
}

export function updateAppointmentOccurrence(records, descriptor, changes) {
  if (!descriptor) return records

  if (descriptor.seriesId && descriptor.occurrenceDate) {
    return records.map((record) => {
      if (record.seriesId !== descriptor.seriesId) return record

      const occurrenceOverrides = {
        ...(record.occurrenceOverrides || {}),
        [descriptor.occurrenceDate]: {
          ...(record.occurrenceOverrides || {})[descriptor.occurrenceDate],
          ...changes,
        },
      }

      return {
        ...record,
        occurrenceOverrides,
      }
    })
  }

  return records.map((record) =>
    String(record.id) === String(descriptor.id)
      ? { ...record, ...changes }
      : record
  )
}
