import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiFetch, ApiError } from '../lib/api'
import {
  buildLocalIsoWithOffset,
  ESTADO_SESION_LABEL,
  formatTime,
  formatUsd,
  toLocalDateKey,
  toLocalDateKeyFromIso,
  toLocalTimeInputValue,
} from '../lib/format'
import type {
  EstadoSesion,
  Paciente,
  Sesion,
  SesionRecurrenteRequest,
  SesionRequest,
} from '../types/clinica'
import { DatePicker } from './DatePicker'
import { Modal } from './Modal'
import { NumberInput } from './NumberInput'
import { SelectField, type SelectOption } from './SelectField'
import { TimePicker } from './TimePicker'

interface SesionFormModalProps {
  pacientes: Paciente[]
  defaultDate?: Date
  defaultPacienteId?: number
  editingSesion?: Sesion | null
  onClose: () => void
  onSaved: (sesiones: Sesion[]) => void
}

const ESTADOS: EstadoSesion[] = ['PROGRAMADA', 'REALIZADA', 'INASISTENCIA', 'CANCELADA_A_TIEMPO']

const FRECUENCIA_OPTIONS: SelectOption[] = [
  { value: '7', label: 'Cada semana (7 días)' },
  { value: '14', label: 'Cada 2 semanas (14 días)' },
  { value: '28', label: 'Cada 4 semanas (28 días)' },
]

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

