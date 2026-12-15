import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { apiFetch, ApiError } from '../lib/api'
import { exportEstadoCuentaPacientePdf } from '../lib/exportPdf'
import {
  ESTADO_PACIENTE_LABEL,
  ESTADO_SESION_LABEL,
  formatShortDate,
  formatTime,
  formatUsd,
} from '../lib/format'
import { buildWhatsAppContactUrl } from '../lib/whatsapp'
import type {
  EstadoCuenta,
  EstadoPaciente,
  EstadoSesion,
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4">
      <div className="ui-card w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[90dvh] flex flex-col">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <h2 className="text-base font-bold text-[var(--text-main)]">
            {editing ? `Editar ${editing.codigo}` : 'Nuevo paciente'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] active:scale-95 transition"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="sheet-scroll p-5 space-y-4 safe-pb">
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

  const abrirDetalle = useCallback(async (id: number) => {
    setLoadingDetalle(true)
    try {
      const data = await apiFetch<PacienteDetalle>(`/pacientes/${id}`)
      setDetalle(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la ficha')
    } finally {
      setLoadingDetalle(false)
    }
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

  if (detalle) {
    const p = detalle.paciente
    const waUrl = buildWhatsAppContactUrl(p.telefono)
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setDetalle(null)}
            className="ui-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium active:scale-[0.97]"
          >
            ← Volver a pacientes
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void exportEstadoCuentaPacientePdf(detalle)}
              className="rounded-xl border border-[var(--sky-border)] bg-[var(--sky-soft)] px-3 py-2 text-xs font-medium text-[var(--sky-text)] active:scale-[0.97] transition"
            >
              PDF Cuenta
            </button>
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ui-btn-soft rounded-xl px-3 py-2 text-xs font-medium active:scale-[0.97]"
              >
                WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingPaciente(p)
                setShowForm(true)
              }}
              className="ui-btn-secondary rounded-xl px-3 py-2 text-xs font-medium active:scale-[0.97]"
            >
              Editar
            </button>
          </div>
        </div>

        {/* Cabecera de ficha */}
        <section className="ui-card rounded-2xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-mono font-semibold text-[var(--text-secondary)]">
                  {p.codigo}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${clinicalBadgeClass(p.estado)}`}
                >
                  {ESTADO_PACIENTE_LABEL[p.estado]}
                </span>
              </div>
              <h1 className="mt-2 text-xl font-bold text-[var(--text-main)] select-text">{p.nombreCompleto}</h1>
              <p className="mt-1 text-xs text-[var(--text-muted)] select-text">
                Tarifa:{' '}
                <span className="font-semibold text-[var(--text-main)]">{formatUsd(p.tarifaUsd)}</span>
                {p.telefono ? ` · Tel: ${p.telefono}` : ' · Sin teléfono registrado'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowNuevaCita(true)}
              className="ui-btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold active:scale-[0.97]"
            >
              + Agendar cita
            </button>
          </div>

          {p.notas && (
            <p className="ui-well mt-3 rounded-xl p-3 text-xs text-[var(--text-secondary)]">
              {p.notas}
            </p>
          )}

          {/* Resumen de cuenta corriente */}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="ui-well rounded-xl p-3">
              <p className="text-[11px] text-[var(--text-muted)]">Facturado</p>
              <p className="mt-0.5 text-base font-bold text-[var(--text-main)]">
                {formatUsd(p.totalFacturadoUsd)}
              </p>
            </div>
            <div className="ui-well rounded-xl p-3">
              <p className="text-[11px] text-[var(--text-muted)]">Cobrado</p>
              <p className="mt-0.5 text-base font-bold text-[var(--accent-text)]">
                {formatUsd(p.totalCobradoUsd)}
              </p>
            </div>
            <div className="ui-well rounded-xl p-3">
              <p className="text-[11px] text-[var(--text-muted)]">
                {p.saldoPendienteUsd > 0
                  ? 'Pendiente'
                  : p.saldoPendienteUsd < 0
                    ? 'A favor'
                    : 'Al día'}
              </p>
              <p
                className={`mt-0.5 text-base font-bold ${
                  p.saldoPendienteUsd > 0 ? 'text-[var(--rose-text)]' : 'text-[var(--accent-text)]'
                }`}
              >
                {formatUsd(Math.abs(p.saldoPendienteUsd))}
              </p>
            </div>
          </div>
        </section>

        {/* Historial de sesiones */}
        <section className="ui-card rounded-2xl p-5">
          <h2 className="text-sm font-bold text-[var(--text-main)]">
            Historial de sesiones ({detalle.sesiones.length})
          </h2>
          {detalle.sesiones.length === 0 ? (
            <p className="mt-3 text-xs text-[var(--text-muted)]">
              Aún no hay sesiones registradas para este paciente.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {detalle.sesiones.map((s) => (
                <div key={s.id} className="ui-well rounded-xl p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-main)]">
                        {formatShortDate(s.fechaHora)} · {formatTime(s.fechaHora)}
                      </p>
                      {s.notasSesion && (
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">{s.notasSesion}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${sesionBadgeClass(s.estado)}`}
                      >
                        {ESTADO_SESION_LABEL[s.estado]}
                      </span>
                      <p className="mt-1 text-xs font-semibold text-[var(--text-secondary)]">
                        {formatUsd(s.montoFacturadoUsd)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['REALIZADA', 'INASISTENCIA', 'CANCELADA_A_TIEMPO', 'PROGRAMADA'] as EstadoSesion[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={s.estado === st}
                          onClick={() => void cambiarEstadoSesionEnFicha(s, st)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition active:scale-95 ${
                            s.estado === st
                              ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)] cursor-default'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                          }`}
                        >
                          {ESTADO_SESION_LABEL[st]}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Historial de pagos */}
        <section className="ui-card rounded-2xl p-5">
          <h2 className="text-sm font-bold text-[var(--text-main)]">
            Historial de pagos ({detalle.pagos.length})
          </h2>
          {detalle.pagos.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Aún no hay pagos registrados para este paciente. Puedes registrarlos en la pestaña Cobros.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {detalle.pagos.map((pago) => (
                <div
                  key={pago.id}
                  className="ui-well flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-[var(--text-main)]">
                      {pago.fechaPago} · {pago.metodoPago}
                    </p>
                    <p className="text-[var(--text-muted)]">
                      {pago.moneda} {pago.montoOriginal}
                      {pago.referencia ? ` · Ref: ${pago.referencia}` : ''}
                    </p>
                  </div>
                  <p className="font-bold text-[var(--accent-text)]">{formatUsd(pago.montoUsd)}</p>
                </div>
              ))}
            </div>
          )}
        </section>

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
              void abrirDetalle(p.id)
              void cargarPacientes()
            }}
          />
        )}

        {showNuevaCita && (
          <SesionFormModal
            pacientes={[p]}
            defaultPacienteId={p.id}
            onClose={() => setShowNuevaCita(false)}
            onSaved={() => {
              setShowNuevaCita(false)
              void abrirDetalle(p.id)
              void cargarPacientes()
            }}
          />
        )}
      </div>
    )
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

      {loading || loadingDetalle ? (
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
                onClick={() => void abrirDetalle(p.id)}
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
