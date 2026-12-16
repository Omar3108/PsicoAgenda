import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { apiFetch, ApiError } from '../lib/api'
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
import { ImportPacientesModal } from './ImportPacientesModal'
import { NumberInput } from './NumberInput'
import { PhoneInput } from './PhoneInput'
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
      return 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent)]/25'
    case 'EN_PAUSA':
      return 'bg-[var(--amber-soft)] text-[var(--amber-text)] border-[var(--amber-border)]'
    case 'ALTA':
      return 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-strong)]'
  }
}

function sesionBadgeClass(estado: EstadoSesion): string {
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

  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[3px] p-2.5 sm:p-6"
      onClick={onClose}
    >
      <div
        className="modal-panel-enter modal-frame w-full sm:max-w-xl rounded-2xl sm:rounded-[20px] max-h-[88dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <h2 className="text-base font-bold tracking-[-0.01em] text-[var(--text-main)]">
            {editing ? `Editar ${editing.codigo}` : 'Nuevo paciente'}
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
            <label htmlFor="pac-nombre" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Nombre completo
            </label>
            <input
              id="pac-nombre"
              type="text"
              required
              value={nombreCompleto}
              onChange={(e) => setNombreCompleto(e.target.value)}
              placeholder="Ej. Ana Gabriela Morales"
              className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pac-telefono" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Teléfono
              </label>
              <PhoneInput id="pac-telefono" value={telefono} onChange={setTelefono} />
              <p className="mt-1 text-[11px] text-[var(--text-muted)] select-none">
                Ej: +58 4144004947
              </p>
            </div>

            <div>
              <label htmlFor="pac-estado" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Estado clínico
              </label>
              <select
                id="pac-estado"
                value={estado}
                onChange={(e) => setEstado(e.target.value as EstadoPaciente)}
                className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {ESTADOS_CLINICOS.map((st) => (
                  <option key={st} value={st}>
                    {ESTADO_PACIENTE_LABEL[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pac-tarifa" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Tarifa por sesión (USD)
              </label>
              <NumberInput
                id="pac-tarifa"
                value={tarifaUsd}
                onChange={setTarifaUsd}
                step={5}
                min={0}
                decimals={2}
                required
              />
            </div>

            <div>
              <label htmlFor="pac-saldo" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Saldo inicial (USD)
              </label>
              <NumberInput
                id="pac-saldo"
                value={saldoInicialUsd}
                onChange={setSaldoInicialUsd}
                step={5}
                decimals={2}
              />
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                Positivo = deuda previa · Negativo = a favor
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="pac-notas" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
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
              disabled={saving}
              className="ui-btn-primary flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold active:scale-[0.98] disabled:opacity-60"
            >
              {saving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Crear paciente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function PacientesView() {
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

  useEffect(() => {
    if (!detalleModalOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [detalleModalOpen])

  useEffect(() => {
    if (!detalleModalOpen || showForm || showNuevaCita) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        cerrarDetalle()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [detalleModalOpen, showForm, showNuevaCita, cerrarDetalle])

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
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 select-none">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-main)]">Pacientes</h1>
          <p className="text-xs text-[var(--text-muted)]">{pacientes.length} registrados</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="ui-btn-secondary rounded-xl px-3 py-2.5 text-xs font-medium active:scale-[0.97]"
          >
            Importar Excel
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingPaciente(null)
              setShowForm(true)
            }}
            className="ui-btn-primary rounded-xl px-4 py-2.5 text-xs font-semibold shadow-xs active:scale-[0.97]"
          >
            + Nuevo paciente
          </button>
        </div>
      </div>

      {/* Buscador y filtros */}
      <div className="space-y-2.5">
        <input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre, código (PAC-001) o teléfono..."
          className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
        />

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filtrar por estado clínico"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value as EstadoPaciente | '')}
            className="ui-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="">Estado clínico: Todos</option>
            {ESTADOS_CLINICOS.map((st) => (
              <option key={st} value={st}>
                {ESTADO_PACIENTE_LABEL[st]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por estado de cuenta"
            value={filtroCuenta}
            onChange={(e) => setFiltroCuenta(e.target.value as EstadoCuenta | '')}
            className="ui-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="">Cuenta: Todas</option>
            <option value="AL_DIA">Al día</option>
            <option value="PENDIENTE">Pendiente de cobro</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-4 py-3 text-xs text-[var(--rose-text)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="ui-card rounded-2xl p-8 text-center text-xs text-[var(--text-muted)]">
          Cargando...
        </div>
      ) : pacientes.length === 0 ? (
        <div className="ui-card rounded-2xl p-8 text-center">
          <p className="text-sm font-medium text-[var(--text-main)]">No hay pacientes que coincidan</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Registra tu primer paciente para comenzar a agendar citas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pacientes.map((p) => {
            const pendiente = p.saldoPendienteUsd > 0
            const aFavor = p.saldoPendienteUsd < 0
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => void abrirDetalle(p.id, true)}
                className="ui-card text-left rounded-2xl p-4 hover:border-[var(--border-strong)] active:scale-[0.99] transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-mono font-semibold text-[var(--text-secondary)]">
                    {p.codigo}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${clinicalBadgeClass(p.estado)}`}
                  >
                    {ESTADO_PACIENTE_LABEL[p.estado]}
                  </span>
                </div>

                <h2 className="mt-2.5 text-base font-semibold text-[var(--text-main)] truncate">
                  {p.nombreCompleto}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Tarifa {formatUsd(p.tarifaUsd)}
                  {p.telefono ? ` · ${p.telefono}` : ''}
                </p>

                <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">Cuenta corriente</span>
                  <span
                    className={`font-semibold ${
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
      {detalleModalOpen && (
        <div
          className="modal-backdrop-enter fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[3px] p-2.5 sm:p-6"
          onClick={cerrarDetalle}
          role="dialog"
          aria-modal="true"
          aria-label={detalle ? `Ficha de ${detalle.paciente.nombreCompleto}` : 'Ficha del paciente'}
        >
          <div
            className="modal-panel-enter modal-frame w-full sm:max-w-2xl rounded-2xl sm:rounded-[20px] max-h-[88dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera limpia y espaciosa */}
            <div className="px-6 sm:px-8 pt-6 pb-5 border-b border-[var(--border-subtle)]">
              <div className="flex items-start justify-between gap-4">
                {detalle ? (
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-sm font-bold tracking-tight text-[var(--accent-text)] select-none">
                      {getInitials(detalle.paciente.nombreCompleto)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg sm:text-xl font-bold tracking-[-0.02em] text-[var(--text-main)] leading-tight truncate select-text">
                          {detalle.paciente.nombreCompleto}
                        </h2>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${clinicalBadgeClass(detalle.paciente.estado)}`}
                        >
                          {ESTADO_PACIENTE_LABEL[detalle.paciente.estado]}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                        <span className="font-mono font-medium text-[var(--text-secondary)]">
                          {detalle.paciente.codigo}
                        </span>
                        <span aria-hidden="true" className="opacity-40">
                          ·
                        </span>
                        <span className="tabular-nums">
                          <strong className="font-semibold text-[var(--text-secondary)]">
                            {formatUsd(detalle.paciente.tarifaUsd)}
                          </strong>{' '}
                          / sesión
                        </span>
                        <span aria-hidden="true" className="opacity-40">
                          ·
                        </span>
                        <span className="select-text">
                          {detalle.paciente.telefono || 'Sin teléfono'}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />
                    <div className="space-y-2">
                      <div className="h-5 w-48 rounded-md bg-[var(--bg-subtle)] animate-pulse" />
                      <div className="h-3.5 w-32 rounded-md bg-[var(--bg-subtle)] animate-pulse" />
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={cerrarDetalle}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] active:scale-95 transition"
                  aria-label="Cerrar ficha"
                >
                  <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Cuerpo principal sobre una sola superficie limpia */}
            <div className="sheet-scroll flex-1 px-6 sm:px-8 py-6 space-y-6">
              {loadingDetalle && !detalle ? (
                <div className="space-y-5 animate-pulse">
                  <div className="h-20 rounded-2xl bg-[var(--bg-subtle)]" />
                  <div className="h-9 w-48 rounded-lg bg-[var(--bg-subtle)]" />
                  <div className="space-y-3">
                    <div className="h-16 rounded-xl bg-[var(--bg-subtle)]" />
                    <div className="h-16 rounded-xl bg-[var(--bg-subtle)]" />
                  </div>
                </div>
              ) : detalle ? (
                (() => {
                  const p = detalle.paciente
                  const tieneDeuda = p.saldoPendienteUsd > 0
                  const tieneAFavor = p.saldoPendienteUsd < 0
                  return (
                    <>
                      {/* Franja unificada de cuenta corriente (sin cajas anidadas) */}
                      <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)] rounded-2xl bg-[var(--bg-subtle)]/70 py-4">
                        <div className="px-4 sm:px-5">
                          <p className="text-[11px] font-medium text-[var(--text-muted)]">Facturado</p>
                          <p className="mt-1 text-lg sm:text-xl font-bold tracking-[-0.02em] tabular-nums text-[var(--text-main)]">
                            {formatUsd(p.totalFacturadoUsd)}
                          </p>
                        </div>

                        <div className="px-4 sm:px-5">
                          <p className="text-[11px] font-medium text-[var(--text-muted)]">Cobrado</p>
                          <p className="mt-1 text-lg sm:text-xl font-bold tracking-[-0.02em] tabular-nums text-[var(--accent-text)]">
                            {formatUsd(p.totalCobradoUsd)}
                          </p>
                        </div>

                        <div className="px-4 sm:px-5">
                          <p
                            className={`text-[11px] font-medium ${
                              tieneDeuda ? 'text-[var(--rose-text)]' : 'text-[var(--accent-text)]'
                            }`}
                          >
                            {tieneDeuda ? 'Pendiente' : tieneAFavor ? 'Saldo a favor' : 'Al día'}
                          </p>
                          <p
                            className={`mt-1 text-lg sm:text-xl font-bold tracking-[-0.02em] tabular-nums ${
                              tieneDeuda ? 'text-[var(--rose-text)]' : 'text-[var(--accent-text)]'
                            }`}
                          >
                            {formatUsd(Math.abs(p.saldoPendienteUsd))}
                          </p>
                        </div>
                      </div>

                      {/* Notas clínicas (discretas, sin borde pesado) */}
                      {p.notas && (
                        <div className="space-y-1">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                            Notas
                          </p>
                          <p className="text-sm leading-relaxed text-[var(--text-secondary)] whitespace-pre-line select-text">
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
                            className={`relative pb-3 text-sm font-semibold transition ${
                              detalleTab === 'sesiones'
                                ? 'text-[var(--text-main)]'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                            }`}
                          >
                            Sesiones
                            <span className="ml-1.5 text-xs font-medium tabular-nums text-[var(--text-muted)]">
                              {detalle.sesiones.length}
                            </span>
                            {detalleTab === 'sesiones' && (
                              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--accent)]" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setDetalleTab('pagos')}
                            className={`relative pb-3 text-sm font-semibold transition ${
                              detalleTab === 'pagos'
                                ? 'text-[var(--text-main)]'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                            }`}
                          >
                            Pagos
                            <span className="ml-1.5 text-xs font-medium tabular-nums text-[var(--text-muted)]">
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
                              <p className="text-sm font-medium text-[var(--text-secondary)]">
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
                                      <p className="text-sm font-semibold text-[var(--text-main)] tabular-nums">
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
                                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${sesionBadgeClass(s.estado)}`}
                                      >
                                        {ESTADO_SESION_LABEL[s.estado]}
                                      </span>
                                      <span className="text-sm font-semibold tabular-nums text-[var(--text-main)] min-w-[4.2rem] text-right">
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
                                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                                            active
                                              ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold cursor-default'
                                              : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)]'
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
                            <p className="text-sm font-medium text-[var(--text-secondary)]">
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
                                  <p className="text-sm font-medium text-[var(--text-main)]">
                                    {METODO_PAGO_LABEL[pago.metodoPago as MetodoPago] ?? pago.metodoPago}
                                    <span className="ml-2 text-xs font-normal text-[var(--text-muted)] tabular-nums">
                                      {pago.fechaPago}
                                    </span>
                                  </p>
                                  <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular-nums truncate">
                                    {formatMoney(pago.montoOriginal, pago.moneda as Moneda)}
                                    {pago.tasaBcv ? ` · Tasa ${pago.tasaBcv.toFixed(2)}` : ''}
                                    {pago.referencia ? ` · Ref: ${pago.referencia}` : ''}
                                  </p>
                                </div>
                                <p className="text-sm font-bold tabular-nums text-[var(--accent-text)] shrink-0">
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

            {/* Pie fijo del modal con acciones claras */}
            {detalle && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 px-6 sm:px-8 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPaciente(detalle.paciente)
                      setShowForm(true)
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] active:scale-95 transition"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportEstadoCuentaPacientePdf(detalle)}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] active:scale-95 transition"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                    PDF Cuenta
                  </button>
                  {(() => {
                    const waUrl = buildWhatsAppContactUrl(detalle.paciente.telefono)
                    if (!waUrl) return null
                    return (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--accent-text)] hover:bg-[var(--accent-soft)] active:scale-95 transition"
                      >
                        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        WhatsApp
                      </a>
                    )
                  })()}
                </div>

                <button
                  type="button"
                  onClick={() => setShowNuevaCita(true)}
                  className="ui-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold active:scale-[0.97]"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                  Agendar cita
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showForm && (
        <PacienteFormModal
          editing={editingPaciente}
          onClose={() => {
            setShowForm(false)
            setEditingPaciente(null)
          }}
          onSaved={() => {
            setShowForm(false)
            setEditingPaciente(null)
            if (detalle) {
              void abrirDetalle(detalle.paciente.id)
            }
            void cargarPacientes()
          }}
        />
      )}
      {showNuevaCita && detalle && (
        <SesionFormModal
          pacientes={[detalle.paciente]}
          defaultPacienteId={detalle.paciente.id}
          onClose={() => setShowNuevaCita(false)}
          onSaved={() => {
            setShowNuevaCita(false)
            void abrirDetalle(detalle.paciente.id)
            void cargarPacientes()
          }}
        />
      )}
      {showImport && (
        <ImportPacientesModal
          onClose={() => setShowImport(false)}
          onImported={() => {
            setShowImport(false)
            void cargarPacientes()
          }}
        />
      )}
    </div>
  )
}
