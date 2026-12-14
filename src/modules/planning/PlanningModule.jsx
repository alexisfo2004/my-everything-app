import { useEffect } from 'react'
import DailyPlanner from './components/DailyPlanner'
import MonthlyCalendar from './components/MonthlyCalendar'
import AppointmentModal from './components/AppointmentModal'
import TasksView from './components/TasksView'

import useTasks from './hooks/useTasks'
import useAppointments from './hooks/useAppointments'
import useCalendarClick from './hooks/useCalendarClick'
import useCalendarDrag from './hooks/useCalendarDrag'
import usePlannerNavigation from './hooks/usePlannerNavigation'

export default function PlanningModule({
  section,
  planningTab,
  setPlanningTab,
  choreScheduleSettings,
  onTasksUpdate,
}) {
  function addDiagnostic(message, details = {}) {
    const detailText = Object.keys(details).length
      ? ` — ${JSON.stringify(details)}`
      : ''

    console.debug(`[Planning Diagnostic] ${message}${detailText}`)
  }

  const {
    selectedDate,
    setSelectedDate,
    calendarDate,
    setCalendarDate,
    plannerView,
    setPlannerView,
    plannerViewMenuOpen,
    setPlannerViewMenuOpen,
    dateLabel,
    changePlannerRange,
    goToToday,
    getPlannerDates,
  } = usePlannerNavigation()

  const {
    clearCalendarClickTimeout,
    handleCalendarAppointmentClick,
  } = useCalendarClick({
    setSelectedDate,
    setPlanningTab,
    addDiagnostic,
    section,
    planningTab,
    calendarDate,
    selectedDate,
  })

  const {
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
  } = useAppointments({
    selectedDate,
    beforeOpenAppointmentEditor: () =>
      clearCalendarClickTimeout('appointment editor opened'),
  })

  const {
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
    plannerDate,
    scheduledChoresForPlannerDate,
    dailyTasksForPlannerDate,
    toggleTaskForPlannerDate,
  } = useTasks({
    selectedDate,
    appointments,
    choreScheduleSettings,
  })
    useEffect(() => {
    if (onTasksUpdate) {
      onTasksUpdate({
        tasks,
        toggleTaskForPlannerDate,
      })
    }
  }, [tasks, toggleTaskForPlannerDate, onTasksUpdate])

  const {
    handleAppointmentDragStart,
    handleChoreDragStart,
    handleTimelineDrop,
    handleAllDayDrop,
  } = useCalendarDrag({
    appointments,
    setAppointments,
    setTasks,
    plannerDate,
  })

  function renderPlanningContent() {
    if (planningTab === 'Daily Planner') {
      return (
        <DailyPlanner
          plannerDate={plannerDate}
          plannerView={plannerView}
          setPlannerView={setPlannerView}
          plannerViewMenuOpen={plannerViewMenuOpen}
          setPlannerViewMenuOpen={setPlannerViewMenuOpen}
          dateLabel={dateLabel}
          getPlannerDates={getPlannerDates}
          changePlannerRange={changePlannerRange}
          goToToday={goToToday}
          openNewAppointment={openNewAppointment}
          appointments={appointments}
          tasks={tasks}
          choreScheduleSettings={choreScheduleSettings}
          scheduledChoresForPlannerDate={scheduledChoresForPlannerDate}
          dailyTasksForPlannerDate={dailyTasksForPlannerDate}
          toggleTaskForPlannerDate={toggleTaskForPlannerDate}
          handleAllDayDrop={handleAllDayDrop}
          handleAppointmentDragStart={handleAppointmentDragStart}
          handleTimelineDrop={handleTimelineDrop}
          handleChoreDragStart={handleChoreDragStart}
          openEditAppointment={openEditAppointment}
        />
      )
    }

    if (planningTab === 'Monthly Calendar') {
      return (
        <MonthlyCalendar
          calendarDate={calendarDate}
          setCalendarDate={setCalendarDate}
          appointments={appointments}
          setAppointments={setAppointments}
          setSelectedDate={setSelectedDate}
          setPlanningTab={setPlanningTab}
          addDiagnostic={addDiagnostic}
          handleCalendarAppointmentClick={handleCalendarAppointmentClick}
          clearCalendarClickTimeout={clearCalendarClickTimeout}
          openEditAppointment={openEditAppointment}
          handleAppointmentDragStart={handleAppointmentDragStart}
        />
      )
    }

    return (
      <TasksView
        tasks={tasks}
        setTasks={setTasks}
        newTaskTitle={newTaskTitle}
        setNewTaskTitle={setNewTaskTitle}
        taskModalOpen={taskModalOpen}
        setTaskModalOpen={setTaskModalOpen}
        editingTaskId={editingTaskId}
        setEditingTaskId={setEditingTaskId}
        taskImportance={taskImportance}
        setTaskImportance={setTaskImportance}
        taskDate={taskDate}
        setTaskDate={setTaskDate}
        taskRepeat={taskRepeat}
        setTaskRepeat={setTaskRepeat}
        taskRepeatInterval={taskRepeatInterval}
        setTaskRepeatInterval={setTaskRepeatInterval}
        taskDuration={taskDuration}
        setTaskDuration={setTaskDuration}
        taskNotes={taskNotes}
        setTaskNotes={setTaskNotes}
        choreCategories={choreCategories}
        newChoreCategoryName={newChoreCategoryName}
        setNewChoreCategoryName={setNewChoreCategoryName}
        addChoreCategory={addChoreCategory}
        expandedChoreCategory={expandedChoreCategory}
        setExpandedChoreCategory={setExpandedChoreCategory}
        categoryToDelete={categoryToDelete}
        setCategoryToDelete={setCategoryToDelete}
        categoryToRename={categoryToRename}
        setCategoryToRename={setCategoryToRename}
        renameCategoryName={renameCategoryName}
        setRenameCategoryName={setRenameCategoryName}
        renameChoreCategory={renameChoreCategory}
        deleteChoreCategory={deleteChoreCategory}
        taskClassification={taskClassification}
        setTaskClassification={setTaskClassification}
        openTaskDetails={openTaskDetails}
        closeTaskDetails={closeTaskDetails}
        openTaskEditor={openTaskEditor}
        selectedTask={selectedTask}
        addTask={addTask}
        startTaskTimer={startTaskTimer}
        finishTaskTimer={finishTaskTimer}
      />
    )
  }

  return (
    <>
      {renderPlanningContent()}

      <AppointmentModal
        appointmentModalOpen={appointmentModalOpen}
        editingAppointmentId={editingAppointmentId}
        editingAppointment={editingAppointment}
        appointmentTitle={appointmentTitle}
        setAppointmentTitle={setAppointmentTitle}
        appointmentDate={appointmentDate}
        setAppointmentDate={setAppointmentDate}
        appointmentIsAllDay={appointmentIsAllDay}
        setAppointmentIsAllDay={setAppointmentIsAllDay}
        appointmentStartTime={appointmentStartTime}
        setAppointmentStartTime={setAppointmentStartTime}
        appointmentDuration={appointmentDuration}
        setAppointmentDuration={setAppointmentDuration}
        appointmentRepeat={appointmentRepeat}
        setAppointmentRepeat={setAppointmentRepeat}
        appointmentRepeatInterval={appointmentRepeatInterval}
        setAppointmentRepeatInterval={setAppointmentRepeatInterval}
        closeAppointmentModal={closeAppointmentModal}
        deleteAppointment={deleteAppointment}
        deleteAppointmentAndFollowing={deleteAppointmentAndFollowing}
        addAppointment={addAppointment}
      />
    </>
  )
}
