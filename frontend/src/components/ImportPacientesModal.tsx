import { useState, type ChangeEvent } from 'react'
import { apiFetch, ApiError } from '../lib/api'
import { ESTADO_PACIENTE_LABEL, formatUsd } from '../lib/format'
import { downloadPlantillaPacientesExcel, parsePacientesFile } from '../lib/importPacientes'
import type { PacienteRequest } from '../types/clinica'

interface ImportPacientesModalProps {
  onClose: () => void
  onImported: (count: number) => void
}

export function ImportPacientesModal({ onClose, onImported }: ImportPacientesModalProps) {
  const [rows, setRows] = useState<PacienteRequest[]>([])
  const [fileName, setFileName] = useState<string | null>(null)
  const [parsing, setParsing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setParsing(true)
    setFileName(file.name)
    try {
      const parsed = await parsePacientesFile(file)
      if (parsed.length === 0) {
        setError('No se encontraron pacientes válidos en el archivo. Usa la plantilla de ejemplo.')
        setRows([])
      } else {
        setRows(parsed)
      }
    } catch {
      setError('No se pudo leer el archivo. Asegúrate de subir un .xlsx o .csv válido.')
      setRows([])
    } finally {
      setParsing(false)
    }
  }

  async function handleConfirmImport() {
    if (rows.length === 0) return
    setImporting(true)
    setError(null)
    try {
      const res = await apiFetch<{ importados: number }>('/pacientes/importar', {
        method: 'POST',
        body: JSON.stringify(rows),
      })
      onImported(res.importados)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Error al importar pacientes')
    } finally {
      setImporting(false)
    }
  }

  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[3px] p-2.5 sm:p-6"
      onClick={onClose}
    >
      <div
        className="modal-panel-enter modal-frame w-full sm:max-w-2xl rounded-2xl sm:rounded-[20px] max-h-[88dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4 select-none">
          <div>
            <h2 className="text-base font-bold tracking-[-0.01em] text-[var(--text-main)]">
              Importar pacientes desde Excel / CSV
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Migra tus pacientes actuales junto con su saldo inicial (deuda o saldo a favor).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-main)] active:scale-95 transition"
            aria-label="Cerrar"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="sheet-scroll px-6 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] space-y-4">
          <div className="ui-well rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--text-secondary)]">
              <p className="font-semibold text-[var(--text-main)]">1. Descarga la plantilla</p>
              <p className="mt-0.5 text-[var(--text-muted)]">
                Columnas: Nombre, Teléfono, Tarifa USD, Estado, Saldo Inicial USD, Notas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void downloadPlantillaPacientesExcel()}
              className="ui-btn-soft rounded-xl px-3.5 py-2 text-xs font-semibold active:scale-95"
            >
              Descargar plantilla (.xlsx)
            </button>
          </div>

          <div className="ui-well rounded-2xl p-4 space-y-2.5">
            <p className="text-xs font-semibold text-[var(--text-main)] select-none">
              2. Selecciona tu archivo (.xlsx o .csv)
            </p>
            <input
              type="file"
              accept=".xlsx,.csv"
              onChange={(e) => void handleFileChange(e)}
              className="block w-full text-xs text-[var(--text-secondary)] file:mr-3 file:rounded-xl file:border-0 file:bg-[var(--accent)] file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-[var(--accent-hover)] file:cursor-pointer"
            />
            {fileName && (
              <p className="text-[11px] text-[var(--text-muted)]">
                Archivo: <span className="font-medium text-[var(--text-main)]">{fileName}</span>
              </p>
            )}
          </div>

          {parsing && (
            <p className="text-xs text-[var(--text-muted)] text-center py-3">Leyendo archivo...</p>
          )}

          {error && (
            <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)] px-3.5 py-2.5 text-xs text-[var(--rose-text)]">
              {error}
            </div>
          )}

          {rows.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-main)] select-none">
                Vista previa ({rows.length} {rows.length === 1 ? 'paciente' : 'pacientes'})
              </p>
              <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                      <th className="py-2 px-3 font-medium">Nombre</th>
                      <th className="py-2 px-2 font-medium">Teléfono</th>
                      <th className="py-2 px-2 font-medium text-right">Tarifa</th>
                      <th className="py-2 px-2 font-medium text-right">Saldo Inicial</th>
                      <th className="py-2 px-3 font-medium text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {rows.slice(0, 20).map((r, idx) => (
                      <tr key={`${r.nombreCompleto}-${idx}`} className="text-[var(--text-secondary)]">
                        <td className="py-2 px-3 font-medium text-[var(--text-main)]">
                          {r.nombreCompleto}
                        </td>
                        <td className="py-2 px-2">{r.telefono ?? '—'}</td>
                        <td className="py-2 px-2 text-right">{formatUsd(r.tarifaUsd)}</td>
                        <td
                          className={`py-2 px-2 text-right font-semibold ${
                            r.saldoInicialUsd > 0
                              ? 'text-[var(--rose-text)]'
                              : 'text-[var(--accent-text)]'
                          }`}
                        >
                          {formatUsd(r.saldoInicialUsd)}
                        </td>
                        <td className="py-2 px-3 text-right">{ESTADO_PACIENTE_LABEL[r.estado]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rows.length > 20 && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  Mostrando los primeros 20 de {rows.length} registros.
                </p>
              )}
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
              type="button"
              disabled={rows.length === 0 || importing}
              onClick={() => void handleConfirmImport()}
              className="ui-btn-primary flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold active:scale-[0.98] disabled:opacity-50"
            >
              {importing ? 'Importando...' : `Importar ${rows.length} pacientes`}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
