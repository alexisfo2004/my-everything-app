
import {
  getTodayDateString,
  isTaskDueOnDate,
} from '../../planning/utils/taskUtils'


export default function HomeView({
  setSection,
  setPlanningTab,
  tasks = [],
  toggleTaskForPlannerDate,
}) {
  
  const todayDate = getTodayDateString()


  const todaysTasks = tasks.filter(
    (task) =>
      task.type !== 'chore' &&
      isTaskDueOnDate(task, todayDate)
  )

  return (
    <div className="page-content home-dashboard">
      <section className="home-verse">
        <p className="eyebrow">DAILY ENCOURAGEMENT</p>
        <h2>Your daily encouragement will appear here.</h2>
        <p>A little inspiration for your home and family.</p>
      </section>

      <div className="home-overview-grid">
        <section
          className="home-overview-card"
          onClick={() => {
            setSection('Planning')
            setPlanningTab('Tasks')
          }}
        >
          <h3>Important To-Dos</h3>

          {todaysTasks.length === 0 ? (
            <p>You're all caught up! No to-dos scheduled for today.</p>
          ) : (
            <div className="home-task-list">
              {todaysTasks.map((task) => {
                const isRecurring =
                  task.repeat && task.repeat !== 'Does not repeat'

                const isCompleted = isRecurring
                  ? (task.completedDates || []).includes(todayDate)
                  : Boolean(task.completed)

                return (
                  <label
                    className="home-task-item"
                    key={task.id}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={isCompleted}
                      disabled={!toggleTaskForPlannerDate}
                      onChange={() =>
                        toggleTaskForPlannerDate(task, todayDate)
                      }
                    />
                    <span>{task.title}</span>
                  </label>
                )
              })}
            </div>
          )}
        </section>

        <section
          className="home-overview-card home-clickable-card"
          onClick={() => {
            setSection('Planning')
            setPlanningTab('Daily Planner')
          }}
        >
          <h3>Appointments</h3>
          <p>Your upcoming appointments will appear here.</p>
        </section>

        <section
          className="home-overview-card home-clickable-card"
          onClick={() => setSection('Kitchen')}
        >
          <h3>Today's Meal</h3>
          <p>Your planned meal will appear here.</p>
        </section>

        <section className="home-overview-card">
          <h3>Family Requests</h3>
          <p>Family requests will appear here.</p>
        </section>
      </div>
    </div>
  )
}
