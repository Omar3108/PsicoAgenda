import { useState, type FormEvent } from 'react'
import { apiFetch, ApiError } from '../lib/api'
import {
  buildLocalIsoWithOffset,
  ESTADO_SESION_LABEL,
  formatUsd,
  toLocalDateKey,
  toLocalDateKeyFromIso,
  toLocalTimeInputValue,
} from '../lib/format'
import type { EstadoSesion, Paciente, Sesion, SesionRequest } from '../types/clinica'
import { DatePicker } from './DatePicker'

interface SesionFormModalProps {
  pacientes: Paciente[]
  defaultDate?: Date
  defaultPacienteId?: number
  editingSesion?: Sesion | null
  onClose: () => void
  onSaved: (sesion: Sesion) => void
}

const ESTADOS: EstadoSesion[] = ['PROGRAMADA', 'REALIZADA', 'INASISTENCIA', 'CANCELADA_A_TIEMPO']

export function SesionFormModal({
  pacientes,
  defaultDate,
  defaultPacienteId,
  editingSesion,
  onClose,
  onSaved,
}: SesionFormModalProps) {
  const [pacienteId, setPacienteId] = useState<string>(
    editingSesion
      ? String(editingSesion.pacienteId)
      : defaultPacienteId
        ? String(defaultPacienteId)
        : pacientes[0]
          ? String(pacientes[0].id)
          : '',
  )
  const [fecha, setFecha] = useState<string>(() =>
    editingSesion
      ? toLocalDateKeyFromIso(editingSesion.fechaHora)
      : toLocalDateKey(defaultDate ?? new Date()),
  )
  const [hora, setHora] = useState<string>(() =>
    editingSesion ? toLocalTimeInputValue(editingSesion.fechaHora) : '09:00',
  )
  const [estado, setEstado] = useState<EstadoSesion>(editingSesion?.estado ?? 'PROGRAMADA')
  const [notasSesion, setNotasSesion] = useState(editingSesion?.notasSesion ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedPaciente = pacientes.find((p) => String(p.id) === pacienteId)
  const facturaTarifa = estado === 'REALIZADA' || estado === 'INASISTENCIA'

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!pacienteId) {
      setError('Selecciona un paciente.')
      return
    }

    setError(null)
    setSaving(true)

    const payload: SesionRequest = {
      pacienteId: Number(pacienteId),
      fechaHora: buildLocalIsoWithOffset(fecha, hora),
      estado,
      notasSesion: notasSesion.trim() || null,
    }

    try {
      const saved = editingSesion
        ? await apiFetch<Sesion>(`/sesiones/${editingSesion.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiFetch<Sesion>('/sesiones', {
            method: 'POST',
            body: JSON.stringify(payload),
          })
      onSaved(saved)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al guardar la sesión')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[3px] p-2.5 sm:p-6"
      onClick={onClose}
    >
      <div
        className="modal-panel-enter modal-frame w-full sm:max-w-lg rounded-2xl sm:rounded-[20px] max-h-[88dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <h2 className="text-base font-bold tracking-[-0.01em] text-[var(--text-main)]">
            {editingSesion ? 'Editar cita' : 'Nueva cita'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] active:scale-95 transition"
            aria-label="Cerrar"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="sheet-scroll px-6 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] space-y-4"
        >
          <div>
            <label htmlFor="sesion-paciente" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Paciente
            </label>
            <select
              id="sesion-paciente"
              required
              value={pacienteId}
              onChange={(e) => setPacienteId(e.target.value)}
              className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            >
              {pacientes.length === 0 && <option value="">No hay pacientes registrados</option>}
              {pacientes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} — {p.nombreCompleto} ({formatUsd(p.tarifaUsd)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sesion-fecha" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Fecha
              </label>
              <DatePicker id="sesion-fecha" value={fecha} onChange={setFecha} />
            </div>
            <div>
              <label htmlFor="sesion-hora" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Hora
              </label>
              <input
                id="sesion-hora"
                type="time"
                required
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="ui-input w-full rounded-xl px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sesion-estado" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Estado
            </label>
            <select
              id="sesion-estado"
              value={estado}
              onChange={(e) => setEstado(e.target.value as EstadoSesion)}
              className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            >
              {ESTADOS.map((st) => (
                <option key={st} value={st}>
                  {ESTADO_SESION_LABEL[st]}
                </option>
              ))}
            </select>
            {selectedPaciente && (
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                Monto a facturar:{' '}
                <span className="font-semibold text-[var(--accent-text)]">
                  {facturaTarifa ? formatUsd(selectedPaciente.tarifaUsd) : '$0,00'}
                </span>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="sesion-notas" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Notas de la sesión (opcional)
            </label>
            <textarea
              id="sesion-notas"
              rows={3}
              value={notasSesion}
              onChange={(e) => setNotasSesion(e.target.value)}
              placeholder="Ej. Seguimiento, tema tratado, modalidad online..."
              className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-2.5 text-xs text-[var(--rose-text)]">
              {error}
            </div>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="ui-btn-secondary flex-1 rounded-xl px-4 py-2.5 text-sm font-medium active:scale-[0.98]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || pacientes.length === 0}
              className="ui-btn-primary flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold active:scale-[0.98] disabled:opacity-60"
            >
              {saving ? 'Guardando...' : editingSesion ? 'Guardar cambios' : 'Agendar cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
