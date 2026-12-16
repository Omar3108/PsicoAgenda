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
import type { EstadoSesion, ResumenReporte } from '../types/clinica'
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

function sesionBarColor(estado: EstadoSesion): string {
  switch (estado) {
    case 'REALIZADA':
      return 'bg-[var(--accent)]'
    case 'PROGRAMADA':
      return 'bg-[var(--sky-text)]'
    case 'INASISTENCIA':
      return 'bg-[var(--rose-text)]'
    case 'CANCELADA_A_TIEMPO':
      return 'bg-[var(--text-muted)]'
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
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-main)]">
            Resumen y Reportes
          </h1>
          <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
            Cuadros contables filtrables por mes o rango de fechas, exportables a Excel y PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!resumen || exporting !== null}
            onClick={() => void handleExportExcel()}
            className="ui-btn-soft inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold disabled:opacity-50"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <span>{exporting === 'excel' ? 'Generando...' : 'Excel (.xlsx)'}</span>
          </button>
          <button
            type="button"
            disabled={!resumen || exporting !== null}
            onClick={() => void handleExportPdf()}
            className="ui-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-50"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
              />
            </svg>
            <span>{exporting === 'pdf' ? 'Generando...' : 'Cierre PDF'}</span>
          </button>
        </div>
      </div>

      {/* Selector de período */}
      <section className="ui-card rounded-2xl p-4 flex flex-wrap items-end gap-3.5">
        <div className="ui-segmented inline-flex rounded-xl">
          <button
            type="button"
            onClick={() => {
              setModoRango('mes')
              const range = monthToRange(mes)
              setDesde(range.desde)
              setHasta(range.hasta)
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-95 ${
              modoRango === 'mes'
                ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-[var(--shadow-xs)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
            }`}
          >
            Por mes
          </button>
          <button
            type="button"
            onClick={() => setModoRango('personalizado')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-95 ${
              modoRango === 'personalizado'
                ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-[var(--shadow-xs)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
            }`}
          >
            Rango libre
          </button>
        </div>

        {modoRango === 'mes' ? (
          <div>
            <label htmlFor="res-mes" className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
              Mes
            </label>
            <MonthPicker id="res-mes" value={mes} onChange={handleMonthChange} />
          </div>
        ) : (
          <>
            <div className="min-w-44">
              <label htmlFor="res-desde" className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                Desde
              </label>
              <DatePicker id="res-desde" value={desde} onChange={setDesde} />
            </div>
            <div className="min-w-44">
              <label htmlFor="res-hasta" className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                Hasta
              </label>
              <DatePicker id="res-hasta" value={hasta} onChange={setHasta} />
            </div>
          </>
        )}
      </section>

      {error && (
        <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-4 py-3 text-xs font-medium text-[var(--rose-text)]">
          {error}
        </div>
      )}

      {loading || !resumen ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="ui-card rounded-2xl p-4 space-y-2.5">
                <div className="ui-skeleton h-3 w-1/2 rounded-md" />
                <div className="ui-skeleton h-7 w-2/3 rounded-md" />
                <div className="ui-skeleton h-3 w-3/4 rounded-md" />
              </div>
            ))}
          </div>
          <div className="ui-card rounded-2xl p-6 space-y-3">
            <div className="ui-skeleton h-4 w-1/3 rounded-md" />
            <div className="ui-skeleton h-28 w-full rounded-xl" />
          </div>
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="ui-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">Facturado</p>
                <span className="h-2 w-2 rounded-full bg-[var(--text-secondary)]" />
              </div>
              <p className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums text-[var(--text-main)]">
                {formatUsd(resumen.kpis.totalFacturadoPeriodoUsd)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                {resumen.kpis.totalSesionesPeriodo} sesiones en el período
              </p>
            </div>

            <div className="ui-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">Cobrado</p>
                <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
              </div>
              <p className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums text-[var(--accent-text)]">
                {formatUsd(resumen.kpis.totalCobradoPeriodoUsd)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                {resumen.kpis.totalPagosPeriodo} pagos registrados
              </p>
            </div>

            <div className="ui-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">Por cobrar</p>
                <span className="h-2 w-2 rounded-full bg-[var(--rose-text)]" />
              </div>
              <p className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums text-[var(--rose-text)]">
                {formatUsd(resumen.kpis.totalSaldoPendienteAcumuladoUsd)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                {resumen.kpis.pacientesConDeuda} con saldo pendiente
              </p>
            </div>

            <div className="ui-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">Saldo a favor</p>
                <span className="h-2 w-2 rounded-full bg-[var(--sky-text)]" />
              </div>
              <p className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums text-[var(--sky-text)]">
                {formatUsd(resumen.kpis.totalSaldoAFavorAcumuladoUsd)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                {resumen.kpis.pacientesActivos} pacientes activos
              </p>
            </div>
          </div>

          {/* Cuadro 2 y Cuadro 3 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="ui-card rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-extrabold tracking-tight text-[var(--text-main)]">
                Distribución de Sesiones
              </h2>
              <div className="space-y-3.5">
                {resumen.distribucionSesiones.map((row) => (
                  <div key={row.estado} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--text-main)]">
                        {ESTADO_SESION_LABEL[row.estado]}
                      </span>
                      <span className="text-[var(--text-muted)] tabular-nums">
                        <strong className="text-[var(--text-main)]">{row.cantidad}</strong> (
                        {row.porcentaje.toFixed(1)}%) · {formatUsd(row.montoFacturadoUsd)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ${sesionBarColor(row.estado)}`}
                        style={{ width: `${Math.min(100, row.porcentaje)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="ui-card rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-extrabold tracking-tight text-[var(--text-main)]">
                Cobros por Método de Pago
              </h2>
              <div className="space-y-3.5">
                {resumen.cobrosPorMetodo.map((row) => (
                  <div key={row.metodoPago} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--text-main)]">
                        {METODO_PAGO_LABEL[row.metodoPago]}
                      </span>
                      <span className="text-[var(--text-muted)] tabular-nums">
                        <strong className="text-[var(--accent-text)]">{formatUsd(row.totalUsd)}</strong> (
                        {row.cantidadPagos} {row.cantidadPagos === 1 ? 'pago' : 'pagos'} ·{' '}
                        {row.porcentaje.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--sky-text)] transition-[width] duration-300"
                        style={{ width: `${Math.min(100, row.porcentaje)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Cuadro 1: Estado de Cuentas por Paciente */}
          <section className="ui-card rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
              <h2 className="text-sm font-extrabold tracking-tight text-[var(--text-main)]">
                Estado de Cuentas por Paciente
              </h2>
              <span className="rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
                {resumen.cuentasPorPaciente.length}
              </span>
            </div>

            {resumen.cuentasPorPaciente.length === 0 ? (
              <p className="p-6 text-center text-xs text-[var(--text-muted)]">
                Aún no hay pacientes registrados.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-2.5 pl-5 pr-3 font-semibold">Paciente</th>
                      <th className="py-2.5 px-2.5 font-semibold text-right">Ses.</th>
                      <th className="py-2.5 px-2.5 font-semibold text-right">Facturado</th>
                      <th className="py-2.5 px-2.5 font-semibold text-right">Cobrado</th>
                      <th className="py-2.5 px-2.5 font-semibold text-right">Saldo Acum.</th>
                      <th className="py-2.5 pl-2.5 pr-5 font-semibold text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {resumen.cuentasPorPaciente.map((row) => (
                      <tr
                        key={row.pacienteId}
                        className="text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]/40"
                      >
                        <td className="py-3 pl-5 pr-3">
                          <span className="rounded-md bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-secondary)] mr-2">
                            {row.codigo}
                          </span>
                          <span className="font-semibold text-[var(--text-main)] select-text">
                            {row.nombreCompleto}
                          </span>
                          <span className="ml-1.5 text-[10px] text-[var(--text-muted)]">
                            · {ESTADO_PACIENTE_LABEL[row.estadoClinico]}
                          </span>
                        </td>
                        <td className="py-3 px-2.5 text-right tabular-nums">
                          {row.sesionesFacturablesPeriodo}
                        </td>
                        <td className="py-3 px-2.5 text-right tabular-nums">
                          {formatUsd(row.facturadoPeriodoUsd)}
                        </td>
                        <td className="py-3 px-2.5 text-right tabular-nums text-[var(--accent-text)] font-semibold">
                          {formatUsd(row.cobradoPeriodoUsd)}
                        </td>
                        <td
                          className={`py-3 px-2.5 text-right tabular-nums font-bold ${
                            row.saldoPendienteUsd > 0
                              ? 'text-[var(--rose-text)]'
                              : 'text-[var(--accent-text)]'
                          }`}
                        >
                          {row.saldoPendienteUsd < 0
                            ? `A favor ${formatUsd(Math.abs(row.saldoPendienteUsd))}`
                            : formatUsd(row.saldoPendienteUsd)}
                        </td>
                        <td className="py-3 pl-2.5 pr-5 text-right">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                              row.estadoCuenta === 'PENDIENTE'
                                ? 'border-[var(--rose-border)] bg-[var(--rose-soft)] text-[var(--rose-text)]'
                                : 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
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
