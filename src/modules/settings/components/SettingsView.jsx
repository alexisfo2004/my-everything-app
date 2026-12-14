import useAuth from '../../../shared/contexts/useAuth.js'

export default function SettingsView({

  navigationOrder,
  hiddenNavigationItems,
  moveNavigationItem,
  toggleNavigationItem,
  resetNavigationSettings,
  choreScheduleSettings,
  setChoreScheduleSettings,
}) {
  const { signOut } = useAuth()
  const visibleNavigationItems = navigationOrder.filter(
    (item) => !hiddenNavigationItems.includes(item)
  )

  const hiddenItems = navigationOrder.filter(
    (item) => hiddenNavigationItems.includes(item)
  )

  return (
        <div className="page-content settings-page">
          <div className="settings-intro">
            <h2>Settings</h2>
            <p>
              Customize your workspace and manage how your home app works.
            </p>
          </div>

          <section className="settings-card">
            <div className="settings-card-heading">
              <div>
                <h3>Navigation & Layout</h3>
                <p>
                  Organize the sections in your sidebar and hide anything
                  you aren't currently using.
                </p>
              </div>
            </div>

            <h4 className="settings-subheading">
              Your sidebar sections
            </h4>

            <p className="settings-help">
              Drag sections to change their order. Settings will always
              remain at the bottom of your sidebar.
            </p>

            <div className="settings-navigation-list">
              {visibleNavigationItems.map((item) => (
                <div
                  className="settings-navigation-item"
                  key={item}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData('text/plain', item)
                    event.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault()
                    const draggedItem =
                      event.dataTransfer.getData('text/plain')

                    moveNavigationItem(draggedItem, item)
                  }}
                >
                  <span className="navigation-drag-handle">⠿</span>

                  <span className="settings-navigation-name">
                    {item}
                  </span>

                  <button
                    type="button"
                    className="settings-small-button"
                    onClick={() => toggleNavigationItem(item)}
                  >
                    Hide
                  </button>
                </div>
              ))}
            </div>

            <h4 className="settings-subheading">
              Hidden sections
            </h4>

            {hiddenItems.length === 0 ? (
              <p className="settings-help">
                You don't have any hidden sections.
              </p>
            ) : (
              <div className="settings-hidden-list">
                {hiddenItems.map((item) => (
                  <div className="settings-hidden-item" key={item}>
                    <span>{item}</span>

                    <button
                      type="button"
                      className="settings-small-button"
                      onClick={() => toggleNavigationItem(item)}
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="settings-card-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={resetNavigationSettings}
              >
                Reset to default
              </button>
            </div>
          </section>

          <section className="settings-card">
            <div className="settings-card-heading">
              <div>
                <h3>Chore Scheduling</h3>
                <p>
                  Choose the hours during which the app can automatically
                  schedule household chores.
                </p>
              </div>
            </div>

            <div className="chore-schedule-settings">
              <div className="chore-schedule-time-fields">
                <label className="task-form-field">
                  Start time
                  <input
                    type="time"
                    value={choreScheduleSettings.startTime}
                    onChange={(event) =>
                      setChoreScheduleSettings((current) => ({
                        ...current,
                        startTime: event.target.value,
                      }))
                    }
                  />
                </label>

                <label className="task-form-field">
                  End time
                  <input
                    type="time"
                    value={choreScheduleSettings.endTime}
                    onChange={(event) =>
                      setChoreScheduleSettings((current) => ({
                        ...current,
                        endTime: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              {choreScheduleSettings.endTime <=
                choreScheduleSettings.startTime && (
                <p className="task-field-hint settings-error">
                  End time must be later than start time.
                </p>
              )}

              <p className="task-field-hint">
                Your settings save automatically.
              </p>
            </div>
          </section>
                    <section className="settings-card">
            <div className="settings-card-heading">
              <div>
                <h3>Sign Out</h3>
                <p>
                  Sign out of your Hearthside account on this device.
                </p>
              </div>
            </div>

            <div className="settings-card-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={async () => {
                  try {
                    await signOut()
                  } catch (error) {
                    console.error('Unable to sign out:', error)
                    alert('Unable to sign out. Please try again.')
                  }
                }}
              >
                Sign Out
              </button>
            </div>
          </section>
        </div>
      )
}
