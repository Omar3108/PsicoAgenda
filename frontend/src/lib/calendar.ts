import type { Sesion } from '../types/clinica'

function formatUtcForGoogleCalendar(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  )
}

/**
 * Construye un enlace directo para agregar la sesión al Google Calendar personal
 * de la psicóloga (usando authuser con su correo, sin parámetro `add` de invitados
 * para que nunca se envíe correo ni invitación al paciente).
 */
export function buildGoogleCalendarUrl(
  sesion: Pick<Sesion, 'pacienteNombre' | 'pacienteCodigo' | 'fechaHora' | 'notasSesion'>,
  userEmail?: string | null,
  durationMinutes = 50,
): string {
  const start = new Date(sesion.fechaHora)
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000)

  const title = `Sesión — ${sesion.pacienteNombre} (${sesion.pacienteCodigo})`
  const detailsParts = [
    `Paciente: ${sesion.pacienteNombre} (${sesion.pacienteCodigo})`,
    'Modalidad: Online',
  ]
  if (sesion.notasSesion) {
    detailsParts.push(`Notas: ${sesion.notasSesion}`)
  }

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${formatUtcForGoogleCalendar(start)}/${formatUtcForGoogleCalendar(end)}`,
    details: detailsParts.join('\n'),
  })

  if (userEmail && userEmail.includes('@')) {
    params.set('authuser', userEmail)
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}
