
import {
  isRecurringAppointment,
  makeAppointmentOccurrence,
  appointmentDragDescriptor,
  readAppointmentDragDescriptor,
  updateAppointmentOccurrence,
} from '../utils/appointmentUtils'

export default function useCalendarDrag({
  appointments,
  setAppointments,
  setTasks,
  plannerDate,
}) {
  function handleAppointmentDragStart(event, appointment) {
    event.dataTransfer.setData(
      'text/plain',
      JSON.stringify(appointmentDragDescriptor(appointment))
    )

    event.dataTransfer.effectAllowed = 'move'
  }

  function handleChoreDragStart(event, chore) {
    event.dataTransfer.setData(
      'text/plain',
      JSON.stringify({
        type: 'chore',
        taskId: chore.taskId,
        occurrenceNumber: chore.occurrenceNumber,
      })
    )

    event.dataTransfer.effectAllowed = 'move'
  }

  function handleTimelineDrop(event, targetDate) {
    event.preventDefault()

    const descriptor = readAppointmentDragDescriptor(event.dataTransfer)

    const timeline = event.currentTarget.closest('.daily-timeline')
    const scrollContainer = event.currentTarget.closest(
      '.daily-timeline-scroll'
    )

    if (!descriptor || !timeline || !scrollContainer) return

    const timelineRect = timeline.getBoundingClientRect()
    const timelineStartMinutes =
      Number(timeline.dataset.timelineStartMinutes) || 0

    const pointerMinutes =
      event.clientY - timelineRect.top + timelineStartMinutes

    // Snap the dropped position to 15-minute increments.
    const snappedMinutes = Math.max(
      0,
      Math.min(
        1440 - 15,
        Math.round(pointerMinutes / 15) * 15
      )
    )

    const hours = Math.floor(snappedMinutes / 60)
    const minutes = snappedMinutes % 60

    const startTime = `${String(hours).padStart(2, '0')}:${String(
      minutes
    ).padStart(2, '0')}`

    const newDate = targetDate || plannerDate

    // If the dragged item is a chore, save its new occurrence position.
    if (descriptor.type === 'chore') {
      setTasks((currentTasks) =>
        currentTasks.map((task) => {
          if (String(task.id) !== String(descriptor.taskId)) {
            return task
          }

          return {
            ...task,
            scheduleOverrides: {
              ...(task.scheduleOverrides || {}),
              [descriptor.occurrenceNumber]: {
                date: newDate,
                startTime,
              },
            },
          }
        })
      )

      return
    }

    // Otherwise, preserve the existing appointment drag-and-drop behavior.
    const durationSource = appointments
      .flatMap((record) =>
        isRecurringAppointment(record)
          ? [
              makeAppointmentOccurrence(
                record,
                descriptor.occurrenceDate || record.seriesStartDate
              ),
            ]
          : [record]
      )
      .find((item) => String(item.id) === String(descriptor.id))

    const duration = Math.max(15, Number(durationSource?.duration) || 60)
    const latestStart = Math.floor((1440 - duration) / 15) * 15

    const adjustedMinutes = Math.min(snappedMinutes, latestStart)
    const adjustedHours = Math.floor(adjustedMinutes / 60)
    const adjustedRemainder = adjustedMinutes % 60

    const adjustedStartTime = `${String(adjustedHours).padStart(
      2,
      '0'
    )}:${String(adjustedRemainder).padStart(2, '0')}`

    setAppointments((currentAppointments) =>
      updateAppointmentOccurrence(currentAppointments, descriptor, {
        date: newDate,
        startTime: adjustedStartTime,
        isAllDay: false,
      })
    )
  }

  function handleAllDayDrop(event, targetDate) {
    event.preventDefault()

    const descriptor = readAppointmentDragDescriptor(event.dataTransfer)

    if (!descriptor) return

    setAppointments((currentAppointments) =>
      updateAppointmentOccurrence(currentAppointments, descriptor, {
        date: targetDate || plannerDate,
        isAllDay: true,
      })
    )
  }

  return {
    handleAppointmentDragStart,
    handleChoreDragStart,
    handleTimelineDrop,
    handleAllDayDrop,
  }
}