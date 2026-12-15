import { useEffect, useMemo, useState } from 'react'
import { apiFetch, ApiError } from '../lib/api'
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
      return 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent)]/25'
    case 'INASISTENCIA':
      return 'bg-[var(--rose-soft)] text-[var(--rose-text)] border-[var(--rose-border)]'
    case 'CANCELADA_A_TIEMPO':
      return 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-strong)]'
    case 'PROGRAMADA':
      return 'bg-[var(--sky-soft)] text-[var(--sky-text)] border-[var(--sky-border)]'
  }
}

export function AgendaView() {
  const [vista, setVista] = useState<VistaAgenda>('dia')
  const [fechaSeleccionada, setFechaSeleccionada] = useState<Date>(() => startOfDay(new Date()))
  const [sesiones, setSesiones] = useState<Sesion[]>([])
  const [pacientes, setPacientes] = useState<Paciente[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [showModal, setShowModal] = useState(false)
  const [editingSesion, setEditingSesion] = useState<Sesion | null>(null)
  const [updatingId, setUpdatingId] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [todayKey] = useState<string>(() => toLocalDateKey(new Date()))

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
  const sesionesDelDia = sesionesPorDia.get(selectedKey) ?? []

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
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cambiar el estado')
    } finally {
      setUpdatingId(null)
    }
  }

  async function eliminarSesion(sesion: Sesion) {
    setUpdatingId(sesion.id)
    setError(null)
    try {
      await apiFetch<void>(`/sesiones/${sesion.id}`, { method: 'DELETE' })
      setSesiones((prev) => prev.filter((item) => item.id !== sesion.id))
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
    <div className="space-y-4">
      {/* Encabezado */}
      <div className="flex items-center justify-between gap-3 select-none">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-main)]">Agenda</h1>
          <p className="text-xs text-[var(--text-muted)] capitalize">{tituloPeriodo}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingSesion(null)
            setShowModal(true)
          }}
          className="ui-btn-primary rounded-xl px-4 py-2.5 text-xs font-semibold shadow-xs active:scale-[0.97]"
        >
          + Nueva cita
        </button>
      </div>

      {/* Selector de vista y navegación */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="ui-well inline-flex rounded-xl p-1">
          {(['dia', 'semana', 'mes'] as VistaAgenda[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setVista(mode)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition active:scale-95 ${
                vista === mode
                  ? 'bg-[var(--accent)] text-white shadow-xs'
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
            className="ui-btn-secondary rounded-xl px-3 py-1.5 text-xs font-medium active:scale-95"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => setFechaSeleccionada(startOfDay(new Date()))}
            className="ui-btn-secondary rounded-xl px-3 py-1.5 text-xs font-medium active:scale-95"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => navegar(1)}
            aria-label="Siguiente"
            className="ui-btn-secondary rounded-xl px-3 py-1.5 text-xs font-medium active:scale-95"
          >
            →
          </button>
        </div>
      </div>

      {/* Tira semanal */}
      {vista === 'semana' && (
        <div className="grid grid-cols-7 gap-1.5">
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
                className={`rounded-2xl border p-2 text-center transition active:scale-95 ${
                  isSelected
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : isToday
                      ? 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                <p className="text-[10px] uppercase text-[var(--text-muted)]">{DIAS_SEMANA[idx]}</p>
                <p className="mt-0.5 text-sm font-bold">{day.getDate()}</p>
                <div className="mt-1 flex justify-center">
                  {count > 0 ? (
                    <span className="rounded-full bg-[var(--accent)] px-1.5 text-[10px] font-semibold text-white">
                      {count}
                    </span>
                  ) : (
                    <span className="h-3.5" />
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Grilla mensual */}
      {vista === 'mes' && (
        <div className="ui-card rounded-2xl p-3.5">
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {DIAS_SEMANA.map((d) => (
              <p key={d} className="text-center text-[10px] font-semibold uppercase text-[var(--text-muted)]">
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
                  className={`h-11 rounded-xl border flex flex-col items-center justify-center transition active:scale-95 ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] font-bold'
                      : isToday
                        ? 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--accent-text)] font-semibold'
                        : 'border-transparent hover:bg-[var(--bg-subtle)] text-[var(--text-main)]'
                  }`}
                >
                  <span className="text-xs">{day.getDate()}</span>
                  {count > 0 && (
                    <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-4 py-3 text-xs text-[var(--rose-text)]">
          {error}
        </div>
      )}

      {/* Lista de citas */}
      <div className="space-y-3">
        {vista !== 'dia' && (
          <p className="text-xs font-semibold text-[var(--text-secondary)] capitalize">
            Citas del {formatLongDate(fechaSeleccionada)} ({sesionesDelDia.length})
          </p>
        )}

        {loading ? (
          <div className="ui-card rounded-2xl p-8 text-center text-xs text-[var(--text-muted)]">
            Cargando agenda...
          </div>
        ) : sesionesDelDia.length === 0 ? (
          <div className="ui-card rounded-2xl p-8 text-center">
            <p className="text-sm font-medium text-[var(--text-main)]">No hay citas para este día</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {pacientes.length === 0
                ? 'Primero registra un paciente en la pestaña Pacientes.'
                : 'Toca "+ Nueva cita" para programar una consulta.'}
            </p>
          </div>
        ) : (
          sesionesDelDia.map((s) => {
            const waUrl = buildWhatsAppReminderUrl(s.pacienteTelefono, s.pacienteNombre, s.fechaHora)
            const busy = updatingId === s.id
            return (
              <article key={s.id} className="ui-card rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[var(--accent-text)]">
                        {formatTime(s.fechaHora)}
                      </span>
                      <span className="rounded-md bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[var(--text-secondary)]">
                        {s.pacienteCodigo}
                      </span>
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-[var(--text-main)] truncate select-text">
                      {s.pacienteNombre}
                    </h2>
                    {s.notasSesion && (
                      <p className="mt-0.5 text-xs text-[var(--text-muted)] select-text">{s.notasSesion}</p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${sesionPillClass(s.estado)}`}
                    >
                      {ESTADO_SESION_LABEL[s.estado]}
                    </span>
                    <p className="mt-1 text-xs font-semibold text-[var(--text-secondary)]">
                      {formatUsd(s.montoFacturadoUsd)}
                    </p>
                  </div>
                </div>

                {/* Cambio rápido de estado */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={busy || s.estado === 'REALIZADA'}
                    onClick={() => void cambiarEstadoRapido(s, 'REALIZADA')}
                    className={`rounded-xl border px-2 py-2 text-xs font-medium transition active:scale-[0.97] ${
                      s.estado === 'REALIZADA'
                        ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)]/40'
                    }`}
                  >
                    Realizada
                  </button>
                  <button
                    type="button"
                    disabled={busy || s.estado === 'INASISTENCIA'}
                    onClick={() => void cambiarEstadoRapido(s, 'INASISTENCIA')}
                    className={`rounded-xl border px-2 py-2 text-xs font-medium transition active:scale-[0.97] ${
                      s.estado === 'INASISTENCIA'
                        ? 'border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--rose-text)] font-semibold'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--rose-border)]'
                    }`}
                  >
                    Inasistencia
                  </button>
                  <button
                    type="button"
                    disabled={busy || s.estado === 'CANCELADA_A_TIEMPO'}
                    onClick={() => void cambiarEstadoRapido(s, 'CANCELADA_A_TIEMPO')}
                    className={`rounded-xl border px-2 py-2 text-xs font-medium transition active:scale-[0.97] ${
                      s.estado === 'CANCELADA_A_TIEMPO'
                        ? 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-main)] font-semibold'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    Cancelada
                  </button>
                </div>

                {/* Acciones */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  {!waUrl ? (
                    <span className="text-[11px] text-[var(--text-muted)]">Sin teléfono para WhatsApp</span>
                  ) : s.estado === 'PROGRAMADA' ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ui-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium active:scale-[0.97]"
                    >
                      Recordatorio WhatsApp
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      title="Solo disponible para citas en estado Programada"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] opacity-60 cursor-not-allowed"
                    >
                      Recordatorio WhatsApp
                    </button>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSesion(s)
                        setShowModal(true)
                      }}
                      className="ui-btn-secondary rounded-lg px-2.5 py-1.5 text-xs active:scale-95"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void eliminarSesion(s)}
                      className="rounded-lg border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2.5 py-1.5 text-xs text-[var(--rose-text)] active:scale-95 transition"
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
          onSaved={() => {
            setShowModal(false)
            setEditingSesion(null)
            setReloadKey((k) => k + 1)
          }}
        />
      )}
    </div>
  )
}
