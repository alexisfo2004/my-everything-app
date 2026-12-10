
import {
  dateParts,
  dateDifferenceInDays,
} from './appointmentUtils'

export function getTodayDateString() {
  const today = new Date()

  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-')
}

export function isTaskDueOnDate(task, dateString) {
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
    const monthsDifference =
      (target.year - start.year) * 12 + target.month - start.month

    if (monthsDifference < 0) return false

    const lastDay = new Date(target.year, target.month, 0).getDate()

    return target.day === Math.min(start.day, lastDay)
  }

  if (task.repeat === 'Custom interval') {
    return difference % Math.max(1, Number(task.repeatInterval) || 1) === 0
  }

  return false
}

export function getNextTaskDueDate(task) {
  if (!task.date) return '9999-12-31'

  const isRecurring =
    task.repeat && task.repeat !== 'Does not repeat'

  if (!isRecurring) {
    return task.date
  }

  const todayString = getTodayDateString()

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
