import { useEffect, useRef } from 'react'

import {
  getAppointmentsForDate,
} from '../utils/appointmentUtils'

import {
  getScheduledChoreEvents,
} from '../utils/choreScheduling'

export default function DailyPlanner({
  plannerDate,
  plannerView,
  setPlannerView,
  plannerViewMenuOpen,
  setPlannerViewMenuOpen,
  dateLabel,
  getPlannerDates,
  changePlannerRange,
  goToToday,
  openNewAppointment,
  appointments,
  tasks,
  choreScheduleSettings,
  scheduledChoresForPlannerDate,
  dailyTasksForPlannerDate,
  toggleTaskForPlannerDate,
  handleAllDayDrop,
  handleAppointmentDragStart,
  handleTimelineDrop,
  handleChoreDragStart,
  openEditAppointment,
}) {
    const plannerRootRef = useRef(null)
      // Build the dates shown in the current planner view.
  const plannerDates = getPlannerDates()
    const visibleDateKey = plannerDates
    .map((date) => {
      return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-')
    })
    .join('|')

  // Find the earliest timed appointment or scheduled chore
  // across every date currently visible.
  const visibleStartTimes = plannerDates.flatMap((date) => {
    const dateString = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-')

    const dayAppointments = getAppointmentsForDate(
      appointments,
      dateString
    )

    const dayChores = getScheduledChoreEvents(
      tasks,
      appointments,
      dateString,
      choreScheduleSettings.startTime,
      choreScheduleSettings.endTime
    )

    return [
      ...dayAppointments
        .filter((appointment) => !appointment.isAllDay)
        .map((appointment) => appointment.startTime || '09:00'),
      ...dayChores.map((chore) => chore.startTime || '08:00'),
    ].map((time) => {
      const [hours, minutes] = time.split(':').map(Number)
      return hours * 60 + minutes
    })
  })

  // Start at the hour immediately before the earliest scheduled item.
  // If the visible dates have no timed items, use 6 AM.
  const earliestStartMinutes = visibleStartTimes.length
    ? Math.min(...visibleStartTimes)
    : 6 * 60

  const timelineStartMinutes =
    Math.floor(earliestStartMinutes / 60) * 60

  const timelineStartHour = timelineStartMinutes / 60
  const timelineHeight = 1440 - timelineStartMinutes

  useEffect(() => {
    if (!plannerRootRef.current) return

    const timelineContainers =
      plannerRootRef.current.querySelectorAll('.daily-timeline-scroll')

    timelineContainers.forEach((container) => {
      container.scrollTop = 0
    })
  }, [plannerDate, plannerView, timelineStartMinutes, visibleDateKey])

  return (
        <div className="page-content" ref={plannerRootRef}>
            <div className="day-navigation">
              <button
                type="button"
                onClick={() => changePlannerRange(-1)}
              >
                ← Previous
              </button>

              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setPlannerViewMenuOpen((open) => !open)}
                  aria-expanded={plannerViewMenuOpen}
                >
                  View: {
                    plannerView === 'day' ? 'Day' :
                    plannerView === '3-day' ? '3 Days' :
                    plannerView === '5-day' ? '5 Days' :
                    'Week'
                  } ▾
                </button>

                {plannerViewMenuOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 6px)',
                      left: 0,
                      zIndex: 100,
                      minWidth: '170px',
                      padding: '6px',
                      background: 'white',
                      border: '1px solid #ddd',
                      borderRadius: '10px',
                      boxShadow: '0 4px 14px rgba(0,0,0,0.12)',
                    }}
                  >
                   <div>
  <button
    type="button"
    onClick={() => {
      goToToday()
      setPlannerViewMenuOpen(false)
    }}
    style={{
      display: 'block',
      width: '100%',
      padding: '9px 12px',
      border: 'none',
      borderRadius: '6px',
      background: 'transparent',
      color: 'inherit',
      textAlign: 'left',
      cursor: 'pointer',
    }}
  >
    Today
  </button>

  <div
    style={{
      height: '1px',
      background: '#ddd',
      margin: '5px 4px',
    }}
  />

  {[
    { label: 'Day view', action: 'day' },
    { label: '3-day view', action: '3-day' },
    { label: '5-day view', action: '5-day' },
    { label: 'Week view', action: 'week' },
  ].map((option) => (
    <button
      key={option.action}
      type="button"
      onClick={() => {
        setPlannerView(option.action)

        if (
          option.action === '3-day' ||
          option.action === '5-day' ||
          option.action === 'week'
        ) {
          goToToday()
        }

        setPlannerViewMenuOpen(false)
      }}
      style={{
        display: 'block',
        width: '100%',
        padding: '9px 12px',
        border: 'none',
        borderRadius: '6px',
        background:
          plannerView === option.action
            ? '#f0eee9'
            : 'transparent',
        color: 'inherit',
        textAlign: 'left',
        cursor: 'pointer',
      }}
    >
      {option.label}
    </button>
  ))}
</div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => changePlannerRange(1)}
              >
                Next →
              </button>
            </div>


