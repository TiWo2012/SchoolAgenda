import { useEffect, useState } from 'react'
import WeekCalendar from './components/WeekCalendar'
import type { Task } from './types'

const STORAGE_KEY = 'school-agenda.tasks'

/** Load tasks from localStorage, tolerating missing or corrupt data. */
function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed
      .filter(
        (item): item is Record<string, unknown> =>
          typeof item === 'object' && item !== null,
      )
      .map((item) => ({
        id: String(item.id ?? crypto.randomUUID()),
        title: String(item.title ?? ''),
        allDay: Boolean(item.allDay),
        start: new Date(String(item.start)),
        end: new Date(String(item.end)),
      }))
      .filter(
        (task) =>
          !Number.isNaN(task.start.getTime()) && !Number.isNaN(task.end.getTime()),
      )
  } catch {
    return []
  }
}

function App() {
  const [tasks, setTasks] = useState<Task[]>(loadTasks)

  // Persist on every change; if storage is unavailable (private mode,
  // quota), keep working with the in-memory list.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
    } catch {
      // ignore write failures
    }
  }, [tasks])

  const addTask = (task: Omit<Task, 'id'>) => {
    setTasks((prev) => [...prev, { ...task, id: crypto.randomUUID() }])
  }

  return (
    <main>
      <WeekCalendar tasks={tasks} onCreateTask={addTask} />
    </main>
  )
}

export default App
