
const planningTabs = [
  'Daily Planner',
  'Monthly Calendar',
  'Tasks',
]

export default function Sidebar({
  sidebarIsOpen,
  isMobile,
  setSidebarExpanded,
  section,
  setSection,
  expandedNavSection,
  setExpandedNavSection,
  navigationOrder,
  hiddenNavigationItems,
  planningTab,
  setPlanningTab,
}) {
  return (
    <>
      {!sidebarIsOpen && (
        <button
          type="button"
          className="sidebar-menu-button"
          onClick={() => setSidebarExpanded(true)}
          aria-label="Open navigation menu"
          aria-expanded="false"
        >
          ☰
        </button>
      )}

      <aside
        className={`sidebar ${
          sidebarIsOpen ? 'sidebar-open' : 'sidebar-closed'
        }`}
      >
        {isMobile && sidebarIsOpen && (
          <button
            type="button"
            className="sidebar-close-button"
            onClick={() => setSidebarExpanded(false)}
            aria-label="Close navigation menu"
          >
            ×
          </button>
        )}

        <div className="app-brand">
          <h1>My Home</h1>
          <p>Everything in one place</p>
        </div>

        <nav className="main-navigation">
          {navigationOrder
            .filter(
              (item) => !hiddenNavigationItems.includes(item)
            )
            .map((item) => {
              const isPlanning = item === 'Planning'
              const isExpanded =
                isPlanning &&
                expandedNavSection === 'Planning'

              return (
                <div
                  className="navigation-group"
                  key={item}
                >
                  <button
                    type="button"
                    className={
                      section === item
                        ? 'nav-item active'
                        : 'nav-item'
                    }
                    onClick={() => {
                     if (isPlanning) {
  setExpandedNavSection((current) =>
    current === 'Planning'
      ? null
      : 'Planning'
  )
} else {
                        setSection(item)
                        setExpandedNavSection(null)
                      }

                      if (isMobile) {
                        setSidebarExpanded(false)
                      }
                    }}
                    aria-expanded={
                      isPlanning ? isExpanded : undefined
                    }
                  >
                    <span>{item}</span>

                    {isPlanning && (
                      <span className="navigation-chevron">
                        {isExpanded ? '▾' : '▸'}
                      </span>
                    )}
                  </button>

                  {isPlanning && isExpanded && (
                    <div className="navigation-submenu">
                      {planningTabs.map((tab) => (
                        <button
                          type="button"
                          key={tab}
                          className={
                            section === 'Planning' &&
                            planningTab === tab
                              ? 'navigation-subitem active'
                              : 'navigation-subitem'
                          }
                          onClick={() => {
                            setSection('Planning')
                            setPlanningTab(tab)

                            if (isMobile) {
                              setSidebarExpanded(false)
                            }
                          }}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
        </nav>

        <div className="sidebar-bottom">
          <button
            type="button"
            className={
              section === 'Settings'
                ? 'nav-item settings-nav-item active'
                : 'nav-item settings-nav-item'
            }
            onClick={() => {
              setSection('Settings')
              setExpandedNavSection(null)

              if (isMobile) {
                setSidebarExpanded(false)
              }
            }}
          >
            Settings
          </button>
        </div>
      </aside>
    </>
  )
}
