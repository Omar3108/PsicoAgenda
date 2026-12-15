package com.psicoagenda.reporte;

import com.psicoagenda.paciente.EstadoPaciente;
import com.psicoagenda.pago.MetodoPago;
import com.psicoagenda.sesion.EstadoSesion;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ResumenReporteResponse(
        LocalDate desde,
        LocalDate hasta,
        KpisResumen kpis,
        List<CuentaPacienteRow> cuentasPorPaciente,
        List<DistribucionSesionRow> distribucionSesiones,
        List<CobroMetodoRow> cobrosPorMetodo
) {
    public record KpisResumen(
            BigDecimal totalFacturadoPeriodoUsd,
            BigDecimal totalCobradoPeriodoUsd,
            BigDecimal totalSaldoPendienteAcumuladoUsd,
            BigDecimal totalSaldoAFavorAcumuladoUsd,
            long totalSesionesPeriodo,
            long totalPagosPeriodo,
            long pacientesActivos,
            long pacientesConDeuda
    ) {
    }

    public record CuentaPacienteRow(
            Long pacienteId,
            String codigo,
            String nombreCompleto,
            EstadoPaciente estadoClinico,
            long sesionesFacturablesPeriodo,
            BigDecimal facturadoPeriodoUsd,
            BigDecimal cobradoPeriodoUsd,
            BigDecimal totalFacturadoHistoricoUsd,
            BigDecimal totalCobradoHistoricoUsd,
            BigDecimal saldoPendienteUsd,
            String estadoCuenta
    ) {
    }

    public record DistribucionSesionRow(
            EstadoSesion estado,
            long cantidad,
            BigDecimal porcentaje,
            BigDecimal montoFacturadoUsd
    ) {
    }

    public record CobroMetodoRow(
            MetodoPago metodoPago,
            long cantidadPagos,
            BigDecimal totalUsd,
            BigDecimal porcentaje
    ) {
    }
}
