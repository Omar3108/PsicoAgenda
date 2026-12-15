interface NumberInputProps {
  id?: string
  value: string
  onChange: (value: string) => void
  step?: number
  min?: number
  max?: number
  decimals?: number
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
    <div className={`relative flex items-center ${className}`}>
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
        className="ui-input w-full rounded-xl pl-3.5 pr-10 py-2.5 text-sm"
      />
      <div className="absolute right-1.5 inset-y-1.5 flex flex-col justify-center gap-0.5">
        <button
          type="button"
          tabIndex={-1}
          onClick={() => adjust(1)}
          aria-label="Aumentar valor"
          className="flex h-4 w-6 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] active:scale-90 transition"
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
          className="flex h-4 w-6 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] active:scale-90 transition"
        >
          <svg className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>
    </div>
  )
}
