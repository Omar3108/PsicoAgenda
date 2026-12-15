package com.psicoagenda.sesion;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

public record SesionResponse(
        Long id,
        Long pacienteId,
        String pacienteCodigo,
        String pacienteNombre,
        String pacienteTelefono,
        BigDecimal pacienteTarifaUsd,
        OffsetDateTime fechaHora,
        EstadoSesion estado,
        BigDecimal montoFacturadoUsd,
        String notasSesion,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {
    public static SesionResponse from(Sesion sesion) {
        return new SesionResponse(
                sesion.id,
                sesion.paciente.id,
                sesion.paciente.codigo,
                sesion.paciente.nombreCompleto,
                sesion.paciente.telefono,
                sesion.paciente.tarifaUsd,
                sesion.fechaHora,
                sesion.estado,
                sesion.montoFacturadoUsd,
                sesion.notasSesion,
                sesion.createdAt,
                sesion.updatedAt
        );
    }
}
