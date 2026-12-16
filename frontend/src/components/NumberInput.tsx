interface NumberInputProps {
  id?: string
  value: string
  onChange: (value: string) => void
  step?: number
  min?: number
  max?: number
  decimals?: number
  prefix?: string
  placeholder?: string
  required?: boolean
  className?: string
}

export function NumberInput({
  id,
  value,
  onChange,
  step = 1,
  min,
  max,
  decimals = 2,
  prefix,
  placeholder,
  required,
  className = '',
}: NumberInputProps) {
  function adjust(direction: 1 | -1) {
    const current = Number(value)
    const base = Number.isFinite(current) ? current : 0
    let next = base + direction * step
    if (min !== undefined && next < min) next = min
    if (max !== undefined && next > max) next = max
    onChange(next.toFixed(decimals))
  }

  return (
    <div className={`ui-input-group flex items-stretch rounded-xl overflow-hidden ${className}`}>
      {prefix && (
        <span className="flex items-center pl-3 pr-1 text-xs font-semibold text-[var(--text-muted)] select-none">
          {prefix}
        </span>
      )}
      <input
        id={id}
        type="number"
        step="any"
        min={min}
        max={max}
        inputMode="decimal"
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full min-w-0 bg-transparent py-2.5 text-sm font-medium tabular-nums text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none ${
          prefix ? 'pl-1 pr-2' : 'pl-3.5 pr-2'
        }`}
      />
      <div className="flex flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 w-8 shrink-0">
        <button
          type="button"
          tabIndex={-1}
          onClick={() => adjust(1)}
          aria-label="Aumentar valor"
          className="flex-1 flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] active:scale-90 transition-[background-color,color,transform] duration-120 border-b border-[var(--border-subtle)]"
        >
          <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
          </svg>
        </button>
        <button
          type="button"
          tabIndex={-1}
          onClick={() => adjust(-1)}
          aria-label="Disminuir valor"
          className="flex-1 flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] active:scale-90 transition-[background-color,color,transform] duration-120"
        >
          <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>
    </div>
  )
}