<h2>
  {plannerView === 'day'
    ? dateLabel
    : plannerView === 'week'
      ? `Week of ${getPlannerDates()[0].toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })}`
      : `${getPlannerDates()[0].toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
        })} – ${getPlannerDates()[getPlannerDates().length - 1].toLocaleDateString('en-US', {
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })}`}
</h2>

<div className="daily-planner-header">
  <h3>
    {plannerView === 'day' ? 'Your day, at a glance' : 'Your schedule'}
  </h3>

  <button
    className="primary-button"
    onClick={openNewAppointment}
  >
    + Add appointment
  </button>
</div>

{plannerView === 'day' ? (
  <div className="daily-planner-columns">
    <div className="daily-planner-schedule">
      <section
        className="all-day-events-card"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => handleAllDayDrop(event, plannerDate)}
      >
        <p className="all-day-events-heading">ALL-DAY EVENTS</p>

        {getAppointmentsForDate(appointments, plannerDate).filter(
          (appointment) => appointment.isAllDay
        ).length === 0 ? (
          <p>No all-day events scheduled.</p>
        ) : (
          getAppointmentsForDate(appointments, plannerDate)
            .filter((appointment) => appointment.isAllDay)
            .map((appointment) => (
              <div
                className="all-day-event-item"
                key={appointment.id}
                draggable
                onDragStart={(event) =>
                  handleAppointmentDragStart(event, appointment)
                }
                onDoubleClick={() => openEditAppointment(appointment)}
                title="Drag to the schedule to choose a time, or double-click to edit"
              >
                {appointment.title}
              </div>
            ))
        )}
      </section>

      <section className="daily-timeline-card">
        <h3>Daily schedule</h3>

        <div
          className="daily-timeline-scroll"
        >
          <div
            className="daily-timeline"
            data-timeline-start-minutes={timelineStartMinutes}
            style={{ height: `${timelineHeight}px` }}
          >
            {Array.from(
              { length: 24 - timelineStartHour },
              (_, index) => {
                const hour = timelineStartHour + index

                return (
              <div className="daily-timeline-row" key={hour}>
                <span className="daily-timeline-label">
                  {hour === 0
                    ? '12 AM'
                    : hour < 12
                      ? `${hour} AM`
                      : hour === 12
                        ? '12 PM'
                        : `${hour - 12} PM`}
                </span>

                <div className="daily-timeline-slot" />
                </div>
                )
              }
            )}

            <div
              className="daily-timeline-appointments"
              style={{ height: `${timelineHeight}px` }}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => handleTimelineDrop(event, plannerDate)}
            >
              {getAppointmentsForDate(appointments, plannerDate)
                .filter((appointment) => !appointment.isAllDay)
                .map((appointment) => {
                  const [hours, minutes] = (
                    appointment.startTime || '09:00'
                  )
                    .split(':')
                    .map(Number)

                  const startMinutes = hours * 60 + minutes
                  const duration = Math.max(
                    Number(appointment.duration) || 60,
                    15
                  )

                  return (
                    <div
                      className="timed-appointment"
                      key={appointment.id}
                      draggable
                      onDragStart={(event) =>
                        handleAppointmentDragStart(event, appointment)
                      }
                      onDoubleClick={() => openEditAppointment(appointment)}
                      title="Drag to move, or double-click to edit"
                      style={{
                        top: `${startMinutes - timelineStartMinutes}px`,
                        height: `${duration}px`,
                      }}
                    >
                      <strong>{appointment.title}</strong>
                      <span>
                        {appointment.startTime} · {appointment.duration} min
                      </span>
                    </div>
                  )
                })}

