
import { useState } from 'react'

export default function usePlannerNavigation() {
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [calendarDate, setCalendarDate] = useState(new Date())

  const [plannerView, setPlannerView] = useState('day')
  const [plannerViewMenuOpen, setPlannerViewMenuOpen] = useState(false)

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

  return {
    selectedDate,
    setSelectedDate,
    calendarDate,
    setCalendarDate,
    plannerView,
    setPlannerView,
    plannerViewMenuOpen,
    setPlannerViewMenuOpen,
    dateLabel,
    changeDate,
    changePlannerRange,
    goToToday,
    getPlannerDates,
  }
}
