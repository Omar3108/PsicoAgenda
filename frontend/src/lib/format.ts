import type { EstadoPaciente, EstadoSesion, MetodoPago, Moneda } from '../types/clinica'

export function formatUsd(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0
  const abs = Math.abs(value).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return value < 0 ? `-$${abs}` : `$${abs}`
}

export function formatTime(iso: string): string {
  const date = new Date(iso)
  return date.toLocaleTimeString('es-VE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso)
  return date.toLocaleDateString('es-VE', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  })
}

export function formatLongDate(date: Date): string {
  return date.toLocaleDateString('es-VE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function toLocalDateKeyFromIso(iso: string): string {
  return toLocalDateKey(new Date(iso))
}

export function toLocalTimeInputValue(iso: string): string {
  const d = new Date(iso)
  const h = String(d.getHours()).padStart(2, '0')
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${h}:${m}`
}

export function buildLocalIsoWithOffset(dateStr: string, timeStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const [hh, mm] = timeStr.split(':').map(Number)
  const local = new Date(y, m - 1, d, hh, mm, 0, 0)
  const offsetMinutes = -local.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const absOffset = Math.abs(offsetMinutes)
  const offH = String(Math.floor(absOffset / 60)).padStart(2, '0')
  const offM = String(absOffset % 60).padStart(2, '0')
  return `${dateStr}T${timeStr}:00${sign}${offH}:${offM}`
}

export const ESTADO_PACIENTE_LABEL: Record<EstadoPaciente, string> = {
  ACTIVO: 'Activo',
  EN_PAUSA: 'En pausa',
  ALTA: 'Alta',
}

export const ESTADO_SESION_LABEL: Record<EstadoSesion, string> = {
  PROGRAMADA: 'Programada',
  REALIZADA: 'Realizada',
  INASISTENCIA: 'Inasistencia',
  CANCELADA_A_TIEMPO: 'Cancelada a tiempo',
}

export const METODO_PAGO_LABEL: Record<MetodoPago, string> = {
  ZELLE: 'Zelle',
  PAGO_MOVIL: 'Pago Móvil',
  PAYPAL: 'PayPal',
  BINANCE: 'Binance',
  TRANSFERENCIA: 'Transferencia',
  TARJETA: 'Tarjeta',
  EFECTIVO: 'Efectivo',
}

export function formatMoney(amount: number, moneda: Moneda): string {
  const value = Number.isFinite(amount) ? amount : 0
  const formatted = Math.abs(value).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const prefix = moneda === 'USD' ? '$' : moneda === 'EUR' ? '€' : 'Bs. '
  return value < 0 ? `-${prefix}${formatted}` : `${prefix}${formatted}`
}
