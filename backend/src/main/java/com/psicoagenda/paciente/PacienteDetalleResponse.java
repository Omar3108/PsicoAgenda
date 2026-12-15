package com.psicoagenda.paciente;

import com.psicoagenda.sesion.SesionResponse;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record PacienteDetalleResponse(
        PacienteResponse paciente,
        List<SesionResponse> sesiones,
        List<PagoResumenItem> pagos
) {
    public record PagoResumenItem(
            Long id,
            LocalDate fechaPago,
            String metodoPago,
            String moneda,
            BigDecimal montoOriginal,
            BigDecimal tasaBcv,
            BigDecimal montoUsd,
            String referencia
    ) {
    }
}
