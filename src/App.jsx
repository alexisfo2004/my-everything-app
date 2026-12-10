
import './App.css'

import DailyPlanner from './modules/planning/components/DailyPlanner'
import MonthlyCalendar from './modules/planning/components/MonthlyCalendar'
import AppointmentModal from './modules/planning/components/AppointmentModal'
import TasksView from './modules/planning/components/TasksView'
import useTasks from './modules/planning/hooks/useTasks'
import useAppointments from './modules/planning/hooks/useAppointments'
import useCalendarClick from './modules/planning/hooks/useCalendarClick'
import useCalendarDrag from './modules/planning/hooks/useCalendarDrag'
import usePlannerNavigation from './modules/planning/hooks/usePlannerNavigation'
import HomeView from './modules/home/components/HomeView'
import SettingsView from './modules/settings/components/SettingsView'
import Sidebar from './app/navigation/navigation/Sidebar'
import AppLayout from './app/navigation/layout/AppLayout'
import useNavigation from './app/navigation/useNavigation'










function App() {
  function addDiagnostic(message, details = {}) {
    const detailText = Object.keys(details).length
      ? ` — ${JSON.stringify(details)}`
      : ''

    console.debug(`[App Diagnostic] ${message}${detailText}`)
  }

const {
  section,
  setSection,
  planningTab,
  setPlanningTab,
  setSidebarExpanded,
  expandedNavSection,
  setExpandedNavSection,
  isMobile,
  sidebarIsOpen,
  navigationOrder,
  hiddenNavigationItems,
  moveNavigationItem,
  toggleNavigationItem,
  resetNavigationSettings,
} = useNavigation()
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

  // Daily Planner view settings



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
    choreScheduleSettings,
    setChoreScheduleSettings,
    plannerDate,
    scheduledChoresForPlannerDate,
    dailyTasksForPlannerDate,
    toggleTaskForPlannerDate,
  } = useTasks({ selectedDate, appointments })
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


    function renderContent() {
    if (section === 'Planning') {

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

if (section === 'Home') {
  return (
    <HomeView
      setSection={setSection}
      setPlanningTab={setPlanningTab}
    />
  )
}


if (section === 'Settings') {
  return (
    <SettingsView
      navigationOrder={navigationOrder}
      hiddenNavigationItems={hiddenNavigationItems}
      moveNavigationItem={moveNavigationItem}
      toggleNavigationItem={toggleNavigationItem}
      resetNavigationSettings={resetNavigationSettings}
      choreScheduleSettings={choreScheduleSettings}
      setChoreScheduleSettings={setChoreScheduleSettings}
    />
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
  <AppLayout
    section={section}
    sidebar={
      <Sidebar
        sidebarIsOpen={sidebarIsOpen}
        isMobile={isMobile}
        setSidebarExpanded={setSidebarExpanded}
        section={section}
        setSection={setSection}
        expandedNavSection={expandedNavSection}
        setExpandedNavSection={setExpandedNavSection}
        navigationOrder={navigationOrder}
        hiddenNavigationItems={hiddenNavigationItems}
        planningTab={planningTab}
        setPlanningTab={setPlanningTab}
      />
    }
  >
    {renderContent()}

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
  </AppLayout>
  )
}

export default App
