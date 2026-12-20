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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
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

  const resumenDia = useMemo(() => {
    let realizadas = 0
    let programadas = 0
    let facturado = 0
    for (const s of sesionesDelDia) {
      if (s.estado === 'REALIZADA') realizadas += 1
      if (s.estado === 'PROGRAMADA') programadas += 1
      facturado += s.montoFacturadoUsd
    }
    const progresoPct =
      sesionesDelDia.length > 0 ? Math.round((realizadas / sesionesDelDia.length) * 100) : 0
    return { total: sesionesDelDia.length, realizadas, programadas, facturado, progresoPct }
  }, [sesionesDelDia])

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

  const isViewingToday = selectedKey === todayKey

  return (
    <div className="space-y-5">
      {/* Encabezado Ejecutivo */}
      <div className="flex flex-wrap items-start sm:items-center justify-between gap-3 select-none">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-[-0.025em] text-[var(--text-main)]">
              Agenda
            </h1>
            {isViewingToday && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                Hoy
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs sm:text-[13px] font-medium text-[var(--text-secondary)] capitalize">
            {tituloPeriodo}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingSesion(null)
            setShowModal(true)
          }}
          className="ui-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-[13px] font-semibold shrink-0"
        >
          <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          <span>Nueva cita</span>
        </button>
      </div>

      {/* Barra Unificada de Navegación Temporal */}
      <div className="ui-card rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2.5 select-none">
        <div className="ui-segmented inline-flex rounded-xl">
          {(['dia', 'semana', 'mes'] as VistaAgenda[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setVista(mode)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-95 ${
                vista === mode
                  ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-[var(--shadow-xs)] font-bold'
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
            aria-label="Período anterior"
            className="ui-btn-secondary h-9 w-9 rounded-xl flex items-center justify-center"
          >
            <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setFechaSeleccionada(startOfDay(new Date()))}
            className={`h-9 rounded-xl px-3.5 text-xs font-semibold ${
              isViewingToday ? 'ui-btn-soft' : 'ui-btn-secondary'
            }`}
          >
            Ir a hoy
          </button>
          <button
            type="button"
            onClick={() => navegar(1)}
            aria-label="Período siguiente"
            className="ui-btn-secondary h-9 w-9 rounded-xl flex items-center justify-center"
          >
            <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Panel Resumen Diario con Iconografía y Progreso */}
      {!loading && (
        <section
          aria-label="Resumen de la jornada"
          className="ui-panel-hero grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 sm:divide-x divide-[var(--border-subtle)] rounded-2xl overflow-hidden select-none"
        >
          <div className="p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                {isViewingToday ? 'Citas de hoy' : 'Citas del día'}
              </p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums text-[var(--text-main)]">
                {resumenDia.total}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                {resumenDia.total === 1 ? 'consulta agendada' : 'consultas en agenda'}
              </p>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </span>
          </div>

          <div className="p-4 flex flex-col justify-between gap-2">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">Realizadas</p>
                <p className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums text-[var(--accent-text)]">
                  {resumenDia.realizadas}
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent)]">
                <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300"
                  style={{ width: `${resumenDia.progresoPct}%` }}
                />
              </div>
              <span className="text-[10.5px] font-bold tabular-nums text-[var(--text-muted)]">
                {resumenDia.progresoPct}%
              </span>
            </div>
          </div>

          <div className="p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-[var(--text-muted)]">Programadas</p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums text-[var(--sky-text)]">
                {resumenDia.programadas}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">pendientes por atender</p>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--sky-soft)] border border-[var(--sky-border)] text-[var(--sky-text)]">
              <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </span>
          </div>

          <div className="p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-[var(--text-muted)]">Facturado del día</p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums text-[var(--text-main)]">
                {formatUsd(resumenDia.facturado)}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">asistencias e inasistencias</p>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--accent-text)]">
              <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1m9-5a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </span>
          </div>
        </section>
      )}

      {/* Tira semanal enriquecida */}
      {vista === 'semana' && (
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {diasSemana.map((day, idx) => {
            const key = toLocalDateKey(day)
            const list = sesionesPorDia.get(key) ?? []
            const count = list.length
            const isSelected = key === selectedKey
            const isToday = key === todayKey
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFechaSeleccionada(day)}
                className={`rounded-2xl border p-2.5 sm:p-3 text-center transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:scale-95 ${
                  isSelected
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-white shadow-[var(--shadow-btn-primary)]'
                    : isToday
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] shadow-[var(--shadow-xs)]'
                }`}
              >
                <p
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    isSelected ? 'text-white/80' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {DIAS_SEMANA[idx]}
                </p>
                <p className="mt-1 text-base sm:text-lg font-extrabold tabular-nums">{day.getDate()}</p>
                <div className="mt-1.5 flex flex-col items-center justify-center gap-1 min-h-5">
                  {count > 0 ? (
                    <>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold leading-none tabular-nums ${
                          isSelected
                            ? 'bg-white/22 text-white'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-main)] border border-[var(--border-subtle)]'
                        }`}
                      >
                        {count}
                      </span>
                      <div className="hidden sm:flex items-center gap-0.5">
                        {list.slice(0, 4).map((it) => (
                          <span
                            key={it.id}
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? 'bg-white/85' : sesionDotClass(it.estado)
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  ) : (
                    <span className={`text-[10px] ${isSelected ? 'text-white/55' : 'text-[var(--text-muted)]/50'}`}>
                      —
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Grilla mensual profesional */}
      {vista === 'mes' && (
        <div className="ui-card rounded-2xl overflow-hidden">
          <div className="grid grid-cols-7 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 py-2.5">
            {DIAS_SEMANA.map((d) => (
              <p
                key={d}
                className="text-center text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]"
              >
                {d}
              </p>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 p-2 sm:p-3">
            {celdasMes.map((day, idx) => {
              if (!day) {
                return <div key={`empty-${idx}`} className="h-13 sm:h-20 rounded-xl bg-[var(--bg-subtle)]/25" />
              }
              const key = toLocalDateKey(day)
              const list = sesionesPorDia.get(key) ?? []
              const count = list.length
              const isSelected = key === selectedKey
              const isToday = key === todayKey
              const firstSesion = list[0]

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFechaSeleccionada(day)}
                  className={`h-13 sm:h-20 rounded-xl border p-1.5 sm:p-2 flex flex-col justify-between text-left transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:scale-96 ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-white shadow-[var(--shadow-btn-primary)]'
                      : isToday
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]/80 text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)]/70 bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]/70 hover:border-[var(--border-strong)] text-[var(--text-main)]'
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span className={`text-xs font-bold tabular-nums ${isSelected ? 'text-white' : ''}`}>
                      {day.getDate()}
                    </span>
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

                  {count > 0 && (
                    <div className="w-full">
                      {firstSesion && (
                        <p
                          className={`hidden sm:block truncate text-[10px] font-medium tabular-nums ${
                            isSelected ? 'text-white/90' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {formatTime(firstSesion.fechaHora).replace(' a. m.', 'am').replace(' p. m.', 'pm')} ·{' '}
                          {firstSesion.pacienteNombre.split(' ')[0]}
                        </p>
                      )}
                      <div className="flex items-center gap-1 mt-0.5">
                        {list.slice(0, 4).map((it) => (
                          <span
                            key={it.id}
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? 'bg-white' : sesionDotClass(it.estado)
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-4 py-3 text-xs font-medium text-[var(--rose-text)]"
        >
          {error}
        </div>
      )}

      {/* Cronograma de Citas del Día Seleccionado */}
      <div className="space-y-3">
        {vista !== 'dia' && (
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
              {formatLongDate(fechaSeleccionada)}
            </h2>
            <span className="rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
              {sesionesDelDia.length} {sesionesDelDia.length === 1 ? 'cita' : 'citas'}
            </span>
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="ui-card rounded-2xl p-4 sm:p-5 space-y-3.5">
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
                <div className="ui-skeleton h-10 rounded-xl" />
              </div>
            ))}
          </div>
        ) : sesionesDelDia.length === 0 ? (
          <div className="ui-card rounded-2xl p-10 text-center flex flex-col items-center">
            <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-[var(--accent-soft)]/70 border border-[var(--accent-border)] text-[var(--accent-text)]">
              <svg aria-hidden="true" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
            <p className="mt-4 text-base font-extrabold tracking-tight text-[var(--text-main)]">
              Agenda libre para esta fecha
            </p>
            <p className="mt-1 max-w-sm text-xs text-[var(--text-muted)] leading-relaxed">
              {pacientes.length === 0
                ? 'Registra primero tu cartera de pacientes en la sección Pacientes para comenzar a agendar.'
                : 'Programa una consulta individual o configura un ciclo recurrente semanal o quincenal.'}
            </p>
            {pacientes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setEditingSesion(null)
                  setShowModal(true)
                }}
                className="ui-btn-primary mt-5 inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
              >
                <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                <span>Agendar cita en este día</span>
              </button>
            )}
          </div>
        ) : (
          <div className="relative space-y-3.5 sm:pl-6">
            {/* Línea guía vertical de cronograma en pantallas sm+ */}
            <div
              aria-hidden="true"
              className="hidden sm:block absolute left-2.5 top-5 bottom-5 w-px bg-[var(--border-strong)]/70"
            />

            {sesionesDelDia.map((s, idx) => {
              const waUrl = buildWhatsAppReminderUrl(s.pacienteTelefono, s.pacienteNombre, s.fechaHora)
              const gcalUrl = buildGoogleCalendarUrl(s, user?.email)
              const busy = updatingId === s.id
              const isNext = s.id === proximaCitaId

              return (
                <article
                  key={s.id}
                  style={{ animationDelay: `${Math.min(idx, 5) * 35}ms` }}
                  className={`relative ui-card ui-list-item rounded-2xl p-4 sm:p-5 space-y-3.5 ${
                    isNext ? 'border-[var(--accent)] ring-2 ring-[var(--accent-ring)]' : ''
                  }`}
                >
                  {/* Nodo en el riel del cronograma */}
                  <span
                    aria-hidden="true"
                    className={`hidden sm:flex absolute -left-[19px] top-7 h-3 w-3 items-center justify-center rounded-full border-2 border-[var(--bg-app)] ${sesionDotClass(s.estado)}`}
                  />

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
                      {/* Bloque Horario */}
                      <div
                        className={`shrink-0 rounded-xl border px-3 py-2.5 text-center min-w-[84px] ${
                          isNext
                            ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <p className="text-xs font-extrabold tabular-nums text-[var(--accent-text)] leading-tight">
                          {formatTime(s.fechaHora)}
                        </p>
                        <p className="mt-1 text-[10px] font-mono font-semibold text-[var(--text-muted)]">
                          {s.pacienteCodigo}
                        </p>
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isNext && (
                            <span className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                              Próxima consulta
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${sesionPillClass(s.estado)}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${sesionDotClass(s.estado)}`} />
                            {ESTADO_SESION_LABEL[s.estado]}
                          </span>
                        </div>

                        <div className="mt-1.5 flex items-center gap-2 min-w-0">
                          <span className="hidden sm:inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[10px] font-extrabold text-[var(--text-secondary)]">
                            {getInitials(s.pacienteNombre)}
                          </span>
                          <h3 className="text-base font-extrabold tracking-[-0.015em] text-[var(--text-main)] truncate select-text">
                            {s.pacienteNombre}
                          </h3>
                        </div>

                        {s.notasSesion && (
                          <div className="mt-2 inline-flex items-start gap-1.5 rounded-xl bg-[var(--bg-subtle)]/75 border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] leading-relaxed select-text">
                            <svg
                              aria-hidden="true"
                              className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--text-muted)]"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth={2}
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                              />
                            </svg>
                            <span>{s.notasSesion}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Facturado
                      </p>
                      <p
                        className={`mt-0.5 text-base font-extrabold tabular-nums ${
                          s.montoFacturadoUsd > 0 ? 'text-[var(--text-main)]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {formatUsd(s.montoFacturadoUsd)}
                      </p>
                    </div>
                  </div>

                  {/* Selector rápido de asistencia (en bandeja empotrada) */}
                  <div className="ui-well rounded-xl p-1 grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      disabled={busy || s.estado === 'REALIZADA'}
                      onClick={() => void cambiarEstadoRapido(s, 'REALIZADA')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] ${
                        s.estado === 'REALIZADA'
                          ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] font-bold shadow-[var(--shadow-xs)] border border-[var(--accent-border)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/60 hover:text-[var(--accent-text)]'
                      }`}
                    >
                      <svg aria-hidden="true" className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>Realizada</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy || s.estado === 'INASISTENCIA'}
                      onClick={() => void cambiarEstadoRapido(s, 'INASISTENCIA')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] ${
                        s.estado === 'INASISTENCIA'
                          ? 'bg-[var(--bg-surface)] text-[var(--rose-text)] font-bold shadow-[var(--shadow-xs)] border border-[var(--rose-border)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/60 hover:text-[var(--rose-text)]'
                      }`}
                    >
                      <svg aria-hidden="true" className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M12 3a9 9 0 110 18 9 9 0 010-18z" />
                      </svg>
                      <span>Inasistencia</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy || s.estado === 'CANCELADA_A_TIEMPO'}
                      onClick={() => void cambiarEstadoRapido(s, 'CANCELADA_A_TIEMPO')}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] ${
                        s.estado === 'CANCELADA_A_TIEMPO'
                          ? 'bg-[var(--bg-surface)] text-[var(--text-main)] font-bold shadow-[var(--shadow-xs)] border border-[var(--border-strong)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/60 hover:text-[var(--text-main)]'
                      }`}
                    >
                      <svg aria-hidden="true" className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      <span>Cancelada</span>
                    </button>
                  </div>

                  {/* Barra de Acciones Operativas */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!waUrl ? (
                        <span className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                          Sin teléfono
                        </span>
                      ) : s.estado === 'PROGRAMADA' ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ui-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                        >
                          <svg aria-hidden="true" className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                            />
                          </svg>
                          <span>Recordatorio WhatsApp</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled
                          title="Solo disponible para citas en estado Programada"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] opacity-55 cursor-not-allowed"
                        >
                          <svg aria-hidden="true" className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                            />
                          </svg>
                          <span>WhatsApp</span>
                        </button>
                      )}

                      <a
                        href={gcalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Agregar solo a tu Google Calendar (no envía invitación al paciente)"
                        className="ui-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                      >
                        <svg aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--sky-text)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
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
                        <svg aria-hidden="true" className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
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
                        className="ui-btn-secondary rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                      >
                        Reprogramar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSesion(s)
                          setShowModal(true)
                        }}
                        className="ui-btn-secondary rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeleteTarget(s)}
                        aria-label={`Eliminar cita de ${s.pacienteNombre}`}
                        className="ui-btn-danger inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                      >
                        <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                        <span className="hidden sm:inline">Eliminar</span>
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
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

            if (wasEditing) {
              showToast('Cita actualizada.')
            } else if (creadas.length > 1) {
              showToast(`Se agendaron ${creadas.length} citas recurrentes.`)
            } else if (creadas.length === 1) {
              showToast({
                message: `Cita agendada para ${creadas[0].pacienteNombre}.`,
                actionLabel: 'Google Calendar',
                actionHref: buildGoogleCalendarUrl(creadas[0], user?.email),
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
            ? `Se eliminará la cita de ${deleteTarget.pacienteNombre} (${formatTime(deleteTarget.fechaHora)}) y se ajustará su saldo si estaba facturada.`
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
