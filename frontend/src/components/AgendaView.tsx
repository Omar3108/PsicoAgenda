import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/authContext'
import { useToast } from '../context/toastContext'
import { apiFetch, ApiError } from '../lib/api'
import { buildGoogleCalendarUrl } from '../lib/calendar'
import {
  ESTADO_SESION_LABEL,
  formatLongDate,
  formatTime,
  formatUsd,
  toLocalDateKey,
  toLocalDateKeyFromIso,
} from '../lib/format'
import { buildWhatsAppReminderUrl } from '../lib/whatsapp'
import type { EstadoSesion, Paciente, Sesion } from '../types/clinica'
import { CobroRapidoModal, type CobroRapidoPaciente } from './CobroRapidoModal'
import { ConfirmDialog } from './ConfirmDialog'
import { ReprogramarSesionModal } from './ReprogramarSesionModal'
import { SesionFormModal } from './SesionFormModal'

type VistaAgenda = 'dia' | 'semana' | 'mes'

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)
}

function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999)
}

function startOfWeekMonday(date: Date): Date {
  const d = startOfDay(date)
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  return d
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

function sesionPillClass(estado: EstadoSesion): string {
  switch (estado) {
    case 'REALIZADA':
      return 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]'
    case 'INASISTENCIA':
      return 'bg-[var(--rose-soft)] text-[var(--rose-text)] border-[var(--rose-border)]'
    case 'CANCELADA_A_TIEMPO':
      return 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-strong)]'
    case 'PROGRAMADA':
      return 'bg-[var(--sky-soft)] text-[var(--sky-text)] border-[var(--sky-border)]'
  }
}

function sesionDotClass(estado: EstadoSesion): string {
  switch (estado) {
    case 'REALIZADA':
      return 'bg-[var(--accent)]'
    case 'INASISTENCIA':
      return 'bg-[var(--rose-text)]'
    case 'CANCELADA_A_TIEMPO':
      return 'bg-[var(--text-muted)]'
    case 'PROGRAMADA':
      return 'bg-[var(--sky-text)]'
  }
}

