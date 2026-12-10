import {
  getAppointmentsForDate,
  readAppointmentDragDescriptor,
  updateAppointmentOccurrence,
} from '../utils/appointmentUtils'
import useCalendarTouchDrag from '../hooks/useCalendarTouchDrag'

export default function MonthlyCalendar({
  calendarDate,
  setCalendarDate,
  appointments,
  setAppointments,
  setSelectedDate,
  setPlanningTab,
  addDiagnostic,
  handleCalendarAppointmentClick,
  clearCalendarClickTimeout,
  openEditAppointment,
  handleAppointmentDragStart,
}) {
    const {
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleTouchCancel,
  } = useCalendarTouchDrag({ setAppointments })
          return (
          <div className="page-content">
            <div className="calendar-header">
              <h2>
                {calendarDate.toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric'
                })}
              </h2>

              <div className="calendar-navigation">
                <button
                  onClick={() =>
                    setCalendarDate(
                      new Date(
                        calendarDate.getFullYear(),
                        calendarDate.getMonth() - 1,
                        1
                      )
                    )
                  }
                >
                  ←
                </button>

                <button onClick={() => setCalendarDate(new Date())}>
                  Today
                </button>

                <button
                  onClick={() =>
                    setCalendarDate(
                      new Date(
                        calendarDate.getFullYear(),
                        calendarDate.getMonth() + 1,
                        1
                      )
                    )
                  }
                >
                  →
                </button>
              </div>
            </div>

            <div className="monthly-calendar">
              <div className="calendar-weekdays">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                  <div key={day}>{day}</div>
                ))}
              </div>

              <div className="calendar-grid">
                {(() => {
                  const year = calendarDate.getFullYear()
                  const month = calendarDate.getMonth()
                  const firstDay = new Date(year, month, 1).getDay()
                  const daysInMonth = new Date(year, month + 1, 0).getDate()

                  return Array.from(
                    { length: firstDay + daysInMonth },
                    (_, index) => {
                      if (index < firstDay) {
                        return (
                          <div
                            className="calendar-day empty"
                            key={`empty-${index}`}
                          />
                        )
                      }

                      const dayNumber = index - firstDay + 1
                      const dayDate = new Date(year, month, dayNumber)

                      const dateString = [
                        year,
                        String(month + 1).padStart(2, '0'),
                        String(dayNumber).padStart(2, '0')
                      ].join('-')

                      const dayAppointments = getAppointmentsForDate(appointments, dateString)

                      const isToday =
                        dayDate.toDateString() === new Date().toDateString()

                      return (
                        <div
                          className={`calendar-day ${isToday ? 'today' : ''}`}
                          data-calendar-date={dateString}
                          key={dateString}
                          onDragOver={(event) => {
                            event.preventDefault()
                            event.dataTransfer.dropEffect = 'move'
                          }}
                          onDrop={(event) => {
                            event.preventDefault()
                            event.stopPropagation()

                            const descriptor = readAppointmentDragDescriptor(event.dataTransfer)

                            setAppointments((currentAppointments) =>
                              updateAppointmentOccurrence(currentAppointments, descriptor, { date: dateString })
                            )
                          }}
                          onClick={() => {
                            addDiagnostic('PARENT calendar-day click fired — navigating to Daily Planner', {
                              date: dateString,
                            })
                            setSelectedDate(dayDate)
                            setPlanningTab('Daily Planner')
                          }}
                        >
                          <span className="calendar-day-number">
                            {dayNumber}
                          </span>

                          <div className="calendar-day-events">
                            {dayAppointments.slice(0, 3).map((appointment) => (
                              <div
                                className={`calendar-event ${appointment.isAllDay ? 'all-day' : ''}`}
                                key={appointment.id}
                                title="Double-click to edit or drag to another day"
                                draggable
                                onClick={(event) => handleCalendarAppointmentClick(event, appointment)}
                                onDoubleClick={(event) => {
                                  addDiagnostic('NATIVE appointment double-click event FIRED', {
                                    appointmentId: appointment.id,
                                    appointmentDate: appointment.date,
                                    target: event.target?.className,
                                  })
                                  event.stopPropagation()
                                  clearCalendarClickTimeout('native double-click event fired')
                                  openEditAppointment(appointment)
                                }}
                                onDragStart={(event) => {
                                  event.stopPropagation()
                                  handleAppointmentDragStart(event, appointment)
                                }}
                              onTouchStart={() => handleTouchStart(appointment)}
                              onTouchMove={handleTouchMove}
                              onTouchEnd={handleTouchEnd}
                              onTouchCancel={handleTouchCancel}
                              >
                              </div>
                            ))}

                            {dayAppointments.length > 3 && (
                              <span className="calendar-more">
                                +{dayAppointments.length - 3} more
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    }
                  )
                })()}
              </div>
            </div>
          </div>
        )
}
