import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { Task } from '../types'
import './TaskDialog.css'

interface TaskDialogProps {
  initialDate: Date
  onSubmit: (task: Omit<Task, 'id'>) => void
  onClose: () => void
}

const DEFAULT_START_TIME = '09:00'
const DEFAULT_END_TIME = '10:00'

function toDateInputValue(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function TaskDialog({ initialDate, onSubmit, onClose }: TaskDialogProps) {
  const [title, setTitle] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [startDate, setStartDate] = useState(toDateInputValue(initialDate))
  const [startTime, setStartTime] = useState(DEFAULT_START_TIME)
  const [endDate, setEndDate] = useState(toDateInputValue(initialDate))
  const [endTime, setEndTime] = useState(DEFAULT_END_TIME)
  const [error, setError] = useState<string | null>(null)

  // Close on Escape and lock body scroll while the dialog is open.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setError('Please enter a task title.')
      return
    }
    const start = new Date(`${startDate}T${startTime || '00:00'}`)
    const end = new Date(`${endDate}T${endTime || '00:00'}`)
    if (end < start) {
      setError('The end date/time must be after the start date/time.')
      return
    }
    onSubmit({ title: trimmed, allDay, start, end })
    onClose()
  }

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div
        className="task-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="New task"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="task-dialog-title">New task</h2>
        <form onSubmit={handleSubmit}>
          <label className="field">
            <span className="field-label">Title</span>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Math homework"
              autoFocus
            />
          </label>

          <label className="field field--check">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(event) => setAllDay(event.target.checked)}
            />
            <span className="field-label">All day</span>
          </label>

          <div className={`field-row${allDay ? ' field-row--single' : ''}`}>
            <label className="field">
              <span className="field-label">Start date</span>
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                required
              />
            </label>
            {!allDay && (
              <label className="field">
                <span className="field-label">Start time</span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                />
              </label>
            )}
          </div>

          <div className={`field-row${allDay ? ' field-row--single' : ''}`}>
            <label className="field">
              <span className="field-label">End date</span>
              <input
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                required
              />
            </label>
            {!allDay && (
              <label className="field">
                <span className="field-label">End time</span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                />
              </label>
            )}
          </div>

          {error && (
            <p className="dialog-error" role="alert">
              {error}
            </p>
          )}

          <div className="dialog-actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary">
              Create task
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default TaskDialog
