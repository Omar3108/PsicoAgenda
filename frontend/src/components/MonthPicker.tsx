import { useEffect, useMemo, useRef, useState } from 'react'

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
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        onClick={() => {
          if (Number.isFinite(yearPart)) setViewYear(yearPart)
          setOpen((prev) => !prev)
        }}
        className="ui-input min-w-44 rounded-xl px-3.5 py-2 text-xs font-medium flex items-center justify-between gap-2 text-left active:scale-[0.99]"
      >
        <span>{label}</span>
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
        <div className="ui-card absolute left-0 z-50 mt-2 w-64 rounded-2xl p-3.5 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setViewYear((y) => y - 1)}
              aria-label="Año anterior"
              className="ui-btn-secondary h-8 w-8 rounded-xl flex items-center justify-center text-xs active:scale-95"
            >
              ‹
            </button>
            <span className="text-xs font-bold text-[var(--text-main)]">{viewYear}</span>
            <button
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              aria-label="Año siguiente"
              className="ui-btn-secondary h-8 w-8 rounded-xl flex items-center justify-center text-xs active:scale-95"
            >
              ›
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
                  className={`rounded-xl py-2 text-xs font-medium transition active:scale-95 ${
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
        </div>
      )}
    </div>
  )
}
