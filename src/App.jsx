
import './App.css'

import Sidebar from './app/navigation/navigation/Sidebar'
import AppLayout from './app/layout/AppLayout'
import useNavigation from './app/navigation/useNavigation'
import ModuleRenderer from './app/ModuleRenderer'
import useChoreScheduleSettings from './shared/hooks/useChoreScheduleSettings'


function App() {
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
    choreScheduleSettings,
    setChoreScheduleSettings,
  } = useChoreScheduleSettings()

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
      <ModuleRenderer
        section={section}
        planningTab={planningTab}
        setPlanningTab={setPlanningTab}
        setSection={setSection}
        navigationOrder={navigationOrder}
        hiddenNavigationItems={hiddenNavigationItems}
        moveNavigationItem={moveNavigationItem}
        toggleNavigationItem={toggleNavigationItem}
        resetNavigationSettings={resetNavigationSettings}
        choreScheduleSettings={choreScheduleSettings}
        setChoreScheduleSettings={setChoreScheduleSettings}
      />
    </AppLayout>
  )
}

export default App
