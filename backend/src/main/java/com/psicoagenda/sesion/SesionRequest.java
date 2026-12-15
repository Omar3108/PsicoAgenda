package com.psicoagenda.sesion;

import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;

public record SesionRequest(
        @NotNull(message = "El paciente es obligatorio")
        Long pacienteId,

        @NotNull(message = "La fecha y hora son obligatorias")
        OffsetDateTime fechaHora,

        EstadoSesion estado,

        String notasSesion
) {
}
