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

const METODOS: MetodoPago[] = ['PAGO_MOVIL', 'ZELLE', 'PAYPAL', 'BINANCE']
const MONEDAS: Moneda[] = ['USD', 'VES']

const MONEDAS_POR_METODO: Record<MetodoPago, Moneda[]> = {
  PAGO_MOVIL: ['VES'],
  ZELLE: ['USD'],
  PAYPAL: ['USD'],
  BINANCE: ['USD'],
  TRANSFERENCIA: ['VES'],
  EFECTIVO: ['USD'],
  TARJETA: ['VES'],
}

type TipoTasaVes = 'BCV_USD' | 'BCV_EUR' | 'BINANCE'

export function CobrosView() {
  const [todayStr] = useState<string>(() => toLocalDateKey(new Date()))
  const [pacientes, setPacientes] = useState<Paciente[]>([])
  const [pagos, setPagos] = useState<Pago[]>([])
  const [tasaActual, setTasaActual] = useState<TasaBcv | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Tasa BCV / Binance manual editor
  const [refreshingBcv, setRefreshingBcv] = useState(false)
  const [showManualTasa, setShowManualTasa] = useState(false)
  const [manualUsdVes, setManualUsdVes] = useState('')
  const [manualEurVes, setManualEurVes] = useState('')
  const [manualBinanceVes, setManualBinanceVes] = useState('')
  const [savingTasa, setSavingTasa] = useState(false)

  // Payment form state
  const [pacienteId, setPacienteId] = useState('')
  const [fechaPago, setFechaPago] = useState(todayStr)
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('PAGO_MOVIL')
  const [moneda, setMoneda] = useState<Moneda>('VES')
  const [montoOriginal, setMontoOriginal] = useState('')
  const [tipoTasaVes, setTipoTasaVes] = useState<TipoTasaVes>('BCV_USD')
  const [tasaPersonalizadaVes, setTasaPersonalizadaVes] = useState('')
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
          if (tasaData.tasaBinanceVes) {
            setManualBinanceVes((prev) => prev || String(tasaData.tasaBinanceVes))
          }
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
  }, [filtroPacienteId, filtroMetodo, reloadKey])

  const pacienteSeleccionado = useMemo(
    () => pacientes.find((p) => String(p.id) === pacienteId) ?? null,
    [pacientes, pacienteId],
  )

  const monedasPermitidas = MONEDAS_POR_METODO[metodoPago]

  function handleSelectMetodo(m: MetodoPago) {
    setMetodoPago(m)
    const permitidas = MONEDAS_POR_METODO[m]
    if (!permitidas.includes(moneda)) {
      setMoneda(permitidas[0])
    }
  }

  function handleSelectMoneda(nuevaMoneda: Moneda) {
    if (!monedasPermitidas.includes(nuevaMoneda)) return
    setMoneda(nuevaMoneda)
  }

  const binanceDisponible =
    tasaActual?.tasaBinanceVes != null && tasaActual.tasaBinanceVes > 0

  const tasaVesActiva = useMemo<number | null>(() => {
    if (tipoTasaVes === 'BCV_USD') {
      return tasaActual?.tasaUsdVes ?? null
    }
    if (tipoTasaVes === 'BCV_EUR') {
      return tasaActual?.tasaEurVes ?? null
    }
    if (binanceDisponible && tasaActual?.tasaBinanceVes) {
      return tasaActual.tasaBinanceVes
    }
    const custom = Number(tasaPersonalizadaVes)
    return Number.isFinite(custom) && custom > 0 ? custom : null
  }, [tipoTasaVes, tasaActual, binanceDisponible, tasaPersonalizadaVes])

  const montoUsdCalculado = useMemo(() => {
    const monto = Number(montoOriginal)
    if (!Number.isFinite(monto) || monto <= 0) return null
    if (moneda === 'USD') return monto
    if (tasaVesActiva === null || tasaVesActiva <= 0) return null
    return monto / tasaVesActiva
  }, [montoOriginal, moneda, tasaVesActiva])

  function autocompletarSaldoPendiente() {
    if (!pacienteSeleccionado || pacienteSeleccionado.saldoPendienteUsd <= 0) return
    const deudaUsd = pacienteSeleccionado.saldoPendienteUsd
    if (moneda === 'USD') {
      setMontoOriginal(deudaUsd.toFixed(2))
      return
    }
    if (tasaVesActiva === null || tasaVesActiva <= 0) return
    setMontoOriginal((deudaUsd * tasaVesActiva).toFixed(2))
  }

  async function refrescarBcv() {
    setRefreshingBcv(true)
    setError(null)
    try {
      const updated = await apiFetch<TasaBcv>('/tasas-bcv/actual?refresh=true')
      setTasaActual(updated)
      setManualUsdVes(String(updated.tasaUsdVes))
      if (updated.tasaEurVes) setManualEurVes(String(updated.tasaEurVes))
      if (updated.tasaBinanceVes) setManualBinanceVes(String(updated.tasaBinanceVes))
      const binanceTxt = updated.tasaBinanceVes
        ? ` · Binance: Bs. ${updated.tasaBinanceVes.toFixed(2)}`
        : ''
      setSuccessMsg(`Tasas actualizadas: BCV USD Bs. ${updated.tasaUsdVes.toFixed(4)}${binanceTxt}`)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo consultar la API de tasas. Puedes ingresarlas manualmente.',
      )
    } finally {
      setRefreshingBcv(false)
    }
  }

  async function guardarTasaManual(e: FormEvent) {
    e.preventDefault()
    const usdVes = Number(manualUsdVes)
    const eurVes = manualEurVes.trim() ? Number(manualEurVes) : null
    const binanceVes = manualBinanceVes.trim() ? Number(manualBinanceVes) : null
    if (!Number.isFinite(usdVes) || usdVes <= 0) {
      setError('Ingresa una tasa USD/VES válida mayor a 0.')
      return
    }
    if (eurVes !== null && (!Number.isFinite(eurVes) || eurVes <= 0)) {
      setError('La tasa EUR/VES debe ser mayor a 0.')
      return
    }
    if (binanceVes !== null && (!Number.isFinite(binanceVes) || binanceVes <= 0)) {
      setError('La tasa Binance (USDT/VES) debe ser mayor a 0.')
      return
    }

    setSavingTasa(true)
    setError(null)
    try {
      const payload: TasaBcvManualRequest = {
        fecha: todayStr,
        tasaUsdVes: usdVes,
        tasaEurVes: eurVes,
        tasaBinanceVes: binanceVes,
      }
      const saved = await apiFetch<TasaBcv>('/tasas-bcv/manual', {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      setTasaActual(saved)
      setShowManualTasa(false)
      setSuccessMsg('Tasas guardadas manualmente.')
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
    if (moneda === 'VES') {
      if (tasaVesActiva === null || tasaVesActiva <= 0) {
        setError(
          tipoTasaVes === 'BINANCE' && !binanceDisponible
            ? 'Ingresa una tasa personalizada válida mayor a 0.'
            : 'Selecciona una tasa de cambio disponible para registrar el pago en bolívares.',
        )
        return
      }
      tasaParaEnviar = tasaVesActiva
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

      {/* Tarjeta Tasas del día */}
      <section className="ui-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Tasas del día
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
                  <span className="text-xs font-normal text-[var(--text-muted)]">/ BCV USD</span>
                </p>
                {tasaActual.tasaEurVes && (
                  <p className="text-xs text-[var(--text-secondary)]">
                    BCV EUR: Bs. {tasaActual.tasaEurVes.toFixed(4)}
                    {tasaActual.tasaEurUsd ? ` (${tasaActual.tasaEurUsd.toFixed(4)} USD/EUR)` : ''}
                  </p>
                )}
                {tasaActual.tasaBinanceVes && (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Binance: Bs. {tasaActual.tasaBinanceVes.toFixed(2)}{' '}
                    <span className="text-[var(--text-muted)]">/ USDT</span>
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-1 text-xs text-[var(--amber-text)]">
                Sin tasas guardadas aún. Pulsa &quot;Actualizar tasas&quot; o ingrésalas manualmente.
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
              {refreshingBcv ? 'Consultando...' : 'Actualizar tasas'}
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
            className="pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label htmlFor="bcv-usd" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                BCV USD / VES (Bs)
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
                BCV EUR / VES (opcional)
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
            <div>
              <label htmlFor="binance-usdt" className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Binance USDT / VES (opcional)
              </label>
              <NumberInput
                id="binance-usdt"
                value={manualBinanceVes}
                onChange={setManualBinanceVes}
                step={1}
                min={0.0001}
                decimals={2}
                placeholder="1062.50"
              />
            </div>
            <button
              type="submit"
              disabled={savingTasa}
              className="ui-btn-primary rounded-xl px-4 py-2.5 text-xs font-semibold active:scale-[0.98] disabled:opacity-60"
            >
              {savingTasa ? 'Guardando...' : 'Guardar tasas'}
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

          {/* Moneda y Monto */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">Moneda</p>
              <div className="grid grid-cols-2 gap-1.5">
                {MONEDAS.map((mon) => {
                  const permitida = monedasPermitidas.includes(mon)
                  return (
                    <button
                      key={mon}
                      type="button"
                      disabled={!permitida}
                      onClick={() => handleSelectMoneda(mon)}
                      className={`rounded-xl border py-2.5 text-xs font-semibold transition active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed ${
                        moneda === mon
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {mon}
                    </button>
                  )
                })}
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
          </div>

          {/* Selector de tasa cambiaria para VES */}
          {moneda === 'VES' && (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Tasa cambiaria para bolívares (VES)
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={!tasaActual?.tasaUsdVes}
                  onClick={() => setTipoTasaVes('BCV_USD')}
                  className={`flex flex-col items-center justify-center rounded-xl border px-2.5 py-2.5 text-center transition active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed ${
                    tipoTasaVes === 'BCV_USD'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-xs'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <span className="text-xs font-semibold leading-tight">BCV USD</span>
                  <span className="mt-0.5 text-[11px] font-mono opacity-85">
                    {tasaActual?.tasaUsdVes ? `Bs. ${tasaActual.tasaUsdVes.toFixed(2)}` : 'Sin tasa'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!tasaActual?.tasaEurVes}
                  onClick={() => setTipoTasaVes('BCV_EUR')}
                  className={`flex flex-col items-center justify-center rounded-xl border px-2.5 py-2.5 text-center transition active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed ${
                    tipoTasaVes === 'BCV_EUR'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-xs'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <span className="text-xs font-semibold leading-tight">BCV EUR</span>
                  <span className="mt-0.5 text-[11px] font-mono opacity-85">
                    {tasaActual?.tasaEurVes ? `Bs. ${tasaActual.tasaEurVes.toFixed(2)}` : 'No disp.'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTipoTasaVes('BINANCE')}
                  className={`flex flex-col items-center justify-center rounded-xl border px-2.5 py-2.5 text-center transition active:scale-95 ${
                    tipoTasaVes === 'BINANCE'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-xs'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <span className="text-xs font-semibold leading-tight">
                    {binanceDisponible ? 'Tasa Binance' : 'Personalizada'}
                  </span>
                  <span className="mt-0.5 text-[11px] font-mono opacity-85">
                    {binanceDisponible && tasaActual?.tasaBinanceVes
                      ? `Bs. ${tasaActual.tasaBinanceVes.toFixed(2)}`
                      : tasaPersonalizadaVes && Number(tasaPersonalizadaVes) > 0
                        ? `Bs. ${Number(tasaPersonalizadaVes).toFixed(2)}`
                        : 'Ingresar'}
                  </span>
                </button>
              </div>

              {!binanceDisponible && tipoTasaVes === 'BINANCE' && (
                <div>
                  <label
                    htmlFor="pago-tasa-personalizada"
                    className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                  >
                    Tasa personalizada (Bs / USD)
                  </label>
                  <NumberInput
                    id="pago-tasa-personalizada"
                    value={tasaPersonalizadaVes}
                    onChange={setTasaPersonalizadaVes}
                    step={1}
                    min={0.0001}
                    decimals={4}
                    placeholder="Ej. 1060.00"
                    required
                  />
                </div>
              )}
            </div>
          )}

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