function dayRangeIso(dateStr: string): { desde: string; hasta: string } {
  const [y, m, d] = dateStr.split('-').map(Number)
  const start = new Date(y, m - 1, d, 0, 0, 0, 0)
  const end = new Date(y, m - 1, d, 23, 59, 59, 999)
  return { desde: start.toISOString(), hasta: end.toISOString() }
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

  // Recurrencia (solo al crear)
  const [esRecurrente, setEsRecurrente] = useState(false)
  const [cadaDias, setCadaDias] = useState('7')
  const [cantidadRecurrente, setCantidadRecurrente] = useState('4')

  // Detección de choque de horario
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
      if (editingSesion && s.id === editingSesion.id) return false
      if (s.estado === 'CANCELADA_A_TIEMPO') return false
      const diff = Math.abs(new Date(s.fechaHora).getTime() - targetMs)
      return diff < windowMs
    })
  }, [sesionesDelDia, fecha, hora, editingSesion])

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

  const resumenRecurrencia = useMemo(() => {
    if (!esRecurrente) return null
    const count = Math.max(2, Math.min(52, Math.round(Number(cantidadRecurrente) || 0)))
    const stepDays = Math.max(1, Math.round(Number(cadaDias) || 7))
    const [y, m, d] = fecha.split('-').map(Number)
    const first = new Date(y, m - 1, d)
    const last = new Date(y, m - 1, d + (count - 1) * stepDays)
    const weekday = first.toLocaleDateString('es-VE', { weekday: 'long' })
    const fmt = (dt: Date) =>
      dt.toLocaleDateString('es-VE', { day: 'numeric', month: 'short' })
    return { count, weekday, firstLabel: fmt(first), lastLabel: fmt(last) }
  }, [esRecurrente, cantidadRecurrente, cadaDias, fecha])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!pacienteId) {
      setError('Selecciona un paciente.')
      return
    }

    setError(null)
    setSaving(true)

    try {
      if (!editingSesion && esRecurrente) {
        const count = Math.round(Number(cantidadRecurrente))
        const stepDays = Math.round(Number(cadaDias))
        if (!Number.isFinite(count) || count < 2 || count > 52) {
          setError('Ingresa una cantidad entre 2 y 52 sesiones.')
          setSaving(false)
          return
        }
        const payload: SesionRecurrenteRequest = {
          pacienteId: Number(pacienteId),
          fechaHoraInicio: buildLocalIsoWithOffset(fecha, hora),
          cadaDias: stepDays,
          cantidad: count,
          estado,
          notasSesion: notasSesion.trim() || null,
        }
        const creadas = await apiFetch<Sesion[]>('/sesiones/recurrentes', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        onSaved(creadas)
        return
      }

      const payload: SesionRequest = {
        pacienteId: Number(pacienteId),
        fechaHora: buildLocalIsoWithOffset(fecha, hora),
        estado,
        notasSesion: notasSesion.trim() || null,
      }

      const saved = editingSesion
        ? await apiFetch<Sesion>(`/sesiones/${editingSesion.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiFetch<Sesion>('/sesiones', {
            method: 'POST',
            body: JSON.stringify(payload),
          })
      onSaved([saved])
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
      subtitle="Define paciente, horario, recurrencia y estado de facturación."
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
            className="ui-btn-primary flex-1 sm:flex-none sm:min-w-40 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {saving
              ? 'Guardando…'
              : editingSesion
                ? 'Guardar cambios'
                : esRecurrente && resumenRecurrencia
                  ? `Agendar ${resumenRecurrencia.count} citas`
                  : 'Agendar cita'}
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
            placeholder={pacientes.length === 0 ? 'No hay pacientes registrados' : 'Seleccionar paciente…'}
            searchable={pacientes.length > 5}
            searchPlaceholder="Buscar paciente…"
            disabled={pacientes.length === 0}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="sesion-fecha" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              {esRecurrente ? 'Fecha inicial' : 'Fecha'}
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

        {/* Alerta de choque de horario */}
        {conflictos.length > 0 && (
          <div className="rounded-xl border border-[var(--amber-border)] bg-[var(--amber-soft)] px-3.5 py-2.5 text-xs text-[var(--amber-text)] space-y-1">
            <p className="font-bold">Posible choque de horario ese día</p>
            {conflictos.map((c) => (
              <p key={c.id} className="tabular-nums">
                · {formatTime(c.fechaHora)} — {c.pacienteNombre} ({c.pacienteCodigo})
              </p>
            ))}
          </div>
        )}

        {/* Recurrencia (solo al crear nueva cita) */}
        {!editingSesion && (
          <div className="ui-well rounded-2xl p-3.5 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[var(--text-main)]">Repetir esta cita</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Ideal para rutinas semanales. Cada cita se edita o reprograma por separado.
                </p>
              </div>
              <span className="relative inline-flex items-center shrink-0">
                <input
                  type="checkbox"
                  checked={esRecurrente}
                  onChange={(e) => setEsRecurrente(e.target.checked)}
                  className="sr-only peer"
                />
                <span className="h-6 w-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] transition-colors duration-150 peer-checked:bg-[var(--accent)] peer-checked:border-[var(--accent)] peer-focus-visible:ring-3 peer-focus-visible:ring-[var(--accent-ring)] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:h-4.5 after:w-4.5 after:rounded-full after:bg-[var(--text-muted)] after:transition-transform after:duration-150 peer-checked:after:translate-x-5 peer-checked:after:bg-white" />
              </span>
            </label>

            {esRecurrente && (
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="sesion-freq" className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                      Frecuencia
                    </label>
                    <SelectField
                      id="sesion-freq"
                      value={cadaDias}
                      onChange={setCadaDias}
                      options={FRECUENCIA_OPTIONS}
                      compact
                    />
                  </div>
                  <div>
                    <label htmlFor="sesion-cant" className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                      Cantidad de sesiones
                    </label>
                    <NumberInput
                      id="sesion-cant"
                      value={cantidadRecurrente}
                      onChange={setCantidadRecurrente}
                      step={1}
                      min={2}
                      max={52}
                      decimals={0}
                      required
                    />
                  </div>
                </div>

                {resumenRecurrencia && (
                  <p className="text-[11px] font-medium text-[var(--accent-text)] bg-[var(--accent-soft)] border border-[var(--accent-border)] rounded-xl px-3 py-2">
                    Se crearán <strong>{resumenRecurrencia.count} citas</strong> ({resumenRecurrencia.weekday} ·{' '}
                    {resumenRecurrencia.firstLabel} → {resumenRecurrencia.lastLabel}).
                  </p>
                )}
              </div>
            )}
          </div>
        )}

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
              <span className="font-medium text-[var(--text-secondary)]">Monto a facturar por sesión</span>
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
            placeholder="Ej. Seguimiento, tema tratado…"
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
