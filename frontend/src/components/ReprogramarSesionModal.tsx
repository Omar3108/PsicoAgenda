import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiFetch, ApiError } from '../lib/api'
import {
  buildLocalIsoWithOffset,
  formatTime,
  toLocalDateKeyFromIso,
  toLocalTimeInputValue,
} from '../lib/format'
import type { Sesion, SesionRequest } from '../types/clinica'
import { DatePicker } from './DatePicker'
import { Modal } from './Modal'
import { TimePicker } from './TimePicker'

interface ReprogramarSesionModalProps {
  sesion: Sesion
  onClose: () => void
  onSaved: (updated: Sesion) => void
}

function dayRangeIso(dateStr: string): { desde: string; hasta: string } {
  const [y, m, d] = dateStr.split('-').map(Number)
  const start = new Date(y, m - 1, d, 0, 0, 0, 0)
  const end = new Date(y, m - 1, d, 23, 59, 59, 999)
  return { desde: start.toISOString(), hasta: end.toISOString() }
}

export function ReprogramarSesionModal({
  sesion,
  onClose,
  onSaved,
}: ReprogramarSesionModalProps) {
  const [fecha, setFecha] = useState<string>(() => toLocalDateKeyFromIso(sesion.fechaHora))
  const [hora, setHora] = useState<string>(() => toLocalTimeInputValue(sesion.fechaHora))
  const [sesionesDelDia, setSesionesDelDia] = useState<Sesion[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const { desde, hasta } = dayRangeIso(fecha)
    const params = new URLSearchParams({ desde, hasta })
    apiFetch<Sesion[]>(`/sesiones?${params.toString()}`)
      .then((list) => {
        if (!cancelled) setSesionesDelDia(list)
      })
      .catch(() => {
        if (!cancelled) setSesionesDelDia([])
      })
    return () => {
      cancelled = true
    }
  }, [fecha])

  const conflictos = useMemo(() => {
    const targetMs = new Date(buildLocalIsoWithOffset(fecha, hora)).getTime()
    if (!Number.isFinite(targetMs)) return []
    const windowMs = 50 * 60 * 1000
    return sesionesDelDia.filter((s) => {
      if (s.id === sesion.id) return false
      if (s.estado === 'CANCELADA_A_TIEMPO') return false
      const diff = Math.abs(new Date(s.fechaHora).getTime() - targetMs)
      return diff < windowMs
    })
  }, [sesionesDelDia, fecha, hora, sesion.id])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSaving(true)

    const payload: SesionRequest = {
      pacienteId: sesion.pacienteId,
      fechaHora: buildLocalIsoWithOffset(fecha, hora),
      estado: sesion.estado,
      notasSesion: sesion.notasSesion,
    }

    try {
      const updated = await apiFetch<Sesion>(`/sesiones/${sesion.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      onSaved(updated)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo reprogramar la cita')
    } finally {
      setSaving(false)
    }
  }

  const formId = 'reprogramar-form'

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      zIndexClass="z-50"
      title="Reprogramar cita"
      subtitle={`${sesion.pacienteCodigo} — ${sesion.pacienteNombre} (solo cambia esta cita)`}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="ui-btn-secondary flex-1 sm:flex-none sm:min-w-28 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form={formId}
            disabled={saving}
            className="ui-btn-primary flex-1 sm:flex-none sm:min-w-36 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {saving ? 'Guardando...' : 'Guardar horario'}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="rep-fecha" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Nueva fecha
            </label>
            <DatePicker id="rep-fecha" value={fecha} onChange={setFecha} />
          </div>
          <div>
            <label htmlFor="rep-hora" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Nueva hora
            </label>
            <TimePicker id="rep-hora" value={hora} onChange={setHora} />
          </div>
        </div>

        {conflictos.length > 0 && (
          <div className="rounded-xl border border-[var(--amber-border)] bg-[var(--amber-soft)] px-3.5 py-2.5 text-xs text-[var(--amber-text)] space-y-1">
            <p className="font-bold">Posible choque de horario</p>
            {conflictos.map((c) => (
              <p key={c.id} className="tabular-nums">
                · {formatTime(c.fechaHora)} — {c.pacienteNombre} ({c.pacienteCodigo})
              </p>
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--rose-text)]">
            {error}
          </div>
        )}
      </form>
    </Modal>
  )
}
