import { useEffect, useMemo, useRef, useState } from 'react'
import { toLocalDateKey } from '../lib/format'

interface DatePickerProps {
  id?: string
  value: string // YYYY-MM-DD
  onChange: (value: string) => void
  className?: string
}

const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']
const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

function parseIsoDate(value: string): Date {
  const parts = value.split('-').map(Number)
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return new Date(parts[0], parts[1] - 1, parts[2])
  }
  return new Date()
}

export function DatePicker({ id, value, onChange, className = '' }: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const [todayKey] = useState<string>(() => toLocalDateKey(new Date()))
  const [viewDate, setViewDate] = useState<Date>(() => parseIsoDate(value))
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const displayLabel = useMemo(() => {
    const d = parseIsoDate(value)
    return d.toLocaleDateString('es-VE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }, [value])

  const cells = useMemo(() => {
    const year = viewDate.getFullYear()
    const month = viewDate.getMonth()
    const firstDay = new Date(year, month, 1)
    const totalDays = new Date(year, month + 1, 0).getDate()
    const startOffset = (firstDay.getDay() + 6) % 7
    const list: (Date | null)[] = Array.from({ length: startOffset }, () => null)
    for (let d = 1; d <= totalDays; d += 1) {
      list.push(new Date(year, month, d))
    }
    return list
  }, [viewDate])

  function handleOpen() {
    setViewDate(parseIsoDate(value))
    setOpen((prev) => !prev)
  }

  function selectDate(d: Date) {
    onChange(toLocalDateKey(d))
    setOpen(false)
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        onClick={handleOpen}
        className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm flex items-center justify-between gap-2 text-left active:scale-[0.99]"
      >
        <span className="truncate capitalize">{displayLabel}</span>
        <svg
          className="h-4 w-4 shrink-0 text-[var(--accent-text)]"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      </button>

      {open && (
        <div className="ui-card absolute left-0 right-0 sm:right-auto sm:w-72 z-50 mt-2 rounded-2xl p-3.5 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() =>
                setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
              }
              aria-label="Mes anterior"
              className="ui-btn-secondary h-8 w-8 rounded-xl flex items-center justify-center text-xs active:scale-95"
            >
              ‹
            </button>
            <span className="text-xs font-bold text-[var(--text-main)]">
              {MONTHS_ES[viewDate.getMonth()]} {viewDate.getFullYear()}
            </span>
            <button
              type="button"
              onClick={() =>
                setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
              }
              aria-label="Mes siguiente"
              className="ui-btn-secondary h-8 w-8 rounded-xl flex items-center justify-center text-xs active:scale-95"
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map((w) => (
              <span
                key={w}
                className="text-center text-[10px] font-semibold uppercase text-[var(--text-muted)]"
              >
                {w}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (!day) return <span key={`empty-${idx}`} className="h-8" />
              const key = toLocalDateKey(day)
              const selected = key === value
              const isToday = key === todayKey
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => selectDate(day)}
                  className={`h-8 rounded-lg text-xs font-medium transition active:scale-95 ${
                    selected
                      ? 'bg-[var(--accent)] text-white font-bold shadow-xs'
                      : isToday
                        ? 'border border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                        : 'text-[var(--text-main)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {day.getDate()}
                </button>
              )
            })}
          </div>

          <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <button
              type="button"
              onClick={() => selectDate(new Date())}
              className="text-[11px] font-semibold text-[var(--accent-text)] hover:underline"
            >
              Ir a hoy
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)]"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
