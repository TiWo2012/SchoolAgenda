import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import TaskDialog from './TaskDialog'
import type { Task } from '../types'
import './WeekCalendar.css'

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

/** Gap between day squares, must match the `--day-gap` CSS variable. */
const DAY_GAP = 12
/** Calendar padding, must match the `.calendar` padding in CSS. */
const CALENDAR_PADDING = 16
/** Margin below the header, must match `.calendar-header` margin. */
const HEADER_MARGIN = 12
/** Gutter holding the week numbers, must match `--week-number-width` in CSS. */
const WEEK_NUMBER_COLUMN = 36
/** Squares never shrink below / grow above these bounds. */
const MIN_DAY_SIZE = 96
const MAX_DAY_SIZE = 300
/** Hold a day card this long with the primary button to create a task. */
const LONG_PRESS_MS = 500
/** Extra weeks to load whenever scrolling reaches either end. */
const SCROLL_CHUNK = 8

interface WeekInfo {
  week: number
  year: number
}

/** ISO-8601 week number (week 1 contains the first Thursday of the year). */
function getISOWeek(date: Date): WeekInfo {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7)
  return { week, year: d.getUTCFullYear() }
}

/** Monday 00:00 of the week containing `date`. */
function startOfWeek(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const daysSinceMonday = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - daysSinceMonday)
  return d
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function formatDay(date: Date): string {
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

/** Tasks overlapping the given day, all-day first, then by start time. */
function tasksForDay(tasks: Task[], day: Date): Task[] {
  const dayStart = new Date(day)
  dayStart.setHours(0, 0, 0, 0)
  const dayEnd = new Date(day)
  dayEnd.setHours(23, 59, 59, 999)

  return tasks
    .filter((task) => task.start <= dayEnd && task.end >= dayStart)
    .sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1
      return a.start.getTime() - b.start.getTime()
    })
}

interface WeekCalendarProps {
  tasks: Task[]
  onCreateTask: (task: Omit<Task, 'id'>) => void
}

interface WeekRow {
  key: string
  week: number
  days: Date[]
}

interface MonthSection {
  key: string
  label: string
  weeks: WeekRow[]
}