export function AgendaView() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [vista, setVista] = useState<VistaAgenda>('dia')
  const [fechaSeleccionada, setFechaSeleccionada] = useState<Date>(() => startOfDay(new Date()))
  const [sesiones, setSesiones] = useState<Sesion[]>([])
  const [pacientes, setPacientes] = useState<Paciente[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [showModal, setShowModal] = useState(false)
  const [editingSesion, setEditingSesion] = useState<Sesion | null>(null)
  const [reschedulingSesion, setReschedulingSesion] = useState<Sesion | null>(null)
  const [cobroTarget, setCobroTarget] = useState<{
    paciente: CobroRapidoPaciente
    suggestedAmountUsd?: number
    defaultNota?: string
  } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Sesion | null>(null)

  const [updatingId, setUpdatingId] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [todayKey] = useState<string>(() => toLocalDateKey(new Date()))
  const [nowMs, setNowMs] = useState<number>(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const rango = useMemo(() => {
    if (vista === 'dia') {
      return {
        desde: startOfDay(fechaSeleccionada),
        hasta: endOfDay(fechaSeleccionada),
      }
    }
    if (vista === 'semana') {
      const inicio = startOfWeekMonday(fechaSeleccionada)
      const fin = endOfDay(addDays(inicio, 6))
      return { desde: inicio, hasta: fin }
    }
    const inicioMes = new Date(fechaSeleccionada.getFullYear(), fechaSeleccionada.getMonth(), 1)
    const finMes = new Date(fechaSeleccionada.getFullYear(), fechaSeleccionada.getMonth() + 1, 0)
    return {
      desde: startOfDay(inicioMes),
      hasta: endOfDay(finMes),
    }
  }, [vista, fechaSeleccionada])

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams({
      desde: rango.desde.toISOString(),
      hasta: rango.hasta.toISOString(),
    })

    Promise.all([
      apiFetch<Sesion[]>(`/sesiones?${params.toString()}`),
      apiFetch<Paciente[]>('/pacientes'),
    ])
      .then(([sesionesData, pacientesData]) => {
        if (!cancelled) {
          setError(null)
          setSesiones(sesionesData)
          setPacientes(pacientesData)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Error cargando la agenda')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [rango, reloadKey])

  const pacientesById = useMemo(() => {
    const map = new Map<number, Paciente>()
    for (const p of pacientes) map.set(p.id, p)
    return map
  }, [pacientes])

  const sesionesPorDia = useMemo(() => {
    const map = new Map<string, Sesion[]>()
    for (const s of sesiones) {
      const key = toLocalDateKeyFromIso(s.fechaHora)
      const list = map.get(key) ?? []
      list.push(s)
      map.set(key, list)
    }
    return map
  }, [sesiones])

  const selectedKey = toLocalDateKey(fechaSeleccionada)
  const sesionesDelDia = useMemo(
    () => sesionesPorDia.get(selectedKey) ?? [],
    [sesionesPorDia, selectedKey],
  )

  // Dashboard ligero del día seleccionado
  const resumenDia = useMemo(() => {
    let realizadas = 0
    let programadas = 0
    let facturado = 0
    for (const s of sesionesDelDia) {
      if (s.estado === 'REALIZADA') realizadas += 1
      if (s.estado === 'PROGRAMADA') programadas += 1
      facturado += s.montoFacturadoUsd
    }
    return { total: sesionesDelDia.length, realizadas, programadas, facturado }
  }, [sesionesDelDia])

  // Próxima cita (solo cuando se mira el día de hoy)
  const proximaCitaId = useMemo(() => {
    if (selectedKey !== todayKey) return null
    const nowThreshold = nowMs - 15 * 60 * 1000
    const next = sesionesDelDia.find(
      (s) => s.estado === 'PROGRAMADA' && new Date(s.fechaHora).getTime() >= nowThreshold,
    )
    return next?.id ?? null
  }, [selectedKey, todayKey, sesionesDelDia, nowMs])

  function abrirCobroRapido(s: Sesion) {
    const pac = pacientesById.get(s.pacienteId)
    setCobroTarget({
      paciente: {
        id: s.pacienteId,
        codigo: s.pacienteCodigo,
        nombreCompleto: s.pacienteNombre,
        tarifaUsd: pac?.tarifaUsd ?? s.pacienteTarifaUsd,
        saldoPendienteUsd: pac?.saldoPendienteUsd,
      },
      suggestedAmountUsd: s.pacienteTarifaUsd,
      defaultNota: `Sesión ${formatTime(s.fechaHora)}`,
    })
  }

  function navegar(delta: number) {
    if (vista === 'dia') {
      setFechaSeleccionada((prev) => addDays(prev, delta))
    } else if (vista === 'semana') {
      setFechaSeleccionada((prev) => addDays(prev, delta * 7))
    } else {
      setFechaSeleccionada((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1))
    }
  }

  async function cambiarEstadoRapido(sesion: Sesion, nuevoEstado: EstadoSesion) {
    if (sesion.estado === nuevoEstado) return
    setUpdatingId(sesion.id)
    setError(null)
    try {
      const updated = await apiFetch<Sesion>(`/sesiones/${sesion.id}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: nuevoEstado }),
      })
      setSesiones((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
      if (nuevoEstado === 'REALIZADA') {
        showToast({
          message: `Sesión de ${updated.pacienteNombre} marcada como realizada.`,
          actionLabel: 'Cobrar',
          onAction: () => abrirCobroRapido(updated),
        })
      } else {
        showToast(`Estado actualizado a ${ESTADO_SESION_LABEL[nuevoEstado]}.`)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cambiar el estado')
    } finally {
      setUpdatingId(null)
    }
  }

  async function confirmarEliminarSesion() {
    if (!deleteTarget) return
    const sesion = deleteTarget
    setUpdatingId(sesion.id)
    setError(null)
    try {
      await apiFetch<void>(`/sesiones/${sesion.id}`, { method: 'DELETE' })
      setSesiones((prev) => prev.filter((item) => item.id !== sesion.id))
      setDeleteTarget(null)
      showToast(`Cita de ${sesion.pacienteNombre} eliminada.`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar la cita')
    } finally {
      setUpdatingId(null)
    }
  }

  const diasSemana = useMemo(() => {
    const inicio = startOfWeekMonday(fechaSeleccionada)
    return Array.from({ length: 7 }, (_, i) => addDays(inicio, i))
  }, [fechaSeleccionada])

  const celdasMes = useMemo(() => {
    const year = fechaSeleccionada.getFullYear()
    const month = fechaSeleccionada.getMonth()
    const firstDay = new Date(year, month, 1)
    const totalDays = new Date(year, month + 1, 0).getDate()
    const startOffset = (firstDay.getDay() + 6) % 7
    const cells: (Date | null)[] = Array.from({ length: startOffset }, () => null)
    for (let day = 1; day <= totalDays; day += 1) {
      cells.push(new Date(year, month, day))
    }
    return cells
  }, [fechaSeleccionada])

  const tituloPeriodo = useMemo(() => {
    if (vista === 'dia') {
      return formatLongDate(fechaSeleccionada)
    }
    if (vista === 'semana') {
      const ini = diasSemana[0]
      const fin = diasSemana[6]
      return `${ini.toLocaleDateString('es-VE', { day: 'numeric', month: 'short' })} — ${fin.toLocaleDateString('es-VE', { day: 'numeric', month: 'short', year: 'numeric' })}`
    }
    return fechaSeleccionada.toLocaleDateString('es-VE', { month: 'long', year: 'numeric' })
  }, [vista, fechaSeleccionada, diasSemana])

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div className="flex items-start sm:items-center justify-between gap-3 select-none">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-main)]">Agenda</h1>
          <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)] capitalize">{tituloPeriodo}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingSesion(null)
            setShowModal(true)
          }}
          className="ui-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold shrink-0"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          <span>Nueva cita</span>
        </button>
      </div>

      {/* Barra de controles: vista + navegación */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="ui-segmented inline-flex rounded-xl">
          {(['dia', 'semana', 'mes'] as VistaAgenda[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setVista(mode)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-95 ${
                vista === mode
                  ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
              }`}
            >
              {mode === 'dia' ? 'Día' : mode === 'semana' ? 'Semana' : 'Mes'}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => navegar(-1)}
            aria-label="Anterior"
            className="ui-btn-secondary h-9 w-9 rounded-xl flex items-center justify-center"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setFechaSeleccionada(startOfDay(new Date()))}
            className="ui-btn-secondary h-9 rounded-xl px-3.5 text-xs font-semibold"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => navegar(1)}
            aria-label="Siguiente"
            className="ui-btn-secondary h-9 w-9 rounded-xl flex items-center justify-center"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Dashboard ligero del día */}
      {!loading && (
        <div className="ui-card grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] rounded-2xl overflow-hidden select-none">
          <div className="px-4 py-3">
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">
              {selectedKey === todayKey ? 'Citas hoy' : 'Citas del día'}
            </p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[var(--text-main)]">
              {resumenDia.total}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">Realizadas</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[var(--accent-text)]">
              {resumenDia.realizadas}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">Programadas</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[var(--sky-text)]">
              {resumenDia.programadas}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-[11px] font-semibold text-[var(--text-muted)]">Facturado</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[var(--text-main)]">
              {formatUsd(resumenDia.facturado)}
            </p>
          </div>
        </div>
      )}

      {/* Tira semanal */}
      {vista === 'semana' && (
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {diasSemana.map((day, idx) => {
            const key = toLocalDateKey(day)
            const count = sesionesPorDia.get(key)?.length ?? 0
            const isSelected = key === selectedKey
            const isToday = key === todayKey
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFechaSeleccionada(day)}
                className={`rounded-2xl border p-2.5 text-center transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:scale-95 ${
                  isSelected
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white shadow-[var(--shadow-btn-primary)]'
                    : isToday
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <p
                  className={`text-[10px] font-semibold uppercase tracking-wider ${
                    isSelected ? 'text-white/80' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {DIAS_SEMANA[idx]}
                </p>
                <p className="mt-1 text-sm font-extrabold tabular-nums">{day.getDate()}</p>
                <div className="mt-1.5 flex justify-center h-4 items-center">
                  {count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums ${
                        isSelected
                          ? 'bg-white/22 text-white'
                          : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Grilla mensual */}
      {vista === 'mes' && (
        <div className="ui-card rounded-2xl p-4">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {DIAS_SEMANA.map((d) => (
              <p
                key={d}
                className="text-center text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]"
              >
                {d}
              </p>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {celdasMes.map((day, idx) => {
              if (!day) {
                return <div key={`empty-${idx}`} className="h-11" />
              }
              const key = toLocalDateKey(day)
              const count = sesionesPorDia.get(key)?.length ?? 0
              const isSelected = key === selectedKey
              const isToday = key === todayKey
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFechaSeleccionada(day)}
                  className={`h-11 rounded-xl border flex flex-col items-center justify-center transition-[background-color,border-color,color,transform] duration-150 active:scale-95 ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white font-bold shadow-xs'
                      : isToday
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)] font-bold'
                        : 'border-transparent hover:bg-[var(--bg-subtle)] text-[var(--text-main)] font-medium'
                  }`}
                >
                  <span className="text-xs tabular-nums">{day.getDate()}</span>
                  {count > 0 && (
                    <span
                      className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                        isSelected ? 'bg-white' : 'bg-[var(--accent)]'
                      }`}
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-4 py-3 text-xs font-medium text-[var(--rose-text)]">
          {error}
        </div>
      )}

      {/* Lista de citas */}
      <div className="space-y-3">
        {vista !== 'dia' && (
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-[var(--text-secondary)] capitalize">
              {formatLongDate(fechaSeleccionada)}
            </p>
            <span className="rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
              {sesionesDelDia.length} {sesionesDelDia.length === 1 ? 'cita' : 'citas'}
            </span>
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="ui-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="ui-skeleton h-12 w-20 rounded-xl" />
                    <div className="space-y-2 flex-1 max-w-xs">
                      <div className="ui-skeleton h-4 w-3/4 rounded-md" />
                      <div className="ui-skeleton h-3 w-1/2 rounded-md" />
                    </div>
                  </div>
                  <div className="ui-skeleton h-6 w-24 rounded-full" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="ui-skeleton h-9 rounded-xl" />
                  <div className="ui-skeleton h-9 rounded-xl" />
                  <div className="ui-skeleton h-9 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : sesionesDelDia.length === 0 ? (
          <div className="ui-card rounded-2xl p-9 text-center flex flex-col items-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
            <p className="mt-3.5 text-sm font-bold text-[var(--text-main)]">Sin citas para este día</p>
            <p className="mt-1 max-w-xs text-xs text-[var(--text-muted)] leading-relaxed">
              {pacientes.length === 0
                ? 'Primero registra un paciente en la pestaña Pacientes.'
                : 'Programa una consulta o una rutina recurrente para organizar tu jornada.'}
            </p>
            {pacientes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setEditingSesion(null)
                  setShowModal(true)
                }}
                className="ui-btn-soft mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                Agendar cita
              </button>
            )}
          </div>
        ) : (
          sesionesDelDia.map((s, idx) => {
            const waUrl = buildWhatsAppReminderUrl(s.pacienteTelefono, s.pacienteNombre, s.fechaHora)
            const gcalUrl = buildGoogleCalendarUrl(s, user?.email)
            const busy = updatingId === s.id
            const isNext = s.id === proximaCitaId
            return (
              <article
                key={s.id}
                style={{ animationDelay: `${Math.min(idx, 5) * 35}ms` }}
                className={`ui-card ui-list-item rounded-2xl p-4 sm:p-5 space-y-3.5 ${
                  isNext ? 'border-[var(--accent)] ring-2 ring-[var(--accent-ring)]' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {/* Columna horaria enmarcada */}
                    <div
                      className={`shrink-0 rounded-xl border px-3 py-2 text-center min-w-[78px] ${
                        isNext
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <p className="text-xs font-extrabold tabular-nums text-[var(--accent-text)] leading-tight">
                        {formatTime(s.fechaHora)}
                      </p>
                      <span
                        className={`mt-1.5 inline-block h-1.5 w-1.5 rounded-full ${sesionDotClass(s.estado)}`}
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isNext && (
                          <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-bold text-white">
                            Próxima cita
                          </span>
                        )}
                        <span className="rounded-md bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[var(--text-secondary)]">
                          {s.pacienteCodigo}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${sesionPillClass(s.estado)}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${sesionDotClass(s.estado)}`} />
                          {ESTADO_SESION_LABEL[s.estado]}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-[15px] font-bold tracking-tight text-[var(--text-main)] truncate select-text">
                        {s.pacienteNombre}
                      </h2>
                      {s.notasSesion && (
                        <p className="mt-0.5 text-xs text-[var(--text-muted)] leading-relaxed select-text">
                          {s.notasSesion}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-medium text-[var(--text-muted)]">Facturado</p>
                    <p className="mt-0.5 text-sm font-extrabold tabular-nums text-[var(--text-main)]">
                      {formatUsd(s.montoFacturadoUsd)}
                    </p>
                  </div>
                </div>

                {/* Cambio rápido de estado */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={busy || s.estado === 'REALIZADA'}
                    onClick={() => void cambiarEstadoRapido(s, 'REALIZADA')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] ${
                      s.estado === 'REALIZADA'
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--accent-text)]'
                    }`}
                  >
                    <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Realizada</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy || s.estado === 'INASISTENCIA'}
                    onClick={() => void cambiarEstadoRapido(s, 'INASISTENCIA')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] ${
                      s.estado === 'INASISTENCIA'
                        ? 'border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--rose-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:border-[var(--rose-border)] hover:text-[var(--rose-text)]'
                    }`}
                  >
                    <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M12 3a9 9 0 110 18 9 9 0 010-18z" />
                    </svg>
                    <span>Inasistencia</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy || s.estado === 'CANCELADA_A_TIEMPO'}
                    onClick={() => void cambiarEstadoRapido(s, 'CANCELADA_A_TIEMPO')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] ${
                      s.estado === 'CANCELADA_A_TIEMPO'
                        ? 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-main)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <span>Cancelada</span>
                  </button>
                </div>

                {/* Acciones */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!waUrl ? (
                      <span className="text-[11px] font-medium text-[var(--text-muted)]">
                        Sin teléfono
                      </span>
                    ) : s.estado === 'PROGRAMADA' ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ui-btn-soft inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                          />
                        </svg>
                        <span>WhatsApp</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title="Solo disponible para citas en estado Programada"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] opacity-55 cursor-not-allowed"
                      >
                        <span>WhatsApp</span>
                      </button>
                    )}

                    <a
                      href={gcalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Agregar solo a tu Google Calendar (no se envía al paciente)"
                      className="ui-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <svg className="h-3.5 w-3.5 shrink-0 text-[var(--sky-text)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                      <span>Calendar</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => abrirCobroRapido(s)}
                      className="ui-btn-soft inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1"
                        />
                      </svg>
                      <span>Cobrar</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setReschedulingSesion(s)}
                      className="ui-btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    >
                      Reprogramar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSesion(s)
                        setShowModal(true)
                      }}
                      className="ui-btn-secondary rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteTarget(s)}
                      className="ui-btn-danger rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              </article>
            )
          })
        )}
      </div>

      {showModal && (
        <SesionFormModal
          pacientes={pacientes}
          defaultDate={fechaSeleccionada}
          editingSesion={editingSesion}
          onClose={() => {
            setShowModal(false)
            setEditingSesion(null)
          }}
          onSaved={(creadas) => {
            const wasEditing = editingSesion !== null
            setShowModal(false)
            setEditingSesion(null)
            setReloadKey((k) => k + 1)
            if (creadas.length > 1) {
              showToast(`Se agendaron ${creadas.length} citas recurrentes.`)
            } else if (creadas.length === 1) {
              const first = creadas[0]
              showToast({
                message: wasEditing ? 'Cita actualizada.' : 'Cita agendada.',
                actionLabel: 'Google Calendar',
                actionHref: buildGoogleCalendarUrl(first, user?.email),
              })
            }
          }}
        />
      )}

      {reschedulingSesion && (
        <ReprogramarSesionModal
          sesion={reschedulingSesion}
          onClose={() => setReschedulingSesion(null)}
          onSaved={(updated) => {
            setReschedulingSesion(null)
            setReloadKey((k) => k + 1)
            showToast({
              message: `Cita de ${updated.pacienteNombre} reprogramada.`,
              actionLabel: 'Google Calendar',
              actionHref: buildGoogleCalendarUrl(updated, user?.email),
            })
          }}
        />
      )}

      {cobroTarget && (
        <CobroRapidoModal
          paciente={cobroTarget.paciente}
          suggestedAmountUsd={cobroTarget.suggestedAmountUsd}
          defaultNota={cobroTarget.defaultNota}
          onClose={() => setCobroTarget(null)}
          onSaved={(pago) => {
            setCobroTarget(null)
            setReloadKey((k) => k + 1)
            showToast(`Pago registrado: ${formatUsd(pago.montoUsd)} (${pago.pacienteNombre}).`)
          }}
        />
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="¿Eliminar esta cita?"
        description={
          deleteTarget
            ? `Se eliminará la cita de ${deleteTarget.pacienteNombre} (${formatTime(deleteTarget.fechaHora)}). Esta acción no afecta otras citas recurrentes.`
            : ''
        }
        confirmLabel="Sí, eliminar"
        loading={deleteTarget !== null && updatingId === deleteTarget.id}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmarEliminarSesion()}
      />
    </div>
  )
}
