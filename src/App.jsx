import { useEffect, useState, useRef } from 'react'
import './App.css'

function isRecurringAppointment(appointment) {
  return Boolean(
    appointment?.seriesId &&
    appointment.repeat &&
    appointment.repeat !== 'Does not repeat'
  )
}

function dateParts(dateString) {
  const [year, month, day] = (dateString || '').split('-').map(Number)
  return { year, month, day }
}

function dateDifferenceInDays(startDate, targetDate) {
  const start = dateParts(startDate)
  const target = dateParts(targetDate)
  if (!start.year || !start.month || !start.day || !target.year || !target.month || !target.day) {
    return null
  }
  return (Date.UTC(target.year, target.month - 1, target.day) -
    Date.UTC(start.year, start.month - 1, start.day)) / 86400000
}

function isRecurringDate(series, occurrenceDate) {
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
    const monthsDifference = (target.year - start.year) * 12 + target.month - start.month
    if (monthsDifference < 0) return false
    const lastDay = new Date(target.year, target.month, 0).getDate()
    return target.day === Math.min(start.day, lastDay)
  }
  return false
}

function makeAppointmentOccurrence(series, occurrenceDate) {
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

function getAppointmentsForDate(appointmentRecords, dateString) {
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
      if (occurrence.date === dateString && !results.some((item) => item.id === occurrence.id)) {
        results.push(occurrence)
      }
    }

    if (isRecurringDate(appointment, dateString)) addOccurrence(dateString)

    Object.entries(appointment.occurrenceOverrides || {}).forEach(([occurrenceDate, override]) => {
      if (override?.date === dateString) addOccurrence(occurrenceDate)
    })
  })

  return results
}

function appointmentDragDescriptor(appointment) {
  return {
    id: appointment.id,
    seriesId: appointment.seriesId || null,
    occurrenceDate: appointment.occurrenceDate || null,
  }
}