function WeekCalendar({ tasks, onCreateTask }: WeekCalendarProps) {
  const containerRef = useRef<HTMLElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const topSentinelRef = useRef<HTMLDivElement>(null)
  const bottomSentinelRef = useRef<HTMLDivElement>(null)

  const [layout, setLayout] = useState({
    daySize: MIN_DAY_SIZE,
    weeksPerScreen: 1,
    viewportHeight: 600,
  })
  // First rendered week (its Monday) and how many weeks are loaded so far.
  const [rangeStart, setRangeStart] = useState(() => startOfWeek(new Date()))
  const [weekCount, setWeekCount] = useState(() => {
    const estimatedHeight = window.innerHeight - 180
    const screens = Math.max(
      1,
      Math.floor((estimatedHeight + DAY_GAP) / (MIN_DAY_SIZE + DAY_GAP)),
    )
    return screens * 2
  })

  // Task creation dialog: which day to pre-fill and a key so the dialog
  // resets its form state every time it is opened.
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogDate, setDialogDate] = useState(() => new Date())
  const [dialogKey, setDialogKey] = useState(0)
  const dialogOpenRef = useRef(false)

  // Infinite-scroll guards: avoid overlapping loads and keep the viewport
  // still while weeks are inserted above.
  const loadingRef = useRef(false)
  const prependHeightRef = useRef(0)

  const pressTimerRef = useRef<number | null>(null)

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current)
      pressTimerRef.current = null
    }
  }

  // Clear any pending long-press timer when the component unmounts.
  useEffect(() => clearPressTimer, [])

  const openDialogFor = (date: Date) => {
    clearPressTimer()
    if (dialogOpenRef.current) return
    dialogOpenRef.current = true
    setDialogDate(date)
    setDialogKey((key) => key + 1)
    setDialogOpen(true)
  }

  const closeDialog = () => {
    dialogOpenRef.current = false
    setDialogOpen(false)
  }

  const handleDayPointerDown = (date: Date) => (event: ReactPointerEvent) => {
    // Only the primary button / touch can trigger a long press.
    if (event.button !== 0) return
    clearPressTimer()
    pressTimerRef.current = window.setTimeout(
      () => openDialogFor(date),
      LONG_PRESS_MS,
    )
  }

  // Size the day squares and the scroll viewport to the available space:
  // as many full week rows per screen as fit, then grow the squares to fill
  // the leftover width and height.
  useEffect(() => {
    const update = () => {
      const container = containerRef.current
      const header = headerRef.current
      if (!container || !header) return

      const containerWidth = container.clientWidth
      const containerTop = container.getBoundingClientRect().top
      const headerHeight = header.offsetHeight

      const availableHeight =
        window.innerHeight -
        containerTop -
        CALENDAR_PADDING -
        headerHeight -
        HEADER_MARGIN -
        CALENDAR_PADDING

      // Most weeks that fit at the minimum square size…
      const weeks = Math.max(
        1,
        Math.floor((availableHeight + DAY_GAP) / (MIN_DAY_SIZE + DAY_GAP)),
      )
      // …then grow the squares to use the leftover height and the full width.
      const heightBased = Math.floor((availableHeight + DAY_GAP) / weeks - DAY_GAP)
      const widthBased = Math.floor(
        (containerWidth - CALENDAR_PADDING * 2 - DAY_GAP * 7 - WEEK_NUMBER_COLUMN) / 7,
      )

      setLayout({
        weeksPerScreen: weeks,
        daySize: clamp(Math.min(widthBased, heightBased), MIN_DAY_SIZE, MAX_DAY_SIZE),
        viewportHeight: Math.max(200, availableHeight),
      })
    }

    update()
    window.addEventListener('resize', update)
    const observer = new ResizeObserver(update)
    if (containerRef.current) observer.observe(containerRef.current)
    if (headerRef.current) observer.observe(headerRef.current)
    return () => {
      window.removeEventListener('resize', update)
      observer.disconnect()
    }
  }, [])

  // Infinite scroll: load more weeks whenever a sentinel enters the viewport.
  useEffect(() => {
    const scroller = scrollRef.current
    const top = topSentinelRef.current
    const bottom = bottomSentinelRef.current
    if (!scroller || !top || !bottom) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (loadingRef.current) return
        for (const entry of entries) {
          if (entry.target === top && entry.isIntersecting && scroller.scrollTop <= 2) {
            loadingRef.current = true
            prependHeightRef.current = scroller.scrollHeight
            setRangeStart((prev) => addDays(prev, -SCROLL_CHUNK * 7))
            setWeekCount((count) => count + SCROLL_CHUNK)
            break
          }
          if (entry.target === bottom && entry.isIntersecting) {
            loadingRef.current = true
            setWeekCount((count) => count + SCROLL_CHUNK)
            break
          }
        }
      },
      { root: scroller, rootMargin: '300px 0px' },
    )

    observer.observe(top)
    observer.observe(bottom)
    return () => observer.disconnect()
  }, [])

  // Re-arm the loader once the new weeks have rendered.
  useEffect(() => {
    loadingRef.current = false
  }, [rangeStart, weekCount])

  // Keep the viewport still when weeks were inserted above.
  useLayoutEffect(() => {
    if (prependHeightRef.current > 0) {
      const scroller = scrollRef.current
      if (scroller) {
        scroller.scrollTop += scroller.scrollHeight - prependHeightRef.current
      }
      prependHeightRef.current = 0
    }
  })

  const weeks: WeekRow[] = Array.from({ length: weekCount }, (_, index) => {
    const start = addDays(rangeStart, index * 7)
    const { week } = getISOWeek(start)
    const days = DAY_LABELS.map((_, dayIndex) => addDays(start, dayIndex))
    return { key: start.toISOString(), week, days }
  })

  // Group consecutive weeks by month so each month boundary gets a divider.
  const sections: MonthSection[] = []
  for (const week of weeks) {
    const label = week.days[0].toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    })
    const previous = sections[sections.length - 1]
    if (!previous || previous.label !== label) {
      sections.push({ key: `${week.key}-month`, label, weeks: [week] })
    } else {
      previous.weeks.push(week)
    }
  }

  const firstDate = weeks[0].days[0]
  const lastDate = weeks[weeks.length - 1].days[6]
  const rangeLabel =
    firstDate.getMonth() === lastDate.getMonth()
      ? `${formatDay(firstDate)} – ${lastDate.getDate()} ${firstDate.getFullYear()}`
      : `${formatDay(firstDate)} – ${formatDay(lastDate)} ${lastDate.getFullYear()}`

  const goToPage = (offset: number) => {
    setRangeStart(addDays(rangeStart, offset * 7 * layout.weeksPerScreen))
    scrollRef.current?.scrollTo({ top: 0 })
  }

  const goToToday = () => {
    setRangeStart(startOfWeek(new Date()))
    scrollRef.current?.scrollTo({ top: 0 })
  }

  const today = new Date()

  const daySizeStyle = { '--day-size': `${layout.daySize}px` } as CSSProperties

  return (
    <section className="calendar" ref={containerRef} style={daySizeStyle}>
      <header className="calendar-header" ref={headerRef}>
        <div className="calendar-title">
          <h1>{rangeLabel}</h1>
        </div>
        <div className="calendar-actions">
          <nav className="calendar-nav">
            <button type="button" onClick={() => goToPage(-1)} aria-label="Previous weeks">
              ‹
            </button>
            <button type="button" onClick={goToToday}>
              Today
            </button>
            <button type="button" onClick={() => goToPage(1)} aria-label="Next weeks">
              ›
            </button>
          </nav>
          <button
            type="button"
            className="add-task-btn"
            aria-label="Add task"
            title="Add task"
            onClick={() => openDialogFor(new Date())}
          >
            +
          </button>
        </div>
      </header>

      <div
        className="week-grid-scroll"
        ref={scrollRef}
        style={{ height: layout.viewportHeight }}
      >
        <div className="week-grid">
          <div className="scroll-sentinel" ref={topSentinelRef} aria-hidden="true" />
          {sections.map((section) => (
            <div className="month-section" key={section.key}>
              <div className="month-divider">{section.label}</div>
              {section.weeks.map(({ key, week, days }) => (
                <div className="week-row" key={key}>
                  <span className="week-number">{week}</span>
                  {days.map((date, index) => {
                    const isWeekend = index >= 5
                    const isToday = isSameDay(date, today)
                    const className = [
                      'day-card',
                      isWeekend ? 'day-card--weekend' : '',
                      isToday ? 'day-card--today' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')

                    const dayTasks = tasksForDay(tasks, date)

                    return (
                      <article
                        key={date.toISOString()}
                        className={className}
                        title="Right-click or long-press to add a task"
                        onContextMenu={(event) => {
                          event.preventDefault()
                          openDialogFor(date)
                        }}
                        onPointerDown={handleDayPointerDown(date)}
                        onPointerUp={clearPressTimer}
                        onPointerLeave={clearPressTimer}
                        onPointerCancel={clearPressTimer}
                      >
                        <header className="day-card-header">
                          <span className="day-name">{DAY_LABELS[index]}</span>
                          <span className="day-date">{date.getDate()}</span>
                        </header>
                        <div className="day-card-body">
                          {dayTasks.length === 0 ? (
                            <p className="day-empty">No tasks yet</p>
                          ) : (
                            dayTasks.map((task) => (
                              <div
                                key={task.id}
                                className={`task${task.allDay ? ' task--all-day' : ''}`}
                              >
                                {!task.allDay && (
                                  <span className="task-time">
                                    {formatTime(task.start)}–{formatTime(task.end)}
                                  </span>
                                )}
                                <span className="task-title">{task.title}</span>
                              </div>
                            ))
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              ))}
            </div>
          ))}
          <div className="scroll-sentinel" ref={bottomSentinelRef} aria-hidden="true" />
        </div>
      </div>

      {dialogOpen && (
        <TaskDialog
          key={dialogKey}
          initialDate={dialogDate}
          onSubmit={onCreateTask}
          onClose={closeDialog}
        />
      )}
    </section>
  )
}

export default WeekCalendar
