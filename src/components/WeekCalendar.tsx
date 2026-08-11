import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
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

function WeekCalendar() {
  const containerRef = useRef<HTMLElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const [anchorDate, setAnchorDate] = useState(() => new Date())
  const [layout, setLayout] = useState({ daySize: MIN_DAY_SIZE, weeks: 1 })

  // Fit as many full week rows as the space below the header allows, then
  // grow the day squares to fill the leftover width and height.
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
        weeks,
        daySize: clamp(Math.min(widthBased, heightBased), MIN_DAY_SIZE, MAX_DAY_SIZE),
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

  const weekStart = startOfWeek(anchorDate)

  const weeks = Array.from({ length: layout.weeks }, (_, weekIndex) => {
    const start = new Date(weekStart)
    start.setDate(weekStart.getDate() + weekIndex * 7)
    const { week } = getISOWeek(start)
    const days = DAY_LABELS.map((_, dayIndex) => {
      const date = new Date(start)
      date.setDate(start.getDate() + dayIndex)
      return date
    })
    return { week, days }
  })

  const firstDate = weeks[0].days[0]
  const lastDate = weeks[weeks.length - 1].days[6]
  const rangeLabel =
    firstDate.getMonth() === lastDate.getMonth()
      ? `${formatDay(firstDate)} – ${lastDate.getDate()} ${firstDate.getFullYear()}`
      : `${formatDay(firstDate)} – ${formatDay(lastDate)} ${lastDate.getFullYear()}`

  const goToWeek = (offset: number) => {
    const next = new Date(weekStart)
    next.setDate(weekStart.getDate() + offset * 7 * layout.weeks)
    setAnchorDate(next)
  }

  const goToToday = () => setAnchorDate(new Date())

  const today = new Date()

  const daySizeStyle = { '--day-size': `${layout.daySize}px` } as CSSProperties

  return (
    <section className="calendar" ref={containerRef} style={daySizeStyle}>
      <header className="calendar-header" ref={headerRef}>
        <div className="calendar-title">
          <h1>{rangeLabel}</h1>
        </div>
        <nav className="calendar-nav">
          <button type="button" onClick={() => goToWeek(-1)} aria-label="Previous weeks">
            ‹
          </button>
          <button type="button" onClick={goToToday}>
            Today
          </button>
          <button type="button" onClick={() => goToWeek(1)} aria-label="Next weeks">
            ›
          </button>
        </nav>
      </header>

      <div className="week-grid-scroll">
        <div className="week-grid">
          {weeks.map(({ week, days }) => (
            <div className="week-row" key={days[0].toISOString()}>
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

                return (
                  <article key={date.toISOString()} className={className}>
                    <header className="day-card-header">
                      <span className="day-name">{DAY_LABELS[index]}</span>
                      <span className="day-date">{date.getDate()}</span>
                    </header>
                    <div className="day-card-body">
                      <p className="day-empty">No tasks yet</p>
                    </div>
                  </article>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default WeekCalendar
