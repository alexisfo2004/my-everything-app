
import HomeView from '../modules/home/components/HomeView'
import SettingsView from '../modules/settings/components/SettingsView'

function ModuleRenderer({
  section,
  planningContent,
  setSection,
  setPlanningTab,
  navigationOrder,
  hiddenNavigationItems,
  moveNavigationItem,
  toggleNavigationItem,
  resetNavigationSettings,
  choreScheduleSettings,
  setChoreScheduleSettings,
}) {
  if (section === 'Planning') {
    return planningContent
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

export default ModuleRenderer
