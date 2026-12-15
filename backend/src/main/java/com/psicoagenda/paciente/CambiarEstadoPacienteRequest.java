package com.psicoagenda.paciente;

import jakarta.validation.constraints.NotNull;

public record CambiarEstadoPacienteRequest(
        @NotNull(message = "El estado es obligatorio")
        EstadoPaciente estado
) {
}
