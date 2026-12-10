
export default function HomeView({ setSection, setPlanningTab }) {
  return (
    <div className="page-content home-dashboard">
      <section
        className="home-verse home-clickable-card"
        onClick={() => setSection('Bible & Study')}
      >
        <p className="eyebrow">DAILY SCRIPTURE</p>
        <h2>Be still, and know that I am God.</h2>
        <p>Psalm 46:10 KJV</p>
      </section>

      <section className="home-overview">
        <h2>Today's Overview</h2>

        <div className="home-overview-grid">
          <div className="home-overview-card">
            <h3>Important To-Dos</h3>
            <p>Your important tasks will appear here.</p>
            <p
              className="home-card-link"
              onClick={() => {
                setSection('Planning')
                setPlanningTab('Tasks')
              }}
            >
              View all tasks →
            </p>
          </div>

          <div
            className="home-overview-card home-clickable-card"
            onClick={() => {
              setSection('Planning')
              setPlanningTab('Daily Planner')
            }}
          >
            <h3>Appointments</h3>
            <p>Your upcoming appointments will appear here.</p>
          </div>
        </div>
      </section>

      <section className="home-mini-planner">
        <h2>Today's Schedule</h2>
        <p className="home-planner-description">
          See your available time at a glance.
        </p>

        <div className="mini-timeline">
          {Array.from({ length: 16 }, (_, index) => {
            const hour = index + 6

            return (
              <div className="mini-time-row" key={hour}>
                <span className="mini-time-label">
                  {hour === 12
                    ? '12 PM'
                    : hour > 12
                      ? `${hour - 12} PM`
                      : `${hour} AM`}
                </span>

                <div
                  className="mini-time-slot available"
                  onClick={() => {
                    setSection('Planning')
                    setPlanningTab('Daily Planner')
                  }}
                />
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
