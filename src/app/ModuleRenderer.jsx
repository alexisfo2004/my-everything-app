import { useState } from 'react'
import HomeView from '../modules/home/components/HomeView'
import SettingsView from '../modules/settings/components/SettingsView'
import PlanningModule from '../modules/planning/PlanningModule'
import HouseholdModule from '../modules/household/HouseholdModule'

function ModuleRenderer({
  section, planningTab, setPlanningTab, setSection,
  navigationOrder, hiddenNavigationItems, moveNavigationItem,
  toggleNavigationItem, resetNavigationSettings,
  choreScheduleSettings, setChoreScheduleSettings,
}) {
  const [homeTaskData, setHomeTaskData] = useState({
    tasks: [],
    toggleTaskForPlannerDate: null,
  })

  return (
    <>
      {/* Keep Planning mounted so its state survives navigation. */}
      <div
        style={{
          display: section === 'Planning' ? 'block' : 'none',
        }}
      >
       <PlanningModule
  section={section}
  planningTab={planningTab}
  setPlanningTab={setPlanningTab}
  choreScheduleSettings={choreScheduleSettings}
  onTasksUpdate={setHomeTaskData}
/>
      </div>

    {section === 'Home' && (
  <HomeView
    setSection={setSection}
    setPlanningTab={setPlanningTab}
    tasks={homeTaskData.tasks}
    toggleTaskForPlannerDate={homeTaskData.toggleTaskForPlannerDate}
  />
)}

      {section === 'Settings' && (
        <SettingsView
          navigationOrder={navigationOrder}
          hiddenNavigationItems={hiddenNavigationItems}
          moveNavigationItem={moveNavigationItem}
          toggleNavigationItem={toggleNavigationItem}
          resetNavigationSettings={resetNavigationSettings}
          choreScheduleSettings={choreScheduleSettings}
          setChoreScheduleSettings={setChoreScheduleSettings}
        />
      )}

      {section === 'Household' && <HouseholdModule />}

      {section !== 'Planning' &&
        section !== 'Home' &&
        section !== 'Settings' &&
        section !== 'Household' && (
          <div className="page-content">
            <h2>{section}</h2>
            <p>This section will be built as part of your app.</p>
          </div>
        )}
    </>
  )
}

export default ModuleRenderer