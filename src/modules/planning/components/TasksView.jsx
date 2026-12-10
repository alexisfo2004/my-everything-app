import TaskTimerControls from './TaskTimerControls'
import { getNextTaskDueDate } from '../utils/taskUtils'

export default function TasksView({
  tasks,
  setTasks,
  newTaskTitle,
  setNewTaskTitle,
  taskModalOpen,
  setTaskModalOpen,
  editingTaskId,
  setEditingTaskId,
  taskImportance,
  setTaskImportance,
  taskDate,
  setTaskDate,
  taskRepeat,
  setTaskRepeat,
  taskRepeatInterval,
  setTaskRepeatInterval,
  taskDuration,
  setTaskDuration,
  taskNotes,
  setTaskNotes,
  choreCategories,
  newChoreCategoryName,
  setNewChoreCategoryName,
  addChoreCategory,
  expandedChoreCategory,
  setExpandedChoreCategory,
  categoryToDelete,
  setCategoryToDelete,
  categoryToRename,
  setCategoryToRename,
  renameCategoryName,
  setRenameCategoryName,
  renameChoreCategory,
  deleteChoreCategory,
  taskClassification,
  setTaskClassification,
  openTaskDetails,
  closeTaskDetails,
  openTaskEditor,
  selectedTask,
  addTask,
  startTaskTimer,
  finishTaskTimer,
}) {
      return (
        <div className="page-content">
<div className="tasks-header">
  <div>
    <h2>Tasks</h2>
    <p>Keep track of what needs to get done.</p>
  </div>

  <button
    className="primary-button"
    onClick={() => {
      setTaskClassification('todo')
      setTaskModalOpen(true)
    }}
  >
    + Add task
  </button>
</div>

<section className="task-section">
  <div className="task-section-heading">
    <div>
      <h3>To-Do List</h3>
      <p>Your individual tasks and reminders.</p>
    </div>
  </div>

  <div className="task-list">
    {tasks.filter((task) => !task.type || task.type === 'todo').length === 0 ? (
      <p className="task-empty-message">Your to-dos will appear here.</p>
    ) : (
      tasks
        .filter((task) => !task.type || task.type === 'todo')
        .map((task) => (
          <div className="task-item" key={task.id}>
            <div className="task-card-main">
              <label className="task-card-title">
                <input
                  type="checkbox"
                  checked={Boolean(task.completed)}
                  onChange={() =>
                    setTasks((currentTasks) =>
                      currentTasks.map((item) =>
                        item.id === task.id
                          ? { ...item, completed: !item.completed }
                          : item
                      )
                    )
                  }
                />
              <span
  className={task.completed ? 'task-completed' : ''}
  onClick={() => openTaskDetails(task)}
  style={{ cursor: 'pointer' }}
  title="Open task details"
>
  {task.title}
</span>
              </label>

              <span className={`task-importance importance-${(
                task.importance || 'Normal'
              ).toLowerCase()}`}>
                {task.importance || 'Normal'}
              </span>

              <div className="task-card-details">
                {task.date && (
                  <span>
                    {new Date(`${task.date}T12:00:00`).toLocaleDateString(
                      'en-US',
                      {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      }
                    )}
                  </span>
                )}

                {task.repeat && task.repeat !== 'Does not repeat' && (
                  <span>
                    {task.repeat === 'Custom interval'
                      ? `Every ${task.repeatInterval || 4} days`
                      : task.repeat}
                  </span>
                )}

                {task.duration && <span>{task.duration} min</span>}
              </div>

              {task.notes && (
                <p className="task-card-notes">{task.notes}</p>
              )}
            </div>

           <TaskTimerControls
  task={task}
  onStart={startTaskTimer}
  onFinish={finishTaskTimer}
/>

            <button
              className="task-delete-button"
              onClick={() =>
                setTasks((currentTasks) =>
                  currentTasks.filter((item) => item.id !== task.id)
                )
              }
              aria-label={`Delete ${task.title}`}
            >
              Delete
            </button>
          </div>
        ))
    )}
  </div>
</section>

<section className="task-section">
<div className="task-section-heading">
  <div>
    <h3>Chore List</h3>
    <p>Organize your recurring household responsibilities.</p>
  </div>
</div>



  <div className="chore-category-creator">
    <input
      type="text"
      value={newChoreCategoryName}
      onChange={(event) => setNewChoreCategoryName(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') addChoreCategory()
      }}
      placeholder="Name a new chore category..."
    />

    <button className="secondary-button" onClick={addChoreCategory}>
      + Add category
    </button>
  </div>

  <div className="chore-category-list">
    {choreCategories.length === 0 ? (
      <p className="task-empty-message">
        Create your first chore category to get started.
      </p>
    ) : (
      choreCategories.map((category) => {
        const categoryTasks = tasks
          .filter(
            (task) =>
              task.type === 'chore' &&
              task.categoryId === category.id
          )
          .sort((a, b) => {
            const dateComparison = getNextTaskDueDate(a).localeCompare(
              getNextTaskDueDate(b)
            )

            return dateComparison || a.title.localeCompare(b.title)
          })

        const isExpanded = expandedChoreCategory === category.id

        return (
          <div className="chore-category" key={category.id}>
            <div className="chore-category-heading">
              <button
                className="chore-category-header"
                onClick={() =>
                  setExpandedChoreCategory(
                    isExpanded ? null : category.id
                  )
                }
                aria-expanded={isExpanded}
              >
                <span className="chore-category-name">
                  <span className="chore-category-arrow">
                    {isExpanded ? '▾' : '▸'}
                  </span>
                  {category.name}
                </span>

                <span className="chore-category-count">
                  {categoryTasks.length}{' '}
                  {categoryTasks.length === 1 ? 'chore' : 'chores'}
                </span>
              </button>

              {category.id !== 'uncategorized-chore-category' && (
                <div className="chore-category-actions">
                  <button
                    className="category-rename-button"
                    onClick={() => {
                      setCategoryToRename(category)
                      setRenameCategoryName(category.name)
                    }}
                  >
                    Rename
                  </button>

                  <button
                    className="category-delete-button"
                    onClick={() => setCategoryToDelete(category)}
                  >
                    Delete
                  </button>
                </div>
              )}
            </div>

            {isExpanded && (
              <div className="chore-category-content">
                {categoryTasks.length === 0 ? (
                  <p className="task-empty-message">
                    No chores in this category yet.
                  </p>
                ) : (
                  categoryTasks.map((task) => (
                    <div className="task-item" key={task.id}>
                      <div className="task-card-main">
                        <label className="task-card-title">
                          <input
                            type="checkbox"
                            checked={Boolean(task.completed)}
                            onChange={() =>
                              setTasks((currentTasks) =>
                                currentTasks.map((item) =>
                                  item.id === task.id
                                    ? { ...item, completed: !item.completed }
                                    : item
                                )
                              )
                            }
                          />

                       <span
  className={task.completed ? 'task-completed' : ''}
  onClick={() => openTaskDetails(task)}
  style={{ cursor: 'pointer' }}
  title="Open task details"
>
  {task.title}
</span>
                        </label>

                        <div className="task-card-details">
                          <span>
                            Next due:{' '}
                            {getNextTaskDueDate(task) === '9999-12-31'
                              ? 'No upcoming date'
                              : new Date(
                                  `${getNextTaskDueDate(task)}T12:00:00`
                                ).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                          </span>

                          {task.repeat && task.repeat !== 'Does not repeat' && (
                            <span>
                              {task.repeat === 'Custom interval'
                                ? `Every ${task.repeatInterval || 4} days`
                                : task.repeat}
                            </span>
                          )}

                          {task.duration && <span>{task.duration} min</span>}
                        </div>

                        {task.notes && (
                          <p className="task-card-notes">{task.notes}</p>
                        )}
                      </div>

                    <TaskTimerControls
  task={task}
  onStart={startTaskTimer}
  onFinish={finishTaskTimer}
/>

                      <button
                        className="task-delete-button"
                        onClick={() =>
                          setTasks((currentTasks) =>
                            currentTasks.filter((item) => item.id !== task.id)
                          )
                        }
                        aria-label={`Delete ${task.title}`}
                      >
                        Delete
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )
      })
    )}
  </div>
</section>
{categoryToRename && (
  <div className="task-modal-overlay">
    <div className="task-modal">
      <h2>Rename Category</h2>

      <label className="task-form-field">
        Category name
        <input
          type="text"
          value={renameCategoryName}
          onChange={(event) => setRenameCategoryName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') renameChoreCategory()
          }}
          autoFocus
        />
      </label>

      <div className="task-modal-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            setCategoryToRename(null)
            setRenameCategoryName('')
          }}
        >
          Cancel
        </button>

        <button
          type="button"
          className="primary-button"
          onClick={renameChoreCategory}
        >
          Save changes
        </button>
      </div>
    </div>
  </div>
)}
{categoryToDelete && (
  <div className="task-modal-overlay">
    <div className="task-modal category-delete-modal">
      <h2>Delete Chore Category?</h2>

      <p>
        What would you like to do with the chores in
        {' '}<strong>{categoryToDelete.name}</strong>?
      </p>

      <div className="category-delete-options">
        <button
          className="secondary-button"
          onClick={() => setCategoryToDelete(null)}
        >
          Cancel
        </button>

        <button
          className="secondary-button"
          onClick={() => deleteChoreCategory(true)}
        >
          Keep chores
        </button>

        <button
          className="category-delete-button"
          onClick={() => deleteChoreCategory(false)}
        >
          Delete chores too
        </button>
      </div>
    </div>
  </div>
)}

{selectedTask && (
  <div className="task-modal-overlay">
    <div className="task-modal">
      <h2>{selectedTask.title}</h2>

      <div className="task-card-details">
        <span>
          {selectedTask.type === 'chore' ? 'Chore' : 'To-Do'}
        </span>

        {selectedTask.type === 'chore' && (
          <span>
            Category:{' '}
            {choreCategories.find(
              (category) => category.id === selectedTask.categoryId
            )?.name || 'Uncategorized'}
          </span>
        )}

        <span>Importance: {selectedTask.importance || 'Normal'}</span>

        {selectedTask.date && (
          <span>
            Starting date:{' '}
            {new Date(`${selectedTask.date}T12:00:00`).toLocaleDateString(
              'en-US',
              {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              }
            )}
          </span>
        )}

        {selectedTask.repeat &&
          selectedTask.repeat !== 'Does not repeat' && (
            <span>
              Repeats:{' '}
              {selectedTask.repeat === 'Custom interval'
                ? `Every ${selectedTask.repeatInterval || 4} days`
                : selectedTask.repeat}
            </span>
          )}

        <span>Estimated duration: {selectedTask.duration || 30} minutes</span>
      </div>

      {selectedTask.notes && (
        <div>
          <h3>Notes</h3>
          <p>{selectedTask.notes}</p>
        </div>
      )}

      <div className="task-timing-history">
        <h3>Timing History</h3>

        {!selectedTask.timingHistory ||
        selectedTask.timingHistory.length === 0 ? (
          <p>No timing records yet. Start and finish this task to create one.</p>
        ) : (
          <div className="task-timing-records">
            {[...selectedTask.timingHistory]
              .reverse()
              .map((record) => (
                <div className="task-timing-record" key={record.id}>
                  <strong>
                    {new Date(`${record.date}T12:00:00`).toLocaleDateString(
                      'en-US',
                      {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      }
                    )}
                  </strong>

                  <span>
                    Started:{' '}
                    {new Date(record.startedAt).toLocaleTimeString('en-US', {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>

                  <span>
                    Finished:{' '}
                    {new Date(record.finishedAt).toLocaleTimeString('en-US', {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>

                  <span>
                    Actual time: {record.durationMinutes} minutes
                  </span>
                </div>
              ))}
          </div>
        )}
      </div>
  <div className="task-modal-actions">
  <button
    type="button"
    className="secondary-button"
    onClick={closeTaskDetails}
  >
    Close
  </button>

  <button
    type="button"
    className="primary-button"
    onClick={() => openTaskEditor(selectedTask)}
  >
    Edit task
  </button>
</div>
    </div>
  </div>
)}

{taskModalOpen && (
  <div className="task-modal-overlay">
    <div className="task-modal">
     <h2>{editingTaskId !== null ? 'Edit Task' : 'Create a Task'}</h2>

      <label className="task-form-field">
        Classification
        <select
          value={taskClassification}
          onChange={(event) => setTaskClassification(event.target.value)}
        >
          <option value="todo">To-Do</option>

          {choreCategories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>

      <label className="task-form-field">
        Task name
        <input
          type="text"
          value={newTaskTitle}
          onChange={(event) => setNewTaskTitle(event.target.value)}
          placeholder="What needs to be done?"
        />
      </label>

      <label className="task-form-field">
        Importance
        <select
          value={taskImportance}
          onChange={(event) => setTaskImportance(event.target.value)}
        >
          <option>Low</option>
          <option>Normal</option>
          <option>High</option>
          <option>Urgent</option>
        </select>
      </label>

      <label className="task-form-field">
        Date
        <input
          type="date"
          value={taskDate}
          onChange={(event) => setTaskDate(event.target.value)}
        />
      </label>

      <label className="task-form-field">
        Repeat
        <select
          value={taskRepeat}
          onChange={(event) => setTaskRepeat(event.target.value)}
        >
          <option>Does not repeat</option>
          <option>Every day</option>
          <option>Every week</option>
          <option>Every 2 weeks</option>
          <option>Every month</option>
          <option>Custom interval</option>
        </select>
      </label>

      {taskRepeat === 'Custom interval' && (
        <label className="task-form-field">
          Repeat every (days)
          <input
            type="number"
            min="1"
            step="1"
            value={taskRepeatInterval}
            onChange={(event) => setTaskRepeatInterval(event.target.value)}
          />
          <span className="task-field-hint">
            For example, 4 means the task repeats every 4 days.
          </span>
        </label>
      )}

      <label className="task-form-field">
        Duration (minutes)
        <input
          type="number"
          min="5"
          step="5"
          value={taskDuration}
          onChange={(event) => setTaskDuration(event.target.value)}
        />
      </label>

      <label className="task-form-field">
        Notes
        <textarea
          value={taskNotes}
          onChange={(event) => setTaskNotes(event.target.value)}
          placeholder="Optional details..."
        />
      </label>

      <div className="task-modal-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={() => {
            setTaskModalOpen(false)
            setEditingTaskId(null)
            setNewTaskTitle('')
            setTaskClassification('todo')
            setTaskImportance('Normal')
            setTaskDate('')
            setTaskRepeat('Does not repeat')
            setTaskRepeatInterval(4)
            setTaskDuration(30)
            setTaskNotes('')
          }}
        >
          Cancel
        </button>

        <button
          type="button"
          className="primary-button"
          onClick={addTask}
        >
          {editingTaskId !== null ? 'Save changes' : 'Save task'}
        </button>
      </div>
    </div>
  </div>
)}

        </div>
      )
}
