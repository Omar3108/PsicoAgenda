package com.psicoagenda.paciente;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

public record PacienteResponse(
        Long id,
        String codigo,
        String nombreCompleto,
        String telefono,
        BigDecimal tarifaUsd,
        EstadoPaciente estado,
        BigDecimal saldoInicialUsd,
        String notas,
        BigDecimal totalFacturadoUsd,
        BigDecimal totalCobradoUsd,
        BigDecimal saldoPendienteUsd,
        String estadoCuenta,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
}
