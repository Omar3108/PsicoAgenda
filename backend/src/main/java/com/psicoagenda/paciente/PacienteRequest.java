package com.psicoagenda.paciente;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record PacienteRequest(
        @NotBlank(message = "El nombre completo es obligatorio")
        @Size(max = 180, message = "El nombre no puede superar 180 caracteres")
        String nombreCompleto,

        @Size(max = 40, message = "El teléfono no puede superar 40 caracteres")
        String telefono,

        @NotNull(message = "La tarifa es obligatoria")
        @DecimalMin(value = "0.00", message = "La tarifa no puede ser negativa")
        BigDecimal tarifaUsd,

        EstadoPaciente estado,

        BigDecimal saldoInicialUsd,

        String notas
) {
}
