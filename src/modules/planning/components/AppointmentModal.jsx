import { isRecurringAppointment } from '../utils/appointmentUtils'

export default function AppointmentModal({
  appointmentModalOpen,
  editingAppointmentId,
  editingAppointment,
  appointmentTitle,
  setAppointmentTitle,
  appointmentDate,
  setAppointmentDate,
  appointmentIsAllDay,
  setAppointmentIsAllDay,
  appointmentStartTime,
  setAppointmentStartTime,
  appointmentDuration,
  setAppointmentDuration,
  appointmentRepeat,
  setAppointmentRepeat,
  appointmentRepeatInterval,
  setAppointmentRepeatInterval,
  closeAppointmentModal,
  deleteAppointment,
  deleteAppointmentAndFollowing,
  addAppointment,
}) {
  return (
    <>
      {appointmentModalOpen && (
        <div className="task-modal-overlay">
          <div className="task-modal">
            <h2>{editingAppointmentId !== null ? 'Edit Appointment' : 'Add Appointment'}</h2>

            <label className="task-form-field">
              Appointment name
              <input
                type="text"
                value={appointmentTitle}
                onChange={(event) => setAppointmentTitle(event.target.value)}
                placeholder="What is the appointment?"
              />
            </label>

            <label className="task-form-field">
              Date
              <input
                type="date"
                value={appointmentDate}
                onChange={(event) => setAppointmentDate(event.target.value)}
              />
            </label>

            <label className="task-form-field">
              <input
                type="checkbox"
                checked={appointmentIsAllDay}
                onChange={(event) => setAppointmentIsAllDay(event.target.checked)}
              />
              All-day event
            </label>

            <label className="task-form-field">
              Start time
              <input
                type="time"
                value={appointmentStartTime}
                onChange={(event) => setAppointmentStartTime(event.target.value)}
              />
            </label>

            <label className="task-form-field">
              Duration (minutes)
              <input
                type="number"
                min="5"
                step="5"
                value={appointmentDuration}
                onChange={(event) => setAppointmentDuration(event.target.value)}
              />
            </label>

            {editingAppointmentId === null && (
              <>
                <label className="task-form-field">
                  Repeat
                  <select
                    value={appointmentRepeat}
                    onChange={(event) => setAppointmentRepeat(event.target.value)}
                  >
                    <option>Does not repeat</option>
                    <option>Every day</option>
                    <option>Every week</option>
                    <option>Every 2 weeks</option>
                    <option>Every month</option>
                    <option>Custom interval</option>
                  </select>
                </label>

                {appointmentRepeat === 'Custom interval' && (
                  <label className="task-form-field">
                    Repeat every (days)
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={appointmentRepeatInterval}
                      onChange={(event) => setAppointmentRepeatInterval(event.target.value)}
                    />
                  </label>
                )}
              </>
            )}

            <div className="task-modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={closeAppointmentModal}
              >
                Cancel
              </button>

              {editingAppointmentId !== null && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={deleteAppointment}
                >
                  Delete appointment
                </button>
              )}

              {editingAppointment && isRecurringAppointment(editingAppointment) && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={deleteAppointmentAndFollowing}
                >
                  Delete this and following
                </button>
              )}

              <button
                type="button"
                className="primary-button"
                onClick={addAppointment}
              >
                {editingAppointmentId !== null ? 'Save changes' : 'Save appointment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
