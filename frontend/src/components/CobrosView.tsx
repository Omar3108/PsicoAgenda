import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useToast } from '../context/toastContext'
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
import { ConfirmDialog } from './ConfirmDialog'
import { DatePicker } from './DatePicker'
import { NumberInput } from './NumberInput'
import { SelectField, type SelectOption } from './SelectField'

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
  const { showToast } = useToast()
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
  const [deleteTarget, setDeleteTarget] = useState<Pago | null>(null)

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

  const pacientePagoOptions = useMemo<SelectOption[]>(
    () =>
      pacientes.map((p) => ({
        value: String(p.id),
        code: p.codigo,
        label: p.nombreCompleto,
        meta:
          p.saldoPendienteUsd > 0
            ? `Debe ${formatUsd(p.saldoPendienteUsd)}`
            : p.saldoPendienteUsd < 0
              ? `A favor ${formatUsd(Math.abs(p.saldoPendienteUsd))}`
              : 'Al día',
      })),
    [pacientes],
  )

  const filtroPacienteOptions = useMemo<SelectOption[]>(
    () => [
      { value: '', label: 'Todos los pacientes' },
      ...pacientes.map((p) => ({
        value: String(p.id),
        code: p.codigo,
        label: p.nombreCompleto,
      })),
    ],
    [pacientes],
  )

  const filtroMetodoOptions = useMemo<SelectOption[]>(
    () => [
      { value: '', label: 'Todos los métodos' },
      ...METODOS.map((m) => ({
        value: m,
        label: METODO_PAGO_LABEL[m],
      })),
    ],
    [],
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
      const msg = `Pago registrado: ${formatUsd(creado.montoUsd)} para ${creado.pacienteNombre}.`
      setSuccessMsg(msg)
      showToast(msg)
      setReloadKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar el pago')
    } finally {
      setSavingPago(false)
    }
  }

  async function confirmarEliminarPago() {
    if (!deleteTarget) return
    const pago = deleteTarget
    setDeletingId(pago.id)
    setError(null)
    setSuccessMsg(null)
    try {
      await apiFetch<void>(`/pagos/${pago.id}`, { method: 'DELETE' })
      setDeleteTarget(null)
      showToast(`Pago de ${pago.pacienteNombre} (${formatUsd(pago.montoUsd)}) eliminado.`)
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
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-main)]">Cobros y Pagos</h1>
        <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
          Registro multimoneda con tasa oficial del BCV o Binance congelada en cada pago.
        </p>
      </div>

      {/* Tarjeta Tasas del día */}
      <section className="ui-card rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
                Tasas del día
              </span>
              {tasaActual && (
                <span className="rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--accent-text)]">
                  {tasaActual.fuente === 'MANUAL' ? 'Manual' : 'BCV Oficial'} · {tasaActual.fecha}
                </span>
              )}
            </div>
            {tasaActual ? (
              <div className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="text-xl font-extrabold tracking-tight tabular-nums text-[var(--text-main)]">
                  Bs. {tasaActual.tasaUsdVes.toFixed(4)}{' '}
                  <span className="text-xs font-semibold text-[var(--text-muted)]">/ BCV USD</span>
                </p>
                {tasaActual.tasaEurVes && (
                  <p className="text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                    BCV EUR: Bs. {tasaActual.tasaEurVes.toFixed(4)}
                    {tasaActual.tasaEurUsd ? ` (${tasaActual.tasaEurUsd.toFixed(4)} USD/EUR)` : ''}
                  </p>
                )}
                {tasaActual.tasaBinanceVes && (
                  <p className="text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                    Binance: Bs. {tasaActual.tasaBinanceVes.toFixed(2)}{' '}
                    <span className="font-normal text-[var(--text-muted)]">/ USDT</span>
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-1.5 text-xs font-medium text-[var(--amber-text)]">
                Sin tasas guardadas aún. Pulsa &quot;Actualizar tasas&quot; o ingrésalas manualmente.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={refreshingBcv}
              onClick={() => void refrescarBcv()}
              className="ui-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <svg
                className={`h-3.5 w-3.5 ${refreshingBcv ? 'animate-spin' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span>{refreshingBcv ? 'Consultando...' : 'Actualizar tasas'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowManualTasa((v) => !v)}
              className="ui-btn-secondary rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              {showManualTasa ? 'Cerrar' : 'Editar manual'}
            </button>
          </div>
        </div>

        {showManualTasa && (
          <form
            onSubmit={guardarTasaManual}
            className="pt-3.5 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end ui-view-enter"
          >
            <div>
              <label htmlFor="bcv-usd" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                BCV USD / VES
              </label>
              <NumberInput
                id="bcv-usd"
                prefix="Bs."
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
              <label htmlFor="bcv-eur" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                BCV EUR / VES (opc.)
              </label>
              <NumberInput
                id="bcv-eur"
                prefix="Bs."
                value={manualEurVes}
                onChange={setManualEurVes}
                step={0.1}
                min={0.0001}
                decimals={4}
                placeholder="65.2000"
              />
            </div>
            <div>
              <label htmlFor="binance-usdt" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Binance USDT / VES
              </label>
              <NumberInput
                id="binance-usdt"
                prefix="Bs."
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
              className="ui-btn-primary rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              {savingTasa ? 'Guardando...' : 'Guardar tasas'}
            </button>
          </form>
        )}
      </section>

      {error && (
        <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-4 py-3 text-xs font-medium text-[var(--rose-text)]">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 text-xs font-semibold text-[var(--accent-text)]">
          {successMsg}
        </div>
      )}

      {/* Formulario ágil de registro de pago */}
      <section className="ui-card rounded-2xl p-5 sm:p-6">
        <h2 className="text-sm font-extrabold tracking-tight text-[var(--text-main)]">Registrar pago</h2>

        <form onSubmit={registrarPago} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="pago-paciente" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Paciente
              </label>
              <SelectField
                id="pago-paciente"
                value={pacienteId}
                onChange={setPacienteId}
                options={pacientePagoOptions}
                placeholder={pacientes.length === 0 ? 'No hay pacientes registrados' : 'Seleccionar paciente...'}
                searchable={pacientes.length > 5}
                searchPlaceholder="Buscar paciente..."
                disabled={pacientes.length === 0}
              />
            </div>

            <div>
              <label htmlFor="pago-fecha" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Fecha de pago
              </label>
              <DatePicker id="pago-fecha" value={fechaPago} onChange={setFechaPago} />
            </div>
          </div>

          {pacienteSeleccionado && (
            <div className="ui-well flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs">
              <span className="text-[var(--text-secondary)]">
                Estado de cuenta:{' '}
                <strong
                  className={`tabular-nums ${
                    pacienteSeleccionado.saldoPendienteUsd > 0
                      ? 'text-[var(--rose-text)]'
                      : 'text-[var(--accent-text)]'
                  }`}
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
                  className="ui-btn-soft rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                >
                  Usar saldo pendiente
                </button>
              )}
            </div>
          )}

          {/* Método de pago */}
          <div>
            <p className="text-xs font-semibold text-[var(--text-secondary)] mb-1.5">Método de pago</p>
            <div className="flex flex-wrap gap-1.5">
              {METODOS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSelectMetodo(m)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-95 ${
                    metodoPago === m
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-main)]'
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
              <p className="text-xs font-semibold text-[var(--text-secondary)] mb-1.5">Moneda</p>
              <div className="ui-segmented grid grid-cols-2 rounded-xl">
                {MONEDAS.map((mon) => {
                  const permitida = monedasPermitidas.includes(mon)
                  return (
                    <button
                      key={mon}
                      type="button"
                      disabled={!permitida}
                      onClick={() => handleSelectMoneda(mon)}
                      className={`rounded-lg py-2 text-xs font-bold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed ${
                        moneda === mon
                          ? 'bg-[var(--accent)] text-white shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {mon}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label htmlFor="pago-monto" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Monto ({moneda})
              </label>
              <NumberInput
                id="pago-monto"
                prefix={moneda === 'VES' ? 'Bs.' : '$'}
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
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Tasa cambiaria para bolívares (VES)
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={!tasaActual?.tasaUsdVes}
                  onClick={() => setTipoTasaVes('BCV_USD')}
                  className={`flex flex-col items-center justify-center rounded-xl border px-2.5 py-2.5 text-center transition-[background-color,border-color,color,transform] duration-150 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed ${
                    tipoTasaVes === 'BCV_USD'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-[var(--shadow-xs)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <span className="text-xs font-bold leading-tight">BCV USD</span>
                  <span className="mt-0.5 text-[11px] font-mono tabular-nums opacity-85">
                    {tasaActual?.tasaUsdVes ? `Bs. ${tasaActual.tasaUsdVes.toFixed(2)}` : 'Sin tasa'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!tasaActual?.tasaEurVes}
                  onClick={() => setTipoTasaVes('BCV_EUR')}
                  className={`flex flex-col items-center justify-center rounded-xl border px-2.5 py-2.5 text-center transition-[background-color,border-color,color,transform] duration-150 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed ${
                    tipoTasaVes === 'BCV_EUR'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-[var(--shadow-xs)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <span className="text-xs font-bold leading-tight">BCV EUR</span>
                  <span className="mt-0.5 text-[11px] font-mono tabular-nums opacity-85">
                    {tasaActual?.tasaEurVes ? `Bs. ${tasaActual.tasaEurVes.toFixed(2)}` : 'No disp.'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTipoTasaVes('BINANCE')}
                  className={`flex flex-col items-center justify-center rounded-xl border px-2.5 py-2.5 text-center transition-[background-color,border-color,color,transform] duration-150 active:scale-95 ${
                    tipoTasaVes === 'BINANCE'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-[var(--shadow-xs)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <span className="text-xs font-bold leading-tight">
                    {binanceDisponible ? 'Tasa Binance' : 'Personalizada'}
                  </span>
                  <span className="mt-0.5 text-[11px] font-mono tabular-nums opacity-85">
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
                    className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
                  >
                    Tasa personalizada (Bs / USD)
                  </label>
                  <NumberInput
                    id="pago-tasa-personalizada"
                    prefix="Bs."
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
            <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--accent-text)]">
                Equivalente acreditado en cuenta (USD)
              </span>
              <span className="text-lg font-extrabold tabular-nums text-[var(--accent-text)]">
                {formatUsd(montoUsdCalculado)}
              </span>
            </div>
          )}

          {/* Referencia y notas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pago-ref" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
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
              <label htmlFor="pago-notas" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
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
            className="ui-btn-primary w-full sm:w-auto rounded-xl px-6 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {savingPago ? 'Registrando...' : 'Registrar pago'}
          </button>
        </form>
      </section>

      {/* Historial de pagos */}
      <section className="ui-card rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold tracking-tight text-[var(--text-main)]">
              Pagos registrados
            </h2>
            <span className="rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
              {pagos.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <SelectField
              ariaLabel="Filtrar pagos por paciente"
              value={filtroPacienteId}
              onChange={setFiltroPacienteId}
              options={filtroPacienteOptions}
              searchable={pacientes.length > 5}
              searchPlaceholder="Buscar paciente..."
              compact
              minPopoverWidth={230}
              align="right"
              className="min-w-44"
            />

            <SelectField
              ariaLabel="Filtrar pagos por método"
              value={filtroMetodo}
              onChange={(val) => setFiltroMetodo(val as MetodoPago | '')}
              options={filtroMetodoOptions}
              compact
              minPopoverWidth={176}
              align="right"
              className="min-w-40"
            />
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-[var(--border-subtle)]">
            {[0, 1, 2].map((i) => (
              <div key={i} className="px-5 py-4 flex items-center justify-between gap-3">
                <div className="space-y-2 flex-1 max-w-sm">
                  <div className="ui-skeleton h-4 w-2/3 rounded-md" />
                  <div className="ui-skeleton h-3 w-1/2 rounded-md" />
                </div>
                <div className="ui-skeleton h-6 w-20 rounded-lg" />
              </div>
            ))}
          </div>
        ) : pagos.length === 0 ? (
          <p className="py-8 text-center text-xs text-[var(--text-muted)]">
            No hay pagos registrados con los filtros actuales.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {pagos.map((pago) => (
              <article
                key={pago.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 transition-colors hover:bg-[var(--bg-subtle)]/40"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[var(--text-secondary)]">
                      {pago.pacienteCodigo}
                    </span>
                    <span className="text-sm font-bold text-[var(--text-main)] truncate select-text">
                      {pago.pacienteNombre}
                    </span>
                    <span className="rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                      {METODO_PAGO_LABEL[pago.metodoPago]}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
                    {pago.fechaPago} · {formatMoney(pago.montoOriginal, pago.moneda)}
                    {pago.tasaBcv ? ` · Tasa ${pago.tasaBcv.toFixed(4)}` : ''}
                    {pago.referencia ? ` · Ref: ${pago.referencia}` : ''}
                  </p>
                  {pago.notas && (
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)] select-text">{pago.notas}</p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <p className="text-base font-extrabold tabular-nums text-[var(--accent-text)]">
                    {formatUsd(pago.montoUsd)}
                  </p>
                  <button
                    type="button"
                    disabled={deletingId === pago.id}
                    onClick={() => setDeleteTarget(pago)}
                    className="ui-btn-danger rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                  >
                    Eliminar
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="¿Eliminar este pago?"
        description={
          deleteTarget
            ? `Se eliminará el pago de ${formatUsd(deleteTarget.montoUsd)} registrado para ${deleteTarget.pacienteNombre} el ${deleteTarget.fechaPago} y se recalculará su saldo.`
            : ''
        }
        confirmLabel="Sí, eliminar"
        loading={deleteTarget !== null && deletingId === deleteTarget.id}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmarEliminarPago()}
      />
    </div>
  )
}