{scheduledChoresForPlannerDate.map((chore) => {
  const [hours, minutes] = (chore.startTime || '08:00')
    .split(':')
    .map(Number)

  const startMinutes = hours * 60 + minutes
  const duration = Math.max(
    Number(chore.duration) || 30,
    15
  )

  return (
    <div
      className="timed-appointment chore-occurrence"
      key={chore.id}
      title="Drag to reschedule this chore"
      draggable
      onDragStart={(event) => handleChoreDragStart(event, chore)}
      style={{
       top: `${startMinutes - timelineStartMinutes}px`,
        height: `${duration}px`,
        cursor: 'grab',
      }}
    >
      <strong>{chore.title}</strong>
      <span>
        Chore · {chore.startTime} · {chore.duration} min
      </span>
    </div>
  )
})}
            </div>
          </div>
        </div>
      </section>
    </div>

    <section className="daily-tasks-card">
      <h3>Tasks scheduled for this day</h3>

      {dailyTasksForPlannerDate.length === 0 ? (
        <p>No tasks scheduled for this day.</p>
      ) : (
        <div className="daily-task-list">
          {dailyTasksForPlannerDate.map((task) => {
            const isRecurring =
              task.repeat && task.repeat !== 'Does not repeat'

            const isCompleted = isRecurring
              ? (task.completedDates || []).includes(plannerDate)
              : task.completed

            return (
              <label className="daily-task-item" key={task.id}>
                <input
                  type="checkbox"
                  checked={Boolean(isCompleted)}
                  onChange={() => toggleTaskForPlannerDate(task)}
                />

                <span className={isCompleted ? 'task-completed' : ''}>
                  {task.title}
                </span>

                <span className="daily-task-duration">
                  {task.duration} min
                </span>
              </label>
            )
          })}
        </div>
      )}
    </section>
  </div>
) : (
  <div className="multi-day-planner-scroll">
    <div className="multi-day-planner-grid">
   {getPlannerDates().map((date) => {
        const dateString = [
          date.getFullYear(),
          String(date.getMonth() + 1).padStart(2, '0'),
          String(date.getDate()).padStart(2, '0'),
        ].join('-')

        const dayAppointments = getAppointmentsForDate(
          appointments,
          dateString
        )

const dayChores = getScheduledChoreEvents(
  tasks,
  appointments,
  dateString,
  choreScheduleSettings.startTime,
  choreScheduleSettings.endTime
)

        return (
          <div className="multi-day-column" key={dateString}>
            <div className="multi-day-column-header">
              <h3>
                {date.toLocaleDateString('en-US', {
                  weekday: 'long',
                })}
              </h3>
              <p>
                {date.toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </p>
            </div>

            <section
              className="all-day-events-card"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => handleAllDayDrop(event, dateString)}
            >
              <p className="all-day-events-heading">ALL-DAY EVENTS</p>

              {dayAppointments.filter(
                (appointment) => appointment.isAllDay
              ).length === 0 ? (
                <p>No all-day events.</p>
              ) : (
                dayAppointments
                  .filter((appointment) => appointment.isAllDay)
                  .map((appointment) => (
                    <div
                      className="all-day-event-item"
                      key={appointment.id}
                      draggable
                      onDragStart={(event) =>
                        handleAppointmentDragStart(event, appointment)
                      }
                      onDoubleClick={() => openEditAppointment(appointment)}
                      title="Drag to the schedule to choose a time, or double-click to edit"
                    >
                      {appointment.title}
                    </div>
                  ))
              )}
            </section>

            <section className="daily-timeline-card">
              <h3>Daily schedule</h3>

              <div
                className="daily-timeline-scroll"
              >
                <div
                  className="daily-timeline"
                  data-timeline-start-minutes={timelineStartMinutes}
                  style={{ height: `${timelineHeight}px` }}
                >
                  {Array.from(
                    { length: 24 - timelineStartHour },
                    (_, index) => {
                      const hour = timelineStartHour + index

                      return (
                    <div className="daily-timeline-row" key={hour}>
                      <span className="daily-timeline-label">
                        {hour === 0
                          ? '12 AM'
                          : hour < 12
                            ? `${hour} AM`
                            : hour === 12
                              ? '12 PM'
                              : `${hour - 12} PM`}
                      </span>

                      <div className="daily-timeline-slot" />
                      </div>
                      )
                    }
                  )}

                  <div
                    className="daily-timeline-appointments"
                    style={{ height: `${timelineHeight}px` }}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) =>
                      handleTimelineDrop(event, dateString)
                    }
                  >
                    {dayAppointments
                      .filter((appointment) => !appointment.isAllDay)
                      .map((appointment) => {
                        const [hours, minutes] = (
                          appointment.startTime || '09:00'
                        )
                          .split(':')
                          .map(Number)

                        const startMinutes = hours * 60 + minutes
                        const duration = Math.max(
                          Number(appointment.duration) || 60,
                          15
                        )

                        return (
                          <div
                            className="timed-appointment"
                            key={appointment.id}
                            draggable
                            onDragStart={(event) =>
                              handleAppointmentDragStart(event, appointment)
                            }
                            onDoubleClick={() =>
                              openEditAppointment(appointment)
                            }
                            title="Drag to move, or double-click to edit"
                            style={{
                           top: `${startMinutes - timelineStartMinutes}px`,
                              height: `${duration}px`,
                            }}
                          >
                            <strong>{appointment.title}</strong>
                            <span>
                              {appointment.startTime} · {appointment.duration} min
                            </span>
                          </div>
                        )
                      })}

{dayChores.map((chore) => {
  const [hours, minutes] = (
    chore.startTime || '08:00'
  )
    .split(':')
    .map(Number)

  const startMinutes = hours * 60 + minutes
  const duration = Math.max(
    Number(chore.duration) || 30,
    15
  )

  return (
    <div
      className="timed-appointment chore-occurrence"
      key={chore.id}
      title="Drag to reschedule this chore"
      draggable={true}
      onDragStart={(event) => handleChoreDragStart(event, chore)}
      style={{
       top: `${startMinutes - timelineStartMinutes}px`,
        height: `${duration}px`,
        cursor: 'grab',
      }}
    >
      <strong>{chore.title}</strong>
      <span>
        Chore · {chore.startTime} · {chore.duration} min
      </span>
    </div>
  )
})}
                  </div>
                </div>
              </div>
            </section>
          </div>
        )
      })}
    </div>
  </div>
)}
          </div>
  )
}
