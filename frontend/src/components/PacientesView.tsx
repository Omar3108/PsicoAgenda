import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useAuth } from '../context/authContext'
import { useToast } from '../context/toastContext'
import { apiFetch, ApiError } from '../lib/api'
import { buildGoogleCalendarUrl } from '../lib/calendar'
import { exportEstadoCuentaPacientePdf } from '../lib/exportPdf'
import {
  ESTADO_PACIENTE_LABEL,
  ESTADO_SESION_LABEL,
  formatMoney,
  formatShortDate,
  formatTime,
  formatUsd,
  METODO_PAGO_LABEL,
} from '../lib/format'
import { buildWhatsAppContactUrl } from '../lib/whatsapp'
import type {
  EstadoCuenta,
  EstadoPaciente,
  EstadoSesion,
  MetodoPago,
  Moneda,
  Paciente,
  PacienteDetalle,
  PacienteRequest,
  Sesion,
} from '../types/clinica'
import { CobroRapidoModal } from './CobroRapidoModal'
import { ImportPacientesModal } from './ImportPacientesModal'
import { Modal } from './Modal'
import { NumberInput } from './NumberInput'
import { PhoneInput } from './PhoneInput'
import { SelectField, type SelectOption } from './SelectField'
import { SesionFormModal } from './SesionFormModal'

const ESTADOS_CLINICOS: EstadoPaciente[] = ['ACTIVO', 'EN_PAUSA', 'ALTA']

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function clinicalBadgeClass(estado: EstadoPaciente): string {
  switch (estado) {
    case 'ACTIVO':
      return 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]'
    case 'EN_PAUSA':
      return 'bg-[var(--amber-soft)] text-[var(--amber-text)] border-[var(--amber-border)]'
    case 'ALTA':
      return 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-strong)]'
  }
}

function clinicalDotClass(estado: EstadoPaciente): string {
  switch (estado) {
    case 'ACTIVO':
      return 'bg-[var(--accent)]'
    case 'EN_PAUSA':
      return 'bg-[var(--amber-text)]'
    case 'ALTA':
      return 'bg-[var(--text-muted)]'
  }
}

