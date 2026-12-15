import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiFetch, ApiError } from '../lib/api'
import { formatMoney, formatUsd, METODO_PAGO_LABEL, toLocalDateKey } from '../lib/format'
import type {
  MetodoPago,
  Moneda,
  Paciente,
  Pago,
  PagoRequest,
  TasaBcv,
  TasaBcvManualRequest,
} from '../types/clinica'
import { DatePicker } from './DatePicker'
import { NumberInput } from './NumberInput'

const METODOS: MetodoPago[] = ['PAGO_MOVIL', 'ZELLE', 'TRANSFERENCIA', 'TARJETA', 'EFECTIVO']
const MONEDAS: Moneda[] = ['USD', 'VES', 'EUR']

export function CobrosView() {
  const [todayStr] = useState<string>(() => toLocalDateKey(new Date()))
  const [pacientes, setPacientes] = useState<Paciente[]>([])
  const [pagos, setPagos] = useState<Pago[]>([])
  const [tasaActual, setTasaActual] = useState<TasaBcv | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Tasa BCV manual editor
  const [refreshingBcv, setRefreshingBcv] = useState(false)
  const [showManualTasa, setShowManualTasa] = useState(false)
  const [manualUsdVes, setManualUsdVes] = useState('')
  const [manualEurVes, setManualEurVes] = useState('')
  const [savingTasa, setSavingTasa] = useState(false)

  // Payment form state
  const [pacienteId, setPacienteId] = useState('')
  const [fechaPago, setFechaPago] = useState(todayStr)
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('PAGO_MOVIL')
  const [moneda, setMoneda] = useState<Moneda>('VES')
  const [montoOriginal, setMontoOriginal] = useState('')
  const [tasaCustom, setTasaCustom] = useState('')
  const [referencia, setReferencia] = useState('')
  const [notas, setNotas] = useState('')
  const [savingPago, setSavingPago] = useState(false)

  // History filters
  const [filtroPacienteId, setFiltroPacienteId] = useState('')
  const [filtroMetodo, setFiltroMetodo] = useState<MetodoPago | ''>('')
  const [deletingId, setDeletingId] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false

    const pagosParams = new URLSearchParams()
    if (filtroPacienteId) pagosParams.set('pacienteId', filtroPacienteId)
    if (filtroMetodo) pagosParams.set('metodoPago', filtroMetodo)
    const pagosQuery = pagosParams.toString() ? `?${pagosParams.toString()}` : ''

    Promise.all([
      apiFetch<Paciente[]>('/pacientes'),
      apiFetch<Pago[]>(`/pagos${pagosQuery}`),
      apiFetch<TasaBcv>('/tasas-bcv/actual').catch(() => null),
    ])
      .then(([pacData, pagosData, tasaData]) => {
        if (cancelled) return
        setError(null)
        setPacientes(pacData)
        setPagos(pagosData)
        setTasaActual(tasaData)
        setPacienteId((prev) => prev || (pacData[0] ? String(pacData[0].id) : ''))
        if (tasaData) {
          setManualUsdVes((prev) => prev || String(tasaData.tasaUsdVes))
          if (tasaData.tasaEurVes) {
            setManualEurVes((prev) => prev || String(tasaData.tasaEurVes))
          }
          setTasaCustom((prev) => {
            if (prev) return prev
            return moneda === 'VES'
              ? String(tasaData.tasaUsdVes)
              : moneda === 'EUR' && tasaData.tasaEurUsd
                ? String(tasaData.tasaEurUsd)
                : ''
          })
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Error cargando cobros y pagos')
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
  }, [filtroPacienteId, filtroMetodo, reloadKey, moneda])

  const pacienteSeleccionado = useMemo(
    () => pacientes.find((p) => String(p.id) === pacienteId) ?? null,
    [pacientes, pacienteId],
  )

  function handleSelectMetodo(m: MetodoPago) {
    setMetodoPago(m)
    if (m === 'PAGO_MOVIL') {
      handleSelectMoneda('VES')
    } else if (m === 'ZELLE') {
      handleSelectMoneda('USD')
    }
  }

  function handleSelectMoneda(nuevaMoneda: Moneda) {
    setMoneda(nuevaMoneda)
    if (nuevaMoneda === 'VES') {
      setTasaCustom(tasaActual ? String(tasaActual.tasaUsdVes) : '')
    } else if (nuevaMoneda === 'EUR') {
      setTasaCustom(tasaActual?.tasaEurUsd ? String(tasaActual.tasaEurUsd) : '')
    } else {
      setTasaCustom('')
    }
  }

  const montoUsdCalculado = useMemo(() => {
    const monto = Number(montoOriginal)
    if (!Number.isFinite(monto) || monto <= 0) return null
    if (moneda === 'USD') return monto
    const tasa = Number(tasaCustom)
    if (!Number.isFinite(tasa) || tasa <= 0) return null
    if (moneda === 'VES') return monto / tasa
    return monto * tasa
  }, [montoOriginal, moneda, tasaCustom])

  function autocompletarSaldoPendiente() {
    if (!pacienteSeleccionado || pacienteSeleccionado.saldoPendienteUsd <= 0) return
    const deudaUsd = pacienteSeleccionado.saldoPendienteUsd
    if (moneda === 'USD') {
      setMontoOriginal(deudaUsd.toFixed(2))
      return
    }
    const tasa = Number(tasaCustom)
    if (!Number.isFinite(tasa) || tasa <= 0) return
    if (moneda === 'VES') {
      setMontoOriginal((deudaUsd * tasa).toFixed(2))
    } else {
      setMontoOriginal((deudaUsd / tasa).toFixed(2))
    }
  }

  async function refrescarBcv() {
    setRefreshingBcv(true)
    setError(null)
    try {
      const updated = await apiFetch<TasaBcv>('/tasas-bcv/actual?refresh=true')
      setTasaActual(updated)
      setManualUsdVes(String(updated.tasaUsdVes))
      if (updated.tasaEurVes) setManualEurVes(String(updated.tasaEurVes))
      if (moneda === 'VES') setTasaCustom(String(updated.tasaUsdVes))
      if (moneda === 'EUR' && updated.tasaEurUsd) setTasaCustom(String(updated.tasaEurUsd))
      setSuccessMsg(`Tasa BCV actualizada: Bs. ${updated.tasaUsdVes.toFixed(4)} / USD`)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo consultar la API del BCV. Puedes ingresar la tasa manualmente.',
      )
    } finally {
      setRefreshingBcv(false)
    }
  }

  async function guardarTasaManual(e: FormEvent) {
    e.preventDefault()
    const usdVes = Number(manualUsdVes)
    const eurVes = manualEurVes.trim() ? Number(manualEurVes) : null
    if (!Number.isFinite(usdVes) || usdVes <= 0) {
      setError('Ingresa una tasa USD/VES válida mayor a 0.')
      return
    }
    if (eurVes !== null && (!Number.isFinite(eurVes) || eurVes <= 0)) {
      setError('La tasa EUR/VES debe ser mayor a 0.')
      return
    }

    setSavingTasa(true)
    setError(null)
    try {
      const payload: TasaBcvManualRequest = {
        fecha: todayStr,
        tasaUsdVes: usdVes,
        tasaEurVes: eurVes,
      }
      const saved = await apiFetch<TasaBcv>('/tasas-bcv/manual', {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      setTasaActual(saved)
      if (moneda === 'VES') setTasaCustom(String(saved.tasaUsdVes))
      if (moneda === 'EUR' && saved.tasaEurUsd) setTasaCustom(String(saved.tasaEurUsd))
      setShowManualTasa(false)
      setSuccessMsg('Tasa BCV guardada manualmente.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo guardar la tasa manual')
    } finally {
      setSavingTasa(false)
    }
  }

  async function registrarPago(e: FormEvent) {
    e.preventDefault()
    if (!pacienteId) {
      setError('Selecciona un paciente.')
      return
    }

    const monto = Number(montoOriginal)
    if (!Number.isFinite(monto) || monto <= 0) {
      setError('Ingresa un monto mayor a 0.')
      return
    }

    let tasaParaEnviar: number | null = null
    if (moneda !== 'USD') {
      const tasaNum = Number(tasaCustom)
      if (!Number.isFinite(tasaNum) || tasaNum <= 0) {
        setError(
          moneda === 'VES'
            ? 'Indica la tasa BCV (Bs/USD) para registrar el pago en bolívares.'
            : 'Indica la tasa de conversión (USD/EUR) para registrar el pago en euros.',
        )
        return
      }
      tasaParaEnviar = tasaNum
    }

    setSavingPago(true)
    setError(null)
    setSuccessMsg(null)

    const payload: PagoRequest = {
      pacienteId: Number(pacienteId),
      fechaPago,
      metodoPago,
      moneda,
      montoOriginal: monto,
      tasaBcv: tasaParaEnviar,
      referencia: referencia.trim() || null,
      notas: notas.trim() || null,
    }

    try {
      const creado = await apiFetch<Pago>('/pagos', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setMontoOriginal('')
      setReferencia('')
      setNotas('')
      setSuccessMsg(
        `Pago registrado: ${formatUsd(creado.montoUsd)} para ${creado.pacienteNombre}.`,
      )
      setReloadKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar el pago')
    } finally {
      setSavingPago(false)
    }
  }

  async function eliminarPago(pago: Pago) {
    setDeletingId(pago.id)
    setError(null)
    setSuccessMsg(null)
    try {
      await apiFetch<void>(`/pagos/${pago.id}`, { method: 'DELETE' })
      setReloadKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo eliminar el pago')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-5">
      <div className="select-none">
        <h1 className="text-xl font-bold text-[var(--text-main)]">Cobros y Pagos</h1>
        <p className="text-xs text-[var(--text-muted)]">
          Registro multimoneda con tasa oficial del BCV congelada en cada pago.
        </p>
      </div>

      {/* Tarjeta Tasa BCV */}
      <section className="ui-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Tasa BCV del día
              </span>
              {tasaActual && (
                <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-text)]">
                  {tasaActual.fuente === 'MANUAL' ? 'Manual' : 'BCV Oficial'} · {tasaActual.fecha}
                </span>
              )}
            </div>
            {tasaActual ? (
              <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="text-lg font-bold text-[var(--text-main)]">
                  Bs. {tasaActual.tasaUsdVes.toFixed(4)}{' '}
                  <span className="text-xs font-normal text-[var(--text-muted)]">/ USD</span>
                </p>
                {tasaActual.tasaEurVes && (
                  <p className="text-xs text-[var(--text-secondary)]">
                    EUR: Bs. {tasaActual.tasaEurVes.toFixed(4)}
                    {tasaActual.tasaEurUsd ? ` (${tasaActual.tasaEurUsd.toFixed(4)} USD/EUR)` : ''}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-1 text-xs text-[var(--amber-text)]">
                Sin tasa guardada aún. Pulsa &quot;Actualizar BCV&quot; o ingrésala manualmente.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={refreshingBcv}
              onClick={() => void refrescarBcv()}
              className="ui-btn-soft rounded-xl px-3 py-2 text-xs font-medium active:scale-95 disabled:opacity-60"
            >
              {refreshingBcv ? 'Consultando...' : 'Actualizar BCV'}
            </button>
            <button
              type="button"
              onClick={() => setShowManualTasa((v) => !v)}
              className="ui-btn-secondary rounded-xl px-3 py-2 text-xs font-medium active:scale-95"
            >
              {showManualTasa ? 'Cerrar' : 'Editar manual'}
            </button>
          </div>
        </div>

        {showManualTasa && (
          <form
            onSubmit={guardarTasaManual}
            className="pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label htmlFor="bcv-usd" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Tasa USD / VES (Bs)
              </label>
              <NumberInput
                id="bcv-usd"
                value={manualUsdVes}
                onChange={setManualUsdVes}
                step={0.1}
                min={0.0001}
                decimals={4}
                placeholder="60.5000"
                required
              />
            </div>
            <div>
              <label htmlFor="bcv-eur" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Tasa EUR / VES (opcional)
              </label>
              <NumberInput
                id="bcv-eur"
                value={manualEurVes}
                onChange={setManualEurVes}
                step={0.1}
                min={0.0001}
                decimals={4}
                placeholder="65.2000"
              />
            </div>
            <button
              type="submit"
              disabled={savingTasa}
              className="ui-btn-primary rounded-xl px-4 py-2.5 text-xs font-semibold active:scale-[0.98] disabled:opacity-60"
            >
              {savingTasa ? 'Guardando...' : 'Guardar tasa manual'}
            </button>
          </form>
        )}
      </section>

      {error && (
        <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-4 py-3 text-xs text-[var(--rose-text)]">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3 text-xs text-[var(--accent-text)]">
          {successMsg}
        </div>
      )}

      {/* Formulario ágil de registro de pago */}
      <section className="ui-card rounded-2xl p-5">
        <h2 className="text-sm font-bold text-[var(--text-main)]">Registrar pago</h2>

        <form onSubmit={registrarPago} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="pago-paciente" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Paciente
              </label>
              <select
                id="pago-paciente"
                required
                value={pacienteId}
                onChange={(e) => setPacienteId(e.target.value)}
                className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {pacientes.length === 0 && <option value="">No hay pacientes registrados</option>}
                {pacientes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.codigo} — {p.nombreCompleto} (
                    {p.saldoPendienteUsd > 0
                      ? `Debe ${formatUsd(p.saldoPendienteUsd)}`
                      : p.saldoPendienteUsd < 0
                        ? `A favor ${formatUsd(Math.abs(p.saldoPendienteUsd))}`
                        : 'Al día'}
                    )
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pago-fecha" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Fecha de pago
              </label>
              <DatePicker id="pago-fecha" value={fechaPago} onChange={setFechaPago} />
            </div>
          </div>

          {pacienteSeleccionado && (
            <div className="ui-well flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs">
              <span className="text-[var(--text-secondary)]">
                Estado de cuenta:{' '}
                <strong
                  className={
                    pacienteSeleccionado.saldoPendienteUsd > 0
                      ? 'text-[var(--rose-text)]'
                      : 'text-[var(--accent-text)]'
                  }
                >
                  {pacienteSeleccionado.saldoPendienteUsd > 0
                    ? `Pendiente ${formatUsd(pacienteSeleccionado.saldoPendienteUsd)}`
                    : pacienteSeleccionado.saldoPendienteUsd < 0
                      ? `Saldo a favor ${formatUsd(Math.abs(pacienteSeleccionado.saldoPendienteUsd))}`
                      : 'Al día ($0,00)'}
                </strong>
              </span>

              {pacienteSeleccionado.saldoPendienteUsd > 0 && (
                <button
                  type="button"
                  onClick={autocompletarSaldoPendiente}
                  className="ui-btn-soft rounded-lg px-2.5 py-1 text-[11px] font-medium active:scale-95"
                >
                  Usar saldo pendiente
                </button>
              )}
            </div>
          )}

          {/* Método de pago */}
          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">Método de pago</p>
            <div className="flex flex-wrap gap-1.5">
              {METODOS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSelectMetodo(m)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition active:scale-95 ${
                    metodoPago === m
                      ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {METODO_PAGO_LABEL[m]}
                </button>
              ))}
            </div>
          </div>

          {/* Moneda, Monto y Tasa */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">Moneda</p>
              <div className="grid grid-cols-3 gap-1.5">
                {MONEDAS.map((mon) => (
                  <button
                    key={mon}
                    type="button"
                    onClick={() => handleSelectMoneda(mon)}
                    className={`rounded-xl border py-2.5 text-xs font-semibold transition active:scale-95 ${
                      moneda === mon
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {mon}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="pago-monto" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Monto ({moneda})
              </label>
              <NumberInput
                id="pago-monto"
                value={montoOriginal}
                onChange={setMontoOriginal}
                step={moneda === 'VES' ? 100 : 5}
                min={0.01}
                decimals={2}
                placeholder={moneda === 'VES' ? '2400.00' : '40.00'}
                required
              />
            </div>

            {moneda !== 'USD' && (
              <div>
                <label htmlFor="pago-tasa" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  {moneda === 'VES' ? 'Tasa BCV (Bs / USD)' : 'Tasa (USD / EUR)'}
                </label>
                <NumberInput
                  id="pago-tasa"
                  value={tasaCustom}
                  onChange={setTasaCustom}
                  step={moneda === 'VES' ? 0.1 : 0.01}
                  min={0.0001}
                  decimals={4}
                  placeholder={moneda === 'VES' ? '60.5000' : '1.0850'}
                  required
                />
              </div>
            )}
          </div>

          {/* Conversión en vivo */}
          {montoUsdCalculado !== null && (
            <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-[var(--accent-text)]">Equivalente acreditado en cuenta (USD)</span>
              <span className="text-lg font-bold text-[var(--accent-text)]">
                {formatUsd(montoUsdCalculado)}
              </span>
            </div>
          )}

          {/* Referencia y notas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pago-ref" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Referencia (opcional)
              </label>
              <input
                id="pago-ref"
                type="text"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                placeholder="Ej. Últimos 4 dígitos o confirmación"
                className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="pago-notas" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Nota (opcional)
              </label>
              <input
                id="pago-notas"
                type="text"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Ej. Pago adelantado 2 sesiones"
                className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPago || pacientes.length === 0}
            className="ui-btn-primary w-full sm:w-auto rounded-xl px-5 py-2.5 text-sm font-semibold shadow-xs active:scale-[0.98] disabled:opacity-60"
          >
            {savingPago ? 'Registrando...' : 'Registrar pago'}
          </button>
        </form>
      </section>

      {/* Historial de pagos */}
      <section className="ui-card rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="text-sm font-bold text-[var(--text-main)]">
            Pagos registrados ({pagos.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filtrar pagos por paciente"
              value={filtroPacienteId}
              onChange={(e) => setFiltroPacienteId(e.target.value)}
              className="ui-input rounded-xl px-3 py-1.5 text-xs"
            >
              <option value="">Todos los pacientes</option>
              {pacientes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} — {p.nombreCompleto}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar pagos por método"
              value={filtroMetodo}
              onChange={(e) => setFiltroMetodo(e.target.value as MetodoPago | '')}
              className="ui-input rounded-xl px-3 py-1.5 text-xs"
            >
              <option value="">Todos los métodos</option>
              {METODOS.map((m) => (
                <option key={m} value={m}>
                  {METODO_PAGO_LABEL[m]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)]">Cargando pagos...</p>
        ) : pagos.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)]">
            No hay pagos registrados con los filtros actuales.
          </p>
        ) : (
          <div className="space-y-2.5">
            {pagos.map((pago) => (
              <article
                key={pago.id}
                className="ui-well rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[var(--text-secondary)]">
                      {pago.pacienteCodigo}
                    </span>
                    <span className="text-sm font-semibold text-[var(--text-main)] truncate">
                      {pago.pacienteNombre}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {pago.fechaPago} · {METODO_PAGO_LABEL[pago.metodoPago]} ·{' '}
                    {formatMoney(pago.montoOriginal, pago.moneda)}
                    {pago.tasaBcv ? ` (Tasa: ${pago.tasaBcv.toFixed(4)})` : ''}
                    {pago.referencia ? ` · Ref: ${pago.referencia}` : ''}
                  </p>
                  {pago.notas && (
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{pago.notas}</p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <p className="text-base font-bold text-[var(--accent-text)]">
                    {formatUsd(pago.montoUsd)}
                  </p>
                  <button
                    type="button"
                    disabled={deletingId === pago.id}
                    onClick={() => void eliminarPago(pago)}
                    className="rounded-lg border border-[var(--rose-border)] bg-[var(--rose-soft)] px-2.5 py-1 text-xs text-[var(--rose-text)] active:scale-95 disabled:opacity-50 transition"
                  >
                    Eliminar
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
