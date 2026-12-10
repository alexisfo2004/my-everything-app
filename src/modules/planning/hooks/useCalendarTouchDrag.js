
import { useEffect, useRef } from 'react'
import { updateAppointmentOccurrence } from '../utils/appointmentUtils'

export default function useCalendarTouchDrag({ setAppointments }) {
  const touchDrag = useRef({
    timer: null,
    active: false,
    appointmentId: null,
    seriesId: null,
    occurrenceDate: null,
    targetDate: null,
  })

  function resetTouchState() {
    const state = touchDrag.current

    clearTimeout(state.timer)
    state.timer = null
    state.active = false
    state.appointmentId = null
    state.seriesId = null
    state.occurrenceDate = null
    state.targetDate = null
  }

  function handleTouchStart(appointment) {
    const state = touchDrag.current

    clearTimeout(state.timer)

    state.timer = setTimeout(() => {
      state.active = true
      state.appointmentId = appointment.id
      state.seriesId = appointment.seriesId || null
      state.occurrenceDate = appointment.occurrenceDate || null
      state.targetDate = null
    }, 500)
  }

  function handleTouchMove(event) {
    const state = touchDrag.current

    if (!state.active) return

    event.preventDefault()

    const touch = event.touches[0]
    const element = document.elementFromPoint(
      touch.clientX,
      touch.clientY
    )
    const day = element?.closest('[data-calendar-date]')

    state.targetDate =
      day?.getAttribute('data-calendar-date') || null
  }

  function handleTouchEnd() {
    const state = touchDrag.current

    clearTimeout(state.timer)

    if (state.active && state.targetDate) {
      const descriptor = {
        id: state.appointmentId,
        seriesId: state.seriesId,
        occurrenceDate: state.occurrenceDate,
      }

      const targetDate = state.targetDate

      setAppointments((currentAppointments) =>
        updateAppointmentOccurrence(
          currentAppointments,
          descriptor,
          { date: targetDate }
        )
      )
    }

    resetTouchState()
  }

  function handleTouchCancel() {
    resetTouchState()
  }

  useEffect(() => {
    const touchDragState = touchDrag.current

    return () => {
      clearTimeout(touchDragState.timer)
    }
  }, [])

  return {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleTouchCancel,
  }
}