function readAppointmentDragDescriptor(dataTransfer) {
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

function updateAppointmentOccurrence(records, descriptor, changes) {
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



function findFirstAvailableChoreSlot(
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


function getScheduledChoreEvents(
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



function addDaysToDateString(dateString, days) {
  const date = new Date(`${dateString}T12:00:00`)
  date.setDate(date.getDate() + days)

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function addMonthsToDateString(dateString, months) {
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

function getNextChoreRecurrenceDate(dateString, repeat, repeatInterval) {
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



const sections = [
  'Home',
  'Planning',
  'Bible & Study',
  'Books & Reading',
  'Journal & Notes',
  'Kitchen',
  'Household',
]

const planningTabs = ['Daily Planner', 'Monthly Calendar', 'Tasks']

const navigationStorageKey = 'my-home-navigation-settings'

function App() {
  function addDiagnostic(message, details = {}) {
    const detailText = Object.keys(details).length
      ? ` — ${JSON.stringify(details)}`
      : ''

    console.debug(`[App Diagnostic] ${message}${detailText}`)
  }

  const [section, setSection] = useState('Home')
  const [planningTab, setPlanningTab] = useState('Daily Planner')

  // Sidebar behavior
  const [sidebarExpanded, setSidebarExpanded] = useState(false)
  const [expandedNavSection, setExpandedNavSection] = useState(null)
  const [isMobile, setIsMobile] = useState(() =>
    window.matchMedia('(max-width: 600px)').matches
  )

  // Saved navigation customization
  const [navigationOrder, setNavigationOrder] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(navigationStorageKey)
      )

      const savedOrder = Array.isArray(saved?.order)
        ? saved.order.filter((item) => sections.includes(item))
        : []

      return [
        ...savedOrder,
        ...sections.filter((item) => !savedOrder.includes(item)),
      ]
    } catch {
      return [...sections]
    }
  })

  const [hiddenNavigationItems, setHiddenNavigationItems] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(navigationStorageKey)
      )

      return Array.isArray(saved?.hidden)
        ? saved.hidden.filter((item) => sections.includes(item))
        : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem(
      navigationStorageKey,
      JSON.stringify({
        order: navigationOrder,
        hidden: hiddenNavigationItems,
      })
    )
  }, [navigationOrder, hiddenNavigationItems])

  useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 600px)')

    function handleScreenSizeChange(event) {
      setIsMobile(event.matches)

      if (event.matches) {
        setSidebarExpanded(false)
      }
    }

    mobileQuery.addEventListener('change', handleScreenSizeChange)

    return () => {
      mobileQuery.removeEventListener('change', handleScreenSizeChange)
    }
  }, [])

  // Keep the sidebar permanently visible on desktop.
  // On phones, it opens and closes as an overlay.
  const sidebarIsOpen = !isMobile || sidebarExpanded

  function moveNavigationItem(draggedItem, targetItem) {
    if (!draggedItem || !targetItem || draggedItem === targetItem) {
      return
    }

    setNavigationOrder((currentOrder) => {
      const updatedOrder = currentOrder.filter(
        (item) => item !== draggedItem
      )

      const targetIndex = updatedOrder.indexOf(targetItem)

      if (targetIndex === -1) return currentOrder

      updatedOrder.splice(targetIndex, 0, draggedItem)

      return updatedOrder
    })
  }

  function toggleNavigationItem(item) {
    setHiddenNavigationItems((currentItems) =>
      currentItems.includes(item)
        ? currentItems.filter((currentItem) => currentItem !== item)
        : [...currentItems, item]
    )
  }

  function resetNavigationSettings() {
    setNavigationOrder([...sections])
    setHiddenNavigationItems([])
    setExpandedNavSection(null)
    setSection('Home')
    setPlanningTab('Daily Planner')
  }
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [calendarDate, setCalendarDate] = useState(new Date())

  // Daily Planner view settings
  const [plannerView, setPlannerView] = useState('day')
  const [plannerViewMenuOpen, setPlannerViewMenuOpen] = useState(false)

  const calendarClickTimeout = useRef(null)
  const calendarTouchDrag = useRef({
    timer: null,
    active: false,
    appointmentId: null,
    seriesId: null,
    occurrenceDate: null,
    targetDate: null
  })

  const [tasks, setTasks] = useState(() => {
    try {
      const savedTasks = localStorage.getItem('my-home-tasks')
      return savedTasks ? JSON.parse(savedTasks) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem('my-home-tasks', JSON.stringify(tasks))
  }, [tasks])

  const [appointments, setAppointments] = useState(() => {
    try {
      const savedAppointments = localStorage.getItem('my-home-appointments')
      const parsedAppointments = savedAppointments ? JSON.parse(savedAppointments) : []
      return Array.isArray(parsedAppointments)
        ? parsedAppointments.map((appointment) => ({
            ...appointment,
            repeat: appointment.repeat || 'Does not repeat',
            repeatInterval: appointment.repeatInterval || null,
          }))
        : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem(
      'my-home-appointments',
      JSON.stringify(appointments)
    )
  }, [appointments])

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
      clearCalendarClickTimeout('new first click replaced an older pending click')

      addDiagnostic('Scheduled single-click navigation', {
        appointmentId: appointment.id,
        delayMilliseconds: 500,
      })

      calendarClickTimeout.current = setTimeout(() => {
        addDiagnostic('Single-click timer FIRED — navigating to Daily Planner', {
          appointmentId: appointment.id,
          appointmentDate: appointment.date,
        })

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
        addDiagnostic('Calendar interaction effect cleanup saw a pending timer', {
          section,
          planningTab,
          selectedDate: selectedDate.toDateString(),
          calendarMonth: calendarDate.toDateString(),
        })

        clearTimeout(calendarClickTimeout.current)
        calendarClickTimeout.current = null
      }
    }
  }, [section, planningTab, calendarDate, selectedDate])

  function openEditAppointment(appointment) {
    addDiagnostic('openEditAppointment was called', {
      appointmentId: appointment?.id,
      title: appointment?.title,
      date: appointment?.date,
      seriesId: appointment?.seriesId || null,
      occurrenceDate: appointment?.occurrenceDate || null,
    })

    clearCalendarClickTimeout('appointment editor opened')

    setEditingAppointment({ ...appointment })
    setEditingAppointmentId(appointment.id)
    setAppointmentTitle(appointment.title || '')
    setAppointmentDate(appointment.date || plannerDate)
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
            const occurrenceOverrides = { ...(series.occurrenceOverrides || {}) }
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
            (appointment) => String(appointment.id) !== String(editingAppointment.id)
          )
        )
      }
      closeAppointmentModal()
    }
  }

  function deleteAppointmentAndFollowing() {
    if (!editingAppointment || !isRecurringAppointment(editingAppointment)) return

    if (window.confirm('Delete this appointment and all following appointments in this series?')) {
      const { seriesId, occurrenceDate } = editingAppointment
      setAppointments((currentAppointments) =>
        currentAppointments.map((series) => {
          if (series.seriesId !== seriesId) return series
          const occurrenceOverrides = Object.fromEntries(
            Object.entries(series.occurrenceOverrides || {}).filter(
              ([date]) => date < occurrenceDate
            )
          )
          return { ...series, untilDate: occurrenceDate, occurrenceOverrides }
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
      const seriesId = `appointment-series-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      setAppointments((currentAppointments) => [
        ...currentAppointments,
        {
          id: seriesId,
          seriesId,
          seriesStartDate: appointmentDetails.date,
          ...appointmentDetails,
          repeat: appointmentRepeat,
          repeatInterval: appointmentRepeat === 'Custom interval'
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
        { id: Date.now(), ...appointmentDetails, repeat: 'Does not repeat', repeatInterval: null },
      ])
    }

    closeAppointmentModal()
  }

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
  const scrollContainer = event.currentTarget.closest('.daily-timeline-scroll')

  if (!descriptor || !timeline || !scrollContainer) return

  const timelineRect = timeline.getBoundingClientRect()
  const pointerMinutes = event.clientY - timelineRect.top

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

  const startTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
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

  const adjustedStartTime = `${String(adjustedHours).padStart(2, '0')}:${String(adjustedRemainder).padStart(2, '0')}`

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

  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [editingTaskId, setEditingTaskId] = useState(null)
  const [taskImportance, setTaskImportance] = useState('Normal')
  const [taskDate, setTaskDate] = useState('')
  const [taskRepeat, setTaskRepeat] = useState('Does not repeat')
  const [taskRepeatInterval, setTaskRepeatInterval] = useState(4)
  const [taskDuration, setTaskDuration] = useState(30)
  const [taskNotes, setTaskNotes] = useState('')
const [choreCategories, setChoreCategories] = useState(() => {
  try {
    const savedCategories = localStorage.getItem('my-home-chore-categories')
    return savedCategories ? JSON.parse(savedCategories) : []
  } catch {
    return []
  }
})

const [choreScheduleSettings, setChoreScheduleSettings] = useState(() => {
  try {
    const savedSettings = JSON.parse(
      localStorage.getItem('my-home-chore-schedule-settings')
    )

    return {
      startTime: savedSettings?.startTime || '08:00',
      endTime: savedSettings?.endTime || '20:00',
    }
  } catch {
    return {
      startTime: '08:00',
      endTime: '20:00',
    }
  }
})

useEffect(() => {
  localStorage.setItem(
    'my-home-chore-schedule-settings',
    JSON.stringify(choreScheduleSettings)
  )
}, [choreScheduleSettings])

useEffect(() => {
  localStorage.setItem(
    'my-home-chore-categories',
    JSON.stringify(choreCategories)
  )
}, [choreCategories])

const [taskClassification, setTaskClassification] = useState('todo')
const [expandedChoreCategory, setExpandedChoreCategory] = useState(null)
const [newChoreCategoryName, setNewChoreCategoryName] = useState('')
const [categoryToDelete, setCategoryToDelete] = useState(null)
const [categoryToRename, setCategoryToRename] = useState(null)
const [renameCategoryName, setRenameCategoryName] = useState('')
const [selectedTaskId, setSelectedTaskId] = useState(null)

function openTaskDetails(task) {
  setSelectedTaskId(task.id)
}

function closeTaskDetails() {
  setSelectedTaskId(null)
}
function openTaskEditor(task) {
  setEditingTaskId(task.id)
  setNewTaskTitle(task.title || '')
  setTaskClassification(
    task.type === 'chore' ? task.categoryId : 'todo'
  )
  setTaskImportance(task.importance || 'Normal')
  setTaskDate(task.date || '')
  setTaskRepeat(task.repeat || 'Does not repeat')
  setTaskRepeatInterval(task.repeatInterval || 4)
  setTaskDuration(task.duration || 30)
  setTaskNotes(task.notes || '')

  setSelectedTaskId(null)
  setTaskModalOpen(true)
}
const selectedTask = tasks.find(
  (task) => task.id === selectedTaskId
)

  const dateLabel = selectedDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  function changeDate(amount) {
    const nextDate = new Date(selectedDate)
    nextDate.setDate(nextDate.getDate() + amount)
    setSelectedDate(nextDate)
  }

  function changePlannerRange(direction) {
    const daysToMove = plannerView === 'week' ? 7 : 1
    changeDate(direction * daysToMove)
  }

  function goToToday() {
    setSelectedDate(new Date())
  }

  function getPlannerDates() {
    const dates = []

    const startDate = new Date(selectedDate)
    startDate.setHours(12, 0, 0, 0)

    if (plannerView === 'week') {
      startDate.setDate(startDate.getDate() - startDate.getDay())
    }

    const numberOfDays =
      plannerView === '3-day' ? 3 :
      plannerView === '5-day' ? 5 :
      plannerView === 'week' ? 7 :
      1

    for (let i = 0; i < numberOfDays; i++) {
      const date = new Date(startDate)
      date.setDate(startDate.getDate() + i)
      dates.push(date)
    }

    return dates
  }
  
  function addChoreCategory() {
    const name = newChoreCategoryName.trim()

    if (!name) return

    const alreadyExists = choreCategories.some(
      (category) => category.name.toLowerCase() === name.toLowerCase()
    )

    if (alreadyExists) {
      alert('A category with that name already exists.')
      return
    }

    const newCategory = {
      id: `chore-${Date.now()}`,
      name,
    }

    setChoreCategories((currentCategories) => [
      ...currentCategories,
      newCategory,
    ])

    setNewChoreCategoryName('')
  }

  function renameChoreCategory() {
    if (!categoryToRename) return

    const trimmedName = renameCategoryName.trim()

    if (!trimmedName) {
      alert('Category names cannot be empty.')
      return
    }

    const alreadyExists = choreCategories.some(
      (item) =>
        item.id !== categoryToRename.id &&
        item.name.toLowerCase() === trimmedName.toLowerCase()
    )

    if (alreadyExists) {
      alert('A category with that name already exists.')
      return
    }

    setChoreCategories((currentCategories) =>
      currentCategories.map((item) =>
        item.id === categoryToRename.id
          ? { ...item, name: trimmedName }
          : item
      )
    )

    setCategoryToRename(null)
    setRenameCategoryName('')
  }

function deleteChoreCategory(keepChores)   {
    if (!categoryToDelete) return

    const categoryId = categoryToDelete.id
    const uncategorizedId = 'uncategorized-chore-category'

    if (keepChores) {
      setChoreCategories((currentCategories) => {
        const alreadyExists = currentCategories.some(
          (category) => category.id === uncategorizedId
        )

        if (alreadyExists) return currentCategories

        return [
          ...currentCategories,
          {
            id: uncategorizedId,
            name: 'Uncategorized Chores',
          },
        ]
      })

      setTasks((currentTasks) =>
        currentTasks.map((task) =>
          task.type === 'chore' && task.categoryId === categoryId
            ? { ...task, categoryId: uncategorizedId }
            : task
        )
      )
    } else {
      setTasks((currentTasks) =>
        currentTasks.filter(
          (task) =>
            !(task.type === 'chore' && task.categoryId === categoryId)
        )
      )
    }

    setChoreCategories((currentCategories) =>
      currentCategories.filter((category) => category.id !== categoryId)
    )

    if (expandedChoreCategory === categoryId) {
      setExpandedChoreCategory(null)
    }

    setCategoryToDelete(null)
  }


function addTask() {
  const title = newTaskTitle.trim()
  if (!title) return

  const defaultDate = `${selectedDate.getFullYear()}-${String(
    selectedDate.getMonth() + 1
  ).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`

  const taskChanges = {
    title,
    type: taskClassification === 'todo' ? 'todo' : 'chore',
    categoryId: taskClassification === 'todo' ? null : taskClassification,
    importance: taskImportance,
    date: taskDate || defaultDate,
    repeat: taskRepeat,
    repeatInterval:
      taskRepeat === 'Custom interval'
        ? Math.max(1, Number(taskRepeatInterval) || 1)
        : null,
    duration: Number(taskDuration) || 30,
    notes: taskNotes,
  }

  if (editingTaskId !== null) {
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === editingTaskId
          ? { ...task, ...taskChanges }
          : task
      )
    )
  } else {
    const newTask = {
      id: Date.now(),
      ...taskChanges,
      completed: false,
    }

    setTasks((currentTasks) => [...currentTasks, newTask])
  }

  setNewTaskTitle('')
  setTaskClassification('todo')
  setTaskImportance('Normal')
  setTaskDate('')
  setTaskRepeat('Does not repeat')
  setTaskRepeatInterval(4)
  setTaskDuration(30)
  setTaskNotes('')
  setEditingTaskId(null)
  setTaskModalOpen(false)
}
  function getTodayDateString() {
    const today = new Date()

    return [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-')
  }

  function startTaskTimer(task) {
    if (task.activeTimer?.startedAt) return

    const startedAt = new Date().toISOString()

    setTasks((currentTasks) =>
      currentTasks.map((item) =>
        item.id === task.id
          ? {
              ...item,
              activeTimer: {
                startedAt,
                date: getTodayDateString(),
              },
            }
          : item
      )
    )
  }

  function finishTaskTimer(task) {
    if (!task.activeTimer?.startedAt) return

    const finishedAt = new Date()
    const startedAt = new Date(task.activeTimer.startedAt)
    const elapsedMilliseconds = Math.max(
      0,
      finishedAt.getTime() - startedAt.getTime()
    )

   const timingRecordId = `${task.id}-${finishedAt.getTime()}`

    const timingRecord = {
      id: timingRecordId,
      date: task.activeTimer.date,
      startedAt: task.activeTimer.startedAt,
      finishedAt: finishedAt.toISOString(),
      durationSeconds: Math.round(elapsedMilliseconds / 1000),
      durationMinutes:
        Math.round((elapsedMilliseconds / 60000) * 10) / 10,
    }

    setTasks((currentTasks) =>
      currentTasks.map((item) => {
        if (item.id !== task.id) return item

        const isRecurring =
          item.repeat && item.repeat !== 'Does not repeat'

        return {
          ...item,
          activeTimer: null,
          timingHistory: [
            ...(item.timingHistory || []),
            timingRecord,
          ],
          completed: isRecurring ? item.completed : true,
          completedDates: isRecurring
            ? Array.from(
                new Set([
                  ...(item.completedDates || []),
                  timingRecord.date,
                ])
              )
            : item.completedDates || [],
        }
      })
    )
  }

  function renderTaskTimerControls(task) {
    const timerIsRunning = Boolean(task.activeTimer?.startedAt)

    return (
      <div className="task-timer-controls">
        {timerIsRunning ? (
          <>
            <span className="task-timer-status">Timer running</span>

            <button
              type="button"
              className="primary-button"
              onClick={() => finishTaskTimer(task)}
            >
              Finish
            </button>
          </>
        ) : (
          <button
            type="button"
            className="secondary-button"
            onClick={() => startTaskTimer(task)}
          >
            Start
          </button>
        )}
      </div>
    )
  }

 const plannerDate = `${selectedDate.getFullYear()}-${String(
  selectedDate.getMonth() + 1
).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`

const scheduledChoresForPlannerDate = getScheduledChoreEvents(
  tasks,
  appointments,
  plannerDate,
  choreScheduleSettings.startTime,
  choreScheduleSettings.endTime
)

const dailyTasksForPlannerDate = [
  ...tasks.filter(
    (task) =>
      task.type !== 'chore' &&
      isTaskDueOnDate(task, plannerDate)
  ),
  ...scheduledChoresForPlannerDate
    .map((chore) =>
      tasks.find(
        (task) => String(task.id) === String(chore.taskId)
      )
    )
    .filter(Boolean),
]

  function isTaskDueOnDate(task, dateString) {
    const startDate = task.date
    if (!startDate) return false

    const difference = dateDifferenceInDays(startDate, dateString)
    if (difference === null || difference < 0) return false

    if (!task.repeat || task.repeat === 'Does not repeat') {
      return startDate === dateString
    }
    if (task.repeat === 'Every day') return true
    if (task.repeat === 'Every week') return difference % 7 === 0
    if (task.repeat === 'Every 2 weeks') return difference % 14 === 0
    if (task.repeat === 'Every month') {
      const start = dateParts(startDate)
      const target = dateParts(dateString)
      const monthsDifference = (target.year - start.year) * 12 + target.month - start.month
      if (monthsDifference < 0) return false
      const lastDay = new Date(target.year, target.month, 0).getDate()
      return target.day === Math.min(start.day, lastDay)
    }
    if (task.repeat === 'Custom interval') {
      return difference % Math.max(1, Number(task.repeatInterval) || 1) === 0
    }
    return false
  }
function getNextTaskDueDate(task) {
  if (!task.date) return '9999-12-31'

  const isRecurring =
    task.repeat && task.repeat !== 'Does not repeat'

  if (!isRecurring) {
    return task.date
  }

  const today = new Date()
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-')

  const startingDate = task.date > todayString
    ? task.date
    : todayString

  for (let i = 0; i <= 3660; i++) {
    const date = new Date(`${startingDate}T12:00:00`)
    date.setDate(date.getDate() + i)

    const dateString = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-')

    const isCompleted = (task.completedDates || []).includes(dateString)

    if (isTaskDueOnDate(task, dateString) && !isCompleted) {
      return dateString
    }
  }

  return '9999-12-31'
}
  function toggleTaskForPlannerDate(task) {
    setTasks((currentTasks) =>
      currentTasks.map((item) => {
        if (item.id !== task.id) return item

        const isRecurring =
          item.repeat && item.repeat !== 'Does not repeat'

        if (!isRecurring) {
          return { ...item, completed: !item.completed }
        }

        const completedDates = item.completedDates || []
        const alreadyCompleted = completedDates.includes(plannerDate)

        return {
          ...item,
          completedDates: alreadyCompleted
            ? completedDates.filter((date) => date !== plannerDate)
            : [...completedDates, plannerDate],
        }
      })
    )
  }

  const dailyTimelineRef = useRef(null)


useEffect(() => {
  if (
    planningTab !== 'Daily Planner' ||
    !dailyTimelineRef.current
  ) {
    return
  }

  const now = new Date()

  const todayDate = `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  const currentMinutes = now.getHours() * 60 + now.getMinutes()

  const scrollPosition =
    plannerDate === todayDate
      ? Math.max(0, currentMinutes - 60)
      : 6 * 60

  dailyTimelineRef.current.scrollTop = scrollPosition
}, [plannerDate, planningTab, plannerView])


  function renderAppointmentModal() {
    return (
      <>
        {appointmentModalOpen && (
          <div className="task-modal-overlay">
            <div className="task-modal">
              <h2>{editingAppointmentId !== null ? 'Edit Appointment' : 'Add Appointment'}</h2>

              <label className="task-form-field">
                Appointment name
                <input
                  type="text"
                  value={appointmentTitle}
                  onChange={(event) => setAppointmentTitle(event.target.value)}
                  placeholder="What is the appointment?"
                />
              </label>

              <label className="task-form-field">
                Date
                <input
                  type="date"
                  value={appointmentDate}
                  onChange={(event) => setAppointmentDate(event.target.value)}
                />
              </label>

              <label className="task-form-field">
                <input
                  type="checkbox"
                  checked={appointmentIsAllDay}
                  onChange={(event) =>
                    setAppointmentIsAllDay(event.target.checked)
                  }
                />
                All-day event
              </label>

              <label className="task-form-field">
                Start time
                <input
                  type="time"
                  value={appointmentStartTime}
                  onChange={(event) =>
                    setAppointmentStartTime(event.target.value)
                  }
                />
              </label>

              <label className="task-form-field">
                Duration (minutes)
                <input
                  type="number"
                  min="5"
                  step="5"
                  value={appointmentDuration}
                  onChange={(event) =>
                    setAppointmentDuration(event.target.value)
                  }
                />
              </label>

              {editingAppointmentId === null && (
                <>
                  <label className="task-form-field">
                    Repeat
                    <select
                      value={appointmentRepeat}
                      onChange={(event) => setAppointmentRepeat(event.target.value)}
                    >
                      <option>Does not repeat</option>
                      <option>Every day</option>
                      <option>Every week</option>
                      <option>Every 2 weeks</option>
                      <option>Every month</option>
                      <option>Custom interval</option>
                    </select>
                  </label>

                  {appointmentRepeat === 'Custom interval' && (
                    <label className="task-form-field">
                      Repeat every (days)
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={appointmentRepeatInterval}
                        onChange={(event) => setAppointmentRepeatInterval(event.target.value)}
                      />
                    </label>
                  )}
                </>
              )}

         <div className="task-modal-actions">
  <button
    type="button"
    className="secondary-button"
    onClick={closeAppointmentModal}
  >
    Cancel
  </button>

  {editingAppointmentId !== null && (
    <button
      type="button"
      className="secondary-button"
      onClick={deleteAppointment}
    >
      Delete appointment
    </button>
  )}

  {editingAppointment && isRecurringAppointment(editingAppointment) && (
    <button
      type="button"
      className="secondary-button"
      onClick={deleteAppointmentAndFollowing}
    >
      Delete this and following
    </button>
  )}

  <button
    type="button"
    className="primary-button"
    onClick={addAppointment}
  >
    {editingAppointmentId !== null ? 'Save changes' : 'Save appointment'}
  </button>
</div>
            </div>
          </div>
        )}
      </>
    )
  }

  function renderContent() {
    if (section === 'Planning') {
      if (planningTab === 'Daily Planner') {
        return (
          <div className="page-content">
            <div className="day-navigation">
              <button
                type="button"
                onClick={() => changePlannerRange(-1)}
              >
                ← Previous
              </button>

              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setPlannerViewMenuOpen((open) => !open)}
                  aria-expanded={plannerViewMenuOpen}
                >
                  View: {
                    plannerView === 'day' ? 'Day' :
                    plannerView === '3-day' ? '3 Days' :
                    plannerView === '5-day' ? '5 Days' :
                    'Week'
                  } ▾
                </button>

                {plannerViewMenuOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      left: 0,
                      zIndex: 100,
                      minWidth: '170px',
                      padding: '6px',
                      background: 'white',
                      border: '1px solid #ddd',
                      borderRadius: '10px',
                      boxShadow: '0 4px 14px rgba(0,0,0,0.12)',
                    }}
                  >
                   <div>
  <button
    type="button"
    onClick={() => {
      goToToday()
      setPlannerViewMenuOpen(false)
    }}
    style={{
      display: 'block',
      width: '100%',
      padding: '9px 12px',
      border: 'none',
      borderRadius: '6px',
      background: 'transparent',
      color: 'inherit',
      textAlign: 'left',
      cursor: 'pointer',
    }}
  >
    Today
  </button>

  <div
    style={{
      height: '1px',
      background: '#ddd',
      margin: '5px 4px',
    }}
  />

  {[
    { label: 'Day view', action: 'day' },
    { label: '3-day view', action: '3-day' },
    { label: '5-day view', action: '5-day' },
    { label: 'Week view', action: 'week' },
  ].map((option) => (
    <button
      key={option.action}
      type="button"
      onClick={() => {
        setPlannerView(option.action)

        if (
          option.action === '3-day' ||
          option.action === '5-day' ||
          option.action === 'week'
        ) {
          goToToday()
        }

        setPlannerViewMenuOpen(false)
      }}
      style={{
        display: 'block',
        width: '100%',
        padding: '9px 12px',
        border: 'none',
        borderRadius: '6px',
        background:
          plannerView === option.action
            ? '#f0eee9'
            : 'transparent',
        color: 'inherit',
        textAlign: 'left',
        cursor: 'pointer',
      }}
    >
      {option.label}
    </button>
  ))}
</div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => changePlannerRange(1)}
              >
                Next →
              </button>
            </div>


<h2>
  {plannerView === 'day'
    ? dateLabel
    : plannerView === 'week'
      ? `Week of ${getPlannerDates()[0].toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })}`
      : `${getPlannerDates()[0].toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
        })} – ${getPlannerDates()[getPlannerDates().length - 1].toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })}`}
</h2>

<div className="daily-planner-header">
  <h3>
    {plannerView === 'day' ? 'Your day, at a glance' : 'Your schedule'}
  </h3>

  <button
    className="primary-button"
    onClick={openNewAppointment}
  >
    + Add appointment
  </button>
</div>

{plannerView === 'day' ? (
  <div className="daily-planner-columns">
    <div className="daily-planner-schedule">
      <section
        className="all-day-events-card"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => handleAllDayDrop(event, plannerDate)}
      >
        <p className="all-day-events-heading">ALL-DAY EVENTS</p>

        {getAppointmentsForDate(appointments, plannerDate).filter(
          (appointment) => appointment.isAllDay
        ).length === 0 ? (
          <p>No all-day events scheduled.</p>
        ) : (
          getAppointmentsForDate(appointments, plannerDate)
            .filter((appointment) => appointment.isAllDay)
            .map((appointment) => (
              <div
                className="all-day-event-item"
                key={appointment.id}
                draggable
                onDragStart={(event) =>
                  handleAppointmentDragStart(event, appointment)
                }
                onDoubleClick={() => openEditAppointment(appointment)}
                title="Drag to the schedule to choose a time, or double-click to edit"
              >
                {appointment.title}
              </div>
            ))
        )}
      </section>

      <section className="daily-timeline-card">
        <h3>Daily schedule</h3>

        <div
          className="daily-timeline-scroll"
          ref={dailyTimelineRef}
        >
          <div className="daily-timeline">
            {Array.from({ length: 24 }, (_, hour) => (
              <div className="daily-timeline-row" key={hour}>
                <span className="daily-timeline-label">
                  {hour === 0
                    ? '12 AM'
                    : hour < 12
                      ? `${hour} AM`
                      : hour === 12
                        ? '12 PM'
                        : `${hour - 12} PM`}
                </span>

                <div className="daily-timeline-slot" />
              </div>
            ))}

            <div
              className="daily-timeline-appointments"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => handleTimelineDrop(event, plannerDate)}
            >
              {getAppointmentsForDate(appointments, plannerDate)
                .filter((appointment) => !appointment.isAllDay)
                .map((appointment) => {
                  const [hours, minutes] = (
                    appointment.startTime || '09:00'
                  )
                    .split(':')
                    .map(Number)

                  const startMinutes = hours * 60 + minutes
                  const duration = Math.max(
                    Number(appointment.duration) || 60,
                    15
                  )

                  return (
                    <div
                      className="timed-appointment"
                      key={appointment.id}
                      draggable
                      onDragStart={(event) =>
                        handleAppointmentDragStart(event, appointment)
                      }
                      onDoubleClick={() => openEditAppointment(appointment)}
                      title="Drag to move, or double-click to edit"
                      style={{
                        top: `${startMinutes}px`,
                        height: `${duration}px`,
                      }}
                    >
                      <strong>{appointment.title}</strong>
                      <span>
                        {appointment.startTime} · {appointment.duration} min
                      </span>
                    </div>
                  )
                })}

{scheduledChoresForPlannerDate.map((chore) => {
  const [hours, minutes] = (chore.startTime || '08:00')
    .split(':')
    .map(Number)

  const startMinutes = hours * 60 + minutes
  const duration = Math.max(
    Number(chore.duration) || 30,
    15
  )

  return (
    <div
      className="timed-appointment chore-occurrence"
      key={chore.id}
      title="Drag to reschedule this chore"
      draggable
      onDragStart={(event) => handleChoreDragStart(event, chore)}
      style={{
        top: `${startMinutes}px`,
        height: `${duration}px`,
        cursor: 'grab',
      }}
    >
      <strong>{chore.title}</strong>
      <span>
        Chore · {chore.startTime} · {chore.duration} min
      </span>
    </div>
  )
})}
            </div>
          </div>
        </div>
      </section>
    </div>

    <section className="daily-tasks-card">
      <h3>Tasks scheduled for this day</h3>

      {dailyTasksForPlannerDate.length === 0 ? (
        <p>No tasks scheduled for this day.</p>
      ) : (
        <div className="daily-task-list">
          {dailyTasksForPlannerDate.map((task) => {
            const isRecurring =
              task.repeat && task.repeat !== 'Does not repeat'

            const isCompleted = isRecurring
              ? (task.completedDates || []).includes(plannerDate)
              : task.completed

            return (
              <label className="daily-task-item" key={task.id}>
                <input
                  type="checkbox"
                  checked={Boolean(isCompleted)}
                  onChange={() => toggleTaskForPlannerDate(task)}
                />

                <span className={isCompleted ? 'task-completed' : ''}>
                  {task.title}
                </span>

                <span className="daily-task-duration">
                  {task.duration} min
                </span>
              </label>
            )
          })}
        </div>
      )}
    </section>
  </div>
) : (
  <div className="multi-day-planner-scroll">
    <div className="multi-day-planner-grid">
      {getPlannerDates().map((date, dateIndex) => {
        const dateString = [
          date.getFullYear(),
          String(date.getMonth() + 1).padStart(2, '0'),
          String(date.getDate()).padStart(2, '0'),
        ].join('-')

        const dayAppointments = getAppointmentsForDate(
          appointments,
          dateString
        )

const dayChores = getScheduledChoreEvents(
  tasks,
  appointments,
  dateString,
  choreScheduleSettings.startTime,
  choreScheduleSettings.endTime
)

        return (
          <div className="multi-day-column" key={dateString}>
            <div className="multi-day-column-header">
              <h3>
                {date.toLocaleDateString('en-US', {
                  weekday: 'long',
                })}
              </h3>
              <p>
                {date.toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </p>
            </div>

            <section
              className="all-day-events-card"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => handleAllDayDrop(event, dateString)}
            >
              <p className="all-day-events-heading">ALL-DAY EVENTS</p>

              {dayAppointments.filter(
                (appointment) => appointment.isAllDay
              ).length === 0 ? (
                <p>No all-day events.</p>
              ) : (
                dayAppointments
                  .filter((appointment) => appointment.isAllDay)
                  .map((appointment) => (
                    <div
                      className="all-day-event-item"
                      key={appointment.id}
                      draggable
                      onDragStart={(event) =>
                        handleAppointmentDragStart(event, appointment)
                      }
                      onDoubleClick={() => openEditAppointment(appointment)}
                      title="Drag to the schedule to choose a time, or double-click to edit"
                    >
                      {appointment.title}
                    </div>
                  ))
              )}
            </section>

            <section className="daily-timeline-card">
              <h3>Daily schedule</h3>

              <div
                className="daily-timeline-scroll"
                ref={dateIndex === 0 ? dailyTimelineRef : null}
              >
                <div className="daily-timeline">
                  {Array.from({ length: 24 }, (_, hour) => (
                    <div className="daily-timeline-row" key={hour}>
                      <span className="daily-timeline-label">
                        {hour === 0
                          ? '12 AM'
                          : hour < 12
                            ? `${hour} AM`
                            : hour === 12
                              ? '12 PM'
                              : `${hour - 12} PM`}
                      </span>

                      <div className="daily-timeline-slot" />
                    </div>
                  ))}

                  <div
                    className="daily-timeline-appointments"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) =>
                      handleTimelineDrop(event, dateString)
                    }
                  >
                    {dayAppointments
                      .filter((appointment) => !appointment.isAllDay)
                      .map((appointment) => {
                        const [hours, minutes] = (
                          appointment.startTime || '09:00'
                        )
                          .split(':')
                          .map(Number)

                        const startMinutes = hours * 60 + minutes
                        const duration = Math.max(
                          Number(appointment.duration) || 60,
                          15
                        )

                        return (
                          <div
                            className="timed-appointment"
                            key={appointment.id}
                            draggable
                            onDragStart={(event) =>
                              handleAppointmentDragStart(event, appointment)
                            }
                            onDoubleClick={() =>
                              openEditAppointment(appointment)
                            }
                            title="Drag to move, or double-click to edit"
                            style={{
                              top: `${startMinutes}px`,
                              height: `${duration}px`,
                            }}
                          >
                            <strong>{appointment.title}</strong>
                            <span>
                              {appointment.startTime} · {appointment.duration} min
                            </span>
                          </div>
                        )
                      })}

{dayChores.map((chore) => {
  const [hours, minutes] = (
    chore.startTime || '08:00'
  )
    .split(':')
    .map(Number)

  const startMinutes = hours * 60 + minutes
  const duration = Math.max(
    Number(chore.duration) || 30,
    15
  )

  return (
    <div
      className="timed-appointment chore-occurrence"
      key={chore.id}
      title="Drag to reschedule this chore"
      draggable={true}
      onDragStart={(event) => handleChoreDragStart(event, chore)}
      style={{
        top: `${startMinutes}px`,
        height: `${duration}px`,
        cursor: 'grab',
      }}
    >
      <strong>{chore.title}</strong>
      <span>
        Chore · {chore.startTime} · {chore.duration} min
      </span>
    </div>
  )
})}
                  </div>
                </div>
              </div>
            </section>
          </div>
        )
      })}
    </div>
  </div>
)}
          </div>
        )
      }

      if (planningTab === 'Monthly Calendar') {
        return (
          <div className="page-content">
            <div className="calendar-header">
              <h2>
                {calendarDate.toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric'
                })}
              </h2>

              <div className="calendar-navigation">
                <button
                  onClick={() =>
                    setCalendarDate(
                      new Date(
                        calendarDate.getFullYear(),
                        calendarDate.getMonth() - 1,
                        1
                      )
                    )
                  }
                >
                  ←
                </button>

                <button onClick={() => setCalendarDate(new Date())}>
                  Today
                </button>

                <button
                  onClick={() =>
                    setCalendarDate(
                      new Date(
                        calendarDate.getFullYear(),
                        calendarDate.getMonth() + 1,
                        1
                      )
                    )
                  }
                >
                  →
                </button>
              </div>
            </div>

            <div className="monthly-calendar">
              <div className="calendar-weekdays">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                  <div key={day}>{day}</div>
                ))}
              </div>

              <div className="calendar-grid">
                {(() => {
                  const year = calendarDate.getFullYear()
                  const month = calendarDate.getMonth()
                  const firstDay = new Date(year, month, 1).getDay()
                  const daysInMonth = new Date(year, month + 1, 0).getDate()

                  return Array.from(
                    { length: firstDay + daysInMonth },
                    (_, index) => {
                      if (index < firstDay) {
                        return (
                          <div
                            className="calendar-day empty"
                            key={`empty-${index}`}
                          />
                        )
                      }

                      const dayNumber = index - firstDay + 1
                      const dayDate = new Date(year, month, dayNumber)

                      const dateString = [
                        year,
                        String(month + 1).padStart(2, '0'),
                        String(dayNumber).padStart(2, '0')
                      ].join('-')

                      const dayAppointments = getAppointmentsForDate(appointments, dateString)

                      const isToday =
                        dayDate.toDateString() === new Date().toDateString()

                      return (
                        <div
                          className={`calendar-day ${isToday ? 'today' : ''}`}
                          data-calendar-date={dateString}
                          key={dateString}
                          onDragOver={(event) => {
                            event.preventDefault()
                            event.dataTransfer.dropEffect = 'move'
                          }}
                          onDrop={(event) => {
                            event.preventDefault()
                            event.stopPropagation()

                            const descriptor = readAppointmentDragDescriptor(event.dataTransfer)

                            setAppointments((currentAppointments) =>
                              updateAppointmentOccurrence(currentAppointments, descriptor, { date: dateString })
                            )
                          }}
                          onClick={() => {
                            addDiagnostic('PARENT calendar-day click fired — navigating to Daily Planner', {
                              date: dateString,
                            })
                            setSelectedDate(dayDate)
                            setPlanningTab('Daily Planner')
                          }}
                        >
                          <span className="calendar-day-number">
                            {dayNumber}
                          </span>

                          <div className="calendar-day-events">
                            {dayAppointments.slice(0, 3).map((appointment) => (
                              <div
                                className={`calendar-event ${appointment.isAllDay ? 'all-day' : ''}`}
                                key={appointment.id}
                                title="Double-click to edit or drag to another day"
                                draggable
                                onClick={(event) => handleCalendarAppointmentClick(event, appointment)}
                                onDoubleClick={(event) => {
                                  addDiagnostic('NATIVE appointment double-click event FIRED', {
                                    appointmentId: appointment.id,
                                    appointmentDate: appointment.date,
                                    target: event.target?.className,
                                  })
                                  event.stopPropagation()
                                  clearCalendarClickTimeout('native double-click event fired')
                                  openEditAppointment(appointment)
                                }}
                                onDragStart={(event) => {
                                  event.stopPropagation()
                                  handleAppointmentDragStart(event, appointment)
                                }}
                                onTouchStart={() => {
                                  const touchState = calendarTouchDrag.current
                                  touchState.timer = setTimeout(() => {
                                    touchState.active = true
                                    touchState.appointmentId = appointment.id
                                    touchState.seriesId = appointment.seriesId || null
                                    touchState.occurrenceDate = appointment.occurrenceDate || null
                                    touchState.targetDate = null
                                  }, 500)
                                }}
                                onTouchMove={(event) => {
                                  const touchState = calendarTouchDrag.current
                                  if (!touchState.active) return
                                  event.preventDefault()
                                  const touch = event.touches[0]
                                  const element = document.elementFromPoint(touch.clientX, touch.clientY)
                                  const day = element?.closest('[data-calendar-date]')
                                  touchState.targetDate = day?.getAttribute('data-calendar-date') || null
                                }}
                                onTouchEnd={() => {
                                  const touchState = calendarTouchDrag.current
                                  clearTimeout(touchState.timer)
                                  if (touchState.active && touchState.targetDate) {
                                    const descriptor = {
                                      id: touchState.appointmentId,
                                      seriesId: touchState.seriesId,
                                      occurrenceDate: touchState.occurrenceDate,
                                    }
                                    setAppointments((currentAppointments) =>
                                      updateAppointmentOccurrence(currentAppointments, descriptor, { date: touchState.targetDate })
                                    )
                                  }
                                  touchState.timer = null
                                  touchState.active = false
                                  touchState.appointmentId = null
                                  touchState.seriesId = null
                                  touchState.occurrenceDate = null
                                  touchState.targetDate = null
                                }}
                                onTouchCancel={() => {
                                  const touchState = calendarTouchDrag.current
                                  clearTimeout(touchState.timer)
                                  touchState.timer = null
                                  touchState.active = false
                                  touchState.appointmentId = null
                                  touchState.seriesId = null
                                  touchState.occurrenceDate = null
                                  touchState.targetDate = null
                                }}
                              >
                                {appointment.title}
                              </div>
                            ))}

                            {dayAppointments.length > 3 && (
                              <span className="calendar-more">
                                +{dayAppointments.length - 3} more
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    }
                  )
                })()}
              </div>
            </div>
          </div>
        )
      }

      return (
        <div className="page-content">
        
<div className="tasks-header">
  <div>
    <h2>Tasks</h2>
    <p>Keep track of what needs to get done.</p>
  </div>

  <button
    className="primary-button"
    onClick={() => {
      setTaskClassification('todo')
      setTaskModalOpen(true)
    }}
  >
    + Add task
  </button>
</div>

<section className="task-section">
  <div className="task-section-heading">
    <div>
      <h3>To-Do List</h3>
      <p>Your individual tasks and reminders.</p>
    </div>
  </div>

  <div className="task-list">
    {tasks.filter((task) => !task.type || task.type === 'todo').length === 0 ? (
      <p className="task-empty-message">Your to-dos will appear here.</p>
    ) : (
      tasks
        .filter((task) => !task.type || task.type === 'todo')
        .map((task) => (
          <div className="task-item" key={task.id}>
            <div className="task-card-main">
              <label className="task-card-title">
                <input
                  type="checkbox"
                  checked={Boolean(task.completed)}
                  onChange={() =>
                    setTasks((currentTasks) =>
                      currentTasks.map((item) =>
                        item.id === task.id
                          ? { ...item, completed: !item.completed }
                          : item
                      )
                    )
                  }
                />
              <span
  className={task.completed ? 'task-completed' : ''}
  onClick={() => openTaskDetails(task)}
  style={{ cursor: 'pointer' }}
  title="Open task details"
>
  {task.title}
</span>
              </label>

              <span className={`task-importance importance-${(
                task.importance || 'Normal'
              ).toLowerCase()}`}>
                {task.importance || 'Normal'}
              </span>

              <div className="task-card-details">
                {task.date && (
                  <span>
                    {new Date(`${task.date}T12:00:00`).toLocaleDateString(
                      'en-US',
                      {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      }
                    )}
                  </span>
                )}

                {task.repeat && task.repeat !== 'Does not repeat' && (
                  <span>
                    {task.repeat === 'Custom interval'
                      ? `Every ${task.repeatInterval || 4} days`
                      : task.repeat}
                  </span>
                )}

                {task.duration && <span>{task.duration} min</span>}
              </div>

              {task.notes && (
                <p className="task-card-notes">{task.notes}</p>
              )}
            </div>

            {renderTaskTimerControls(task)}

            <button
              className="task-delete-button"
              onClick={() =>
                setTasks((currentTasks) =>
                  currentTasks.filter((item) => item.id !== task.id)
                )
              }
              aria-label={`Delete ${task.title}`}
            >
              Delete
            </button>
          </div>
        ))
    )}
  </div>
</section>

<section className="task-section">
<div className="task-section-heading">
  <div>
    <h3>Chore List</h3>
    <p>Organize your recurring household responsibilities.</p>
  </div>
</div>



  <div className="chore-category-creator">
    <input
      type="text"
      value={newChoreCategoryName}
      onChange={(event) => setNewChoreCategoryName(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') addChoreCategory()
      }}
      placeholder="Name a new chore category..."
    />

    <button className="secondary-button" onClick={addChoreCategory}>
      + Add category
    </button>
  </div>

  <div className="chore-category-list">
    {choreCategories.length === 0 ? (
      <p className="task-empty-message">
        Create your first chore category to get started.
      </p>
    ) : (
      choreCategories.map((category) => {
        const categoryTasks = tasks
          .filter(
            (task) =>
              task.type === 'chore' &&
              task.categoryId === category.id
          )
          .sort((a, b) => {
            const dateComparison = getNextTaskDueDate(a).localeCompare(
              getNextTaskDueDate(b)
            )

            return dateComparison || a.title.localeCompare(b.title)
          })

        const isExpanded = expandedChoreCategory === category.id

        return (
          <div className="chore-category" key={category.id}>
            <div className="chore-category-heading">
              <button
                className="chore-category-header"
                onClick={() =>
                  setExpandedChoreCategory(
                    isExpanded ? null : category.id
                  )
                }
                aria-expanded={isExpanded}
              >
                <span className="chore-category-name">
                  <span className="chore-category-arrow">
                    {isExpanded ? '▾' : '▸'}
                  </span>
                  {category.name}
                </span>

                <span className="chore-category-count">
                  {categoryTasks.length}{' '}
                  {categoryTasks.length === 1 ? 'chore' : 'chores'}
                </span>
              </button>

              {category.id !== 'uncategorized-chore-category' && (
                <div className="chore-category-actions">
                  <button
                    className="category-rename-button"
                    onClick={() => {
                      setCategoryToRename(category)
                      setRenameCategoryName(category.name)
                    }}
                  >
                    Rename
                  </button>

                  <button
                    className="category-delete-button"
                    onClick={() => setCategoryToDelete(category)}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>

            {isExpanded && (
              <div className="chore-category-content">
                {categoryTasks.length === 0 ? (
                  <p className="task-empty-message">
                    No chores in this category yet.
                  </p>
                ) : (
                  categoryTasks.map((task) => (
                    <div className="task-item" key={task.id}>
                      <div className="task-card-main">
                        <label className="task-card-title">
                          <input
                            type="checkbox"
                            checked={Boolean(task.completed)}
                            onChange={() =>
                              setTasks((currentTasks) =>
                                currentTasks.map((item) =>
                                  item.id === task.id
                                    ? { ...item, completed: !item.completed }
                                    : item
                                )
                              )
                            }
                          />

                       <span
  className={task.completed ? 'task-completed' : ''}
  onClick={() => openTaskDetails(task)}
  style={{ cursor: 'pointer' }}
  title="Open task details"
>
  {task.title}
</span>
                        </label>

                        <div className="task-card-details">
                          <span>
                            Next due:{' '}
                            {getNextTaskDueDate(task) === '9999-12-31'
                              ? 'No upcoming date'
                              : new Date(
                                  `${getNextTaskDueDate(task)}T12:00:00`
                                ).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                          </span>

                          {task.repeat && task.repeat !== 'Does not repeat' && (
                            <span>
                              {task.repeat === 'Custom interval'
                                ? `Every ${task.repeatInterval || 4} days`
                                : task.repeat}
                            </span>
                          )}

                          {task.duration && <span>{task.duration} min</span>}
                        </div>

                        {task.notes && (
                          <p className="task-card-notes">{task.notes}</p>
                        )}
                      </div>

                      {renderTaskTimerControls(task)}

                      <button
                        className="task-delete-button"
                        onClick={() =>
                          setTasks((currentTasks) =>
                            currentTasks.filter((item) => item.id !== task.id)
                          )
                        }
                        aria-label={`Delete ${task.title}`}
                      >
                        Delete
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )
      })
    )}
  </div>
</section>
{categoryToRename && (
  <div className="task-modal-overlay">
    <div className="task-modal">
      <h2>Rename Category</h2>

      <label className="task-form-field">
        Category name
        <input
          type="text"
          value={renameCategoryName}
          onChange={(event) => setRenameCategoryName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') renameChoreCategory()
          }}
          autoFocus
        />
      </label>

      <div className="task-modal-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            setCategoryToRename(null)
            setRenameCategoryName('')
          }}
        >
          Cancel
        </button>

        <button
          type="button"
          className="primary-button"
          onClick={renameChoreCategory}
        >
          Save changes
        </button>
      </div>
    </div>
  </div>
)}
{categoryToDelete && (
  <div className="task-modal-overlay">
    <div className="task-modal category-delete-modal">
      <h2>Delete Chore Category?</h2>

      <p>
        What would you like to do with the chores in
        {' '}<strong>{categoryToDelete.name}</strong>?
      </p>

      <div className="category-delete-options">
        <button
          className="secondary-button"
          onClick={() => setCategoryToDelete(null)}
        >
          Cancel
        </button>

        <button
          className="secondary-button"
          onClick={() => deleteChoreCategory(true)}
        >
          Keep chores
        </button>

        <button
          className="category-delete-button"
          onClick={() => deleteChoreCategory(false)}
        >
          Delete chores too
        </button>
      </div>
    </div>
  </div>
)}

{selectedTask && (
  <div className="task-modal-overlay">
    <div className="task-modal">
      <h2>{selectedTask.title}</h2>

      <div className="task-card-details">
        <span>
          {selectedTask.type === 'chore' ? 'Chore' : 'To-Do'}
        </span>

        {selectedTask.type === 'chore' && (
          <span>
            Category:{' '}
            {choreCategories.find(
              (category) => category.id === selectedTask.categoryId
            )?.name || 'Uncategorized'}
          </span>
        )}

        <span>Importance: {selectedTask.importance || 'Normal'}</span>

        {selectedTask.date && (
          <span>
            Starting date:{' '}
            {new Date(`${selectedTask.date}T12:00:00`).toLocaleDateString(
              'en-US',
              {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              }
            )}
          </span>
        )}

        {selectedTask.repeat &&
          selectedTask.repeat !== 'Does not repeat' && (
            <span>
              Repeats:{' '}
              {selectedTask.repeat === 'Custom interval'
                ? `Every ${selectedTask.repeatInterval || 4} days`
                : selectedTask.repeat}
            </span>
          )}

        <span>Estimated duration: {selectedTask.duration || 30} minutes</span>
      </div>

      {selectedTask.notes && (
        <div>
          <h3>Notes</h3>
          <p>{selectedTask.notes}</p>
        </div>
      )}

      <div className="task-timing-history">
        <h3>Timing History</h3>

        {!selectedTask.timingHistory ||
        selectedTask.timingHistory.length === 0 ? (
          <p>No timing records yet. Start and finish this task to create one.</p>
        ) : (
          <div className="task-timing-records">
            {[...selectedTask.timingHistory]
              .reverse()
              .map((record) => (
                <div className="task-timing-record" key={record.id}>
                  <strong>
                    {new Date(`${record.date}T12:00:00`).toLocaleDateString(
                      'en-US',
                      {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      }
                    )}
                  </strong>

                  <span>
                    Started:{' '}
                    {new Date(record.startedAt).toLocaleTimeString('en-US', {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>

                  <span>
                    Finished:{' '}
                    {new Date(record.finishedAt).toLocaleTimeString('en-US', {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>

                  <span>
                    Actual time: {record.durationMinutes} minutes
                  </span>
                </div>
              ))}
          </div>
        )}
      </div>
  <div className="task-modal-actions">
  <button
    type="button"
    className="secondary-button"
    onClick={closeTaskDetails}
  >
    Close
  </button>

  <button
    type="button"
    className="primary-button"
    onClick={() => openTaskEditor(selectedTask)}
  >
    Edit task
  </button>
</div>
    </div>
  </div>
)}

{taskModalOpen && (
  <div className="task-modal-overlay">
    <div className="task-modal">
     <h2>{editingTaskId !== null ? 'Edit Task' : 'Create a Task'}</h2>

      <label className="task-form-field">
        Classification
        <select
          value={taskClassification}
          onChange={(event) => setTaskClassification(event.target.value)}
        >
          <option value="todo">To-Do</option>

          {choreCategories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>

      <label className="task-form-field">
        Task name
        <input
          type="text"
          value={newTaskTitle}
          onChange={(event) => setNewTaskTitle(event.target.value)}
          placeholder="What needs to be done?"
        />
      </label>

      <label className="task-form-field">
        Importance
        <select
          value={taskImportance}
          onChange={(event) => setTaskImportance(event.target.value)}
        >
          <option>Low</option>
          <option>Normal</option>
          <option>High</option>
          <option>Urgent</option>
        </select>
      </label>

      <label className="task-form-field">
        Date
        <input
          type="date"
          value={taskDate}
          onChange={(event) => setTaskDate(event.target.value)}
        />
      </label>

      <label className="task-form-field">
        Repeat
        <select
          value={taskRepeat}
          onChange={(event) => setTaskRepeat(event.target.value)}
        >
          <option>Does not repeat</option>
          <option>Every day</option>
          <option>Every week</option>
          <option>Every 2 weeks</option>
          <option>Every month</option>
          <option>Custom interval</option>
        </select>
      </label>

      {taskRepeat === 'Custom interval' && (
        <label className="task-form-field">
          Repeat every (days)
          <input
            type="number"
            min="1"
            step="1"
            value={taskRepeatInterval}
            onChange={(event) => setTaskRepeatInterval(event.target.value)}
          />
          <span className="task-field-hint">
            For example, 4 means the task repeats every 4 days.
          </span>
        </label>
      )}

      <label className="task-form-field">
        Duration (minutes)
        <input
          type="number"
          min="5"
          step="5"
          value={taskDuration}
          onChange={(event) => setTaskDuration(event.target.value)}
        />
      </label>

      <label className="task-form-field">
        Notes
        <textarea
          value={taskNotes}
          onChange={(event) => setTaskNotes(event.target.value)}
          placeholder="Optional details..."
        />
      </label>

      <div className="task-modal-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            setTaskModalOpen(false)
            setEditingTaskId(null)
            setNewTaskTitle('')
            setTaskClassification('todo')
            setTaskImportance('Normal')
            setTaskDate('')
            setTaskRepeat('Does not repeat')
            setTaskRepeatInterval(4)
            setTaskDuration(30)
            setTaskNotes('')
          }}
        >
          Cancel
        </button>

        <button
          type="button"
          className="primary-button"
          onClick={addTask}
        >
          {editingTaskId !== null ? 'Save changes' : 'Save task'}
        </button>
      </div>
    </div>
  </div>
)}

        </div>
      )
    }

    if (section === 'Home') {
      return (
        <div className="page-content home-dashboard">
          <section
            className="home-verse home-clickable-card"
            onClick={() => setSection('Bible & Study')}
          >
            <p className="eyebrow">DAILY SCRIPTURE</p>
            <h2>Be still, and know that I am God.</h2>
            <p>Psalm 46:10 KJV</p>
          </section>

          <section className="home-overview">
            <h2>Today's Overview</h2>

            <div className="home-overview-grid">
              <div className="home-overview-card">
                <h3>Important To-Dos</h3>
                <p>Your important tasks will appear here.</p>
                <p
                  className="home-card-link"
                  onClick={() => {
                    setSection('Planning')
                    setPlanningTab('Tasks')
                  }}
                >
                  View all tasks →
                </p>
              </div>

              <div
                className="home-overview-card home-clickable-card"
                onClick={() => {
                  setSection('Planning')
                  setPlanningTab('Daily Planner')
                }}
              >
                <h3>Appointments</h3>
                <p>Your upcoming appointments will appear here.</p>
              </div>
            </div>
          </section>

          <section className="home-mini-planner">
            <h2>Today's Schedule</h2>
            <p className="home-planner-description">
              See your available time at a glance.
            </p>

            <div className="mini-timeline">
              {Array.from({ length: 16 }, (_, index) => {
                const hour = index + 6

                return (
                  <div className="mini-time-row" key={hour}>
                    <span className="mini-time-label">
                      {hour === 12
                        ? '12 PM'
                        : hour > 12
                          ? `${hour - 12} PM`
                          : `${hour} AM`}
                    </span>

                    <div
                      className="mini-time-slot available"
                      onClick={() => {
                        setSection('Planning')
                        setPlanningTab('Daily Planner')
                      }}
                    />
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      )
    }

    if (section === 'Settings') {
      const visibleNavigationItems = navigationOrder.filter(
        (item) => !hiddenNavigationItems.includes(item)
      )

      const hiddenItems = navigationOrder.filter(
        (item) => hiddenNavigationItems.includes(item)
      )

      return (
        <div className="page-content settings-page">
          <div className="settings-intro">
            <h2>Settings</h2>
            <p>
              Customize your workspace and manage how your home app works.
            </p>
          </div>

          <section className="settings-card">
            <div className="settings-card-heading">
              <div>
                <h3>Navigation & Layout</h3>
                <p>
                  Organize the sections in your sidebar and hide anything
                  you aren't currently using.
                </p>
              </div>
            </div>

            <h4 className="settings-subheading">
              Your sidebar sections
            </h4>

            <p className="settings-help">
              Drag sections to change their order. Settings will always
              remain at the bottom of your sidebar.
            </p>

            <div className="settings-navigation-list">
              {visibleNavigationItems.map((item) => (
                <div
                  className="settings-navigation-item"
                  key={item}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData('text/plain', item)
                    event.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault()
                    const draggedItem =
                      event.dataTransfer.getData('text/plain')

                    moveNavigationItem(draggedItem, item)
                  }}
                >
                  <span className="navigation-drag-handle">⠿</span>

                  <span className="settings-navigation-name">
                    {item}
                  </span>

                  <button
                    type="button"
                    className="settings-small-button"
                    onClick={() => toggleNavigationItem(item)}
                  >
                    Hide
                  </button>
                </div>
              ))}
            </div>

            <h4 className="settings-subheading">
              Hidden sections
            </h4>

            {hiddenItems.length === 0 ? (
              <p className="settings-help">
                You don't have any hidden sections.
              </p>
            ) : (
              <div className="settings-hidden-list">
                {hiddenItems.map((item) => (
                  <div className="settings-hidden-item" key={item}>
                    <span>{item}</span>

                    <button
                      type="button"
                      className="settings-small-button"
                      onClick={() => toggleNavigationItem(item)}
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="settings-card-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={resetNavigationSettings}
              >
                Reset to default
              </button>
            </div>
          </section>

          <section className="settings-card">
            <div className="settings-card-heading">
              <div>
                <h3>Chore Scheduling</h3>
                <p>
                  Choose the hours during which the app can automatically
                  schedule household chores.
                </p>
              </div>
            </div>

            <div className="chore-schedule-settings">
              <div className="chore-schedule-time-fields">
                <label className="task-form-field">
                  Start time
                  <input
                    type="time"
                    value={choreScheduleSettings.startTime}
                    onChange={(event) =>
                      setChoreScheduleSettings((current) => ({
                        ...current,
                        startTime: event.target.value,
                      }))
                    }
                  />
                </label>

                <label className="task-form-field">
                  End time
                  <input
                    type="time"
                    value={choreScheduleSettings.endTime}
                    onChange={(event) =>
                      setChoreScheduleSettings((current) => ({
                        ...current,
                        endTime: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              {choreScheduleSettings.endTime <=
                choreScheduleSettings.startTime && (
                <p className="task-field-hint settings-error">
                  End time must be later than start time.
                </p>
              )}

              <p className="task-field-hint">
                Your settings save automatically.
              </p>
            </div>
          </section>
        </div>
      )
    }

    return (
      <div className="page-content">
        <h2>{section}</h2>
        <p>This section will be built as part of your app.</p>
      </div>
    )
  }

  return (
    <div className={`app-layout ${sidebarIsOpen ? 'sidebar-visible' : 'sidebar-hidden'}`}>
      {!sidebarIsOpen && (
        <button
          type="button"
          className="sidebar-menu-button"
          onClick={() => setSidebarExpanded(true)}
          aria-label="Open navigation menu"
          aria-expanded="false"
        >
          ☰
        </button>
      )}

      <aside className={`sidebar ${sidebarIsOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        {isMobile && sidebarIsOpen && (
          <button
            type="button"
            className="sidebar-close-button"
            onClick={() => setSidebarExpanded(false)}
            aria-label="Close navigation menu"
          >
            ×
          </button>
        )}

        <div className="app-brand">
          <h1>My Home</h1>
          <p>Everything in one place</p>
        </div>

        <nav className="main-navigation">
          {navigationOrder
            .filter((item) => !hiddenNavigationItems.includes(item))
            .map((item) => {
              const isPlanning = item === 'Planning'
              const isExpanded =
                isPlanning && expandedNavSection === 'Planning'

              return (
                <div className="navigation-group" key={item}>
                  <button
                    type="button"
                    className={
                      section === item
                        ? 'nav-item active'
                        : 'nav-item'
                    }
                    onClick={() => {
                      if (isPlanning) {
                        setSection('Planning')
                        setExpandedNavSection((current) =>
                          current === 'Planning' ? null : 'Planning'
                        )
                      } else {
                        setSection(item)
                        setExpandedNavSection(null)
                      }

                      if (isMobile) {
                        setSidebarExpanded(false)
                      }
                    }}
                    aria-expanded={isPlanning ? isExpanded : undefined}
                  >
                    <span>{item}</span>

                    {isPlanning && (
                      <span className="navigation-chevron">
                        {isExpanded ? '▾' : '▸'}
                      </span>
                    )}
                  </button>

                  {isPlanning && isExpanded && (
                    <div className="navigation-submenu">
                      {planningTabs.map((tab) => (
                        <button
                          type="button"
                          key={tab}
                          className={
                            section === 'Planning' && planningTab === tab
                              ? 'navigation-subitem active'
                              : 'navigation-subitem'
                          }
                          onClick={() => {
                            setSection('Planning')
                            setPlanningTab(tab)

                            if (isMobile) {
                              setSidebarExpanded(false)
                            }
                          }}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
        </nav>

        <div className="sidebar-bottom">
          <button
            type="button"
            className={
              section === 'Settings'
                ? 'nav-item settings-nav-item active'
                : 'nav-item settings-nav-item'
            }
            onClick={() => {
              setSection('Settings')
              setExpandedNavSection(null)

              if (isMobile) {
                setSidebarExpanded(false)
              }
            }}
          >
            Settings
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="top-header">
          <div>
            <p className="eyebrow">YOUR PERSONAL DASHBOARD</p>
            <h1>{section}</h1>
          </div>
        </header>



        {renderContent()}
        {renderAppointmentModal()}
      </main>
    </div>
  )
}

export default App;
