import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePopoverPosition } from '../lib/usePopoverPosition'

export interface SelectOption {
  value: string
  label: string
  code?: string
  meta?: string
  dotClass?: string
  disabled?: boolean
}

interface SelectFieldProps {
  id?: string
  ariaLabel?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  searchable?: boolean
  searchPlaceholder?: string
  compact?: boolean
  disabled?: boolean
  className?: string
  minPopoverWidth?: number
  align?: 'left' | 'right'
}

export function SelectField({
  id,
  ariaLabel,
  value,
  onChange,
  options,
  placeholder = 'Seleccionar...',
  searchable = false,
  searchPlaceholder = 'Buscar...',
  compact = false,
  disabled = false,
  className = '',
  minPopoverWidth = 220,
  align = 'left',
}: SelectFieldProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const coords = usePopoverPosition({
    open,
    triggerRef,
    minWidth: minPopoverWidth,
    maxHeight: 300,
    matchTriggerWidth: true,
    align,
  })

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value],
  )

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.code && o.code.toLowerCase().includes(q)) ||
        (o.meta && o.meta.toLowerCase().includes(q)),
    )
  }, [options, query])

  useEffect(() => {
    if (!open) return
    if (searchable) {
      const t = window.setTimeout(() => searchRef.current?.focus(), 20)
      return () => window.clearTimeout(t)
    }
  }, [open, searchable])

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
      setQuery('')
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
        setQuery('')
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey, true)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey, true)
    }
  }, [open])

  function handleSelect(optValue: string) {
    onChange(optValue)
    setOpen(false)
    setQuery('')
  }

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return
          setOpen((prev) => {
            if (prev) setQuery('')
            return !prev
          })
        }}
        className={`ui-input w-full rounded-xl flex items-center justify-between gap-2 text-left active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed ${
          compact ? 'px-3 py-2 text-xs font-semibold' : 'px-3.5 py-2.5 text-sm font-medium'
        } ${open ? 'border-[var(--border-focus)] ring-3 ring-[var(--accent-ring)]' : ''}`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {selected?.dotClass && (
            <span className={`h-2 w-2 rounded-full shrink-0 ${selected.dotClass}`} />
          )}
          {selected?.code && (
            <span className="rounded bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-secondary)] shrink-0">
              {selected.code}
            </span>
          )}
          <span
            className={`truncate ${
              selected ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)]'
            }`}
          >
            {selected ? selected.label : placeholder}
          </span>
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
            role="listbox"
            style={{
              position: 'fixed',
              top: coords.placement === 'bottom' ? coords.top : undefined,
              bottom: coords.placement === 'top' ? window.innerHeight - coords.top : undefined,
              left: coords.left,
              width: coords.width,
              transformOrigin: coords.placement === 'top' ? 'bottom left' : 'top left',
            }}
            className="ui-popover z-[80] rounded-2xl overflow-hidden flex flex-col"
          >
            {searchable && (
              <div className="p-2 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50">
                <div className="ui-input-group flex items-center rounded-xl px-2.5">
                  <svg
                    className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full min-w-0 bg-transparent px-2 py-1.5 text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
              {filteredOptions.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-[var(--text-muted)]">
                  Sin resultados
                </p>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onClick={() => handleSelect(opt.value)}
                      className={`w-full rounded-xl px-2.5 py-2 text-left flex items-center justify-between gap-2 transition-[background-color,color] duration-120 disabled:opacity-45 disabled:cursor-not-allowed ${
                        isSelected
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                          : 'text-[var(--text-main)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 flex-1">
                        {opt.dotClass && (
                          <span className={`h-2 w-2 rounded-full shrink-0 ${opt.dotClass}`} />
                        )}
                        {opt.code && (
                          <span className="rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-secondary)] shrink-0">
                            {opt.code}
                          </span>
                        )}
                        <span className="truncate text-xs">{opt.label}</span>
                      </span>

                      <span className="flex items-center gap-2 shrink-0">
                        {opt.meta && (
                          <span className="text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
                            {opt.meta}
                          </span>
                        )}
                        {isSelected && (
                          <svg
                            className="h-3.5 w-3.5 text-[var(--accent)] shrink-0"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2.6}
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </span>
                    </button>
                  )
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
