import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiFetch, ApiError } from '../lib/api'
import { formatUsd, METODO_PAGO_LABEL, toLocalDateKey } from '../lib/format'
import type { MetodoPago, Moneda, Pago, PagoRequest, TasaBcv } from '../types/clinica'
import { DatePicker } from './DatePicker'
import { Modal } from './Modal'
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

export interface CobroRapidoPaciente {
  id: number
  codigo: string
  nombreCompleto: string
  tarifaUsd: number
  saldoPendienteUsd?: number
}

interface CobroRapidoModalProps {
  paciente: CobroRapidoPaciente
  suggestedAmountUsd?: number
  defaultNota?: string
  onClose: () => void
  onSaved: (pago: Pago) => void
}

export function CobroRapidoModal({
  paciente,
  suggestedAmountUsd,
  defaultNota = '',
  onClose,
  onSaved,
}: CobroRapidoModalProps) {
  const [tasaActual, setTasaActual] = useState<TasaBcv | null>(null)
  const [fechaPago, setFechaPago] = useState<string>(() => toLocalDateKey(new Date()))
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('PAGO_MOVIL')
  const [moneda, setMoneda] = useState<Moneda>('VES')
  const [montoOriginal, setMontoOriginal] = useState('')
  const [tipoTasaVes, setTipoTasaVes] = useState<TipoTasaVes>('BCV_USD')
  const [tasaPersonalizadaVes, setTasaPersonalizadaVes] = useState('')
  const [referencia, setReferencia] = useState('')
  const [notas, setNotas] = useState(defaultNota)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    apiFetch<TasaBcv>('/tasas-bcv/actual')
      .then((data) => {
        if (!cancelled) setTasaActual(data)
      })
      .catch(() => {
        // user can enter custom rate or switch to USD
      })
    return () => {
      cancelled = true
    }
  }, [])

  const monedasPermitidas = MONEDAS_POR_METODO[metodoPago]
  const binanceDisponible =
    tasaActual?.tasaBinanceVes != null && tasaActual.tasaBinanceVes > 0

  const tasaVesActiva = useMemo<number | null>(() => {
    if (tipoTasaVes === 'BCV_USD') return tasaActual?.tasaUsdVes ?? null
    if (tipoTasaVes === 'BCV_EUR') return tasaActual?.tasaEurVes ?? null
    if (binanceDisponible && tasaActual?.tasaBinanceVes) return tasaActual.tasaBinanceVes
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

  function handleSelectMetodo(m: MetodoPago) {
    setMetodoPago(m)
    const permitidas = MONEDAS_POR_METODO[m]
    if (!permitidas.includes(moneda)) {
      setMoneda(permitidas[0])
    }
  }

  function aplicarMontoUsd(usd: number) {
    if (usd <= 0) return
    if (moneda === 'USD') {
      setMontoOriginal(usd.toFixed(2))
      return
    }
    if (tasaVesActiva && tasaVesActiva > 0) {
      setMontoOriginal((usd * tasaVesActiva).toFixed(2))
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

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
            : 'Selecciona una tasa cambiaria disponible para registrar el pago en bolívares.',
        )
        return
      }
      tasaParaEnviar = tasaVesActiva
    }

    setSaving(true)
    const payload: PagoRequest = {
      pacienteId: paciente.id,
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
      onSaved(creado)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo registrar el pago')
    } finally {
      setSaving(false)
    }
  }

  const formId = 'cobro-rapido-form'
  const tarifaSugerida =
    suggestedAmountUsd && suggestedAmountUsd > 0 ? suggestedAmountUsd : paciente.tarifaUsd
  const saldoPendiente = paciente.saldoPendienteUsd ?? 0

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      zIndexClass="z-[60]"
      title="Cobro rápido"
      subtitle={`${paciente.codigo} — ${paciente.nombreCompleto}`}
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
            className="ui-btn-primary flex-1 sm:flex-none sm:min-w-40 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {saving ? 'Registrando...' : 'Registrar pago'}
          </button>
        </div>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        {/* Atajos rápidos de monto */}
        <div className="ui-well rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[var(--text-secondary)]">
            Tarifa: <strong className="tabular-nums text-[var(--text-main)]">{formatUsd(paciente.tarifaUsd)}</strong>
            {saldoPendiente > 0 && (
              <>
                {' '}· Pendiente:{' '}
                <strong className="tabular-nums text-[var(--rose-text)]">{formatUsd(saldoPendiente)}</strong>
              </>
            )}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {tarifaSugerida > 0 && (
              <button
                type="button"
                onClick={() => aplicarMontoUsd(tarifaSugerida)}
                className="ui-btn-soft rounded-lg px-2.5 py-1 text-[11px] font-semibold"
              >
                Usar {formatUsd(tarifaSugerida)}
              </button>
            )}
            {saldoPendiente > 0 && Math.abs(saldoPendiente - tarifaSugerida) > 0.01 && (
              <button
                type="button"
                onClick={() => aplicarMontoUsd(saldoPendiente)}
                className="ui-btn-soft rounded-lg px-2.5 py-1 text-[11px] font-semibold"
              >
                Saldo ({formatUsd(saldoPendiente)})
              </button>
            )}
          </div>
        </div>

        {/* Método de pago y fecha */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="sm:col-span-2">
            <p className="text-xs font-semibold text-[var(--text-secondary)] mb-1.5">Método de pago</p>
            <div className="flex flex-wrap gap-1.5">
              {METODOS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSelectMetodo(m)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-95 ${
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

          <div>
            <label htmlFor="cr-fecha" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Fecha
            </label>
            <DatePicker id="cr-fecha" value={fechaPago} onChange={setFechaPago} />
          </div>
        </div>

        {/* Moneda y Monto */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                    onClick={() => {
                      if (permitida) setMoneda(mon)
                    }}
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
            <label htmlFor="cr-monto" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Monto ({moneda})
            </label>
            <NumberInput
              id="cr-monto"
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

        {/* Selector de tasa para VES */}
        {moneda === 'VES' && (
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">
              Tasa cambiaria (VES)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={!tasaActual?.tasaUsdVes}
                onClick={() => setTipoTasaVes('BCV_USD')}
                className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-[background-color,border-color,color,transform] duration-150 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed ${
                  tipoTasaVes === 'BCV_USD'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)]'
                }`}
              >
                <span className="text-xs font-bold">BCV USD</span>
                <span className="mt-0.5 text-[11px] font-mono tabular-nums opacity-85">
                  {tasaActual?.tasaUsdVes ? `Bs. ${tasaActual.tasaUsdVes.toFixed(2)}` : 'Sin tasa'}
                </span>
              </button>

              <button
                type="button"
                disabled={!tasaActual?.tasaEurVes}
                onClick={() => setTipoTasaVes('BCV_EUR')}
                className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-[background-color,border-color,color,transform] duration-150 active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed ${
                  tipoTasaVes === 'BCV_EUR'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)]'
                }`}
              >
                <span className="text-xs font-bold">BCV EUR</span>
                <span className="mt-0.5 text-[11px] font-mono tabular-nums opacity-85">
                  {tasaActual?.tasaEurVes ? `Bs. ${tasaActual.tasaEurVes.toFixed(2)}` : 'No disp.'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTipoTasaVes('BINANCE')}
                className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-[background-color,border-color,color,transform] duration-150 active:scale-95 ${
                  tipoTasaVes === 'BINANCE'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)]'
                }`}
              >
                <span className="text-xs font-bold">
                  {binanceDisponible ? 'Binance' : 'Personalizada'}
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
              <NumberInput
                prefix="Bs."
                value={tasaPersonalizadaVes}
                onChange={setTasaPersonalizadaVes}
                step={1}
                min={0.0001}
                decimals={4}
                placeholder="Ej. 1060.00"
                required
              />
            )}
          </div>
        )}

        {/* Conversión en vivo */}
        {montoUsdCalculado !== null && (
          <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--accent-text)]">Equivalente en cuenta</span>
            <span className="text-base font-extrabold tabular-nums text-[var(--accent-text)]">
              {formatUsd(montoUsdCalculado)}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="cr-ref" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Referencia (opcional)
            </label>
            <input
              id="cr-ref"
              type="text"
              value={referencia}
              onChange={(e) => setReferencia(e.target.value)}
              placeholder="Últimos 4 dígitos..."
              className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="cr-notas" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Nota (opcional)
            </label>
            <input
              id="cr-notas"
              type="text"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej. Sesión del día"
              className="ui-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>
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
