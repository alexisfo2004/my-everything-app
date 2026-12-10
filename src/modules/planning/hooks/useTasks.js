
import { useEffect, useState } from 'react'

import {
  STORAGE_KEYS,
  readLocalStorage,
  writeLocalStorage,
} from '../../../data/storage/localStorage'

import { getScheduledChoreEvents } from '../utils/choreScheduling'

import {
  getTodayDateString,
  isTaskDueOnDate,
} from '../utils/taskUtils'

export default function useTasks({ selectedDate, appointments }) {
  // Task storage
  const [tasks, setTasks] = useState(() =>
    readLocalStorage(STORAGE_KEYS.tasks, [])
  )

  useEffect(() => {
    writeLocalStorage(STORAGE_KEYS.tasks, tasks)
  }, [tasks])

  // Task form
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [editingTaskId, setEditingTaskId] = useState(null)
  const [taskImportance, setTaskImportance] = useState('Normal')
  const [taskDate, setTaskDate] = useState('')
  const [taskRepeat, setTaskRepeat] = useState('Does not repeat')
  const [taskRepeatInterval, setTaskRepeatInterval] = useState(4)
  const [taskDuration, setTaskDuration] = useState(30)
  const [taskNotes, setTaskNotes] = useState('')
  const [taskClassification, setTaskClassification] = useState('todo')

  // Chore categories
  const [choreCategories, setChoreCategories] = useState(() =>
    readLocalStorage(STORAGE_KEYS.choreCategories, [])
  )

  const [expandedChoreCategory, setExpandedChoreCategory] = useState(null)
  const [newChoreCategoryName, setNewChoreCategoryName] = useState('')
  const [categoryToDelete, setCategoryToDelete] = useState(null)
  const [categoryToRename, setCategoryToRename] = useState(null)
  const [renameCategoryName, setRenameCategoryName] = useState('')

  const [selectedTaskId, setSelectedTaskId] = useState(null)

  // Chore scheduling preferences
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

  useEffect(() => {
    writeLocalStorage(STORAGE_KEYS.choreCategories, choreCategories)
  }, [choreCategories])

  // Selected date in the format used by task and appointment scheduling
  const plannerDate = `${selectedDate.getFullYear()}-${String(
    selectedDate.getMonth() + 1
  ).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`

  // Chores automatically scheduled for the selected planner date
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

  // Task details and editing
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

  // Chore category management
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

  function deleteChoreCategory(keepChores) {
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

  // Create or update a task or chore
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

  // Task timers and timing history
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

  // Complete or uncomplete a task on the selected planner date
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

  return {
    tasks,
    setTasks,

    newTaskTitle,
    setNewTaskTitle,
    taskModalOpen,
    setTaskModalOpen,
    editingTaskId,
    setEditingTaskId,
    taskImportance,
    setTaskImportance,
    taskDate,
    setTaskDate,
    taskRepeat,
    setTaskRepeat,
    taskRepeatInterval,
    setTaskRepeatInterval,
    taskDuration,
    setTaskDuration,
    taskNotes,
    setTaskNotes,
    taskClassification,
    setTaskClassification,

    choreCategories,
    newChoreCategoryName,
    setNewChoreCategoryName,
    addChoreCategory,
    expandedChoreCategory,
    setExpandedChoreCategory,
    categoryToDelete,
    setCategoryToDelete,
    categoryToRename,
    setCategoryToRename,
    renameCategoryName,
    setRenameCategoryName,
    renameChoreCategory,
    deleteChoreCategory,

    selectedTask,
    openTaskDetails,
    closeTaskDetails,
    openTaskEditor,

    addTask,
    startTaskTimer,
    finishTaskTimer,

    choreScheduleSettings,
    setChoreScheduleSettings,

    plannerDate,
    scheduledChoresForPlannerDate,
    dailyTasksForPlannerDate,
    toggleTaskForPlannerDate,
  }
}
