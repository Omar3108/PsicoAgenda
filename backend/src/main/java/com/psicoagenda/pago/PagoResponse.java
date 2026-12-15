package com.psicoagenda.pago;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public record PagoResponse(
        Long id,
        Long pacienteId,
        String pacienteCodigo,
        String pacienteNombre,
        LocalDate fechaPago,
        MetodoPago metodoPago,
        Moneda moneda,
        BigDecimal montoOriginal,
        BigDecimal tasaBcv,
        BigDecimal montoUsd,
        String referencia,
        String notas,
        OffsetDateTime createdAt
) {
    public static PagoResponse from(Pago pago) {
        return new PagoResponse(
                pago.id,
                pago.paciente.id,
                pago.paciente.codigo,
                pago.paciente.nombreCompleto,
                pago.fechaPago,
                pago.metodoPago,
                pago.moneda,
                pago.montoOriginal,
                pago.tasaBcv,
                pago.montoUsd,
                pago.referencia,
                pago.notas,
                pago.createdAt
        );
    }
}
