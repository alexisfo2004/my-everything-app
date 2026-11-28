
import { useState } from 'react'
import './App.css'

const sections = [
  'Home',
  'Planning',
  'Bible & Study',
  'Books & Reading',
  'Journal & Notes',
  'Kitchen',
  'Household',
]

const planningTabs = ['Daily Planner', 'Monthly Calendar', 'Tasks']

function App() {
  const [section, setSection] = useState('Planning')
  const [planningTab, setPlanningTab] = useState('Daily Planner')
  const [selectedDate, setSelectedDate] = useState(new Date())

  const dateLabel = selectedDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  function changeDate(amount) {
    const nextDate = new Date(selectedDate)
    nextDate.setDate(nextDate.getDate() + amount)
    setSelectedDate(nextDate)
  }

  function goToToday() {
    setSelectedDate(new Date())
  }

  function renderContent() {
    if (section === 'Planning') {
      if (planningTab === 'Daily Planner') {
        return (
          <div className="page-content">
            <div className="day-navigation">
              <button onClick={() => changeDate(-1)}>← Previous</button>
              <button onClick={goToToday}>Today</button>
              <button onClick={() => changeDate(1)}>Next →</button>
            </div>

            <h2>{dateLabel}</h2>

            <div className="empty-state">
              <h3>Your day, at a glance</h3>
              <p>Your appointments and scheduled tasks will appear here.</p>
              <button className="primary-button">
                + Add appointment
              </button>
            </div>
          </div>
        )
      }

      if (planningTab === 'Monthly Calendar') {
        return (
          <div className="page-content">
            <h2>Monthly Calendar</h2>
            <p>Your full calendar will live here.</p>
          </div>
        )
      }

      return (
        <div className="page-content">
          <h2>Tasks</h2>
          <p>Your tasks and recurring chores will live here.</p>
          <button className="primary-button">+ Add task</button>
        </div>
      )
    }

    if (section === 'Home') {
      return (
        <div className="page-content">
          <h2>Welcome home</h2>
          <p>Your daily headquarters will live here.</p>
        </div>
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
    <div className="app-layout">
      <aside className="sidebar">
        <div className="app-brand">
          <h1>My Home</h1>
          <p>Everything in one place</p>
        </div>

        <nav className="main-navigation">
          {sections.map((item) => (
            <button
              key={item}
              className={section === item ? 'nav-item active' : 'nav-item'}
              onClick={() => setSection(item)}
            >
              {item}
            </button>
          ))}
        </nav>
      </aside>

      <main className="main-area">
        <header className="top-header">
          <div>
            <p className="eyebrow">YOUR PERSONAL DASHBOARD</p>
            <h1>{section}</h1>
          </div>
        </header>

        {section === 'Planning' && (
          <nav className="planning-navigation">
            {planningTabs.map((tab) => (
              <button
                key={tab}
                className={
                  planningTab === tab
                    ? 'planning-tab selected'
                    : 'planning-tab'
                }
                onClick={() => setPlanningTab(tab)}
              >
                {tab}
              </button>
            ))}
          </nav>
        )}

        {renderContent()}
      </main>
    </div>
  )
}

export default App
