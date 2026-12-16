import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePopoverPosition } from '../lib/usePopoverPosition'

interface TimePickerProps {
  id?: string
  value: string // HH:MM (24h)
  onChange: (value: string) => void
  className?: string
}

const QUICK_SLOTS = [
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '13:00',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
]

function parseTime(value: string): { hours: number; minutes: number } {
  const [hStr, mStr] = value.split(':')
  const hours = Number(hStr)
  const minutes = Number(mStr)
  return {
    hours: Number.isFinite(hours) && hours >= 0 && hours <= 23 ? hours : 9,
    minutes: Number.isFinite(minutes) && minutes >= 0 && minutes <= 59 ? minutes : 0,
  }
}

function format12h(hours: number, minutes: number): string {
  const period = hours >= 12 ? 'p. m.' : 'a. m.'
  const h12 = hours % 12 === 0 ? 12 : hours % 12
  return `${String(h12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`
}

function to24h(hours: number, minutes: number): string {
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

export function TimePicker({ id, value, onChange, className = '' }: TimePickerProps) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const { hours, minutes } = useMemo(() => parseTime(value), [value])

  const coords = usePopoverPosition({
    open,
    triggerRef,
    minWidth: 276,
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

  function stepHours(delta: number) {
    const next = (hours + delta + 24) % 24
    onChange(to24h(next, minutes))
  }

  function stepMinutes(delta: number) {
    const next = (minutes + delta + 60) % 60
    onChange(to24h(hours, next))
  }

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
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
              d="M12 6v6l4 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span className="truncate font-medium tabular-nums">{format12h(hours, minutes)}</span>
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
              width: Math.min(284, window.innerWidth - 24),
              transformOrigin: coords.placement === 'top' ? 'bottom left' : 'top left',
            }}
            className="ui-popover z-[80] rounded-2xl p-3.5 space-y-3"
          >
            {/* Ajuste fino HH : MM */}
            <div className="ui-well rounded-xl p-2.5 flex items-center justify-center gap-3">
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepHours(1)}
                  aria-label="Sumar hora"
                  className="ui-btn-secondary h-7 w-11 rounded-lg flex items-center justify-center"
                >
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                  </svg>
                </button>
                <span className="text-base font-bold tabular-nums text-[var(--text-main)]">
                  {String(hours).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => stepHours(-1)}
                  aria-label="Restar hora"
                  className="ui-btn-secondary h-7 w-11 rounded-lg flex items-center justify-center"
                >
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>

              <span className="text-lg font-bold text-[var(--text-muted)]">:</span>

              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepMinutes(15)}
                  aria-label="Sumar 15 minutos"
                  className="ui-btn-secondary h-7 w-11 rounded-lg flex items-center justify-center"
                >
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                  </svg>
                </button>
                <span className="text-base font-bold tabular-nums text-[var(--text-main)]">
                  {String(minutes).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => stepMinutes(-15)}
                  aria-label="Restar 15 minutos"
                  className="ui-btn-secondary h-7 w-11 rounded-lg flex items-center justify-center"
                >
                  <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Horarios frecuentes de consulta */}
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Horarios frecuentes
              </p>
              <div className="grid grid-cols-3 gap-1 max-h-40 overflow-y-auto pr-0.5">
                {QUICK_SLOTS.map((slot) => {
                  const active = slot === value
                  const parsed = parseTime(slot)
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        onChange(slot)
                        setOpen(false)
                      }}
                      className={`rounded-lg py-1.5 text-[11px] font-medium tabular-nums transition-[background-color,color,transform] duration-150 active:scale-95 ${
                        active
                          ? 'bg-[var(--accent)] text-white font-semibold shadow-xs'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {format12h(parsed.hours, parsed.minutes).replace(' a. m.', 'am').replace(' p. m.', 'pm')}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
