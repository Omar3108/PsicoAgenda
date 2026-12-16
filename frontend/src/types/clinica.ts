export type EstadoPaciente = 'ACTIVO' | 'EN_PAUSA' | 'ALTA'

export type EstadoCuenta = 'AL_DIA' | 'PENDIENTE'

export type EstadoSesion =
  | 'PROGRAMADA'
  | 'REALIZADA'
  | 'INASISTENCIA'
  | 'CANCELADA_A_TIEMPO'

export interface Paciente {
  id: number
  codigo: string
  nombreCompleto: string
  telefono: string | null
  tarifaUsd: number
  estado: EstadoPaciente
  saldoInicialUsd: number
  notas: string | null
  totalFacturadoUsd: number
  totalCobradoUsd: number
  saldoPendienteUsd: number
  estadoCuenta: EstadoCuenta
  createdAt: string
  updatedAt: string
}

export interface PacienteRequest {
  nombreCompleto: string
  telefono: string | null
  tarifaUsd: number
  estado: EstadoPaciente
  saldoInicialUsd: number
  notas: string | null
}

export interface Sesion {
  id: number
  pacienteId: number
  pacienteCodigo: string
  pacienteNombre: string
  pacienteTelefono: string | null
  pacienteTarifaUsd: number
  fechaHora: string
  estado: EstadoSesion
  montoFacturadoUsd: number
  notasSesion: string | null
  createdAt: string
  updatedAt: string
}

export interface SesionRequest {
  pacienteId: number
  fechaHora: string
  estado?: EstadoSesion
  notasSesion: string | null
}

export interface SesionRecurrenteRequest {
  pacienteId: number
  fechaHoraInicio: string
  cadaDias: number
  cantidad: number
  estado?: EstadoSesion
  notasSesion: string | null
}

export interface PagoResumenItem {
  id: number
  fechaPago: string
  metodoPago: string
  moneda: string
  montoOriginal: number
  tasaBcv: number | null
  montoUsd: number
  referencia: string | null
}

export interface PacienteDetalle {
  paciente: Paciente
  sesiones: Sesion[]
  pagos: PagoResumenItem[]
}

export type MetodoPago =
  | 'ZELLE'
  | 'PAGO_MOVIL'
  | 'PAYPAL'
  | 'BINANCE'
  | 'TRANSFERENCIA'
  | 'TARJETA'
  | 'EFECTIVO'

export type Moneda = 'USD' | 'VES' | 'EUR'

export interface TasaBcv {
  id: number
  fecha: string
  tasaUsdVes: number
  tasaEurVes: number | null
  tasaEurUsd: number | null
  tasaBinanceVes: number | null
  fuente: string
  updatedAt: string
}

export interface TasaBcvManualRequest {
  fecha?: string
  tasaUsdVes: number
  tasaEurVes?: number | null
  tasaBinanceVes?: number | null
}

export interface Pago {
  id: number
  pacienteId: number
  pacienteCodigo: string
  pacienteNombre: string
  fechaPago: string
  metodoPago: MetodoPago
  moneda: Moneda
  montoOriginal: number
  tasaBcv: number | null
  montoUsd: number
  referencia: string | null
  notas: string | null
  createdAt: string
}

export interface PagoRequest {
  pacienteId: number
  fechaPago: string
  metodoPago: MetodoPago
  moneda: Moneda
  montoOriginal: number
  tasaBcv?: number | null
  referencia: string | null
  notas: string | null
}

export interface KpisResumen {
  totalFacturadoPeriodoUsd: number
  totalCobradoPeriodoUsd: number
  totalSaldoPendienteAcumuladoUsd: number
  totalSaldoAFavorAcumuladoUsd: number
  totalSesionesPeriodo: number
  totalPagosPeriodo: number
  pacientesActivos: number
  pacientesConDeuda: number
}

export interface CuentaPacienteRow {
  pacienteId: number
  codigo: string
  nombreCompleto: string
  estadoClinico: EstadoPaciente
  sesionesFacturablesPeriodo: number
  facturadoPeriodoUsd: number
  cobradoPeriodoUsd: number
  totalFacturadoHistoricoUsd: number
  totalCobradoHistoricoUsd: number
  saldoPendienteUsd: number
  estadoCuenta: EstadoCuenta
}

export interface DistribucionSesionRow {
  estado: EstadoSesion
  cantidad: number
  porcentaje: number
  montoFacturadoUsd: number
}

export interface CobroMetodoRow {
  metodoPago: MetodoPago
  cantidadPagos: number
  totalUsd: number
  porcentaje: number
}

export interface ResumenReporte {
  desde: string
  hasta: string
  kpis: KpisResumen
  cuentasPorPaciente: CuentaPacienteRow[]
  distribucionSesiones: DistribucionSesionRow[]
  cobrosPorMetodo: CobroMetodoRow[]
}
