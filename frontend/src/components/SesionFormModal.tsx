import { useMemo, useState, type FormEvent } from 'react'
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
import { Modal } from './Modal'
import { SelectField, type SelectOption } from './SelectField'
import { TimePicker } from './TimePicker'

interface SesionFormModalProps {
  pacientes: Paciente[]
  defaultDate?: Date
  defaultPacienteId?: number
  editingSesion?: Sesion | null
  onClose: () => void
  onSaved: (sesion: Sesion) => void
}

const ESTADOS: EstadoSesion[] = ['PROGRAMADA', 'REALIZADA', 'INASISTENCIA', 'CANCELADA_A_TIEMPO']

function estadoDotClass(st: EstadoSesion): string {
  switch (st) {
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

  const pacienteOptions = useMemo<SelectOption[]>(
    () =>
      pacientes.map((p) => ({
        value: String(p.id),
        code: p.codigo,
        label: p.nombreCompleto,
        meta: formatUsd(p.tarifaUsd),
      })),
    [pacientes],
  )

  const estadoOptions = useMemo<SelectOption[]>(
    () =>
      ESTADOS.map((st) => ({
        value: st,
        label: ESTADO_SESION_LABEL[st],
        dotClass: estadoDotClass(st),
      })),
    [],
  )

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

  const formId = 'sesion-form'

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      zIndexClass="z-50"
      title={editingSesion ? 'Editar cita' : 'Nueva cita'}
      subtitle="Define paciente, horario y estado de facturación."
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
            disabled={saving || pacientes.length === 0}
            className="ui-btn-primary flex-1 sm:flex-none sm:min-w-36 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {saving ? 'Guardando...' : editingSesion ? 'Guardar cambios' : 'Agendar cita'}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="sesion-paciente" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
            Paciente
          </label>
          <SelectField
            id="sesion-paciente"
            value={pacienteId}
            onChange={setPacienteId}
            options={pacienteOptions}
            placeholder={pacientes.length === 0 ? 'No hay pacientes registrados' : 'Seleccionar paciente...'}
            searchable={pacientes.length > 5}
            searchPlaceholder="Buscar paciente..."
            disabled={pacientes.length === 0}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="sesion-fecha" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Fecha
            </label>
            <DatePicker id="sesion-fecha" value={fecha} onChange={setFecha} />
          </div>
          <div>
            <label htmlFor="sesion-hora" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Hora
            </label>
            <TimePicker id="sesion-hora" value={hora} onChange={setHora} />
          </div>
        </div>

        <div>
          <label htmlFor="sesion-estado" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
            Estado
          </label>
          <SelectField
            id="sesion-estado"
            value={estado}
            onChange={(val) => setEstado(val as EstadoSesion)}
            options={estadoOptions}
          />
          {selectedPaciente && (
            <div className="ui-well mt-2.5 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-secondary)]">Monto a facturar</span>
              <span className="font-extrabold tabular-nums text-[var(--accent-text)]">
                {facturaTarifa ? formatUsd(selectedPaciente.tarifaUsd) : '$0,00'}
              </span>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="sesion-notas" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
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
          <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--rose-text)]">
            {error}
          </div>
        )}
      </form>
    </Modal>
  )
}
