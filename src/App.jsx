
import './App.css'
import useAuth from './shared/contexts/useAuth.js'
import ResetPasswordScreen from './modules/auth/ResetPasswordScreen'
import JoinHouseholdScreen from './modules/household/JoinHouseholdScreen'

import AuthScreen from './modules/auth/AuthScreen'
import Sidebar from './app/navigation/navigation/Sidebar'
import AppLayout from './app/layout/AppLayout'
import useNavigation from './app/navigation/useNavigation'
import ModuleRenderer from './app/ModuleRenderer'
import useChoreScheduleSettings from './shared/hooks/useChoreScheduleSettings'

function App() {
  const { session, authLoading } = useAuth()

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

    const isPasswordResetPage =
    window.location.pathname === '/reset-password'

  if (isPasswordResetPage) {
    return <ResetPasswordScreen />
  }
  
  if (authLoading) {
    return (
      <div className="auth-page">
        <p>Loading Hearthside...</p>
      </div>
    )
  }

  if (!session) {
    return <AuthScreen />
  }

  if (window.location.pathname === '/join-household') {
    const joinToken = new URLSearchParams(window.location.search).get('token') ?? ''
    return <JoinHouseholdScreen token={joinToken} />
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
