import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePopoverPosition } from '../lib/usePopoverPosition'

interface PhoneInputProps {
  id?: string
  value: string
  onChange: (formattedInternational: string) => void
}

const COUNTRY_CODES: { code: string; iso: string; name: string }[] = [
  { code: '+58', iso: 'VE', name: 'Venezuela' },
  { code: '+1', iso: 'US', name: 'Estados Unidos / Canadá' },
  { code: '+34', iso: 'ES', name: 'España' },
  { code: '+57', iso: 'CO', name: 'Colombia' },
  { code: '+52', iso: 'MX', name: 'México' },
  { code: '+54', iso: 'AR', name: 'Argentina' },
  { code: '+56', iso: 'CL', name: 'Chile' },
  { code: '+51', iso: 'PE', name: 'Perú' },
  { code: '+593', iso: 'EC', name: 'Ecuador' },
  { code: '+507', iso: 'PA', name: 'Panamá' },
  { code: '+55', iso: 'BR', name: 'Brasil' },
  { code: '+44', iso: 'UK', name: 'Reino Unido' },
  { code: '+33', iso: 'FR', name: 'Francia' },
  { code: '+49', iso: 'DE', name: 'Alemania' },
  { code: '+39', iso: 'IT', name: 'Italia' },
  { code: '+351', iso: 'PT', name: 'Portugal' },
]

function parseInitialPhone(raw: string): { dialCode: string; localNumber: string } {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { dialCode: '+58', localNumber: '' }
  }
  const matched = trimmed.match(/^(\+\d{1,4})\s*(.*)$/)
  if (matched) {
    return {
      dialCode: matched[1],
      localNumber: matched[2].replace(/\D/g, ''),
    }
  }
  const digits = trimmed.replace(/\D/g, '')
  if (digits.startsWith('0') && digits.length === 11) {
    return { dialCode: '+58', localNumber: digits.slice(1) }
  }
  return { dialCode: '+58', localNumber: digits }
}

export function PhoneInput({ id, value, onChange }: PhoneInputProps) {
  const initial = parseInitialPhone(value)
  const [dialCode, setDialCode] = useState(initial.dialCode)
  const [customCode, setCustomCode] = useState(
    COUNTRY_CODES.some((c) => c.code === initial.dialCode) ? '' : initial.dialCode,
  )
  const [isCustom, setIsCustom] = useState(
    !COUNTRY_CODES.some((c) => c.code === initial.dialCode),
  )
  const [localNumber, setLocalNumber] = useState(initial.localNumber)
  const [open, setOpen] = useState(false)

  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const coords = usePopoverPosition({
    open,
    triggerRef,
    minWidth: 230,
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

  function emit(code: string, num: string) {
    const cleanNum = num.replace(/\D/g, '')
    if (!cleanNum) {
      onChange('')
      return
    }
    const cleanCode = code.startsWith('+') ? code : `+${code.replace(/\D/g, '')}`
    onChange(`${cleanCode} ${cleanNum}`)
  }

  function handleSelectCode(val: string) {
    setOpen(false)
    if (val === 'OTHER') {
      setIsCustom(true)
      const fallback = customCode || '+'
      setDialCode(fallback)
      emit(fallback, localNumber)
      return
    }
    setIsCustom(false)
    setDialCode(val)
    emit(val, localNumber)
  }

  function handleCustomCodeChange(val: string) {
    const digits = val.replace(/\D/g, '').slice(0, 4)
    const formatted = digits ? `+${digits}` : '+'
    setCustomCode(formatted)
    setDialCode(formatted)
    emit(formatted, localNumber)
  }

  function handleNumberChange(val: string) {
    let digits = val.replace(/\D/g, '')
    if (dialCode === '+58' && digits.startsWith('0') && digits.length > 1) {
      digits = digits.slice(1)
    }
    setLocalNumber(digits)
    emit(dialCode, digits)
  }

  const activeCountry = COUNTRY_CODES.find((c) => c.code === dialCode)

  return (
    <div className="ui-input-group flex items-stretch rounded-xl overflow-hidden">
      {isCustom ? (
        <div className="flex items-center border-r border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 pl-2.5 pr-1.5 w-24 shrink-0">
          <input
            type="tel"
            inputMode="tel"
            value={customCode}
            onChange={(e) => handleCustomCodeChange(e.target.value)}
            placeholder="+58"
            aria-label="Código de país personalizado"
            className="w-full min-w-0 bg-transparent py-2.5 text-xs font-mono font-semibold text-[var(--text-main)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => handleSelectCode('+58')}
            title="Volver a lista de países"
            className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] px-1"
          >
            ✕
          </button>
        </div>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          aria-label="Código de país"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="flex items-center justify-between gap-1.5 w-24 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 px-2.5 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-main)] transition-colors"
        >
          <span className="truncate tabular-nums">
            {activeCountry ? `${activeCountry.iso} ${activeCountry.code}` : dialCode}
          </span>
          <svg
            className={`h-3 w-3 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.4}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
          </svg>
        </button>
      )}

      <input
        id={id}
        type="tel"
        inputMode="tel"
        value={localNumber}
        onChange={(e) => handleNumberChange(e.target.value)}
        placeholder="4144004947"
        className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm font-medium tabular-nums text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none"
      />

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
              width: 236,
              transformOrigin: coords.placement === 'top' ? 'bottom left' : 'top left',
            }}
            className="ui-popover z-[80] rounded-2xl p-1.5 max-h-60 overflow-y-auto space-y-0.5"
          >
            {COUNTRY_CODES.map((c) => {
              const selected = c.code === dialCode
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => handleSelectCode(c.code)}
                  className={`w-full rounded-xl px-2.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                    selected
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                      : 'text-[var(--text-main)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <span className="truncate">
                    <span className="font-mono text-[10px] font-bold mr-1.5 text-[var(--text-muted)]">
                      {c.iso}
                    </span>
                    {c.name}
                  </span>
                  <span className="font-mono text-[11px] font-semibold tabular-nums shrink-0">
                    {c.code}
                  </span>
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => handleSelectCode('OTHER')}
              className="w-full rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-soft)] transition-colors border-t border-[var(--border-subtle)] mt-1 pt-2"
            >
              Otro código...
            </button>
          </div>,
          document.body,
        )}
    </div>
  )
}
