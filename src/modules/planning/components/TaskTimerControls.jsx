
export default function TaskTimerControls({
  task,
  onStart,
  onFinish,
}) {
  const timerIsRunning = Boolean(task.activeTimer?.startedAt)

  return (
    <div className="task-timer-controls">
      {timerIsRunning ? (
        <>
          <span className="task-timer-status">Timer running</span>

          <button
            type="button"
            className="primary-button"
            onClick={() => onFinish(task)}
          >
            Finish
          </button>
        </>
      ) : (
        <button
          type="button"
          className="secondary-button"
          onClick={() => onStart(task)}
        >
          Start
        </button>
      )}
    </div>
  )
}