function sesionBadgeClass(estado: EstadoSesion): string {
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

interface PacienteModalProps {
  editing?: Paciente | null
  onClose: () => void
  onSaved: () => void
}

function PacienteFormModal({ editing, onClose, onSaved }: PacienteModalProps) {
  const [nombreCompleto, setNombreCompleto] = useState(editing?.nombreCompleto ?? '')
  const [telefono, setTelefono] = useState(editing?.telefono ?? '')
  const [tarifaUsd, setTarifaUsd] = useState(editing ? String(editing.tarifaUsd) : '30')
  const [estado, setEstado] = useState<EstadoPaciente>(editing?.estado ?? 'ACTIVO')
  const [saldoInicialUsd, setSaldoInicialUsd] = useState(
    editing ? String(editing.saldoInicialUsd) : '0',
  )
  const [notas, setNotas] = useState(editing?.notas ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const estadoOptions = useMemo<SelectOption[]>(
    () =>
      ESTADOS_CLINICOS.map((st) => ({
        value: st,
        label: ESTADO_PACIENTE_LABEL[st],
        dotClass: clinicalDotClass(st),
      })),
    [],
  )

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const parsedTarifa = Number(tarifaUsd)
    const parsedSaldoInicial = Number(saldoInicialUsd || '0')

    if (!Number.isFinite(parsedTarifa) || parsedTarifa < 0) {
      setError('Ingresa una tarifa válida en USD.')
      return
    }
    if (!Number.isFinite(parsedSaldoInicial)) {
      setError('Ingresa un saldo inicial válido.')
      return
    }

    setSaving(true)
    const payload: PacienteRequest = {
      nombreCompleto: nombreCompleto.trim(),
      telefono: telefono.trim() || null,
      tarifaUsd: parsedTarifa,
      estado,
      saldoInicialUsd: parsedSaldoInicial,
      notas: notas.trim() || null,
    }

    try {
      if (editing) {
        await apiFetch<Paciente>(`/pacientes/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiFetch<Paciente>('/pacientes', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo guardar el paciente')
    } finally {
      setSaving(false)
    }
  }

  const formId = 'paciente-form'

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      zIndexClass="z-50"
      title={editing ? `Editar ${editing.codigo}` : 'Nuevo paciente'}
      subtitle="Datos de contacto, tarifa por sesión y estado clínico."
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
            {saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Crear paciente'}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="pac-nombre" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
            Nombre completo
          </label>
          <input
            id="pac-nombre"
            type="text"
            required
            value={nombreCompleto}
            onChange={(e) => setNombreCompleto(e.target.value)}
            placeholder="Ej. Ana Gabriela Morales"
            className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm font-medium"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="pac-telefono" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Teléfono
            </label>
            <PhoneInput id="pac-telefono" value={telefono} onChange={setTelefono} />
            <p className="mt-1 text-[11px] text-[var(--text-muted)] select-none">
              Ej: +58 4144004947
            </p>
          </div>

          <div>
            <label htmlFor="pac-estado" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Estado clínico
            </label>
            <SelectField
              id="pac-estado"
              value={estado}
              onChange={(val) => setEstado(val as EstadoPaciente)}
              options={estadoOptions}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="pac-tarifa" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Tarifa por sesión (USD)
            </label>
            <NumberInput
              id="pac-tarifa"
              prefix="$"
              value={tarifaUsd}
              onChange={setTarifaUsd}
              step={5}
              min={0}
              decimals={2}
              required
            />
          </div>

          <div>
            <label htmlFor="pac-saldo" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Saldo inicial (USD)
            </label>
            <NumberInput
              id="pac-saldo"
              prefix="$"
              value={saldoInicialUsd}
              onChange={setSaldoInicialUsd}
              step={5}
              decimals={2}
            />
            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
              Positivo = deuda · Negativo = a favor
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="pac-notas" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
            Notas clínicas / administrativas
          </label>
          <textarea
            id="pac-notas"
            rows={3}
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Horario habitual, modalidad, observaciones..."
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

export function PacientesView() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [pacientes, setPacientes] = useState<Paciente[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [filtroEstado, setFiltroEstado] = useState<EstadoPaciente | ''>('')
  const [filtroCuenta, setFiltroCuenta] = useState<EstadoCuenta | ''>('')

  const [showForm, setShowForm] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [editingPaciente, setEditingPaciente] = useState<Paciente | null>(null)

  const [detalle, setDetalle] = useState<PacienteDetalle | null>(null)
  const [detalleModalOpen, setDetalleModalOpen] = useState(false)
  const [detalleTab, setDetalleTab] = useState<'sesiones' | 'pagos'>('sesiones')
  const [loadingDetalle, setLoadingDetalle] = useState(false)
  const [showNuevaCita, setShowNuevaCita] = useState(false)
  const [showCobroRapido, setShowCobroRapido] = useState(false)

  const filtroEstadoOptions = useMemo<SelectOption[]>(
    () => [
      { value: '', label: 'Clínico: Todos' },
      ...ESTADOS_CLINICOS.map((st) => ({
        value: st,
        label: ESTADO_PACIENTE_LABEL[st],
        dotClass: clinicalDotClass(st),
      })),
    ],
    [],
  )

  const filtroCuentaOptions = useMemo<SelectOption[]>(
    () => [
      { value: '', label: 'Cuenta: Todas' },
      { value: 'AL_DIA', label: 'Al día', dotClass: 'bg-[var(--accent)]' },
      { value: 'PENDIENTE', label: 'Pendiente', dotClass: 'bg-[var(--rose-text)]' },
    ],
    [],
  )

  const cargarPacientes = useCallback(async () => {
    setError(null)
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('q', search.trim())
      if (filtroEstado) params.set('estado', filtroEstado)
      if (filtroCuenta) params.set('estadoCuenta', filtroCuenta)
      const query = params.toString() ? `?${params.toString()}` : ''
      const data = await apiFetch<Paciente[]>(`/pacientes${query}`)
      setPacientes(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error cargando pacientes')
    } finally {
      setLoading(false)
    }
  }, [search, filtroEstado, filtroCuenta])

  useEffect(() => {
    const timer = setTimeout(() => {
      void cargarPacientes()
    }, 150)
    return () => clearTimeout(timer)
  }, [cargarPacientes])

  const abrirDetalle = useCallback(async (id: number, resetTab = false) => {
    setDetalleModalOpen(true)
    if (resetTab) {
      setDetalleTab('sesiones')
    }
    setLoadingDetalle(true)
    try {
      const data = await apiFetch<PacienteDetalle>(`/pacientes/${id}`)
      setDetalle(data)
    } catch (err) {
      setDetalleModalOpen(false)
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la ficha')
    } finally {
      setLoadingDetalle(false)
    }
  }, [])

  const cerrarDetalle = useCallback(() => {
    setDetalleModalOpen(false)
    setDetalle(null)
  }, [])

  async function cambiarEstadoSesionEnFicha(sesion: Sesion, nuevoEstado: EstadoSesion) {
    try {
      await apiFetch<Sesion>(`/sesiones/${sesion.id}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: nuevoEstado }),
      })
      if (detalle) {
        await abrirDetalle(detalle.paciente.id)
      }
      await cargarPacientes()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar la sesión')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start sm:items-center justify-between gap-3 select-none">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-main)]">Pacientes</h1>
          <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)] tabular-nums">
            {pacientes.length} {pacientes.length === 1 ? 'paciente registrado' : 'pacientes registrados'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="ui-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
              />
            </svg>
            <span>Importar Excel</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingPaciente(null)
              setShowForm(true)
            }}
            className="ui-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            <span>Nuevo paciente</span>
          </button>
        </div>
      </div>

      {/* Buscador y filtros */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="ui-input-group flex-1 flex items-center rounded-xl px-3">
          <svg
            className="h-4 w-4 shrink-0 text-[var(--text-muted)]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, código (PAC-001) o teléfono..."
            className="w-full min-w-0 bg-transparent px-2.5 py-2.5 text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpiar búsqueda"
              className="rounded-md p-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-main)]"
            >
              ✕
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <SelectField
            ariaLabel="Filtrar por estado clínico"
            value={filtroEstado}
            onChange={(val) => setFiltroEstado(val as EstadoPaciente | '')}
            options={filtroEstadoOptions}
            compact
            minPopoverWidth={176}
            className="flex-1 sm:w-40"
          />

          <SelectField
            ariaLabel="Filtrar por estado de cuenta"
            value={filtroCuenta}
            onChange={(val) => setFiltroCuenta(val as EstadoCuenta | '')}
            options={filtroCuentaOptions}
            compact
            minPopoverWidth={176}
            align="right"
            className="flex-1 sm:w-38"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-4 py-3 text-xs font-medium text-[var(--rose-text)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="ui-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="ui-skeleton h-10 w-10 rounded-xl" />
                <div className="space-y-2 flex-1">
                  <div className="ui-skeleton h-4 w-2/3 rounded-md" />
                  <div className="ui-skeleton h-3 w-1/2 rounded-md" />
                </div>
              </div>
              <div className="ui-skeleton h-8 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : pacientes.length === 0 ? (
        <div className="ui-card rounded-2xl p-9 text-center flex flex-col items-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          </div>
          <p className="mt-3.5 text-sm font-bold text-[var(--text-main)]">No hay pacientes que coincidan</p>
          <p className="mt-1 max-w-xs text-xs text-[var(--text-muted)]">
            Registra tu primer paciente para comenzar a agendar citas.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingPaciente(null)
              setShowForm(true)
            }}
            className="ui-btn-soft mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            + Nuevo paciente
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {pacientes.map((p, idx) => {
            const pendiente = p.saldoPendienteUsd > 0
            const aFavor = p.saldoPendienteUsd < 0
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => void abrirDetalle(p.id, true)}
                style={{ animationDelay: `${Math.min(idx, 5) * 35}ms` }}
                className="ui-card-interactive ui-list-item group text-left rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-xs font-extrabold ${clinicalBadgeClass(p.estado)}`}
                    >
                      {getInitials(p.nombreCompleto)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[var(--text-secondary)]">
                          {p.codigo}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${clinicalBadgeClass(p.estado)}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${clinicalDotClass(p.estado)}`} />
                          {ESTADO_PACIENTE_LABEL[p.estado]}
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-[15px] font-bold tracking-tight text-[var(--text-main)] truncate">
                        {p.nombreCompleto}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums truncate">
                        Tarifa {formatUsd(p.tarifaUsd)}
                        {p.telefono ? ` · ${p.telefono}` : ''}
                      </p>
                    </div>
                  </div>

                  <svg
                    className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-muted)]">Cuenta corriente</span>
                  <span
                    className={`font-extrabold tabular-nums ${
                      pendiente ? 'text-[var(--rose-text)]' : 'text-[var(--accent-text)]'
                    }`}
                  >
                    {pendiente
                      ? `Debe ${formatUsd(p.saldoPendienteUsd)}`
                      : aFavor
                        ? `A favor ${formatUsd(Math.abs(p.saldoPendienteUsd))}`
                        : 'Al día'}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Modal de ficha de paciente */}
      <Modal
        open={detalleModalOpen}
        onClose={cerrarDetalle}
        size="xl"
        zIndexClass="z-40"
        disableEscape={showForm || showNuevaCita || showCobroRapido}
        ariaLabel={detalle ? `Ficha de ${detalle.paciente.nombreCompleto}` : 'Ficha del paciente'}
        headerContent={
          detalle ? (
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-sm font-extrabold tracking-tight select-none ${clinicalBadgeClass(detalle.paciente.estado)}`}
              >
                {getInitials(detalle.paciente.nombreCompleto)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--text-main)] leading-tight truncate select-text">
                    {detalle.paciente.nombreCompleto}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${clinicalBadgeClass(detalle.paciente.estado)}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${clinicalDotClass(detalle.paciente.estado)}`} />
                    {ESTADO_PACIENTE_LABEL[detalle.paciente.estado]}
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
                  <span className="rounded-md bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-secondary)]">
                    {detalle.paciente.codigo}
                  </span>
                  <span className="tabular-nums">
                    <strong className="font-bold text-[var(--text-secondary)]">
                      {formatUsd(detalle.paciente.tarifaUsd)}
                    </strong>{' '}
                    / sesión
                  </span>
                  <span aria-hidden="true" className="opacity-40">
                    ·
                  </span>
                  <span className="select-text tabular-nums">
                    {detalle.paciente.telefono || 'Sin teléfono'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3.5">
              <div className="ui-skeleton h-12 w-12 rounded-2xl" />
              <div className="space-y-2">
                <div className="ui-skeleton h-5 w-48 rounded-md" />
                <div className="ui-skeleton h-3.5 w-32 rounded-md" />
              </div>
            </div>
          )
        }
        footer={
          detalle ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingPaciente(detalle.paciente)
                    setShowForm(true)
                  }}
                  className="ui-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                    />
                  </svg>
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => void exportEstadoCuentaPacientePdf(detalle)}
                  className="rounded-xl border border-[var(--sky-border)] bg-[var(--sky-soft)] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--sky-text)] active:scale-[0.97] transition-[transform,opacity] duration-150"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                    />
                  </svg>
                  <span>PDF Cuenta</span>
                </button>
                {(() => {
                  const waUrl = buildWhatsAppContactUrl(detalle.paciente.telefono)
                  if (!waUrl) return null
                  return (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ui-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                        />
                      </svg>
                      <span>WhatsApp</span>
                    </a>
                  )
                })()}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCobroRapido(true)}
                  className="ui-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8V7m0 9v1"
                    />
                  </svg>
                  <span>Cobrar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowNuevaCita(true)}
                  className="ui-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                  <span>Agendar cita</span>
                </button>
              </div>
            </div>
          ) : undefined
        }
      >
        <div className="space-y-5">
          {loadingDetalle && !detalle ? (
            <div className="space-y-4">
              <div className="ui-skeleton h-20 rounded-2xl" />
              <div className="ui-skeleton h-9 w-48 rounded-lg" />
              <div className="space-y-3">
                <div className="ui-skeleton h-16 rounded-xl" />
                <div className="ui-skeleton h-16 rounded-xl" />
              </div>
            </div>
          ) : detalle ? (
            (() => {
              const p = detalle.paciente
              const tieneDeuda = p.saldoPendienteUsd > 0
              const tieneAFavor = p.saldoPendienteUsd < 0
              return (
                <>
                  {/* Franja unificada de cuenta corriente */}
                  <div className="ui-well grid grid-cols-3 divide-x divide-[var(--border-subtle)] rounded-2xl py-3.5">
                    <div className="px-4 sm:px-5">
                      <p className="text-[11px] font-semibold text-[var(--text-muted)]">Facturado</p>
                      <p className="mt-1 text-base sm:text-xl font-extrabold tracking-tight tabular-nums text-[var(--text-main)]">
                        {formatUsd(p.totalFacturadoUsd)}
                      </p>
                    </div>

                    <div className="px-4 sm:px-5">
                      <p className="text-[11px] font-semibold text-[var(--text-muted)]">Cobrado</p>
                      <p className="mt-1 text-base sm:text-xl font-extrabold tracking-tight tabular-nums text-[var(--accent-text)]">
                        {formatUsd(p.totalCobradoUsd)}
                      </p>
                    </div>

                    <div className="px-4 sm:px-5">
                      <p
                        className={`text-[11px] font-semibold ${
                          tieneDeuda ? 'text-[var(--rose-text)]' : 'text-[var(--accent-text)]'
                        }`}
                      >
                        {tieneDeuda ? 'Pendiente' : tieneAFavor ? 'Saldo a favor' : 'Al día'}
                      </p>
                      <p
                        className={`mt-1 text-base sm:text-xl font-extrabold tracking-tight tabular-nums ${
                          tieneDeuda ? 'text-[var(--rose-text)]' : 'text-[var(--accent-text)]'
                        }`}
                      >
                        {formatUsd(Math.abs(p.saldoPendienteUsd))}
                      </p>
                    </div>
                  </div>

                  {/* Notas clínicas */}
                  {p.notas && (
                    <div className="ui-well rounded-xl px-4 py-3 space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Notas
                      </p>
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)] whitespace-pre-line select-text">
                        {p.notas}
                      </p>
                    </div>
                  )}

                  {/* Pestañas con línea inferior */}
                  <div>
                    <div className="flex items-center gap-6 border-b border-[var(--border-subtle)]">
                      <button
                        type="button"
                        onClick={() => setDetalleTab('sesiones')}
                        className={`relative pb-3 text-sm font-bold transition-colors ${
                          detalleTab === 'sesiones'
                            ? 'text-[var(--text-main)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                        }`}
                      >
                        Sesiones
                        <span className="ml-1.5 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
                          {detalle.sesiones.length}
                        </span>
                        {detalleTab === 'sesiones' && (
                          <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--accent)]" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setDetalleTab('pagos')}
                        className={`relative pb-3 text-sm font-bold transition-colors ${
                          detalleTab === 'pagos'
                            ? 'text-[var(--text-main)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                        }`}
                      >
                        Pagos
                        <span className="ml-1.5 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
                          {detalle.pagos.length}
                        </span>
                        {detalleTab === 'pagos' && (
                          <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--accent)]" />
                        )}
                      </button>
                    </div>

                    {/* Listado limpio separado por hairlines */}
                    {detalleTab === 'sesiones' ? (
                      detalle.sesiones.length === 0 ? (
                        <div className="py-10 text-center">
                          <p className="text-sm font-bold text-[var(--text-secondary)]">
                            Sin sesiones registradas
                          </p>
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            Usa &quot;Agendar cita&quot; para programar la primera sesión.
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y divide-[var(--border-subtle)]">
                          {detalle.sesiones.map((s) => (
                            <div key={s.id} className="py-4 first:pt-4 last:pb-1 space-y-2.5">
                              <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-[var(--text-main)] tabular-nums">
                                    {formatShortDate(s.fechaHora)}
                                    <span className="mx-1.5 font-normal text-[var(--text-muted)]">·</span>
                                    {formatTime(s.fechaHora)}
                                  </p>
                                  {s.notasSesion && (
                                    <p className="mt-0.5 text-xs text-[var(--text-muted)] leading-relaxed select-text">
                                      {s.notasSesion}
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${sesionBadgeClass(s.estado)}`}
                                  >
                                    {ESTADO_SESION_LABEL[s.estado]}
                                  </span>
                                  <span className="text-sm font-bold tabular-nums text-[var(--text-main)] min-w-[4.2rem] text-right">
                                    {formatUsd(s.montoFacturadoUsd)}
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {(
                                  ['REALIZADA', 'INASISTENCIA', 'CANCELADA_A_TIEMPO', 'PROGRAMADA'] as EstadoSesion[]
                                ).map((st) => {
                                  const active = s.estado === st
                                  return (
                                    <button
                                      key={st}
                                      type="button"
                                      disabled={active}
                                      onClick={() => void cambiarEstadoSesionEnFicha(s, st)}
                                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-95 ${
                                        active
                                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)] cursor-default'
                                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-main)]'
                                      }`}
                                    >
                                      {ESTADO_SESION_LABEL[st]}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )
                    ) : detalle.pagos.length === 0 ? (
                      <div className="py-10 text-center">
                        <p className="text-sm font-bold text-[var(--text-secondary)]">
                          Sin pagos registrados
                        </p>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">
                          Registra abonos o pagos desde la pestaña Cobros.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[var(--border-subtle)]">
                        {detalle.pagos.map((pago) => (
                          <div
                            key={pago.id}
                            className="flex items-center justify-between gap-4 py-3.5 first:pt-4 last:pb-1"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[var(--text-main)]">
                                {METODO_PAGO_LABEL[pago.metodoPago as MetodoPago] ?? pago.metodoPago}
                                <span className="ml-2 text-xs font-medium text-[var(--text-muted)] tabular-nums">
                                  {pago.fechaPago}
                                </span>
                              </p>
                              <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums truncate">
                                {formatMoney(pago.montoOriginal, pago.moneda as Moneda)}
                                {pago.tasaBcv ? ` · Tasa ${pago.tasaBcv.toFixed(2)}` : ''}
                                {pago.referencia ? ` · Ref: ${pago.referencia}` : ''}
                              </p>
                            </div>
                            <p className="text-sm font-extrabold tabular-nums text-[var(--accent-text)] shrink-0">
                              {formatUsd(pago.montoUsd)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )
            })()
          ) : null}
        </div>
      </Modal>

      {showForm && (
        <PacienteFormModal
          editing={editingPaciente}
          onClose={() => {
            setShowForm(false)
            setEditingPaciente(null)
          }}
          onSaved={() => {
            const wasEditing = editingPaciente !== null
            setShowForm(false)
            setEditingPaciente(null)
            if (detalle) {
              void abrirDetalle(detalle.paciente.id)
            }
            void cargarPacientes()
            showToast(wasEditing ? 'Paciente actualizado.' : 'Paciente registrado.')
          }}
        />
      )}
      {showNuevaCita && detalle && (
        <SesionFormModal
          pacientes={[detalle.paciente]}
          defaultPacienteId={detalle.paciente.id}
          onClose={() => setShowNuevaCita(false)}
          onSaved={(creadas) => {
            setShowNuevaCita(false)
            void abrirDetalle(detalle.paciente.id)
            void cargarPacientes()
            if (creadas.length > 1) {
              showToast(`Se agendaron ${creadas.length} citas recurrentes.`)
            } else if (creadas.length === 1) {
              showToast({
                message: 'Cita agendada.',
                actionLabel: 'Google Calendar',
                actionHref: buildGoogleCalendarUrl(creadas[0], user?.email),
              })
            }
          }}
        />
      )}
      {showCobroRapido && detalle && (
        <CobroRapidoModal
          paciente={detalle.paciente}
          onClose={() => setShowCobroRapido(false)}
          onSaved={(pago) => {
            setShowCobroRapido(false)
            void abrirDetalle(detalle.paciente.id)
            void cargarPacientes()
            showToast(`Pago registrado: ${formatUsd(pago.montoUsd)}.`)
          }}
        />
      )}
      {showImport && (
        <ImportPacientesModal
          onClose={() => setShowImport(false)}
          onImported={(count) => {
            setShowImport(false)
            void cargarPacientes()
            showToast(`Se importaron ${count} pacientes.`)
          }}
        />
      )}
    </div>
  )
}
