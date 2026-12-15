import {
  ESTADO_PACIENTE_LABEL,
  ESTADO_SESION_LABEL,
  formatShortDate,
  formatTime,
  formatUsd,
  METODO_PAGO_LABEL,
} from './format'
import type { PacienteDetalle, ResumenReporte } from '../types/clinica'

export async function exportResumenToPdf(resumen: ResumenReporte): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const headerColor: [number, number, number] = [15, 76, 58]

  doc.setFontSize(16)
  doc.setTextColor(15, 23, 42)
  doc.text('PsicoAgenda — Cierre y Resumen Financiero', 14, 18)

  doc.setFontSize(10)
  doc.setTextColor(100, 116, 139)
  doc.text(`Período: ${resumen.desde} al ${resumen.hasta}`, 14, 24)

  // KPIs
  autoTable(doc, {
    startY: 29,
    head: [['Facturado Período', 'Cobrado Período', 'Pendiente Acumulado', 'Saldo a Favor']],
    body: [
      [
        formatUsd(resumen.kpis.totalFacturadoPeriodoUsd),
        formatUsd(resumen.kpis.totalCobradoPeriodoUsd),
        formatUsd(resumen.kpis.totalSaldoPendienteAcumuladoUsd),
        formatUsd(resumen.kpis.totalSaldoAFavorAcumuladoUsd),
      ],
    ],
    headStyles: { fillColor: headerColor },
    styles: { fontSize: 9, halign: 'center' },
  })

  const afterKpisY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 48

  // Cuadro 1: Estado de Cuentas
  doc.setFontSize(12)
  doc.setTextColor(15, 23, 42)
  doc.text('1. Estado de Cuentas por Paciente', 14, afterKpisY + 9)

  autoTable(doc, {
    startY: afterKpisY + 12,
    head: [['Código', 'Paciente', 'Ses.', 'Fact. Per.', 'Cob. Per.', 'Saldo Acum.', 'Estado']],
    body: resumen.cuentasPorPaciente.map((r) => [
      r.codigo,
      r.nombreCompleto,
      String(r.sesionesFacturablesPeriodo),
      formatUsd(r.facturadoPeriodoUsd),
      formatUsd(r.cobradoPeriodoUsd),
      formatUsd(r.saldoPendienteUsd),
      r.estadoCuenta === 'PENDIENTE' ? 'Pendiente' : 'Al Día',
    ]),
    headStyles: { fillColor: headerColor },
    styles: { fontSize: 8 },
  })

  const afterCuentasY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120

  // Cuadro 2: Distribución de Sesiones
  doc.setFontSize(12)
  doc.text('2. Distribución de Sesiones', 14, afterCuentasY + 9)

  autoTable(doc, {
    startY: afterCuentasY + 12,
    head: [['Estado', 'Cantidad', 'Porcentaje', 'Facturado (USD)']],
    body: resumen.distribucionSesiones.map((r) => [
      ESTADO_SESION_LABEL[r.estado],
      String(r.cantidad),
      `${r.porcentaje.toFixed(1)}%`,
      formatUsd(r.montoFacturadoUsd),
    ]),
    headStyles: { fillColor: headerColor },
    styles: { fontSize: 8.5 },
  })

  const afterSesionesY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 180

  // Cuadro 3: Cobros por Método
  doc.setFontSize(12)
  doc.text('3. Cobros por Método de Pago', 14, afterSesionesY + 9)

  autoTable(doc, {
    startY: afterSesionesY + 12,
    head: [['Método', 'Pagos', 'Total (USD)', 'Participación']],
    body: resumen.cobrosPorMetodo.map((r) => [
      METODO_PAGO_LABEL[r.metodoPago],
      String(r.cantidadPagos),
      formatUsd(r.totalUsd),
      `${r.porcentaje.toFixed(1)}%`,
    ]),
    headStyles: { fillColor: headerColor },
    styles: { fontSize: 8.5 },
  })

  doc.save(`PsicoAgenda_Cierre_${resumen.desde}_a_${resumen.hasta}.pdf`)
}

export async function exportEstadoCuentaPacientePdf(detalle: PacienteDetalle): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const headerColor: [number, number, number] = [15, 76, 58]
  const p = detalle.paciente

  doc.setFontSize(16)
  doc.setTextColor(15, 23, 42)
  doc.text('Estado de Cuenta del Paciente', 14, 18)

  doc.setFontSize(10)
  doc.setTextColor(71, 85, 105)
  doc.text(`${p.codigo} — ${p.nombreCompleto}`, 14, 25)
  doc.text(
    `Estado: ${ESTADO_PACIENTE_LABEL[p.estado]}  |  Tarifa por sesión: ${formatUsd(p.tarifaUsd)}`,
    14,
    31,
  )

  const saldoLabel =
    p.saldoPendienteUsd > 0
      ? `Pendiente: ${formatUsd(p.saldoPendienteUsd)}`
      : p.saldoPendienteUsd < 0
        ? `A favor: ${formatUsd(Math.abs(p.saldoPendienteUsd))}`
        : 'Al Día ($0,00)'

  autoTable(doc, {
    startY: 36,
    head: [['Saldo Inicial', 'Total Facturado', 'Total Cobrado', 'Saldo Actual']],
    body: [
      [
        formatUsd(p.saldoInicialUsd),
        formatUsd(p.totalFacturadoUsd),
        formatUsd(p.totalCobradoUsd),
        saldoLabel,
      ],
    ],
    headStyles: { fillColor: headerColor },
    styles: { fontSize: 9, halign: 'center' },
  })

  const afterSummaryY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 58

  doc.setFontSize(11)
  doc.setTextColor(15, 23, 42)
  doc.text(`Historial de Sesiones (${detalle.sesiones.length})`, 14, afterSummaryY + 9)

  autoTable(doc, {
    startY: afterSummaryY + 12,
    head: [['Fecha y Hora', 'Estado', 'Facturado (USD)', 'Notas']],
    body:
      detalle.sesiones.length > 0
        ? detalle.sesiones.map((s) => [
            `${formatShortDate(s.fechaHora)} ${formatTime(s.fechaHora)}`,
            ESTADO_SESION_LABEL[s.estado],
            formatUsd(s.montoFacturadoUsd),
            s.notasSesion ?? '—',
          ])
        : [['Sin sesiones registradas', '', '', '']],
    headStyles: { fillColor: headerColor },
    styles: { fontSize: 8.5 },
  })

  const afterSesionesY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120

  doc.setFontSize(11)
  doc.text(`Historial de Pagos (${detalle.pagos.length})`, 14, afterSesionesY + 9)

  autoTable(doc, {
    startY: afterSesionesY + 12,
    head: [['Fecha', 'Método', 'Monto Original', 'Tasa BCV', 'Acreditado (USD)', 'Ref.']],
    body:
      detalle.pagos.length > 0
        ? detalle.pagos.map((pg) => [
            pg.fechaPago,
            pg.metodoPago,
            `${pg.moneda} ${pg.montoOriginal.toFixed(2)}`,
            pg.tasaBcv ? pg.tasaBcv.toFixed(4) : '—',
            formatUsd(pg.montoUsd),
            pg.referencia ?? '—',
          ])
        : [['Sin pagos registrados', '', '', '', '', '']],
    headStyles: { fillColor: headerColor },
    styles: { fontSize: 8.5 },
  })

  doc.save(`Estado_Cuenta_${p.codigo}.pdf`)
}
