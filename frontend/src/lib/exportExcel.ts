import { ESTADO_PACIENTE_LABEL, ESTADO_SESION_LABEL, METODO_PAGO_LABEL } from './format'
import type { ResumenReporte } from '../types/clinica'

export async function exportResumenToExcel(resumen: ResumenReporte): Promise<void> {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'PsicoAgenda'
  workbook.created = new Date()

  const headerFill = {
    type: 'pattern' as const,
    pattern: 'solid' as const,
    fgColor: { argb: 'FF0F4C3A' },
  }
  const headerFont = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }
  const usdFmt = '$#,##0.00;-$#,##0.00;"$0.00"'

  // 1. Hoja: Estado de Cuentas por Paciente
  const wsCuentas = workbook.addWorksheet('Estado de Cuentas')
  wsCuentas.columns = [
    { header: 'Código', key: 'codigo', width: 12 },
    { header: 'Paciente', key: 'nombre', width: 28 },
    { header: 'Estado Clínico', key: 'estadoClinico', width: 15 },
    { header: 'Sesiones (Período)', key: 'sesiones', width: 18 },
    { header: 'Facturado Período', key: 'facturadoPeriodo', width: 18 },
    { header: 'Cobrado Período', key: 'cobradoPeriodo', width: 18 },
    { header: 'Facturado Acum.', key: 'facturadoHist', width: 18 },
    { header: 'Cobrado Acum.', key: 'cobradoHist', width: 18 },
    { header: 'Saldo Pendiente', key: 'saldo', width: 18 },
    { header: 'Estado Cuenta', key: 'estadoCuenta', width: 16 },
  ]

  wsCuentas.getRow(1).eachCell((cell) => {
    cell.fill = headerFill
    cell.font = headerFont
  })

  for (const row of resumen.cuentasPorPaciente) {
    const added = wsCuentas.addRow({
      codigo: row.codigo,
      nombre: row.nombreCompleto,
      estadoClinico: ESTADO_PACIENTE_LABEL[row.estadoClinico],
      sesiones: row.sesionesFacturablesPeriodo,
      facturadoPeriodo: row.facturadoPeriodoUsd,
      cobradoPeriodo: row.cobradoPeriodoUsd,
      facturadoHist: row.totalFacturadoHistoricoUsd,
      cobradoHist: row.totalCobradoHistoricoUsd,
      saldo: row.saldoPendienteUsd,
      estadoCuenta: row.estadoCuenta === 'PENDIENTE' ? 'Pendiente' : 'Al Día',
    })
    for (const colIdx of [5, 6, 7, 8, 9]) {
      added.getCell(colIdx).numFmt = usdFmt
    }
  }

  const totalRow = wsCuentas.addRow({
    codigo: 'TOTAL',
    nombre: `${resumen.cuentasPorPaciente.length} pacientes`,
    estadoClinico: '',
    sesiones: resumen.cuentasPorPaciente.reduce((acc, r) => acc + r.sesionesFacturablesPeriodo, 0),
    facturadoPeriodo: resumen.kpis.totalFacturadoPeriodoUsd,
    cobradoPeriodo: resumen.kpis.totalCobradoPeriodoUsd,
    facturadoHist: resumen.cuentasPorPaciente.reduce((acc, r) => acc + r.totalFacturadoHistoricoUsd, 0),
    cobradoHist: resumen.cuentasPorPaciente.reduce((acc, r) => acc + r.totalCobradoHistoricoUsd, 0),
    saldo: resumen.cuentasPorPaciente.reduce((acc, r) => acc + r.saldoPendienteUsd, 0),
    estadoCuenta: '',
  })
  totalRow.font = { bold: true }
  for (const colIdx of [5, 6, 7, 8, 9]) {
    totalRow.getCell(colIdx).numFmt = usdFmt
  }

  // 2. Hoja: Distribución de Sesiones
  const wsSesiones = workbook.addWorksheet('Distribucion Sesiones')
  wsSesiones.columns = [
    { header: 'Estado de Sesión', key: 'estado', width: 24 },
    { header: 'Cantidad', key: 'cantidad', width: 14 },
    { header: 'Porcentaje (%)', key: 'porcentaje', width: 16 },
    { header: 'Monto Facturado (USD)', key: 'monto', width: 22 },
  ]
  wsSesiones.getRow(1).eachCell((cell) => {
    cell.fill = headerFill
    cell.font = headerFont
  })
  for (const row of resumen.distribucionSesiones) {
    const added = wsSesiones.addRow({
      estado: ESTADO_SESION_LABEL[row.estado],
      cantidad: row.cantidad,
      porcentaje: row.porcentaje,
      monto: row.montoFacturadoUsd,
    })
    added.getCell(4).numFmt = usdFmt
  }

  // 3. Hoja: Cobros por Método de Pago
  const wsMetodos = workbook.addWorksheet('Cobros por Metodo')
  wsMetodos.columns = [
    { header: 'Método de Pago', key: 'metodo', width: 22 },
    { header: 'Cantidad de Pagos', key: 'cantidad', width: 18 },
    { header: 'Total Cobrado (USD)', key: 'total', width: 20 },
    { header: 'Porcentaje (%)', key: 'porcentaje', width: 16 },
  ]
  wsMetodos.getRow(1).eachCell((cell) => {
    cell.fill = headerFill
    cell.font = headerFont
  })
  for (const row of resumen.cobrosPorMetodo) {
    const added = wsMetodos.addRow({
      metodo: METODO_PAGO_LABEL[row.metodoPago],
      cantidad: row.cantidadPagos,
      total: row.totalUsd,
      porcentaje: row.porcentaje,
    })
    added.getCell(3).numFmt = usdFmt
  }

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `PsicoAgenda_Resumen_${resumen.desde}_a_${resumen.hasta}.xlsx`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
