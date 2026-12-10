
import { useEffect, useState } from 'react'

import {
  STORAGE_KEYS,
  readLocalStorage,
  writeLocalStorage,
} from '../../../data/storage/localStorage'

import { isRecurringAppointment } from '../utils/appointmentUtils'

export default function useAppointments({
  selectedDate,
  beforeOpenAppointmentEditor,
}) {
  // Appointment data and persistence
  const [appointments, setAppointments] = useState(() => {
    const parsedAppointments = readLocalStorage(
      STORAGE_KEYS.appointments,
      []
    )

    return Array.isArray(parsedAppointments)
      ? parsedAppointments.map((appointment) => ({
          ...appointment,
          repeat: appointment.repeat || 'Does not repeat',
          repeatInterval: appointment.repeatInterval || null,
        }))
      : []
  })

  useEffect(() => {
    writeLocalStorage(STORAGE_KEYS.appointments, appointments)
  }, [appointments])

  // Appointment modal and editing state
  const [appointmentModalOpen, setAppointmentModalOpen] = useState(false)
  const [editingAppointmentId, setEditingAppointmentId] = useState(null)
  const [editingAppointment, setEditingAppointment] = useState(null)

  const [appointmentRepeat, setAppointmentRepeat] = useState('Does not repeat')
  const [appointmentRepeatInterval, setAppointmentRepeatInterval] = useState(4)
  const [appointmentTitle, setAppointmentTitle] = useState('')
  const [appointmentDate, setAppointmentDate] = useState('')
  const [appointmentStartTime, setAppointmentStartTime] = useState('09:00')
  const [appointmentDuration, setAppointmentDuration] = useState(60)
  const [appointmentIsAllDay, setAppointmentIsAllDay] = useState(false)

  function resetAppointmentForm() {
    setAppointmentTitle('')
    setAppointmentDate('')
    setAppointmentStartTime('09:00')
    setAppointmentDuration(60)
    setAppointmentIsAllDay(false)
    setAppointmentRepeat('Does not repeat')
    setAppointmentRepeatInterval(4)
  }

  function openNewAppointment() {
    setEditingAppointmentId(null)
    setEditingAppointment(null)
    resetAppointmentForm()
    setAppointmentModalOpen(true)
  }

  function openEditAppointment(appointment) {
    beforeOpenAppointmentEditor?.()

    setEditingAppointment({ ...appointment })
    setEditingAppointmentId(appointment.id)
    setAppointmentTitle(appointment.title || '')

    const selectedDateString = `${selectedDate.getFullYear()}-${String(
      selectedDate.getMonth() + 1
    ).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`

    setAppointmentDate(appointment.date || selectedDateString)
    setAppointmentStartTime(appointment.startTime || '09:00')
    setAppointmentDuration(Number(appointment.duration) || 60)
    setAppointmentIsAllDay(Boolean(appointment.isAllDay))
    setAppointmentRepeat('Does not repeat')
    setAppointmentRepeatInterval(4)
    setAppointmentModalOpen(true)
  }

  function closeAppointmentModal() {
    setAppointmentModalOpen(false)
    setEditingAppointmentId(null)
    setEditingAppointment(null)
    resetAppointmentForm()
  }

  function deleteAppointment() {
    if (!editingAppointment) return

    if (window.confirm('Are you sure you want to delete this appointment?')) {
      if (isRecurringAppointment(editingAppointment)) {
        const { seriesId, occurrenceDate } = editingAppointment

        setAppointments((currentAppointments) =>
          currentAppointments.map((series) => {
            if (series.seriesId !== seriesId) return series

            const occurrenceOverrides = {
              ...(series.occurrenceOverrides || {}),
            }

            delete occurrenceOverrides[occurrenceDate]

            return {
              ...series,
              occurrenceOverrides,
              deletedOccurrenceDates: Array.from(new Set([
                ...(series.deletedOccurrenceDates || []),
                occurrenceDate,
              ])),
            }
          })
        )
      } else {
        setAppointments((currentAppointments) =>
          currentAppointments.filter(
            (appointment) =>
              String(appointment.id) !== String(editingAppointment.id)
          )
        )
      }

      closeAppointmentModal()
    }
  }

  function deleteAppointmentAndFollowing() {
    if (
      !editingAppointment ||
      !isRecurringAppointment(editingAppointment)
    ) {
      return
    }

    if (
      window.confirm(
        'Delete this appointment and all following appointments in this series?'
      )
    ) {
      const { seriesId, occurrenceDate } = editingAppointment

      setAppointments((currentAppointments) =>
        currentAppointments.map((series) => {
          if (series.seriesId !== seriesId) return series

          const occurrenceOverrides = Object.fromEntries(
            Object.entries(series.occurrenceOverrides || {}).filter(
              ([date]) => date < occurrenceDate
            )
          )

          return {
            ...series,
            untilDate: occurrenceDate,
            occurrenceOverrides,
          }
        })
      )

      closeAppointmentModal()
    }
  }

  function addAppointment() {
    const title = appointmentTitle.trim()
    if (!title) return

    const defaultDate = `${selectedDate.getFullYear()}-${String(
      selectedDate.getMonth() + 1
    ).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`

    const appointmentDetails = {
      title,
      date: appointmentDate || defaultDate,
      startTime: appointmentStartTime || '09:00',
      duration: Math.max(5, Number(appointmentDuration) || 60),
      isAllDay: appointmentIsAllDay,
    }

    if (editingAppointment) {
      if (isRecurringAppointment(editingAppointment)) {
        const { seriesId, occurrenceDate } = editingAppointment

        setAppointments((currentAppointments) =>
          currentAppointments.map((series) => {
            if (series.seriesId !== seriesId) return series

            return {
              ...series,
              occurrenceOverrides: {
                ...(series.occurrenceOverrides || {}),
                [occurrenceDate]: appointmentDetails,
              },
            }
          })
        )
      } else {
        setAppointments((currentAppointments) =>
          currentAppointments.map((appointment) =>
            String(appointment.id) === String(editingAppointment.id)
              ? { ...appointment, ...appointmentDetails }
              : appointment
          )
        )
      }
    } else if (appointmentRepeat !== 'Does not repeat') {
      const seriesId = `appointment-series-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`

      setAppointments((currentAppointments) => [
        ...currentAppointments,
        {
          id: seriesId,
          seriesId,
          seriesStartDate: appointmentDetails.date,
          ...appointmentDetails,
          repeat: appointmentRepeat,
          repeatInterval:
            appointmentRepeat === 'Custom interval'
              ? Math.max(1, Number(appointmentRepeatInterval) || 1)
              : null,
          occurrenceOverrides: {},
          deletedOccurrenceDates: [],
          untilDate: null,
        },
      ])
    } else {
      setAppointments((currentAppointments) => [
        ...currentAppointments,
        {
          id: Date.now(),
          ...appointmentDetails,
          repeat: 'Does not repeat',
          repeatInterval: null,
        },
      ])
    }

    closeAppointmentModal()
  }

  return {
    appointments,
    setAppointments,

    appointmentModalOpen,
    editingAppointmentId,
    editingAppointment,

    appointmentRepeat,
    setAppointmentRepeat,
    appointmentRepeatInterval,
    setAppointmentRepeatInterval,
    appointmentTitle,
    setAppointmentTitle,
    appointmentDate,
    setAppointmentDate,
    appointmentStartTime,
    setAppointmentStartTime,
    appointmentDuration,
    setAppointmentDuration,
    appointmentIsAllDay,
    setAppointmentIsAllDay,

    openNewAppointment,
    openEditAppointment,
    closeAppointmentModal,
    deleteAppointment,
    deleteAppointmentAndFollowing,
    addAppointment,
  }
}
