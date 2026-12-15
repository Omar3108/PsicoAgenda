import { useState } from 'react'

interface PhoneInputProps {
  id?: string
  value: string
  onChange: (formattedInternational: string) => void
}

const COUNTRY_CODES: { code: string; label: string }[] = [
  { code: '+58', label: '🇻🇪 +58' },
  { code: '+1', label: '🇺🇸 +1' },
  { code: '+34', label: '🇪🇸 +34' },
  { code: '+57', label: '🇨🇴 +57' },
  { code: '+52', label: '🇲🇽 +52' },
  { code: '+54', label: '🇦🇷 +54' },
  { code: '+56', label: '🇨🇱 +56' },
  { code: '+51', label: '🇵🇪 +51' },
  { code: '+593', label: '🇪🇨 +593' },
  { code: '+507', label: '🇵🇦 +507' },
  { code: '+55', label: '🇧🇷 +55' },
  { code: '+44', label: '🇬🇧 +44' },
  { code: '+33', label: '🇫🇷 +33' },
  { code: '+49', label: '🇩🇪 +49' },
  { code: '+39', label: '🇮🇹 +39' },
  { code: '+351', label: '🇵🇹 +351' },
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
    // Si selecciona +58 y pega un número empezando por 0 (ej. 0414...), quitar el 0 inicial
    if (dialCode === '+58' && digits.startsWith('0') && digits.length > 1) {
      digits = digits.slice(1)
    }
    setLocalNumber(digits)
    emit(dialCode, digits)
  }

  return (
    <div className="flex gap-2">
      {isCustom ? (
        <div className="flex items-center gap-1 w-28 shrink-0">
          <input
            type="tel"
            inputMode="tel"
            value={customCode}
            onChange={(e) => handleCustomCodeChange(e.target.value)}
            placeholder="+58"
            aria-label="Código de país personalizado"
            className="ui-input w-full rounded-xl px-2.5 py-2.5 text-sm font-mono"
          />
          <button
            type="button"
            onClick={() => handleSelectCode('+58')}
            title="Volver a lista de países"
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] px-1"
          >
            ✕
          </button>
        </div>
      ) : (
        <select
          aria-label="Código de país"
          value={dialCode}
          onChange={(e) => handleSelectCode(e.target.value)}
          className="ui-input w-28 shrink-0 rounded-xl px-2.5 py-2.5 text-xs font-medium"
        >
          {COUNTRY_CODES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.label}
            </option>
          ))}
          <option value="OTHER">Otro...</option>
        </select>
      )}

      <input
        id={id}
        type="tel"
        inputMode="tel"
        value={localNumber}
        onChange={(e) => handleNumberChange(e.target.value)}
        placeholder="4144004947"
        className="ui-input flex-1 min-w-0 rounded-xl px-3.5 py-2.5 text-sm"
      />
    </div>
  )
}
