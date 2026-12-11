import HomeView from '../modules/home/components/HomeView'
import SettingsView from '../modules/settings/components/SettingsView'
import PlanningModule from '../modules/planning/PlanningModule'

function ModuleRenderer({
  section,
  planningTab,
  setPlanningTab,
  setSection,
  navigationOrder,
  hiddenNavigationItems,
  moveNavigationItem,
  toggleNavigationItem,
  resetNavigationSettings,
  choreScheduleSettings,
  setChoreScheduleSettings,
}) {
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
        />
      </div>

      {section === 'Home' && (
        <HomeView
          setSection={setSection}
          setPlanningTab={setPlanningTab}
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

      {section !== 'Planning' &&
        section !== 'Home' &&
        section !== 'Settings' && (
          <div className="page-content">
            <h2>{section}</h2>
            <p>This section will be built as part of your app.</p>
          </div>
        )}
    </>
  )
}

export default ModuleRenderer