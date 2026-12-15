import type { EstadoPaciente, PacienteRequest } from '../types/clinica'

export async function downloadPlantillaPacientesExcel(): Promise<void> {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Pacientes')

  sheet.columns = [
    { header: 'Nombre Completo', key: 'nombre', width: 28 },
    { header: 'Telefono', key: 'telefono', width: 20 },
    { header: 'Tarifa USD', key: 'tarifa', width: 14 },
    { header: 'Estado', key: 'estado', width: 14 },
    { header: 'Saldo Inicial USD', key: 'saldo', width: 18 },
    { header: 'Notas', key: 'notas', width: 32 },
  ]

  sheet.getRow(1).eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF2D6A5B' },
    }
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  })

  sheet.addRow({
    nombre: 'María Pérez (Ejemplo deuda)',
    telefono: '+58 4144004947',
    tarifa: 40,
    estado: 'ACTIVO',
    saldo: 40,
    notas: '1 sesión pendiente del Excel anterior',
  })

  sheet.addRow({
    nombre: 'Ana Gómez (Ejemplo a favor)',
    telefono: '+34 612345678',
    tarifa: 45,
    estado: 'ACTIVO',
    saldo: -45,
    notas: '1 sesión pagada por adelantado',
  })

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'PsicoAgenda_Plantilla_Pacientes.xlsx'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function normalizeEstado(raw: string): EstadoPaciente {
  const up = raw.trim().toUpperCase().replace(/\s+/g, '_')
  if (up === 'EN_PAUSA' || up === 'PAUSA') return 'EN_PAUSA'
  if (up === 'ALTA') return 'ALTA'
  return 'ACTIVO'
}

function parseNumber(raw: unknown, fallback = 0): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  const str = String(raw ?? '')
    .trim()
    .replace(/\$/g, '')
    .replace(/,/g, '.')
  const num = Number(str)
  return Number.isFinite(num) ? num : fallback
}

function cellToString(val: unknown): string {
  if (val == null) return ''
  if (typeof val === 'object' && 'text' in (val as Record<string, unknown>)) {
    return String((val as { text?: unknown }).text ?? '').trim()
  }
  return String(val).trim()
}

export async function parsePacientesFile(file: File): Promise<PacienteRequest[]> {
  const name = file.name.toLowerCase()

  if (name.endsWith('.csv')) {
    const text = await file.text()
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length < 2) return []

    const sep = lines[0].includes(';') ? ';' : ','
    const rows: PacienteRequest[] = []
    for (let i = 1; i < lines.length; i += 1) {
      const cols = lines[i].split(sep).map((c) => c.replace(/^"|"$/g, '').trim())
      const nombre = cols[0] ?? ''
      if (!nombre) continue
      rows.push({
        nombreCompleto: nombre,
        telefono: cols[1] || null,
        tarifaUsd: Math.max(0, parseNumber(cols[2], 0)),
        estado: normalizeEstado(cols[3] ?? 'ACTIVO'),
        saldoInicialUsd: parseNumber(cols[4], 0),
        notas: cols[5] || null,
      })
    }
    return rows
  }

  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  const arrayBuffer = await file.arrayBuffer()
  await workbook.xlsx.load(arrayBuffer)

  const sheet = workbook.worksheets[0]
  if (!sheet) return []

  const results: PacienteRequest[] = []
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return
    const nombre = cellToString(row.getCell(1).value)
    if (!nombre) return
    const telefono = cellToString(row.getCell(2).value) || null
    const tarifaUsd = Math.max(0, parseNumber(row.getCell(3).value, 0))
    const estado = normalizeEstado(cellToString(row.getCell(4).value))
    const saldoInicialUsd = parseNumber(row.getCell(5).value, 0)
    const notas = cellToString(row.getCell(6).value) || null

    results.push({
      nombreCompleto: nombre,
      telefono,
      tarifaUsd,
      estado,
      saldoInicialUsd,
      notas,
    })
  })

  return results
}
