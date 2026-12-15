import { useEffect, useState } from 'react'
import { apiFetch, ApiError } from '../lib/api'
import { exportResumenToExcel } from '../lib/exportExcel'
import { exportResumenToPdf } from '../lib/exportPdf'
import {
  ESTADO_PACIENTE_LABEL,
  ESTADO_SESION_LABEL,
  formatUsd,
  METODO_PAGO_LABEL,
} from '../lib/format'
import type { ResumenReporte } from '../types/clinica'
import { DatePicker } from './DatePicker'
import { MonthPicker } from './MonthPicker'

function getCurrentMonthRange(): { mes: string; desde: string; hasta: string } {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const lastDay = new Date(y, m, 0).getDate()
  const mm = String(m).padStart(2, '0')
  return {
    mes: `${y}-${mm}`,
    desde: `${y}-${mm}-01`,
    hasta: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
  }
}

function monthToRange(monthStr: string): { desde: string; hasta: string } {
  const [yStr, mStr] = monthStr.split('-')
  const y = Number(yStr)
  const m = Number(mStr)
  const lastDay = new Date(y, m, 0).getDate()
  return {
    desde: `${yStr}-${mStr}-01`,
    hasta: `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`,
  }
}

export function ResumenView() {
  const [initial] = useState(() => getCurrentMonthRange())
  const [modoRango, setModoRango] = useState<'mes' | 'personalizado'>('mes')
  const [mes, setMes] = useState(initial.mes)
  const [desde, setDesde] = useState(initial.desde)
  const [hasta, setHasta] = useState(initial.hasta)

  const [resumen, setResumen] = useState<ResumenReporte | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exporting, setExporting] = useState<'excel' | 'pdf' | null>(null)

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams({ desde, hasta })

    apiFetch<ResumenReporte>(`/reportes/resumen?${params.toString()}`)
      .then((data) => {
        if (!cancelled) {
          setError(null)
          setResumen(data)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Error cargando el resumen')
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
  }, [desde, hasta])

  function handleMonthChange(newMes: string) {
    setMes(newMes)
    if (newMes) {
      const range = monthToRange(newMes)
      setDesde(range.desde)
      setHasta(range.hasta)
    }
  }

  async function handleExportExcel() {
    if (!resumen) return
    setExporting('excel')
    setError(null)
    try {
      await exportResumenToExcel(resumen)
    } catch {
      setError('No se pudo generar el archivo Excel.')
    } finally {
      setExporting(null)
    }
  }

  async function handleExportPdf() {
    if (!resumen) return
    setExporting('pdf')
    setError(null)
    try {
      await exportResumenToPdf(resumen)
    } catch {
      setError('No se pudo generar el archivo PDF.')
    } finally {
      setExporting(null)
    }
  }

  return (
    <div className="space-y-5">
      {/* Encabezado y botones de exportación */}
      <div className="flex flex-wrap items-start justify-between gap-3 select-none">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-main)]">Resumen y Reportes</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Cuadros contables filtrables por mes o rango de fechas, exportables a Excel y PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!resumen || exporting !== null}
            onClick={() => void handleExportExcel()}
            className="ui-btn-soft rounded-xl px-3.5 py-2 text-xs font-semibold active:scale-95 disabled:opacity-50"
          >
            {exporting === 'excel' ? 'Generando...' : 'Exportar Excel (.xlsx)'}
          </button>
          <button
            type="button"
            disabled={!resumen || exporting !== null}
            onClick={() => void handleExportPdf()}
            className="ui-btn-primary rounded-xl px-3.5 py-2 text-xs font-semibold active:scale-95 disabled:opacity-50"
          >
            {exporting === 'pdf' ? 'Generando...' : 'Cierre PDF (.pdf)'}
          </button>
        </div>
      </div>

      {/* Selector de período */}
      <section className="ui-card rounded-2xl p-4 flex flex-wrap items-end gap-3">
        <div className="ui-well inline-flex rounded-xl p-1">
          <button
            type="button"
            onClick={() => {
              setModoRango('mes')
              const range = monthToRange(mes)
              setDesde(range.desde)
              setHasta(range.hasta)
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              modoRango === 'mes'
                ? 'bg-[var(--accent)] text-white shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
            }`}
          >
            Por mes
          </button>
          <button
            type="button"
            onClick={() => setModoRango('personalizado')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              modoRango === 'personalizado'
                ? 'bg-[var(--accent)] text-white shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
            }`}
          >
            Rango libre
          </button>
        </div>

        {modoRango === 'mes' ? (
          <div>
            <label htmlFor="res-mes" className="block text-[11px] text-[var(--text-muted)] mb-1">
              Mes
            </label>
            <MonthPicker id="res-mes" value={mes} onChange={handleMonthChange} />
          </div>
        ) : (
          <>
            <div className="min-w-40">
              <label htmlFor="res-desde" className="block text-[11px] text-[var(--text-muted)] mb-1">
                Desde
              </label>
              <DatePicker id="res-desde" value={desde} onChange={setDesde} />
            </div>
            <div className="min-w-40">
              <label htmlFor="res-hasta" className="block text-[11px] text-[var(--text-muted)] mb-1">
                Hasta
              </label>
              <DatePicker id="res-hasta" value={hasta} onChange={setHasta} />
            </div>
          </>
        )}
      </section>

      {error && (
        <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-4 py-3 text-xs text-[var(--rose-text)]">
          {error}
        </div>
      )}

      {loading || !resumen ? (
        <div className="ui-card rounded-2xl p-8 text-center text-xs text-[var(--text-muted)]">
          Calculando métricas...
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="ui-card rounded-2xl p-4">
              <p className="text-[11px] text-[var(--text-muted)]">Facturado (período)</p>
              <p className="mt-1 text-xl font-bold text-[var(--text-main)]">
                {formatUsd(resumen.kpis.totalFacturadoPeriodoUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                {resumen.kpis.totalSesionesPeriodo} sesiones totales
              </p>
            </div>
            <div className="ui-card rounded-2xl p-4">
              <p className="text-[11px] text-[var(--text-muted)]">Cobrado (período)</p>
              <p className="mt-1 text-xl font-bold text-[var(--accent-text)]">
                {formatUsd(resumen.kpis.totalCobradoPeriodoUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                {resumen.kpis.totalPagosPeriodo} pagos registrados
              </p>
            </div>
            <div className="ui-card rounded-2xl p-4">
              <p className="text-[11px] text-[var(--text-muted)]">Por cobrar (acumulado)</p>
              <p className="mt-1 text-xl font-bold text-[var(--rose-text)]">
                {formatUsd(resumen.kpis.totalSaldoPendienteAcumuladoUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                {resumen.kpis.pacientesConDeuda} con saldo pendiente
              </p>
            </div>
            <div className="ui-card rounded-2xl p-4">
              <p className="text-[11px] text-[var(--text-muted)]">Saldo a favor (acum.)</p>
              <p className="mt-1 text-xl font-bold text-[var(--sky-text)]">
                {formatUsd(resumen.kpis.totalSaldoAFavorAcumuladoUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                {resumen.kpis.pacientesActivos} pacientes activos
              </p>
            </div>
          </div>

          {/* Cuadro 2 y Cuadro 3 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="ui-card rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-[var(--text-main)]">Distribución de Sesiones</h2>
              <div className="space-y-3">
                {resumen.distribucionSesiones.map((row) => (
                  <div key={row.estado} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--text-main)]">
                        {ESTADO_SESION_LABEL[row.estado]}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        <strong className="text-[var(--text-main)]">{row.cantidad}</strong> (
                        {row.porcentaje.toFixed(1)}%) · {formatUsd(row.montoFacturadoUsd)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-all"
                        style={{ width: `${Math.min(100, row.porcentaje)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="ui-card rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-[var(--text-main)]">Cobros por Método de Pago</h2>
              <div className="space-y-3">
                {resumen.cobrosPorMetodo.map((row) => (
                  <div key={row.metodoPago} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--text-main)]">
                        {METODO_PAGO_LABEL[row.metodoPago]}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        <strong className="text-[var(--accent-text)]">{formatUsd(row.totalUsd)}</strong> (
                        {row.cantidadPagos} {row.cantidadPagos === 1 ? 'pago' : 'pagos'} ·{' '}
                        {row.porcentaje.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--sky-text)] transition-all"
                        style={{ width: `${Math.min(100, row.porcentaje)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Cuadro 1: Estado de Cuentas por Paciente */}
          <section className="ui-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-[var(--text-main)]">
              Estado de Cuentas por Paciente ({resumen.cuentasPorPaciente.length})
            </h2>

            {resumen.cuentasPorPaciente.length === 0 ? (
              <p className="py-4 text-xs text-[var(--text-muted)]">Aún no hay pacientes registrados.</p>
            ) : (
              <div className="overflow-x-auto -mx-2 px-2">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 pr-3 font-medium">Paciente</th>
                      <th className="py-2 px-2 font-medium text-right">Ses.</th>
                      <th className="py-2 px-2 font-medium text-right">Fact. Per.</th>
                      <th className="py-2 px-2 font-medium text-right">Cob. Per.</th>
                      <th className="py-2 px-2 font-medium text-right">Saldo Acum.</th>
                      <th className="py-2 pl-2 font-medium text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {resumen.cuentasPorPaciente.map((row) => (
                      <tr key={row.pacienteId} className="text-[var(--text-secondary)]">
                        <td className="py-2.5 pr-3">
                          <span className="font-mono text-[10px] text-[var(--text-muted)] mr-1.5">
                            {row.codigo}
                          </span>
                          <span className="font-medium text-[var(--text-main)]">
                            {row.nombreCompleto}
                          </span>
                          <span className="ml-1.5 text-[10px] text-[var(--text-muted)]">
                            ({ESTADO_PACIENTE_LABEL[row.estadoClinico]})
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-right">{row.sesionesFacturablesPeriodo}</td>
                        <td className="py-2.5 px-2 text-right">
                          {formatUsd(row.facturadoPeriodoUsd)}
                        </td>
                        <td className="py-2.5 px-2 text-right text-[var(--accent-text)] font-medium">
                          {formatUsd(row.cobradoPeriodoUsd)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-semibold ${
                            row.saldoPendienteUsd > 0
                              ? 'text-[var(--rose-text)]'
                              : 'text-[var(--accent-text)]'
                          }`}
                        >
                          {row.saldoPendienteUsd < 0
                            ? `A favor ${formatUsd(Math.abs(row.saldoPendienteUsd))}`
                            : formatUsd(row.saldoPendienteUsd)}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                              row.estadoCuenta === 'PENDIENTE'
                                ? 'border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--rose-text)]'
                                : 'border-[var(--accent)]/25 bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            }`}
                          >
                            {row.estadoCuenta === 'PENDIENTE' ? 'Pendiente' : 'Al Día'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
