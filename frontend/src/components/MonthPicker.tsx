import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePopoverPosition } from '../lib/usePopoverPosition'

interface MonthPickerProps {
  id?: string
  value: string // YYYY-MM
  onChange: (value: string) => void
  className?: string
}

const MONTHS_SHORT = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
]

const MONTHS_FULL = [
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

export function MonthPicker({ id, value, onChange, className = '' }: MonthPickerProps) {
  const [open, setOpen] = useState(false)
  const [yearPart, monthPart] = value.split('-').map(Number)
  const [viewYear, setViewYear] = useState<number>(() =>
    Number.isFinite(yearPart) ? yearPart : new Date().getFullYear(),
  )
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const coords = usePopoverPosition({
    open,
    triggerRef,
    minWidth: 264,
    maxHeight: 260,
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

  const label = useMemo(() => {
    if (Number.isFinite(yearPart) && Number.isFinite(monthPart) && monthPart >= 1 && monthPart <= 12) {
      return `${MONTHS_FULL[monthPart - 1]} ${yearPart}`
    }
    return value
  }, [value, yearPart, monthPart])

  function selectMonth(monthIndex: number) {
    const mm = String(monthIndex + 1).padStart(2, '0')
    onChange(`${viewYear}-${mm}`)
    setOpen(false)
  }

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-expanded={open}
        onClick={() => {
          if (Number.isFinite(yearPart)) setViewYear(yearPart)
          setOpen((prev) => !prev)
        }}
        className={`ui-input min-w-46 rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between gap-2.5 text-left active:scale-[0.99] ${
          open ? 'border-[var(--border-focus)] ring-3 ring-[var(--accent-ring)]' : ''
        }`}
      >
        <span className="flex items-center gap-2">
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
          <span className="tabular-nums">{label}</span>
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
              width: 264,
              transformOrigin: coords.placement === 'top' ? 'bottom left' : 'top left',
            }}
            className="ui-popover z-[80] rounded-2xl p-3.5"
          >
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={() => setViewYear((y) => y - 1)}
                aria-label="Año anterior"
                className="ui-btn-secondary h-8 w-8 rounded-lg flex items-center justify-center"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <span className="text-xs font-bold tracking-tight tabular-nums text-[var(--text-main)]">
                {viewYear}
              </span>
              <button
                type="button"
                onClick={() => setViewYear((y) => y + 1)}
                aria-label="Año siguiente"
                className="ui-btn-secondary h-8 w-8 rounded-lg flex items-center justify-center"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {MONTHS_SHORT.map((mName, idx) => {
                const isSelected = viewYear === yearPart && idx + 1 === monthPart
                return (
                  <button
                    key={mName}
                    type="button"
                    onClick={() => selectMonth(idx)}
                    className={`rounded-xl py-2 text-xs font-medium transition-[background-color,color,transform] duration-150 active:scale-95 ${
                      isSelected
                        ? 'bg-[var(--accent)] text-white font-semibold shadow-xs'
                        : 'text-[var(--text-main)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {mName}
                  </button>
                )
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
