import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { toLocalDateKey } from '../lib/format'
import { usePopoverPosition } from '../lib/usePopoverPosition'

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
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const coords = usePopoverPosition({
    open,
    triggerRef,
    minWidth: 288,
    maxHeight: 330,
  })

  useEffect(() => {
    if (!open) return
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return
      }
      setOpen(false)
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey, true)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey, true)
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
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-expanded={open}
        onClick={handleOpen}
        className={`ui-input w-full rounded-xl px-3.5 py-2.5 text-sm flex items-center justify-between gap-2 text-left active:scale-[0.99] ${
          open ? 'border-[var(--border-focus)] ring-3 ring-[var(--accent-ring)]' : ''
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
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
          <span className="truncate capitalize font-medium tabular-nums">{displayLabel}</span>
        </span>
        <svg
          className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2.2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open &&
        coords &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              top: coords.placement === 'bottom' ? coords.top : undefined,
              bottom: coords.placement === 'top' ? window.innerHeight - coords.top : undefined,
              left: coords.left,
              width: Math.min(296, window.innerWidth - 24),
              transformOrigin: coords.placement === 'top' ? 'bottom left' : 'top left',
            }}
            className="ui-popover z-[80] rounded-2xl p-3.5"
          >
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={() =>
                  setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                }
                aria-label="Mes anterior"
                className="ui-btn-secondary h-8 w-8 rounded-lg flex items-center justify-center"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <span className="text-xs font-bold tracking-tight text-[var(--text-main)]">
                {MONTHS_ES[viewDate.getMonth()]} {viewDate.getFullYear()}
              </span>
              <button
                type="button"
                onClick={() =>
                  setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                }
                aria-label="Mes siguiente"
                className="ui-btn-secondary h-8 w-8 rounded-lg flex items-center justify-center"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-1.5">
              {WEEKDAYS.map((w) => (
                <span
                  key={w}
                  className="text-center text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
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
                    className={`relative h-8 rounded-lg text-xs font-medium tabular-nums transition-[background-color,color,transform] duration-150 active:scale-92 ${
                      selected
                        ? 'bg-[var(--accent)] text-white font-bold shadow-xs'
                        : isToday
                          ? 'border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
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
                className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-soft)] transition-colors"
              >
                Ir a hoy
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
