import { useState } from 'react'
import WeekCalendar from './components/WeekCalendar'
import type { Task } from './types'

function App() {
  const [tasks, setTasks] = useState<Task[]>([])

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
