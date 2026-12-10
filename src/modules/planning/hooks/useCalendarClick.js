
import { useEffect, useRef } from 'react'

export default function useCalendarClick({
  setSelectedDate,
  setPlanningTab,
  addDiagnostic,
  section,
  planningTab,
  calendarDate,
  selectedDate,
}) {
 const calendarClickTimeout = useRef(null)
const addDiagnosticRef = useRef(addDiagnostic)

useEffect(() => {
  addDiagnosticRef.current = addDiagnostic
}, [addDiagnostic])

  function clearCalendarClickTimeout(reason = 'unspecified') {
    if (calendarClickTimeout.current !== null) {
      addDiagnostic('Clearing pending single-click timer', { reason })
      clearTimeout(calendarClickTimeout.current)
      calendarClickTimeout.current = null
    }
  }

  function handleCalendarAppointmentClick(event, appointment) {
    addDiagnostic('Appointment click received', {
      appointmentId: appointment.id,
      appointmentDate: appointment.date,
      clickCount: event.detail,
      target: event.target?.className,
    })

    event.stopPropagation()

    if (event.detail === 1) {
      clearCalendarClickTimeout(
        'new first click replaced an older pending click'
      )

      addDiagnostic('Scheduled single-click navigation', {
        appointmentId: appointment.id,
        delayMilliseconds: 500,
      })

      calendarClickTimeout.current = setTimeout(() => {
        addDiagnostic(
          'Single-click timer FIRED — navigating to Daily Planner',
          {
            appointmentId: appointment.id,
            appointmentDate: appointment.date,
          }
        )

        setSelectedDate(new Date(`${appointment.date}T12:00:00`))
        setPlanningTab('Daily Planner')
        calendarClickTimeout.current = null
      }, 500)
    } else if (event.detail >= 2) {
      addDiagnostic('Second-or-later appointment click received', {
        appointmentId: appointment.id,
        clickCount: event.detail,
      })

      clearCalendarClickTimeout('second appointment click received')
    }
  }

  useEffect(() => {
    return () => {
      if (calendarClickTimeout.current !== null) {
      addDiagnosticRef.current(
  'Pending single-click timer canceled during hook cleanup',
  {
    section,
    planningTab,
    selectedDate: selectedDate.toDateString(),
    calendarMonth: calendarDate.toDateString(),
  }
)

        clearTimeout(calendarClickTimeout.current)
        calendarClickTimeout.current = null
      }
    }
  }, [section, planningTab, calendarDate, selectedDate])

  return {
    clearCalendarClickTimeout,
    handleCalendarAppointmentClick,
  }
}
