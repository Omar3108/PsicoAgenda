import { formatShortDate, formatTime } from './format'

export function normalizePhoneForWhatsApp(telefono: string | null | undefined): string | null {
  if (!telefono) return null
  const trimmed = telefono.trim()
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 7) return null
  // Si fue guardado sin código internacional y empieza por 0 (legacy local VE), convertir a 58...
  if (!trimmed.startsWith('+') && digits.startsWith('0') && digits.length === 11) {
    return `58${digits.slice(1)}`
  }
  return digits
}

export function buildWhatsAppReminderUrl(
  telefono: string | null | undefined,
  pacienteNombre: string,
  fechaHoraIso: string,
): string | null {
  const normalized = normalizePhoneForWhatsApp(telefono)
  if (!normalized) return null

  const primerNombre = pacienteNombre.trim().split(/\s+/)[0] || pacienteNombre
  const fecha = formatShortDate(fechaHoraIso)
  const hora = formatTime(fechaHoraIso)
  const mensaje = `Hola ${primerNombre}, te recuerdo tu sesión psicológica programada para el ${fecha} a las ${hora}. Por favor confírmame tu asistencia. ¡Gracias!`

  return `https://wa.me/${normalized}?text=${encodeURIComponent(mensaje)}`
}

export function buildWhatsAppContactUrl(telefono: string | null | undefined): string | null {
  const normalized = normalizePhoneForWhatsApp(telefono)
  if (!normalized) return null
  return `https://wa.me/${normalized}`
}
